import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { embedded } from '../../src/lib/gestao/database'
import { migrarSnapshot } from '../../scripts/migracao/migrar'

test('migration preserves aggregates and operational orders without inventing receipt and is repeatable', async () => {
  const pg = new PGlite()
  await pg.exec(readFileSync('supabase/schema.sql', 'utf8') + ";INSERT INTO gestao.empresas VALUES ('2','Empresa teste 2','teste-2'),('3','Empresa teste 3','teste-3') ON CONFLICT DO NOTHING;")
  const db = embedded(pg)
  const snapshot = {
    gestao: {
      clientes: [{ id: 1, empresa_id: 1, nome: 'Cliente', telefone: null }],
      vendas: [
        {
          id: 1,
          empresa_id: 1,
          data: '2026-10-01',
          valor: 500,
          descricao: 'Total diário',
        },
        {
          id: 2,
          empresa_id: 1,
          cliente_id: 1,
          data: '2026-10-02',
          valor: 100,
          numero_pedido: 2,
        },
      ],
      funcionarios: [],
      produtos: [],
      caixa_semanal: [
        {
          id: 1,
          empresa_id: 1,
          semana_inicio: '2026-10-01',
          valor: -50,
          responsavel: 'Ajuste',
        },
      ],
    },
    selekta: {
      pedidos: [
        {
          id: 'op1',
          nomeCliente: 'Cliente',
          endereco: 'Rua A',
          horarioEntrega: '10:00',
          status: 'pendente',
          numeroPedido: '2',
          criadoEm: '2026-10-02T12:00:00Z',
        },
      ],
    },
  }
  try {
    const first = await migrarSnapshot(db, snapshot)
    assert.equal(first.importados, 6)
    const again = await migrarSnapshot(db, snapshot)
    assert.equal(again.importados, 0)
    const orders = (await db.query('SELECT * FROM gestao.pedidos')).rows
    assert.equal(orders.length, 2)
    assert.equal(
      orders.find((x) => x.id === 'selekta:pedidos:op1')?.valor_centavos,
      null,
    )
    assert.equal(
      (await db.query('SELECT * FROM gestao.pagamentos')).rows.length,
      0,
    )
    assert.equal(
      Number(
        (
          await db.query(
            'SELECT sum(valor_centavos) as total FROM gestao.lancamentos_venda',
          )
        ).rows[0].total,
      ),
      60000,
    )
  } finally {
    await pg.close()
  }
})

test('migration advances monthly numbering beyond existing financial references', async () => {
  const pg = new PGlite()
  await pg.exec(readFileSync('supabase/schema.sql', 'utf8') + ";INSERT INTO gestao.empresas VALUES ('2','Empresa teste 2','teste-2'),('3','Empresa teste 3','teste-3') ON CONFLICT DO NOTHING;")
  const db = embedded(pg)
  try {
    await migrarSnapshot(db, {
      gestao: {
        vendas: [
          {
            id: 9,
            empresa_id: 1,
            data: '2026-11-01',
            numero_pedido: 12,
            valor: 50,
          },
        ],
      },
    })
    const { criarPedido } = await import('../../src/lib/gestao/service')
    const p = await criarPedido(
      db,
      { empresaId: '1', usuarioId: 'u', perfil: 'admin' },
      { nomeCliente: 'Novo', data: '2026-11-07', valor: 100 },
    )
    assert.equal(p.numero_pedido, 13)
  } finally {
    await pg.close()
  }
})
