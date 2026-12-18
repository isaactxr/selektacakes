import type { Sql } from './database'
import type { ContextoEmpresa, Registro } from '@/types/domain'
import { DomainError } from './access'
import {
  cents,
  money,
  id,
  required,
  validDate,
  list,
  find,
  insert,
  update,
  event,
  financialGuard,
  type Table,
} from './repository'
import { analisarCustos } from './analytics'
import listas from '@/lib/importacao/listas.cjs'

function positive(value: unknown) {
  const n = Number(value)
  if (!Number.isFinite(n) || n <= 0)
    throw new DomainError('Informe uma quantidade positiva.')
  return n
}
function month(value: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(value))
    throw new DomainError('Competência inválida.')
  return value
}
export function today() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}
export function present(row: Registro): Registro {
  const p = row.payload || {}
  const out = { ...p, ...row }
  delete out.payload
  for (const key of ['data', 'data_entrega'])
    if (out[key] instanceof Date) out[key] = out[key].toISOString().slice(0, 10)
  if (row.valor_centavos != null) out.valor = money(row.valor_centavos)
  if (row.preco_centavos != null)
    out.preco_referencia = money(row.preco_centavos)
  if (row.quantidade != null) {
    out.quantidade = Number(row.quantidade)
    out.quantidadeAtual = Number(row.quantidade)
    if (row.ativo !== undefined) out.status = row.ativo ? 'ativo' : 'inativo'
  }
  if (row.nome_cliente != null)
    Object.assign(out, {
      nomeCliente: row.nome_cliente,
      endereco: row.endereco || '',
      horarioEntrega: row.horario_entrega || '',
      numeroPedido: String(row.numero_pedido ?? row.numero_original ?? ''),
      criadoEm: row.criado_em,
      observacoes: p.observacoes,
    })
  if (row.ativo != null) out.ativo = row.ativo ? 1 : 0
  return out
}
export async function criarPedido(
  db: Sql,
  ctx: ContextoEmpresa,
  input: Registro,
) {
  return db.transaction(async (tx) => {
    const data = validDate(input.data || input.dataVenda || today())
    await financialGuard(tx, ctx, 'vendas', data)
    const nome = required(
      input.nomeCliente || input.cliente,
      'o nome do cliente',
    )
    const telefone = String(input.telefone || '').replace(/\D/g, '') || null
    let clienteId = input.cliente_id || input.clienteId
    if (clienteId) await find(tx, ctx, 'clientes', clienteId)
    else {
      const matches = telefone
        ? (
            await tx.query(
              'SELECT * FROM gestao.clientes WHERE empresa_id=$1 AND telefone=$2',
              [ctx.empresaId, telefone],
            )
          ).rows
        : []
      clienteId =
        matches[0]?.id ||
        (await insert(tx, ctx, 'clientes', { nome, telefone })).id
    }
    const valor =
      input.valorCentavos != null
        ? Number(input.valorCentavos)
        : input.valor !== undefined && input.valor !== ''
          ? cents(input.valor)
          : null
    if (valor != null && (!Number.isSafeInteger(valor) || valor < 0))
      throw new DomainError('Valor inválido.')
    const seq = (
      await tx.query(
        'INSERT INTO gestao.sequencias(empresa_id,competencia,valor) VALUES ($1,$2,1) ON CONFLICT(empresa_id,competencia) DO UPDATE SET valor=gestao.sequencias.valor+1 RETURNING valor',
        [ctx.empresaId, data.slice(0, 7)],
      )
    ).rows[0].valor
    const horario = input.horarioEntrega || input.horario_entrega || null
    if (horario && !/^([01]\d|2[0-3]):[0-5]\d$/.test(horario))
      throw new DomainError('Horário deve estar no formato HH:mm.')
    const pedido = await insert(tx, ctx, 'pedidos', {
      cliente_id: clienteId,
      nome_cliente: nome,
      data,
      numero_pedido: seq,
      valor_centavos: valor,
      endereco: input.endereco || null,
      data_entrega: input.dataEntrega ? validDate(input.dataEntrega) : null,
      horario_entrega: horario,
      status: input.rascunho ? 'rascunho' : 'pendente',
      payload: input,
    })
    if (valor != null && !input.rascunho)
      await insert(tx, ctx, 'lancamentos_venda', {
        pedido_id: pedido.id,
        data,
        valor_centavos: valor,
        payload: input,
      })
    let items = input.itens || []
    if (!items.length && input.doces) {
      const catalog = await list(tx, ctx, 'produtos')
      items = listas
        .extrairItensPedido(input.doces)
        .map((i: Registro) => ({
          ...i,
          produtoId: catalog.find((x) => x.nome === i.nome)?.id,
        }))
        .filter((i: Registro) => i.produtoId)
    }
    for (const item of items) {
      const product = await find(tx, ctx, 'produtos', item.produtoId)
      await insert(tx, ctx, 'itens_pedido', {
        pedido_id: pedido.id,
        produto_id: item.produtoId,
        quantidade: positive(item.quantidade),
        preco_centavos:
          item.preco != null ? cents(item.preco) : product.preco_centavos,
      })
    }
    await event(tx, ctx, 'pedido_cadastrado', pedido.id)
    return present(pedido)
  })
}
export async function pedidoComPagamentos(
  db: Sql,
  ctx: ContextoEmpresa,
  key: string,
): Promise<Registro> {
  const p = await find(db, ctx, 'pedidos', key)
  const pagamentos = (
    await db.query(
      'SELECT * FROM gestao.pagamentos WHERE empresa_id=$1 AND pedido_id=$2 ORDER BY data,id',
      [ctx.empresaId, key],
    )
  ).rows
  const pago = pagamentos
    .filter((x) => !x.estornado_em)
    .reduce((n, x) => n + Number(x.valor_centavos), 0)
  return {
    ...present(p),
    pagamentos: pagamentos.map(present),
    total_pago: money(pago),
    saldo: money(Number(p.valor_centavos || 0) - pago),
    status_pagamento: !p.pagamento_informado
      ? 'nao_informado'
      : pago <= 0
        ? 'pendente'
        : pago < Number(p.valor_centavos)
          ? 'parcial'
          : 'pago',
  }
}
export async function registrarPagamento(
  db: Sql,
  ctx: ContextoEmpresa,
  pedidoId: string,
  input: Registro,
) {
  await db.transaction(async (tx) => {
    const p = await find(tx, ctx, 'pedidos', pedidoId, true)
    const chave = required(
      input.chave || input.chaveIdempotencia,
      'a chave de confirmação',
    )
    const existing = (
      await tx.query(
        'SELECT * FROM gestao.pagamentos WHERE empresa_id=$1 AND chave=$2',
        [ctx.empresaId, chave],
      )
    ).rows[0]
    if (existing) {
      if (existing.pedido_id !== pedidoId)
        throw new DomainError('Chave já utilizada em outro pedido.', 409)
      return
    }
    const valor = input.valorCentavos ?? cents(input.valor)
    if (
      !Number.isSafeInteger(valor) ||
      valor <= 0 ||
      p.valor_centavos == null ||
      ['rascunho', 'cancelado'].includes(p.status)
    )
      throw new DomainError('Pedido ou pagamento inválido.')
    const total = (
      await tx.query(
        'SELECT COALESCE(sum(valor_centavos),0) AS total FROM gestao.pagamentos WHERE empresa_id=$1 AND pedido_id=$2 AND estornado_em IS NULL',
        [ctx.empresaId, pedidoId],
      )
    ).rows[0].total
    if (Number(total) + valor > Number(p.valor_centavos))
      throw new DomainError('Pagamento superior ao saldo do pedido.', 409)
    await insert(tx, ctx, 'pagamentos', {
      pedido_id: pedidoId,
      valor_centavos: valor,
      data: validDate(input.data),
      forma: input.forma || 'Pix',
      chave,
    })
    await update(tx, ctx, 'pedidos', pedidoId, { pagamento_informado: true })
    await event(tx, ctx, 'pagamento_registrado', pedidoId, {
      valorCentavos: valor,
    })
  })
  return pedidoComPagamentos(db, ctx, pedidoId)
}
export async function estornarPagamento(
  db: Sql,
  ctx: ContextoEmpresa,
  key: string,
  motivo: string,
) {
  return db.transaction(async (tx) => {
    const pagamento = await find(tx, ctx, 'pagamentos', key, true)
    if (pagamento.estornado_em) return
    await update(tx, ctx, 'pagamentos', key, {
      estornado_em: new Date().toISOString(),
      motivo: required(motivo, 'o motivo'),
    })
    await event(tx, ctx, 'pagamento_estornado', pagamento.pedido_id, {
      pagamentoId: key,
    })
  })
}
export function calcularFolha(input: Registro): number {
  return (
    [
      'salario_liquido',
      'adicional_filhos',
      'vale_almoco',
      'vale_transporte',
      'hora_extra',
      'feriados',
      'complemento_salarial',
    ].reduce((n, k) => n + cents(input[k] || 0), 0) -
    cents(input.vale_descontado || 0) -
    cents(input.plano_saude_descontado || 0)
  )
}
export function gerarParcelasVale(
  valorCentavos: number,
  parcelas: number,
  competenciaInicial: string,
) {
  month(competenciaInicial)
  if (
    !Number.isSafeInteger(valorCentavos) ||
    !Number.isInteger(parcelas) ||
    parcelas < 1 ||
    parcelas > 120 ||
    valorCentavos < parcelas
  )
    throw new DomainError('Parcelas inválidas.')
  return Array.from({ length: parcelas }, (_, i) => {
    const d = new Date(`${competenciaInicial}-01T12:00:00Z`)
    d.setUTCMonth(d.getUTCMonth() + i)
    return {
      competencia: d.toISOString().slice(0, 7),
      valorCentavos:
        Math.floor(valorCentavos / parcelas) +
        (i < valorCentavos % parcelas ? 1 : 0),
    }
  })
}
export async function salvarRegistro(
  db: Sql,
  ctx: ContextoEmpresa,
  table: Table,
  input: Registro,
  key?: string,
): Promise<Registro> {
  if (
    ['cancelado', 'deletado_em', 'pagamento_informado', 'valor_centavos'].some(
      (k) => Object.prototype.hasOwnProperty.call(input, k),
    )
  )
    throw new DomainError(
      'Campo de controle não pode ser alterado por este formulário.',
      400,
      'CAMPO_PROTEGIDO',
    )
  return db.transaction(async (tx) => {
    const old = key ? await find(tx, ctx, table, key, true) : null
    const merged = {
      ...(old?.payload || {}),
      ...(old ? present(old) : {}),
      ...input,
    }
    let record: Registro = { payload: merged }
    if (['pedidos', 'lancamentos_venda', 'custos'].includes(table)) {
      const tipo = table === 'custos' ? 'custos' : 'vendas'
      record.data =
        old && !input.data
          ? present(old).data
          : validDate(input.data || today())
      record.valor_centavos =
        input.valorCentavos != null
          ? Number(input.valorCentavos)
          : input.valor != null && input.valor !== ''
            ? cents(input.valor)
            : old
              ? old.valor_centavos
              : cents(merged.valor || 0)
      const changed =
        !old ||
        String(record.data) !== String(present(old).data) ||
        Number(record.valor_centavos) !== Number(old.valor_centavos)
      if (changed) {
        if (old?.data)
          await financialGuard(tx, ctx, tipo, String(present(old).data))
        if (record.data) await financialGuard(tx, ctx, tipo, record.data)
      }
      if (
        record.valor_centavos != null &&
        (!Number.isSafeInteger(Number(record.valor_centavos)) ||
          Number(record.valor_centavos) < 0)
      )
        throw new DomainError('Valor inválido.')
    }
    if (table === 'pedidos') {
      record = {
        ...record,
        nome_cliente: required(
          input.nomeCliente ||
            input.cliente ||
            merged.nomeCliente ||
            merged.nome_cliente,
          'cliente',
        ),
        endereco: merged.endereco || null,
        horario_entrega:
          merged.horarioEntrega || merged.horario_entrega || null,
        data_entrega: merged.dataEntrega
          ? validDate(merged.dataEntrega)
          : merged.data_entrega || null,
      }
      if (
        record.horario_entrega &&
        !/^([01]\d|2[0-3]):[0-5]\d$/.test(record.horario_entrega)
      )
        throw new DomainError('Horário inválido.')
      if (old) {
        const paid = (
          await tx.query(
            'SELECT COALESCE(sum(valor_centavos),0) AS n FROM gestao.pagamentos WHERE empresa_id=$1 AND pedido_id=$2 AND estornado_em IS NULL',
            [ctx.empresaId, key],
          )
        ).rows[0].n
        if (Number(paid) > Number(record.valor_centavos))
          throw new DomainError(
            'Valor inferior aos pagamentos recebidos. Estorne primeiro.',
            409,
          )
      }
      const publishDraft =
        old?.status === 'rascunho' &&
        record.nome_cliente !== 'Rascunho' &&
        record.valor_centavos != null
      if (publishDraft) {
        record.status = 'pendente'
        record.payload = { ...record.payload, rascunho: false }
      }
      // First pricing an operational order and completing a draft both create revenue.
      if (
        key &&
        record.valor_centavos != null &&
        (old?.status !== 'rascunho' || publishDraft)
      ) {
        const existing = (
          await tx.query(
            'SELECT * FROM gestao.lancamentos_venda WHERE empresa_id=$1 AND pedido_id=$2',
            [ctx.empresaId, key],
          )
        ).rows[0]
        if (
          !existing ||
          Number(existing.valor_centavos) !== Number(record.valor_centavos) ||
          String(present(existing).data) !== String(record.data)
        ) {
          await financialGuard(tx, ctx, 'vendas', record.data)
          await tx.query(
            'INSERT INTO gestao.lancamentos_venda(id,empresa_id,pedido_id,data,valor_centavos,payload) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(empresa_id,pedido_id) DO UPDATE SET data=excluded.data,valor_centavos=excluded.valor_centavos,payload=excluded.payload',
            [
              id(),
              ctx.empresaId,
              key,
              record.data,
              record.valor_centavos,
              record.payload,
            ],
          )
        }
      }
    }
    if (['clientes', 'produtos', 'funcionarios', 'insumos'].includes(table))
      record.nome = required(merged.nome, 'nome')
    if (table === 'clientes') {
      record.telefone = String(merged.telefone || '').replace(/\D/g, '') || null
      record.cpf = merged.cpf || null
    }
    if (['produtos', 'funcionarios', 'insumos'].includes(table))
      record.ativo =
        merged.ativo !== 0 &&
        merged.ativo !== false &&
        merged.status !== 'inativo'
    if (table === 'produtos') {
      record.preco_centavos = cents(merged.preco_referencia || 0)
      record.categoria = merged.categoria || 'Outros'
    }
    if (table === 'insumos' && !old)
      record.quantidade = Number(merged.quantidadeAtual || 0)
    if (['folha', 'vales', 'diarias', 'retiradas_envelope'].includes(table)) {
      if (!merged.funcionario_id)
        throw new DomainError('Selecione o funcionário.')
      await find(tx, ctx, 'funcionarios', merged.funcionario_id)
      record.funcionario_id = merged.funcionario_id
    }
    if (table === 'folha') {
      record.competencia = month(merged.competencia)
      // Preserva ajustes históricos não discriminados em alterações cadastrais.
      const calculado = calcularFolha(merged)
      record.valor_centavos =
        old?.payload?.origemEntidade === 'folha_pagamento' &&
        calcularFolha(old.payload) === calculado
          ? Number(old.valor_centavos)
          : calculado
      record.status = merged.status || 'PENDENTE'
      if (record.valor_centavos < 0)
        throw new DomainError('Folha não pode ser negativa.')
      if (old) {
        const paid = (await list(tx, ctx, 'retiradas_envelope'))
          .filter((x) => x.folha_id === old.id && !x.payload.cancelado)
          .reduce((n, x) => n + Number(x.valor_centavos), 0)
        if (paid > Number(record.valor_centavos))
          throw new DomainError(
            'A folha não pode ficar abaixo do valor já pago.',
            409,
          )
      }
    }
    if (
      ['vales', 'diarias', 'reservas_envelope', 'retiradas_envelope'].includes(
        table,
      )
    ) {
      record.data = validDate(merged.data || merged.semana_inicio)
      record.valor_centavos = cents(merged.valor_total ?? merged.valor)
      if (record.valor_centavos <= 0)
        throw new DomainError('Valor deve ser positivo.')
    }
    if (table === 'vales') record.parcelas = Number(merged.parcelas || 1)
    if (table === 'retiradas_envelope') {
      record.folha_id = merged.folha_id || null
      record.payload.tipo = merged.tipo || 'salario'
      if (record.payload.tipo === 'salario' && !record.folha_id)
        throw new DomainError(
          'Selecione a folha relacionada ao pagamento salarial.',
        )
      if (record.folha_id) {
        const f = await find(tx, ctx, 'folha', record.folha_id, true)
        if (f.funcionario_id !== record.funcionario_id)
          throw new DomainError('Folha de outro funcionário.')
        const paid = (await list(tx, ctx, 'retiradas_envelope'))
          .filter(
            (x) => x.folha_id === f.id && x.id !== key && !x.payload.cancelado,
          )
          .reduce((n, x) => n + Number(x.valor_centavos), 0)
        if (paid + Number(record.valor_centavos) > Number(f.valor_centavos))
          throw new DomainError('Retirada superior ao saldo da folha.', 409)
      }
    }
    if (table === 'diarias') {
      record.custo_id = merged.custo_id || null
      record.folha_id = merged.folha_id || null
    }
    const result = old
      ? await update(tx, ctx, table, key!, record)
      : await insert(tx, ctx, table, record)
    if (table === 'vales' && !old)
      for (const parcela of gerarParcelasVale(
        Number(record.valor_centavos),
        record.parcelas,
        record.data.slice(0, 7),
      ))
        await insert(tx, ctx, 'parcelas_vale', {
          vale_id: result.id,
          competencia: parcela.competencia,
          valor_centavos: parcela.valorCentavos,
        })
    await event(
      tx,
      ctx,
      `${table}_${old ? 'editado' : 'cadastrado'}`,
      result.id,
    )
    return present(result)
  })
}
export async function removerRegistro(
  db: Sql,
  ctx: ContextoEmpresa,
  table: Table,
  key: string,
): Promise<void> {
  return db.transaction(async (tx) => {
    const row = await find(tx, ctx, table, key, true)
    if (['pedidos', 'lancamentos_venda', 'custos'].includes(table))
      await financialGuard(
        tx,
        ctx,
        table === 'custos' ? 'custos' : 'vendas',
        String(present(row).data),
      )
    if (table === 'pedidos') {
      const paid = (
        await tx.query(
          'SELECT 1 FROM gestao.pagamentos WHERE empresa_id=$1 AND pedido_id=$2 AND estornado_em IS NULL',
          [ctx.empresaId, key],
        )
      ).rows.length
      if (paid || row.status === 'em_rota' || row.status === 'entregue')
        throw new DomainError(
          'Estorne pagamentos e revise a entrega antes de cancelar.',
          409,
        )
      await update(tx, ctx, 'pedidos', key, {
        status: 'cancelado',
        deletado_em: new Date().toISOString(),
      })
      await tx.query(
        'UPDATE gestao.lancamentos_venda SET valor_centavos=0 WHERE empresa_id=$1 AND pedido_id=$2',
        [ctx.empresaId, key],
      )
    } else if (['insumos', 'funcionarios', 'produtos'].includes(table))
      await update(tx, ctx, table, key, { ativo: false })
    else if (
      [
        'pagamentos',
        'rotas',
        'paradas',
        'compras',
        'movimentos',
        'eventos',
        'itens_pedido',
        'parcelas_vale',
      ].includes(table)
    )
      throw new DomainError('Esta operação exige um fluxo específico.', 409)
    else {
      // Preserve the original record for audit instead of deleting history.
      await update(tx, ctx, table, key, {
        payload: { ...row.payload, cancelado: true },
      })
    }
    await event(tx, ctx, `${table}_cancelado`, key)
  })
}
async function move(tx: Sql, ctx: ContextoEmpresa, input: Registro) {
  const row = await find(tx, ctx, 'insumos', input.insumoId, true)
  const qty = positive(input.quantidade)
  if (!['entrada', 'saida'].includes(input.tipo))
    throw new DomainError('Tipo de movimento inválido.')
  if (!row.ativo) throw new DomainError('Insumo inativo.')
  if (
    input.origem === 'leitura_codigo_barras' &&
    row.payload.permitirConsumoPorLeitura === false
  )
    throw new DomainError('Consumo por leitura não permitido.')
  const next =
    Math.round(
      (Number(row.quantidade) + (input.tipo === 'entrada' ? qty : -qty)) * 1000,
    ) / 1000
  if (next < 0)
    throw new DomainError('Estoque insuficiente.', 409, 'ESTOQUE_INSUFICIENTE')
  await update(tx, ctx, 'insumos', row.id, { quantidade: next })
  const m = await insert(tx, ctx, 'movimentos', {
    insumo_id: row.id,
    compra_id: input.compraId || null,
    tipo: input.tipo,
    quantidade: qty,
    anterior: row.quantidade,
    posterior: next,
    payload: { ...input, usuarioResponsavel: ctx.usuarioId },
  })
  await event(tx, ctx, 'estoque_movimentado', row.id, { movimentoId: m.id })
  return {
    ...present(m),
    insumo: { ...present(row), quantidadeAtual: next },
    movimentacao: present(m),
  }
}
export const movimentarEstoque = (
  db: Sql,
  ctx: ContextoEmpresa,
  input: Registro,
) => db.transaction((tx) => move(tx, ctx, input))
export async function registrarCompra(
  db: Sql,
  ctx: ContextoEmpresa,
  input: Registro,
) {
  return db.transaction(async (tx) => {
    await financialGuard(tx, ctx, 'custos', validDate(input.data))
    const chave = required(
      input.chave || input.chaveIdempotencia,
      'a chave da compra',
    )
    const existing = (
      await tx.query(
        'SELECT * FROM gestao.compras WHERE empresa_id=$1 AND chave=$2',
        [ctx.empresaId, chave],
      )
    ).rows[0]
    if (existing) return present(existing)
    const valor = input.valorCentavos ?? cents(input.valor)
    if (!Number.isSafeInteger(valor) || valor <= 0)
      throw new DomainError('Valor inválido.')
    const compra = await insert(tx, ctx, 'compras', {
      data: input.data,
      valor_centavos: valor,
      chave,
      payload: input,
    })
    await insert(tx, ctx, 'custos', {
      compra_id: compra.id,
      data: input.data,
      valor_centavos: valor,
      payload: {
        categoria: 'Insumos',
        fornecedor: input.fornecedor,
        descricao: input.descricao || 'Compra de insumos',
      },
    })
    for (const item of input.itens || [])
      await move(tx, ctx, {
        ...item,
        tipo: 'entrada',
        compraId: compra.id,
        motivo: 'Compra',
      })
    return present(compra)
  })
}
export async function gerarRotaEmpresa(
  db: Sql,
  ctx: ContextoEmpresa,
  pedidoIds: string[],
  entregadorNome?: string,
  motivo?: string,
) {
  const result = await db.transaction(async (tx) => {
    await tx.query('SELECT id FROM gestao.empresas WHERE id=$1 FOR UPDATE', [
      ctx.empresaId,
    ])
    if (
      !Array.isArray(pedidoIds) ||
      !pedidoIds.length ||
      new Set(pedidoIds).size !== pedidoIds.length
    )
      throw new DomainError('Selecione pedidos distintos.')
    const old = (
      await tx.query(
        'SELECT * FROM gestao.rotas WHERE empresa_id=$1 AND NOT concluida FOR UPDATE',
        [ctx.empresaId],
      )
    ).rows[0]
    if (old) {
      if (!motivo?.trim())
        throw new DomainError(
          'Existe uma rota ativa. Informe o motivo para substituí-la.',
          409,
          'ROTA_ATIVA',
        )
      await update(tx, ctx, 'rotas', old.id, {
        concluida: true,
        payload: {
          ...old.payload,
          motivoSubstituicao: motivo,
          concluidaEm: new Date().toISOString(),
        },
      })
      await tx.query(
        "UPDATE gestao.pedidos SET status='pendente' WHERE empresa_id=$1 AND id IN (SELECT pedido_id FROM gestao.paradas WHERE rota_id=$2 AND NOT entregue)",
        [ctx.empresaId, old.id],
      )
    }
    const pedidos = []
    for (const key of pedidoIds) {
      const p = await find(tx, ctx, 'pedidos', key, true)
      if (
        !['pendente', 'em_rota'].includes(p.status) ||
        !p.endereco ||
        !p.horario_entrega ||
        !p.data_entrega
      )
        throw new DomainError(
          'Pedido sem dados de entrega ou indisponível para rota.',
        )
      pedidos.push(p)
    }
    pedidos.sort(
      (a, b) =>
        String(a.data_entrega).localeCompare(String(b.data_entrega)) ||
        a.horario_entrega.localeCompare(b.horario_entrega) ||
        a.endereco.localeCompare(b.endereco),
    )
    const route = await insert(tx, ctx, 'rotas', {
      payload: { entregadorNome },
    })
    for (const [i, p] of pedidos.entries()) {
      await insert(tx, ctx, 'paradas', {
        rota_id: route.id,
        pedido_id: p.id,
        ordem: i,
        payload: present(p),
      })
      await update(tx, ctx, 'pedidos', p.id, { status: 'em_rota' })
    }
    await event(tx, ctx, 'rota_gerada', route.id)
    return route.id
  })
  return rotaDetalhe(db, ctx, result)
}
export async function rotaDetalhe(
  db: Sql,
  ctx: ContextoEmpresa,
  key: string,
): Promise<Registro> {
  const r = await find(db, ctx, 'rotas', key)
  const stops = (
    await db.query(
      'SELECT * FROM gestao.paradas WHERE empresa_id=$1 AND rota_id=$2 ORDER BY ordem',
      [ctx.empresaId, key],
    )
  ).rows
  const next = stops.findIndex((x) => !x.entregue)
  return {
    ...present(r),
    criadaEm: r.criada_em,
    indiceAtual: next < 0 ? stops.length : next,
    paradas: stops.map((x) => ({
      ...x.payload,
      ...x,
      pedidoId: x.pedido_id,
      entregue: x.entregue,
    })),
  }
}
export async function iniciarRota(
  db: Sql,
  ctx: ContextoEmpresa,
  key: string,
): Promise<Registro> {
  await db.transaction(async (tx) => {
    const r = await find(tx, ctx, 'rotas', key, true)
    if (r.concluida) throw new DomainError('Rota encerrada.', 409)
    if (!r.payload.iniciadaEm) {
      await update(tx, ctx, 'rotas', key, {
        payload: { ...r.payload, iniciadaEm: new Date().toISOString() },
      })
      await event(tx, ctx, 'rota_iniciada', key)
    }
  })
  return rotaDetalhe(db, ctx, key)
}
export async function concluirParada(
  db: Sql,
  ctx: ContextoEmpresa,
  key: string,
  index: number,
) {
  await db.transaction(async (tx) => {
    const r = await find(tx, ctx, 'rotas', key, true)
    const stops = (
      await tx.query(
        'SELECT * FROM gestao.paradas WHERE empresa_id=$1 AND rota_id=$2 ORDER BY ordem FOR UPDATE',
        [ctx.empresaId, key],
      )
    ).rows
    if (!Number.isInteger(index) || !stops[index])
      throw new DomainError('Parada inválida.')
    if (stops[index].entregue) return
    if (r.concluida) throw new DomainError('Rota encerrada.', 409)
    const current = stops.findIndex((x) => !x.entregue)
    if (index !== current)
      throw new DomainError('Conclua a parada atual primeiro.', 409)
    await update(tx, ctx, 'paradas', stops[index].id, {
      entregue: true,
      payload: {
        ...stops[index].payload,
        concluidaEm: new Date().toISOString(),
      },
    })
    await update(tx, ctx, 'pedidos', stops[index].pedido_id, {
      status: 'entregue',
    })
    if (stops.filter((x) => !x.entregue).length === 1)
      await update(tx, ctx, 'rotas', key, {
        concluida: true,
        payload: { ...r.payload, concluidaEm: new Date().toISOString() },
      })
    await event(tx, ctx, 'entrega_concluida', stops[index].pedido_id, {
      rotaId: key,
    })
  })
  return rotaDetalhe(db, ctx, key)
}
export async function fecharCompetencia(
  db: Sql,
  ctx: ContextoEmpresa,
  tipo: 'vendas' | 'custos',
  competencia: string,
) {
  month(competencia)
  return db.transaction(async (tx) => {
    await financialGuard(tx, ctx, tipo, `${competencia}-01`)
    const table = tipo === 'vendas' ? 'lancamentos_venda' : 'custos'
    const rows = await list(tx, ctx, table)
    const total = rows
      .filter(
        (x) =>
          String(present(x).data).startsWith(competencia) &&
          !x.payload.cancelado,
      )
      .reduce((n, x) => n + Number(x.valor_centavos), 0)
    return (
      await tx.query(
        'INSERT INTO gestao.fechamentos(empresa_id,tipo,competencia,total_centavos) VALUES($1,$2,$3,$4) RETURNING *',
        [ctx.empresaId, tipo, competencia, total],
      )
    ).rows[0]
  })
}
export async function pagarFolha(
  db: Sql,
  ctx: ContextoEmpresa,
  key: string,
  data: string,
) {
  return db.transaction(async (tx) => {
    const f = await find(tx, ctx, 'folha', key, true)
    if (f.status === 'PAGO') return present(f)
    const allWithdrawals = await list(tx, ctx, 'retiradas_envelope')
    const uncertain = allWithdrawals.some(
      (x) =>
        x.funcionario_id === f.funcionario_id &&
        !x.folha_id &&
        !x.payload.cancelado,
    )
    if (uncertain)
      throw new DomainError(
        'Existem retiradas sem vínculo deste funcionário. Associe cada retirada à folha antes de registrar outro pagamento.',
        409,
        'RETIRADAS_SEM_VINCULO',
      )
    const withdrawals = allWithdrawals.filter(
      (x) => x.folha_id === key && !x.payload.cancelado,
    )
    const remaining =
      Number(f.valor_centavos) -
      withdrawals.reduce((n, x) => n + Number(x.valor_centavos), 0)
    if (remaining > 0)
      await insert(tx, ctx, 'retiradas_envelope', {
        funcionario_id: f.funcionario_id,
        folha_id: key,
        data: validDate(data),
        valor_centavos: remaining,
        payload: {
          tipo: 'salario',
          descricao: `Pagamento da folha ${f.competencia}`,
        },
      })
    await update(tx, ctx, 'folha', key, { status: 'PAGO' })
    await event(tx, ctx, 'folha_paga', key)
    return present(f)
  })
}
export async function indicadores(
  db: Sql,
  ctx: ContextoEmpresa,
  de: string,
  ate: string,
) {
  const inPeriod = (r: Registro) => {
    const d = String(present(r).data)
    return d >= de && d <= ate && !r.payload?.cancelado
  }
  const sum = (rows: Registro[]) =>
    rows.reduce((n, r) => n + Number(r.valor_centavos), 0) / 100
  const vendas = (await list(db, ctx, 'lancamentos_venda')).filter(inPeriod)
  const custos = (await list(db, ctx, 'custos')).filter(inPeriod)
  const folha = (await list(db, ctx, 'folha')).filter(
    (x) =>
      x.competencia >= de.slice(0, 7) &&
      x.competencia <= ate.slice(0, 7) &&
      !x.payload.cancelado,
  )
  const vales = (await list(db, ctx, 'vales')).filter(inPeriod)
  const diarias = (await list(db, ctx, 'diarias')).filter(inPeriod)
  const retiradas = (await list(db, ctx, 'retiradas_envelope')).filter(inPeriod)
  const recebimentos = (await list(db, ctx, 'pagamentos')).filter(
    (x) =>
      !x.estornado_em &&
      String(present(x).data) >= de &&
      String(present(x).data) <= ate,
  )
  const totalVendas = sum(vendas),
    totalCustos = sum(custos),
    totalFolha = sum(folha),
    totalVales = sum(vales),
    totalRetiradas = sum(retiradas)
  const totalDiarias = sum(diarias.filter((x) => !x.custo_id && !x.folha_id))
  // Payroll deductions do not erase the advance: recognize the full expense once.
  const adiantamentosDescontados = folha.reduce(
    (n, r) => n + Number(r.payload.vale_descontado || 0),
    0,
  )
  const resultado =
    totalVendas -
    totalCustos -
    totalFolha -
    adiantamentosDescontados -
    totalDiarias
  const desembolsos = totalCustos + totalVales + totalRetiradas + totalDiarias
  const group = (rows: Registro[], key: string) =>
    Object.entries(
      rows.reduce(
        (a, r) => {
          const k = r.payload?.[key] || 'Não informado'
          a[k] = (a[k] || 0) + money(r.valor_centavos)
          return a
        },
        {} as Record<string, number>,
      ),
    ).map(([label, total]) => ({ [key]: label, label, total }))
  const analysis = analisarCustos(custos.map(present))
  const referencias = (await list(db, ctx, 'eventos')).filter(
    (x) => x.tipo === 'referencia_planilha' && x.entidade_id === de.slice(0, 7),
  )
  const weeks: Registro = {}
  for (const row of vendas) {
    const r = present(row),
      week = r.semana || Math.floor((Number(r.data.slice(8, 10)) - 1) / 7) + 1
    weeks[week] ||= { semana: week, total: 0, quantidade: 0 }
    weeks[week].total += r.valor
    weeks[week].quantidade++
  }
  return {
    totalVendas,
    totalCustos,
    totalFolha,
    totalVales,
    totalRetiradas,
    totalDiarias,
    recebimentos: sum(recebimentos),
    desembolsos,
    fluxoLiquido: sum(recebimentos) - desembolsos,
    resultado,
    saldo: resultado,
    saldoLegado: totalVendas - totalCustos - totalFolha - totalVales,
    quantidadeVendas: vendas.length,
    ticketMedio: vendas.length ? totalVendas / vendas.length : 0,
    vendasPorSemana: Object.values(weeks),
    vendasPorFormaPagamento: group(vendas, 'forma_pagamento'),
    custosPorCategoria: group(custos, 'categoria'),
    top5Custos: analysis.insumos.slice(0, 5),
    impostos: analysis.impostos,
    utilidades: analysis.utilidades,
    terceirizados: analysis.terceirizados,
    top10Diarias: analysis.diarias.slice(0, 10),
    referenciaPlanilha:
      de.endsWith('-01') &&
      ate ===
        new Date(Date.UTC(Number(de.slice(0, 4)), Number(de.slice(5, 7)), 0))
          .toISOString()
          .slice(0, 10)
        ? referencias[0]?.payload
        : null,
    pendenciasClassificacao: retiradas.filter((x) => !x.folha_id).length,
    periodo: { de, ate, inicio: de, fim: ate },
  }
}
