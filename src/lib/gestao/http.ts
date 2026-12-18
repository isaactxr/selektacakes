import {
  agruparCustos,
  nomeEnvelope,
  rankingProdutos,
  tipoCliente,
  ehTransporte,
  contasMensais,
  resumoVales,
} from './historico'
import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { getCurrentUser } from '@/lib/auth'
import { getDatabase } from './database'
import { assertOrigin, autorizarEmpresa, DomainError } from './access'
import { find, insert, list, money, type Table } from './repository'
import {
  criarPedido,
  salvarRegistro,
  removerRegistro,
  pedidoComPagamentos,
  registrarPagamento,
  estornarPagamento,
  gerarRotaEmpresa,
  rotaDetalhe,
  iniciarRota,
  concluirParada,
  movimentarEstoque,
  registrarCompra,
  fecharCompetencia,
  pagarFolha,
  indicadores,
  present,
  today,
} from './service'
import type { ContextoEmpresa, Registro } from '@/types/domain'
import type { Sql } from './database'
import { analisarCustos, responderConsulta } from './analytics'
import { criarEmpresa, listarUsuariosParaAcesso } from './empresas'

const routes: Record<string, Table> = {
  clientes: 'clientes',
  produtos: 'produtos',
  funcionarios: 'funcionarios',
  custos: 'custos',
  folha: 'folha',
  vales: 'vales',
  diarias: 'diarias',
  caixa: 'reservas_envelope',
  insumos: 'insumos',
  pedidos: 'pedidos',
  historico: 'eventos',
}
async function rows(db: Sql, ctx: ContextoEmpresa, table: Table) {
  return (await list(db, ctx, table))
    .filter((x) => !x.payload?.cancelado && !x.deletado_em)
    .map(present)
}
async function itensProdutos(
  db: Sql,
  ctx: ContextoEmpresa,
  pedidos: Registro[],
) {
  const ids = new Set(pedidos.map((p) => p.id))
  const produtos = new Map(
    (await rows(db, ctx, 'produtos')).map((p) => [p.id, p]),
  )
  return (await rows(db, ctx, 'itens_pedido'))
    .filter((i) => ids.has(i.pedido_id))
    .map((i) => ({
      ...produtos.get(i.produto_id),
      venda_id: i.pedido_id,
      quantidade: i.quantidade,
    }))
}
function filtered(items: Registro[], query: URLSearchParams) {
  return items.filter((x) => {
    const data = String(x.data || x.semana_inicio || '')
    if (query.get('de') && data < query.get('de')!) return false
    if (query.get('ate') && data > query.get('ate')!) return false
    if (query.get('competencia') && x.competencia !== query.get('competencia'))
      return false
    return true
  })
}
export async function handle(request: Request): Promise<NextResponse> {
  try {
    assertOrigin(request)
    const url = new URL(request.url),
      q = url.searchParams
    const parts = url.pathname
      .replace(/^\/api\/(gestao\/)?/, '')
      .split('/')
      .filter(Boolean)
    const [resource, key, action] = parts
    const user = await getCurrentUser()
    if (!user)
      throw new DomainError(
        'Faça login para continuar.',
        401,
        'NAO_AUTENTICADO',
      )
    const db = await getDatabase()
    if (resource === 'empresas' && (key || parts.length !== 1))
      throw new DomainError('Rota não encontrada.', 404)
    if (resource === 'empresas' && !['GET', 'POST'].includes(request.method))
      throw new DomainError('Método não permitido.', 405)
    if (resource === 'empresas' && request.method === 'GET')
      return NextResponse.json(
        (
          await db.query(
            'SELECT e.* FROM gestao.empresas e JOIN gestao.usuarios_empresas u ON u.empresa_id=e.id WHERE u.usuario_id=$1 ORDER BY e.id',
            [user.id],
          )
        ).rows,
      )
    const company =
      q.get('empresa_id') ||
      (await cookies()).get('gestao_empresa')?.value ||
      (
        await db.query(
          'SELECT empresa_id FROM gestao.usuarios_empresas WHERE usuario_id=$1 ORDER BY empresa_id LIMIT 1',
          [user.id],
        )
      ).rows[0]?.empresa_id ||
      ''
    const ctx = await autorizarEmpresa(
      db,
      user,
      company,
      ['rota', 'rotas'].includes(resource)
        ? ['admin', 'entregador']
        : ['admin'],
    )
    if (resource === 'rotas' && ctx.perfil !== 'admin')
      throw new DomainError('Acesso não permitido.', 403)
    const isGet = request.method === 'GET'
    const command =
      resource === 'folha' &&
      (key === 'marcar-todas-pagas' || action === 'pagar')
    if (command && request.method !== 'POST')
      throw new DomainError('M�todo n�o permitido.', 405)
    if (
      resource === 'pedidos' &&
      action === 'pagamentos' &&
      !['GET', 'POST'].includes(request.method)
    )
      throw new DomainError('M�todo n�o permitido.', 405)

    const body = isGet
      ? {}
      : request.headers.get('content-type')?.includes('multipart/form-data')
        ? {}
        : await request.json().catch(() => ({}))
    if (resource === 'empresas')
      return NextResponse.json(await criarEmpresa(db, user, company, body), {
        status: 201,
      })
    if (resource === 'acessos') {
      if (key === 'usuarios' && !action && isGet)
        return NextResponse.json(await listarUsuariosParaAcesso(db, ctx))
      if (key) throw new DomainError('Rota não encontrada.', 404)
      if (isGet)
        return NextResponse.json(
          (
            await db.query(
              'SELECT usuario_id FROM gestao.usuarios_empresas WHERE empresa_id=$1',
              [ctx.empresaId],
            )
          ).rows.map((x) => x.usuario_id),
        )
      if (!body.usuarioId || typeof body.permitido !== 'boolean')
        throw new DomainError('Informe usuário e permissão.')
      if (
        !(
          await db.query('SELECT 1 FROM gestao.usuarios WHERE id=$1', [
            body.usuarioId,
          ])
        ).rows.length
      )
        throw new DomainError('Usuário não encontrado.', 404)
      if (!body.permitido && body.usuarioId === ctx.usuarioId)
        throw new DomainError('Você não pode remover seu próprio acesso.', 409)
      if (request.method !== 'POST')
        throw new DomainError('M�todo n�o permitido.', 405)
      await db.transaction(async (tx) => {
        await tx.query("SELECT id FROM gestao.empresas WHERE id='1' FOR UPDATE")
        await autorizarEmpresa(tx, user, company, ['admin'])
        const allowed = (
          await tx.query(
            'SELECT empresa_id FROM gestao.usuarios_empresas WHERE usuario_id=$1',
            [ctx.usuarioId],
          )
        ).rows.map((x) => x.empresa_id)
        const scopes = (
          await tx.query(
            'SELECT empresa_id FROM gestao.usuarios_empresas WHERE usuario_id=$1',
            [body.usuarioId],
          )
        ).rows.map((x) => x.empresa_id)
        if (scopes.some((x) => !allowed.includes(x)))
          throw new DomainError('Usu�rio n�o encontrado.', 404)
        if (body.permitido)
          await tx.query(
            'INSERT INTO gestao.usuarios_empresas(usuario_id,empresa_id) VALUES($1,$2) ON CONFLICT DO NOTHING',
            [body.usuarioId, ctx.empresaId],
          )
        else
          await tx.query(
            'DELETE FROM gestao.usuarios_empresas WHERE usuario_id=$1 AND empresa_id=$2',
            [body.usuarioId, ctx.empresaId],
          )
      })
      return NextResponse.json({ ok: true })
    }
    if (
      request.headers.get('content-type')?.includes('multipart/form-data') ||
      resource === 'importacoes' ||
      key?.startsWith('parse-') ||
      key?.startsWith('aplicar-')
    ) {
      const { handleImport } = await import('./import-http')
      return NextResponse.json(
        await handleImport(db, ctx, request, parts, body),
      )
    }
    if (resource === 'historico') {
      const mes = q.get('mes') || ''
      if (mes && !/^\d{4}-(0[1-9]|1[0-2])$/.test(mes))
        throw new DomainError('Mês inválido')
      const eventos = async (tipo: string) =>
        (
          await db.query(
            'SELECT payload FROM gestao.eventos WHERE empresa_id=$1 AND tipo=$2 AND entidade_id=$3 ORDER BY criado_em DESC LIMIT 1',
            [company, tipo, mes],
          )
        ).rows[0]?.payload
      if (key === 'bancos' && mes) {
        // Os relatórios legados consolidam a matriz e a consultoria.
        if (
          company === '1' &&
          (
            await db.query(
              "SELECT 1 FROM gestao.eventos WHERE empresa_id=$1 AND tipo='conciliacao_mensal' AND entidade_id=$2",
              [company, mes],
            )
          ).rows.length
        )
          await autorizarEmpresa(db, user, '2', ['admin'])
        if (request.method === 'POST') {
          if (!Array.isArray(body.bancos) || !body.bancos.length)
            throw new DomainError('Informe os bancos')
          const bancos = body.bancos.map((b: Registro) => {
            if (
              !Number.isFinite(b.recebidos) ||
              b.recebidos < 0 ||
              !Number.isSafeInteger(b.quantidade) ||
              b.quantidade < 0
            )
              throw new DomainError('Recebimento inválido')
            const banco = String(b.banco),
              empresa = String(b.empresa)
            const percentualContador =
              banco.trim().toLowerCase() === 'cora' &&
              empresa.toLowerCase().includes('consultoria')
                ? 0.3
                : 1
            return {
              banco,
              empresa,
              quantidade: b.quantidade,
              recebidos: b.recebidos,
              percentualContador,
              valorContador:
                Math.round(Math.round(b.recebidos * 100) * percentualContador) /
                100,
            }
          })
          const totais = new Map<string, number>()
          for (const b of bancos)
            totais.set(
              b.empresa,
              (totais.get(b.empresa) || 0) + b.valorContador,
            )
          const empresas = Array.from(totais, ([empresa, recebido]) => ({
            empresa,
            recebido,
          }))
          const relatorio = {
            mes,
            bancos,
            empresas,
            total: empresas.reduce((n, b) => n + b.recebido, 0),
            geradoEm: new Date().toLocaleString('pt-BR', {
              timeZone: 'America/Fortaleza',
            }),
          }
          await insert(db, ctx, 'eventos', {
            usuario_id: user.id,
            tipo: 'envio_contador',
            entidade_id: mes,
            payload: { relatorio },
          })
          return NextResponse.json(relatorio)
        }
        if (isGet)
          return NextResponse.json({
            envio: (await eventos('envio_contador'))?.relatorio,
            extrato: (await eventos('conciliacao_mensal'))?.relatorio,
          })
      }
      if (!isGet) throw new DomainError('Método inválido', 405)
      if (key === 'custos' && mes) {
        const custos = await rows(db, ctx, 'custos')
        return NextResponse.json({
          mensais: contasMensais(custos, mes),
          transporte: custos.filter(
            (c) => c.data.startsWith(mes) && ehTransporte(c),
          ),
        })
      }
      if (key === 'vales') {
        const pessoas = await rows(db, ctx, 'funcionarios')
        const vales = (await rows(db, ctx, 'vales'))
          .filter((v) => v.data.startsWith(mes))
          .map((v) => ({
            ...v,
            valor_total: v.valor,
            nome: pessoas.find((p) => p.id === v.funcionario_id)?.nome,
          }))
        return NextResponse.json(
          resumoVales(
            vales,
            (await rows(db, ctx, 'parcelas_vale')).sort((a, b) =>
              a.competencia.localeCompare(b.competencia),
            ),
          ),
        )
      }
      if (key === 'cliente' && action) {
        const clientes = await rows(db, ctx, 'clientes')
        const cliente = clientes.find((c) => c.id === action)
        if (!cliente) throw new DomainError('Cliente não encontrado', 404)
        const tipo = tipoCliente(cliente)
        const membros = clientes.filter(
          (c) =>
            c.id === action ||
            (tipo.grupo_empresarial &&
              tipoCliente(c).grupo_empresarial === tipo.grupo_empresarial),
        )
        const ids = membros.map((c) => c.id)
        const documentos = (
          await db.query(
            "SELECT payload FROM gestao.eventos WHERE empresa_id=$1 AND tipo='crm_pedidos_documento' AND entidade_id=ANY($2::text[])",
            [company, ids],
          )
        ).rows.map((r) => r.payload)
        const pedidos = (await rows(db, ctx, 'pedidos')).filter((p) =>
          ids.includes(p.cliente_id),
        )
        const itens = await itensProdutos(db, ctx, pedidos)
        return NextResponse.json({
          ...tipo,
          membros: membros.map((c) => c.nome),
          documentos,
          pedidos: pedidos.map((p) => ({
            ...p,
            itens: itens.filter((i) => i.venda_id === p.id),
          })),
        })
      }
      if (key === 'painel' && mes) {
        const pedidos = filtered(await rows(db, ctx, 'pedidos'), q)
        const custos = filtered(await rows(db, ctx, 'custos'), q)
        return NextResponse.json({
          ...agruparCustos(custos),
          ranking: rankingProdutos(await itensProdutos(db, ctx, pedidos), 10),
          transporte: custos.filter(ehTransporte),
        })
      }
      throw new DomainError('Consulta inválida')
    }
    if (resource === 'dashboard')
      return NextResponse.json(
        await indicadores(
          db,
          ctx,
          q.get('de') || `${today().slice(0, 7)}-01`,
          q.get('ate') || today(),
        ),
      )
    if (resource === 'compras' && request.method === 'POST')
      return NextResponse.json(await registrarCompra(db, ctx, body), {
        status: 201,
      })
    if (resource === 'pagamentos' && request.method === 'DELETE') {
      await estornarPagamento(db, ctx, key, body.motivo || q.get('motivo'))
      return new NextResponse(null, { status: 204 })
    }
    if (resource === 'folha' && key === 'marcar-todas-pagas') {
      const all = await rows(db, ctx, 'folha')
      const targets = all.filter(
        (x) => !body.competencia || x.competencia === body.competencia,
      )
      for (const item of targets.filter((x) => x.status !== 'PAGO'))
        await pagarFolha(db, ctx, item.id, today())
      return NextResponse.json({ atualizados: targets.length })
    }
    if (resource === 'folha' && action === 'pagar')
      return NextResponse.json(
        await pagarFolha(db, ctx, key, body.data || today()),
      )
    if (resource === 'pedidos' && action === 'pagamentos')
      return NextResponse.json(
        isGet
          ? await pedidoComPagamentos(db, ctx, key)
          : await registrarPagamento(db, ctx, key, body),
      )
    if (resource === 'pedidos' && request.method === 'POST')
      return NextResponse.json(await criarPedido(db, ctx, body), {
        status: 201,
      })
    if (resource === 'pedidos' && isGet && key)
      return NextResponse.json(await pedidoComPagamentos(db, ctx, key))
    if (resource === 'rota' || resource === 'rotas') {
      if (isGet) {
        const all = (await rows(db, ctx, 'rotas')).sort((a, b) =>
          String(b.criada_em).localeCompare(String(a.criada_em)),
        )
        if (resource === 'rotas')
          return NextResponse.json(
            await Promise.all(all.map((x) => rotaDetalhe(db, ctx, x.id))),
          )
        const active = all.find((x) => !x.concluida)
        return NextResponse.json(
          active ? await rotaDetalhe(db, ctx, active.id) : null,
        )
      }
      if (request.method === 'POST' && ctx.perfil === 'admin')
        return NextResponse.json(
          await gerarRotaEmpresa(
            db,
            ctx,
            body.pedidoIds,
            body.entregadorNome,
            body.motivo,
          ),
        )
      if (action === 'iniciar')
        return NextResponse.json(await iniciarRota(db, ctx, key))
      if (action === 'concluir-parada')
        return NextResponse.json(
          await concluirParada(db, ctx, key, body.indiceAtual),
        )
    }
    if (resource === 'insumos' && action === 'movimentacoes') {
      if (isGet)
        return NextResponse.json(
          (await rows(db, ctx, 'movimentos'))
            .filter((x) => x.insumo_id === key)
            .map((x) => ({
              ...x,
              insumoId: x.insumo_id,
              quantidadeAnterior: Number(x.anterior),
              quantidadePosterior: Number(x.posterior),
              dataHora: x.criado_em,
            })),
        )
      return NextResponse.json(
        await movimentarEstoque(db, ctx, { ...body, insumoId: key }),
      )
    }
    if (
      ['vendas', 'custos'].includes(resource) &&
      ['fechamento', 'fechar-mes'].includes(key)
    ) {
      if (isGet) {
        const r = (
          await db.query(
            'SELECT * FROM gestao.fechamentos WHERE empresa_id=$1 AND tipo=$2 AND competencia=$3',
            [ctx.empresaId, resource, q.get('mes')],
          )
        ).rows[0]
        return NextResponse.json(
          r ? { ...r, total: money(r.total_centavos) } : null,
        )
      }
      return NextResponse.json(
        await fecharCompetencia(
          db,
          ctx,
          resource as 'vendas' | 'custos',
          body.mes,
        ),
      )
    }
    if (resource === 'fechamentos')
      return NextResponse.json(
        (
          await db.query(
            'SELECT * FROM gestao.fechamentos WHERE empresa_id=$1 ORDER BY competencia DESC',
            [ctx.empresaId],
          )
        ).rows,
      )
    if (resource === 'vendas') {
      if (request.method === 'POST' && key === 'pedido')
        return NextResponse.json(
          await criarPedido(db, ctx, { ...body, nomeCliente: body.cliente }),
        )
      const orders = await rows(db, ctx, 'pedidos')
      const customers = await rows(db, ctx, 'clientes')
      const sales: Registro[] = (await rows(db, ctx, 'lancamentos_venda')).map(
        (x) => {
          const p = orders.find((p) => p.id === x.pedido_id)
          const c = customers.find((c) => c.id === p?.cliente_id)
          return {
            ...x,
            ...p,
            id: x.id,
            data: x.data,
            valor: x.valor,
            cliente: c?.nome || p?.nomeCliente || x.cliente,
            telefone: c?.telefone,
            numero_pedido: p?.numero_pedido ?? x.numero_pedido,
            semana:
              x.semana || Math.floor((Number(x.data.slice(8, 10)) - 1) / 7) + 1,
          }
        },
      )
      sales.push(
        ...orders
          .filter((p) => p.status === 'rascunho')
          .map((p) => ({
            ...p,
            valor: 0,
            cliente: p.nomeCliente,
            semana: p.semana || 1,
          })),
      )
      if (key === 'semanas') {
        const relevant = sales.filter((x) =>
          x.data.startsWith(q.get('mes') || ''),
        )
        const weeks = Array.from(new Set(relevant.map((x) => x.semana)))
        return NextResponse.json(
          weeks.sort().map((week) => {
            const items = relevant.filter((x) => x.semana === week)
            return {
              semana: week,
              quantidade: items.length,
              total: items.reduce((n, x) => n + x.valor, 0),
              primeiroPedido: Math.min(
                ...items.map((x) => x.numero_pedido || 0),
              ),
              ultimoPedido: Math.max(...items.map((x) => x.numero_pedido || 0)),
              custosQuantidade: 0,
              custosTotal: 0,
            }
          }),
        )
      }
      if (request.method === 'POST' && key === 'semana') {
        const n = Number(body.quantidadePedidos)
        if (!Number.isInteger(n) || n < 1 || n > 100)
          throw new DomainError('Informe de 1 a 100 pedidos.')
        const created = []
        for (let i = 0; i < n; i++)
          created.push(
            await criarPedido(db, ctx, {
              nomeCliente: 'Rascunho',
              data: `${body.mes}-01`,
              rascunho: true,
              semana: body.semana,
            }),
          )
        return NextResponse.json({ criados: created.length })
      }
      if (isGet) return NextResponse.json(filtered(sales, q))
      let old: Registro
      try {
        old = await find(db, ctx, 'lancamentos_venda', key)
      } catch (e) {
        if (!(e instanceof DomainError) || e.status !== 404) throw e
        const draft = await find(db, ctx, 'pedidos', key)
        if (draft.status !== 'rascunho') throw e
        old = { pedido_id: draft.id }
      }

      if (request.method === 'PUT')
        return NextResponse.json(
          await salvarRegistro(
            db,
            ctx,
            old.pedido_id ? 'pedidos' : 'lancamentos_venda',
            body,
            old.pedido_id || key,
          ),
        )
      if (request.method === 'DELETE') {
        await removerRegistro(
          db,
          ctx,
          old.pedido_id ? 'pedidos' : 'lancamentos_venda',
          old.pedido_id || key,
        )
        return new NextResponse(null, { status: 204 })
      }
    }
    if (resource === 'crm') {
      const customers = await rows(db, ctx, 'clientes'),
        orders = await rows(db, ctx, 'pedidos')
      if (key)
        return NextResponse.json(orders.filter((x) => x.cliente_id === key))
      const clientes = customers.map((c) => {
        const ps = orders.filter((x) => x.cliente_id === c.id)
        return {
          ...c,
          total_pedidos: ps.length,
          total_gasto: ps.reduce((n, x) => n + (x.valor || 0), 0),
          ultimo_pedido: ps
            .map((x) => x.data)
            .sort()
            .at(-1),
        }
      })
      return NextResponse.json({
        clientes,
        clientesRecorrentes: clientes.filter((x) => x.total_pedidos > 1),
        produtosMaisPedidos: rankingProdutos(
          await itensProdutos(db, ctx, orders),
          0,
        ),
      })
    }
    if (resource === 'envelope') {
      if (!isGet && key === 'retiradas') {
        if (request.method === 'DELETE') {
          await removerRegistro(db, ctx, 'retiradas_envelope', action)
          return new NextResponse(null, { status: 204 })
        }
        return NextResponse.json(
          await salvarRegistro(
            db,
            ctx,
            'retiradas_envelope',
            body,
            request.method === 'PUT' ? action : undefined,
          ),
        )
      }
      const employees = await rows(db, ctx, 'funcionarios')
      const m = q.get('mes') || today().slice(0, 7)
      const reserves = (await rows(db, ctx, 'reservas_envelope')).filter((x) =>
        x.data.startsWith(m),
      )
      const withdrawals = (await rows(db, ctx, 'retiradas_envelope')).filter(
        (x) => x.data.startsWith(m),
      )
      const payroll = (await rows(db, ctx, 'folha')).filter(
        (x) => x.competencia === m,
      )
      return NextResponse.json({
        retiradas: withdrawals.map((x) => ({
          ...x,
          funcionario_nome: employees.find((f) => f.id === x.funcionario_id)
            ?.nome,
        })),
        resumo: employees.map((f) => {
          const own = reserves.filter(
            (x) => nomeEnvelope(x.responsavel) === f.nome,
          )
          const retirado = withdrawals
            .filter((x) => x.funcionario_id === f.id)
            .reduce((n, x) => n + x.valor, 0)
          const reservado = own.reduce((n, x) => n + x.valor, 0)
          const folha =
            payroll.find((x) => x.funcionario_id === f.id)?.valor || 0
          const semanas: Registro = {}
          own.forEach((x) => {
            const w = Math.floor((Number(x.data.slice(8, 10)) - 1) / 7) + 1
            semanas[w] = (semanas[w] || 0) + x.valor
          })
          return {
            funcionario_id: f.id,
            nome: f.nome,
            semanas,
            reservado,
            retirado,
            folha,
            saldo_envelope: reservado - retirado,
            saldo_folha: folha - retirado,
          }
        }),
      })
    }
    if (resource === 'assistente') {
      const summary = await indicadores(
        db,
        ctx,
        body.de || `${today().slice(0, 7)}-01`,
        body.ate || today(),
      )
      const query = new URLSearchParams({
        de: body.de || `${today().slice(0, 7)}-01`,
        ate: body.ate || today(),
      })
      return NextResponse.json(
        responderConsulta(
          body.pergunta || '',
          filtered(await rows(db, ctx, 'custos'), query),
          filtered(await rows(db, ctx, 'lancamentos_venda'), query),
          summary,
        ),
      )
    }
    if (
      resource === 'custos' &&
      key &&
      isGet &&
      ['insumos', 'impostos', 'sugestoes'].includes(key)
    ) {
      const costs = filtered(await rows(db, ctx, 'custos'), q)
      if (key === 'sugestoes')
        return NextResponse.json({
          fornecedores: Array.from(
            new Set(costs.map((x) => x.fornecedor).filter(Boolean)),
          ),
          categorias: Array.from(
            new Set(costs.map((x) => x.categoria).filter(Boolean)),
          ),
          descricoes: costs
            .filter((x) => x.descricao)
            .map((x) => ({
              descricao: x.descricao,
              categoria: x.categoria,
              fornecedor: x.fornecedor,
            })),
        })
      const analysis = analisarCustos(costs)
      return NextResponse.json(
        key === 'insumos' ? analysis.insumos : analysis.impostos,
      )
    }
    if (resource === 'diarias' && isGet && !key) {
      const query = new URLSearchParams(q)
      if (q.get('mes')) {
        query.set('de', q.get('mes') + '-01')
        query.set('ate', q.get('mes') + '-31')
      }
      const employees = await rows(db, ctx, 'funcionarios')
      const own = filtered(await rows(db, ctx, 'diarias'), query).map((x) => ({
        ...x,
        tipo: 'funcionario',
        nome: employees.find((e) => e.id === x.funcionario_id)?.nome,
        funcionario_nome: employees.find((e) => e.id === x.funcionario_id)
          ?.nome,
      }))
      const contractors = filtered(await rows(db, ctx, 'custos'), query)
        .filter((x) => String(x.categoria).toLowerCase() === 'diarista')
        .map((x) => ({
          ...x,
          tipo: 'diarista',
          nome: x.fornecedor || x.descricao,
          observacao: x.descricao,
        }))
      const tipo = q.get('tipo') || 'todos'
      return NextResponse.json(
        [
          ...(['todos', 'funcionarios', 'funcionario'].includes(tipo)
            ? own
            : []),
          ...(['todos', 'diaristas', 'diarista'].includes(tipo)
            ? contractors
            : []),
        ].sort((a: Registro, b: Registro) =>
          String(b.data).localeCompare(String(a.data)),
        ),
      )
    }
    const table = routes[resource]
    if (table) {
      if (isGet) {
        if (key)
          return NextResponse.json(present(await find(db, ctx, table, key)))
        let items = filtered(await rows(db, ctx, table), q)
        if (['folha', 'vales', 'diarias'].includes(table)) {
          const employees = await rows(db, ctx, 'funcionarios')
          items = items.map((x) => ({
            ...x,
            valor_total: x.valor,
            total_a_receber: x.valor,
            funcionario_nome: employees.find((e) => e.id === x.funcionario_id)
              ?.nome,
            funcionario_nome_completo: employees.find(
              (e) => e.id === x.funcionario_id,
            )?.nome_completo,
            nome: employees.find((e) => e.id === x.funcionario_id)?.nome,
            tipo: 'funcionario',
          }))
        }
        if (table === 'insumos')
          items = items
            .map((x) => ({
              ...x,
              status: x.ativo ? 'ativo' : 'inativo',
              estoqueMinimo: x.estoqueMinimo || 0,
              unidadeMedida: x.unidadeMedida || 'unidade',
            }))
            .filter(
              (x: Registro) =>
                !q.get('codigoBarras') ||
                x.codigoBarras === q.get('codigoBarras'),
            )
        return NextResponse.json(items)
      }
      if (request.method === 'DELETE') {
        await removerRegistro(db, ctx, table, key)
        return new NextResponse(null, { status: 204 })
      }
      if (request.method === 'PUT' || request.method === 'POST')
        return NextResponse.json(
          await salvarRegistro(db, ctx, table, body, key),
          { status: request.method === 'POST' ? 201 : 200 },
        )
    }
    throw new DomainError('Rota não encontrada.', 404, 'NAO_ENCONTRADO')
  } catch (e) {
    if (e instanceof DomainError)
      return NextResponse.json(
        { error: e.message, code: e.code },
        { status: e.status },
      )
    const code = (e as { code?: string }).code
    if (code === '23505')
      return NextResponse.json(
        {
          error: 'Registro já existente. Atualize a página.',
          code: 'DUPLICADO',
        },
        { status: 409 },
      )
    if (code === '23503' || code === '23514' || code === '22007')
      return NextResponse.json(
        {
          error: 'Dados inválidos ou vínculo não permitido.',
          code: 'VALIDACAO',
        },
        { status: 400 },
      )
    console.error(
      'gestao request failed',
      e instanceof Error ? e.message : 'unknown',
    )
    return NextResponse.json(
      { error: 'Não foi possível concluir a operação.', code: 'ERRO_INTERNO' },
      { status: 500 },
    )
  }
}
