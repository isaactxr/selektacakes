import { createRequire } from 'node:module'
import crypto from 'node:crypto'
import type { Sql } from './database'
import type { ContextoEmpresa, Registro } from '@/types/domain'
import { DomainError } from './access'
import { id, list } from './repository'
import { criarPedido, salvarRegistro, present } from './service'
import { parseTextoFolha } from '@/lib/importacao/folha'
const require = createRequire(import.meta.url)
import extratos from '../importacao/extratos.cjs'
import listas from '../importacao/listas.cjs'
async function readUpload(file: File) {
  if (file.size > 10 * 1024 * 1024)
    throw new DomainError('Limite de 10 MB por arquivo.')
  const buffer = Buffer.from(await file.arrayBuffer())
  if (/\.pdf$/i.test(file.name)) {
    const parse = require('pdf-parse/lib/pdf-parse.js')
    const text = (await parse(buffer)).text
    if (!text?.trim())
      throw new DomainError(
        'PDF sem texto legível. Envie um arquivo com texto ou CSV.',
      )
    return { texto: text, buffer }
  }
  if (/\.xlsx?$/i.test(file.name)) {
    const XLSX = require('xlsx')
    const wb = XLSX.read(buffer, {
      type: 'buffer',
      cellDates: true,
      cellStyles: true,
    })
    const sheet = wb.Sheets[wb.SheetNames[0]]
    return { texto: XLSX.utils.sheet_to_csv(sheet), buffer, sheet }
  }
  if (!/\.(csv|txt)$/i.test(file.name))
    throw new DomainError('Formato não permitido. Use PDF, CSV, TXT ou Excel.')
  return { texto: buffer.toString('utf8'), buffer }
}
export async function handleImport(
  db: Sql,
  ctx: ContextoEmpresa,
  request: Request,
  parts: string[],
  body: Registro,
): Promise<Registro> {
  const [resource, action] = parts
  if (action?.startsWith('aplicar') || action === 'confirmar') {
    const previewId = body.previaId
    if (!previewId)
      throw new DomainError('Analise o arquivo novamente antes de confirmar.')
    // Company lock makes applying a preview atomic w.r.t. repeat confirmations.
    return db.transaction(async (tx) => {
      const p = (
        await tx.query(
          'SELECT * FROM gestao.previas WHERE id=$1 AND empresa_id=$2 AND usuario_id=$3 AND expira_em>now() FOR UPDATE',
          [previewId, ctx.empresaId, ctx.usuarioId],
        )
      ).rows[0]
      if (!p) throw new DomainError('Prévia expirada ou não encontrada.', 404)
      if (p.aplicada)
        throw new DomainError('Esta importação já foi aplicada.', 409)
      const input =
        body.pedidos || body.itens || p.payload.pedidos || p.payload.itens || []
      if (!Array.isArray(input) || input.length > 500)
        throw new DomainError('Lista inválida ou muito grande.')
      // Services start transactions; this adapter reuses the already locked transaction.
      const nested: Sql = {
        query: (s, v) => tx.query(s, v),
        transaction: (fn) => fn(nested),
      }
      let criados = 0,
        atualizados = 0
      for (const item of input) {
        if (p.tipo === 'vendas') {
          if (!item.cliente && !item.nomeCliente)
            throw new DomainError('Revise os clientes antes de confirmar.')
          await criarPedido(nested, ctx, {
            ...item,
            nomeCliente: item.cliente || item.nomeCliente,
            data: item.data || `${body.mes}-01`,
            semana: body.semana,
          })
          criados++
        } else {
          if (!item.funcionario_id)
            throw new DomainError(
              'Associe cada pessoa a um funcionário antes de confirmar.',
            )
          const comp = body.competencia || p.payload.competencia
          const old = (
            await tx.query(
              'SELECT * FROM gestao.folha WHERE empresa_id=$1 AND funcionario_id=$2 AND competencia=$3',
              [ctx.empresaId, item.funcionario_id, comp],
            )
          ).rows[0]
          const field = p.tipo === 'horas' ? 'hora_extra' : 'salario_liquido'
          await salvarRegistro(
            nested,
            ctx,
            'folha',
            {
              ...(old?.payload || {}),
              funcionario_id: item.funcionario_id,
              competencia: comp,
              [field]: item[field],
            },
            old?.id,
          )
          old ? atualizados++ : criados++
        }
      }
      await tx.query('UPDATE gestao.previas SET aplicada=true WHERE id=$1', [
        p.id,
      ])
      return { criados, atualizados, avisos: [] }
    })
  }
  let data: FormData | null = null
  if (request.headers.get('content-type')?.includes('multipart/form-data'))
    data = await request.formData()
  const files: File[] = data
    ? Array.from(data.values()).filter((v): v is File => typeof v !== 'string')
    : []
  if (files.length > 10)
    throw new DomainError('Limite de 10 arquivos por envio.')
  if (resource === 'conciliacao') {
    if (!files.length) throw new DomainError('Selecione os extratos.')
    const companies = (
      await db.query(
        'SELECT e.* FROM gestao.empresas e JOIN gestao.usuarios_empresas u ON u.empresa_id=e.id WHERE u.usuario_id=$1',
        [ctx.usuarioId],
      )
    ).rows
    const arquivos = []
    for (const f of files) {
      if (!/\.(pdf|csv)$/i.test(f.name))
        throw new DomainError('Extratos devem ser PDF ou CSV.')
      const { texto } = await readUpload(f)
      const banco = extratos.detectarBanco(
        texto,
        f.name,
        String(data?.get('banco') || ''),
      )
      const empresa = extratos.detectarEmpresa(texto, f.name, companies)
      const transactions = /\.pdf$/i.test(f.name)
        ? extratos.parsePdfTexto(texto)
        : extratos.parseCsv(texto)
      arquivos.push({
        id: crypto.createHash('sha256').update(texto).digest('hex'),
        nome: f.name,
        banco,
        empresa: empresa?.nome || 'Empresa não identificada',
        empresa_id: empresa?.id || null,
        totalLido: transactions.length,
        recebimentos: transactions
          .filter((x: Registro) =>
            extratos.ehRecebimentoDeInteresse(x, banco, { texto }),
          )
          .map((x: Registro, i: number) => ({ ...x, id: `${f.name}-${i}` })),
        avisos:
          empresa && empresa.id !== ctx.empresaId
            ? ['Empresa diferente da selecionada; confira antes de utilizar.']
            : [],
      })
    }
    return { arquivos }
  }
  const upload = files[0]
    ? await readUpload(files[0])
    : { texto: String(body.texto || '') }
  if (!upload.texto.trim())
    throw new DomainError('Nenhum conteúdo para analisar.')
  const tipo =
    resource === 'vendas'
      ? 'vendas'
      : action?.includes('banco-horas')
        ? 'horas'
        : 'folha'
  let result: Registro
  if (tipo === 'vendas') {
    const sheet = 'sheet' in upload ? upload.sheet : null
    let pedidos = sheet
      ? listas.parsePlanilhaListaComCores(sheet)
      : listas.parseTextoLista(upload.texto)
    if (!pedidos.length && sheet) {
      const XLSX = require('xlsx')
      pedidos = listas.parseTabelaLinhas(
        XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' }),
      )
    }
    result = { pedidos }
  } else
    result = parseTextoFolha(
      upload.texto,
      (await list(db, ctx, 'funcionarios')).map(present),
      tipo,
    )
  const hash = crypto
    .createHash('sha256')
    .update(tipo + upload.texto)
    .digest('hex')
  const existing = (
    await db.query(
      'SELECT * FROM gestao.previas WHERE empresa_id=$1 AND tipo=$2 AND hash=$3',
      [ctx.empresaId, tipo, hash],
    )
  ).rows[0]
  if (existing?.aplicada)
    throw new DomainError('Este arquivo já foi importado.', 409)
  const preview = id()
  const out = (
    await db.query(
      "INSERT INTO gestao.previas(id,empresa_id,usuario_id,hash,tipo,payload) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(empresa_id,tipo,hash) DO UPDATE SET usuario_id=excluded.usuario_id,payload=excluded.payload,expira_em=now()+interval '24 hours' RETURNING id",
      [preview, ctx.empresaId, ctx.usuarioId, hash, tipo, result],
    )
  ).rows[0]
  return { ...result, previaId: out.id }
}
