import assert from 'node:assert/strict'
import { before, after, test } from 'node:test'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { embedded, type Sql } from '../../src/lib/gestao/database'
import {
  criarPedido,
  registrarPagamento,
  estornarPagamento,
  gerarRotaEmpresa,
  concluirParada,
  movimentarEstoque,
  registrarCompra,
  fecharCompetencia,
  salvarRegistro,
  indicadores,
} from '../../src/lib/gestao/service'
import { insert, list } from '../../src/lib/gestao/repository'
import type { ContextoEmpresa } from '../../src/types/domain'
const ctx: ContextoEmpresa = { empresaId: '1', usuarioId: 'u', perfil: 'admin' }
let pg: PGlite
let db: Sql
before(async () => {
  pg = new PGlite()
  await pg.exec(readFileSync('supabase/schema.sql', 'utf8') + ";INSERT INTO gestao.empresas VALUES ('2','Empresa teste 2','teste-2'),('3','Empresa teste 3','teste-3') ON CONFLICT DO NOTHING;")
  db = embedded(pg)
})
after(async () => pg.close())
test('orders reserve unique monthly numbers and separate receipt from delivery', async () => {
  const p = await criarPedido(db, ctx, {
    nomeCliente: 'Ana',
    data: '2026-11-07',
    valor: 100,
    endereco: 'Rua A',
    dataEntrega: '2026-11-08',
    horarioEntrega: '10:00',
  })
  const q = await criarPedido(db, ctx, {
    nomeCliente: 'Bia',
    data: '2026-11-07',
    valor: 20,
  })
  assert.equal(p.numero_pedido, 1)
  assert.equal(q.numero_pedido, 2)
  assert.notEqual(p.cliente_id, q.cliente_id)
  const partial = await registrarPagamento(db, ctx, p.id, {
    valor: 40,
    data: '2026-11-07',
    chave: 'first',
    forma: 'Pix',
  })
  assert.equal(partial.status_pagamento, 'parcial')
  await registrarPagamento(db, ctx, p.id, {
    valor: 40,
    data: '2026-11-07',
    chave: 'first',
    forma: 'Pix',
  })
  const paid = await registrarPagamento(db, ctx, p.id, {
    valor: 60,
    data: '2026-11-07',
    chave: 'second',
    forma: 'Pix',
  })
  assert.equal(paid.status_pagamento, 'pago')
  assert.equal(paid.status, 'pendente')
  await assert.rejects(
    registrarPagamento(db, ctx, p.id, {
      valor: 1,
      data: '2026-11-07',
      chave: 'over',
    }),
  )
  const route = await gerarRotaEmpresa(db, ctx, [p.id])
  await concluirParada(db, ctx, route.id, 0)
  await concluirParada(db, ctx, route.id, 0)
  const payments = await list(db, ctx, 'pagamentos')
  assert.equal(payments.length, 2)
  assert.equal(
    (await list(db, ctx, 'pedidos')).find((x) => x.id === p.id)?.status,
    'entregue',
  )
  await assert.rejects(
    registrarPagamento(db, { ...ctx, empresaId: '2' }, p.id, {
      valor: 1,
      data: '2026-11-07',
      chave: 'foreign',
    }),
    { status: 404 },
  )
  await estornarPagamento(db, ctx, payments[0].id, 'Correção')
})
test('stock serializes competing withdrawals and purchases rollback all effects', async () => {
  const stock = await insert(db, ctx, 'insumos', {
    nome: 'Farinha',
    quantidade: 5,
  })
  const result = await Promise.allSettled([
    movimentarEstoque(db, ctx, {
      insumoId: stock.id,
      tipo: 'saida',
      quantidade: 4,
      motivo: 'Produção',
    }),
    movimentarEstoque(db, ctx, {
      insumoId: stock.id,
      tipo: 'saida',
      quantidade: 4,
      motivo: 'Produção',
    }),
  ])
  assert.equal(result.filter((x) => x.status === 'fulfilled').length, 1)
  assert.equal(Number((await list(db, ctx, 'insumos'))[0].quantidade), 1)
  await assert.rejects(
    registrarCompra(db, ctx, {
      data: '2026-11-07',
      valor: 50,
      chave: 'bad',
      itens: [
        { insumoId: stock.id, quantidade: 3 },
        { insumoId: 'absent', quantidade: 2 },
      ],
    }),
  )
  assert.equal((await list(db, ctx, 'custos')).length, 0)
  assert.equal(Number((await list(db, ctx, 'insumos'))[0].quantidade), 1)
  await registrarCompra(db, ctx, {
    data: '2026-11-07',
    valor: 50,
    chave: 'ok',
    itens: [{ insumoId: stock.id, quantidade: 3 }],
  })
  await registrarCompra(db, ctx, {
    data: '2026-11-07',
    valor: 50,
    chave: 'ok',
    itens: [{ insumoId: stock.id, quantidade: 3 }],
  })
  assert.equal((await list(db, ctx, 'custos')).length, 1)
  assert.equal(Number((await list(db, ctx, 'insumos'))[0].quantidade), 4)
})
test('closed months reject new and edited finance without blocking delivery', async () => {
  await criarPedido(db, ctx, {
    nomeCliente: 'C',
    data: '2026-10-01',
    valor: 100,
  })
  const closing = await fecharCompetencia(db, ctx, 'vendas', '2026-10')
  assert.equal(Number(closing.total_centavos), 10000)
  await assert.rejects(
    criarPedido(db, ctx, { nomeCliente: 'D', data: '2026-10-02', valor: 30 }),
    { status: 409 },
  )
  const p = (await list(db, ctx, 'pedidos')).find((x) =>
    new Date(x.data).toISOString().startsWith('2026-10'),
  )!
  await assert.rejects(
    salvarRegistro(db, ctx, 'pedidos', { valor: 150 }, p.id),
    { status: 409 },
  )
})
test('payroll is calculated exactly and envelope reserves do not count as expenses', async () => {
  const f = await salvarRegistro(db, ctx, 'funcionarios', {
    nome: 'Funcionário',
    salario_base: 1000,
  })
  const folha = await salvarRegistro(db, ctx, 'folha', {
    funcionario_id: f.id,
    competencia: '2026-11',
    salario_liquido: 1000,
    vale_almoco: 100,
    vale_descontado: 100,
  })
  assert.equal(Number(folha.valor_centavos), 100000)
  await salvarRegistro(db, ctx, 'reservas_envelope', {
    semana_inicio: '2026-11-01',
    valor: 500,
    responsavel: 'Funcionário',
  })
  await salvarRegistro(db, ctx, 'retiradas_envelope', {
    funcionario_id: f.id,
    folha_id: folha.id,
    data: '2026-11-07',
    valor: 300,
  })
  const summary = await indicadores(db, ctx, '2026-11-01', '2026-11-30')
  assert.equal(summary.totalFolha, 1000)
  assert.equal(summary.totalRetiradas, 300)
  assert.equal(summary.desembolsos, 350)
})

test('delivery-only edits remain allowed after closing and paid orders cannot shrink below receipts', async () => {
  const p = await criarPedido(db, ctx, {
    nomeCliente: 'Entrega fechada',
    data: '2026-09-01',
    valor: 100,
    endereco: 'Antigo',
  })
  await registrarPagamento(db, ctx, p.id, {
    valor: 50,
    data: '2026-11-07',
    chave: 'locked-half',
  })
  await assert.rejects(
    salvarRegistro(db, ctx, 'pedidos', { valor: 20 }, p.id),
    { status: 409 },
  )
  await fecharCompetencia(db, ctx, 'vendas', '2026-09')
  const edited = await salvarRegistro(
    db,
    ctx,
    'pedidos',
    { endereco: 'Novo endereço' },
    p.id,
  )
  assert.equal(edited.endereco, 'Novo endereço')
  assert.equal(edited.valor, 100)
})
test('salary payment records one linked cash withdrawal and repeating it is idempotent', async () => {
  const employee = await salvarRegistro(db, ctx, 'funcionarios', {
    nome: 'Pagamento único',
  })
  const f = await salvarRegistro(db, ctx, 'folha', {
    funcionario_id: employee.id,
    competencia: '2026-08',
    salario_liquido: 100,
  })
  const { pagarFolha } = await import('../../src/lib/gestao/service')
  await pagarFolha(db, ctx, f.id, '2026-08-07')
  await pagarFolha(db, ctx, f.id, '2026-08-07')
  const withdrawals = (await list(db, ctx, 'retiradas_envelope')).filter(
    (x) => x.folha_id === f.id,
  )
  assert.equal(withdrawals.length, 1)
  assert.equal(Number(withdrawals[0].valor_centavos), 10000)
})
test('order items preserve the catalog price and reject products from another company', async () => {
  const prod = await salvarRegistro(db, ctx, 'produtos', {
    nome: 'Cupcake',
    categoria: 'Mimos',
    preco_referencia: 14,
  })
  const p = await criarPedido(db, ctx, {
    nomeCliente: 'Itens',
    data: '2026-11-07',
    valor: 42,
    itens: [{ produtoId: prod.id, quantidade: 3 }],
  })
  const item = (await list(db, ctx, 'itens_pedido')).find(
    (x) => x.pedido_id === p.id,
  )!
  assert.equal(Number(item.preco_centavos), 1400)
  assert.equal(Number(item.quantidade), 3)
  await salvarRegistro(db, ctx, 'produtos', { preco_referencia: 99, ativo: 0 }, prod.id)
  const historicalItem = (await list(db, ctx, 'itens_pedido')).find(
    (x) => x.id === item.id,
  )!
  const historicalOrder = (await list(db, ctx, 'pedidos')).find(
    (x) => x.id === p.id,
  )!
  assert.equal(historicalItem.produto_id, prod.id)
  assert.equal(Number(historicalItem.preco_centavos), 1400)
  assert.equal(Number(historicalOrder.valor_centavos), 4200)
  await salvarRegistro(db, ctx, 'clientes', { nome: 'Contato atualizado' }, historicalOrder.cliente_id)
  const orderAfterContactEdit = (await list(db, ctx, 'pedidos')).find(
    (x) => x.id === p.id,
  )!
  assert.equal(orderAfterContactEdit.cliente_id, historicalOrder.cliente_id)
  assert.equal(orderAfterContactEdit.nome_cliente, historicalOrder.nome_cliente)
  assert.equal(Number(orderAfterContactEdit.valor_centavos), 4200)
  await assert.rejects(
    criarPedido(
      db,
      { ...ctx, empresaId: '2' },
      {
        nomeCliente: 'Inválido',
        data: '2026-11-07',
        valor: 42,
        itens: [{ produtoId: prod.id, quantidade: 3 }],
      },
    ),
    { status: 404 },
  )
})
test('stock API presentation keeps decimal quantities numeric and inactivation visible', async () => {
  const { present } = await import('../../src/lib/gestao/service')
  const out = present({
    id: 'i',
    nome: 'Inativo',
    ativo: false,
    quantidade: '1.500',
    payload: { status: 'ativo' },
  })
  assert.equal(out.quantidade.toFixed(3), '1.500')
  assert.equal(out.status, 'inativo')
})
test('pricing an operational order creates its missing unique revenue entry', async () => {
  const p = await criarPedido(db, ctx, {
    nomeCliente: 'Operacional',
    data: '2027-01-03',
  })
  await salvarRegistro(db, ctx, 'pedidos', { valor: 100 }, p.id)
  const sales = (await list(db, ctx, 'lancamentos_venda')).filter(
    (x) => x.pedido_id === p.id,
  )
  assert.equal(sales.length, 1)
  assert.equal(Number(sales[0].valor_centavos), 10000)
})
test('draft with real customer and commercial value becomes a visible commercial order', async () => {
  const p = await criarPedido(db, ctx, {
    nomeCliente: 'Rascunho',
    data: '2027-02-03',
    rascunho: true,
  })
  await salvarRegistro(
    db,
    ctx,
    'pedidos',
    { cliente: 'Cliente real', valor: 120 },
    p.id,
  )
  const order = (await list(db, ctx, 'pedidos')).find((x) => x.id === p.id)!
  assert.equal(order.status, 'pendente')
  assert.equal(
    (await list(db, ctx, 'lancamentos_venda')).filter(
      (x) => x.pedido_id === p.id,
    ).length,
    1,
  )
})
test('closed expenses cannot be cancelled by injecting protected payload flags', async () => {
  const cost = await salvarRegistro(db, ctx, 'custos', {
    data: '2027-03-03',
    valor: 200,
    fornecedor: 'Fornecedor',
  })
  await fecharCompetencia(db, ctx, 'custos', '2027-03')
  await assert.rejects(
    salvarRegistro(db, ctx, 'custos', { cancelado: true }, cost.id),
  )
  const summary = await indicadores(db, ctx, '2027-03-01', '2027-03-31')
  assert.equal(summary.totalCustos, 200)
})
test('salary withdrawals require an explicit payroll link and cannot exceed its balance', async () => {
  const f = await salvarRegistro(db, ctx, 'funcionarios', {
    nome: 'Salário parcial',
  })
  const folha = await salvarRegistro(db, ctx, 'folha', {
    funcionario_id: f.id,
    competencia: '2027-04',
    salario_liquido: 100,
  })
  await assert.rejects(
    salvarRegistro(db, ctx, 'retiradas_envelope', {
      funcionario_id: f.id,
      data: '2027-04-05',
      valor: 40,
      tipo: 'salario',
    }),
  )
  await salvarRegistro(db, ctx, 'retiradas_envelope', {
    funcionario_id: f.id,
    folha_id: folha.id,
    data: '2027-04-05',
    valor: 40,
    tipo: 'salario',
  })
  await assert.rejects(
    salvarRegistro(db, ctx, 'retiradas_envelope', {
      funcionario_id: f.id,
      folha_id: folha.id,
      data: '2027-04-05',
      valor: 80,
      tipo: 'salario',
    }),
  )
  const { pagarFolha } = await import('../../src/lib/gestao/service')
  await pagarFolha(db, ctx, folha.id, '2027-04-05')
  assert.equal(
    (await list(db, ctx, 'retiradas_envelope'))
      .filter((x) => x.folha_id === folha.id)
      .reduce((n, x) => n + Number(x.valor_centavos), 0),
    10000,
  )
})
