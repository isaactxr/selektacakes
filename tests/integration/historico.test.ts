import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { embedded } from '../../src/lib/gestao/database'
import { migrarSnapshot } from '../../scripts/migracao/migrar'
import {
  calcularFolha,
  indicadores,
  pagarFolha,
} from '../../src/lib/gestao/service'
import {
  agruparCustos,
  contasMensais,
  rankingProdutos,
  resumoVales,
  tipoCliente,
} from '../../src/lib/gestao/historico'
import { autorizarEmpresa } from '../../src/lib/gestao/access'

test('Descontos, saldo não programado e recorrência de contas', () => {
  assert.equal(
    calcularFolha({
      salario_liquido: 1000,
      vale_descontado: 30,
      plano_saude_descontado: 25.12,
    }),
    94488,
  )
  const [v] = resumoVales(
    [{ id: 1, valor_total: 110, parcelas: 2 }],
    [{ vale_id: 1, status: 'PAGO', valor: 100 }],
  )
  assert.equal(v.sem_programacao, 10)
  assert.equal(v.quitado, false)
  const custos = ['2026-06-05', '2026-10-03'].map((data) => ({
    data,
    fornecedor: 'Energia',
    valor: 25,
  }))
  assert.equal(contasMensais(custos, '2026-12').pendentes, 1)
  assert.equal(contasMensais(custos, '2027-01').pendentes, 0)
  assert.equal(
    agruparCustos([{ descricao: 'Táxi', valor: 4.05 }]).transporteDetalhes[0]
      .total,
    4.05,
  )
})
test('Grupo empresarial e docinhos sem duplicar pedidos', () => {
  assert.equal(
    tipoCliente({ nome: 'Formma / Viana Peixoto' }).grupo_empresarial,
    null,
  )
  const [grupo] = rankingProdutos(
    ['Normal', 'Gourmet'].map((nome) => ({
      nome,
      categoria: 'Docinhos',
      quantidade: 10,
      venda_id: 1,
    })),
    10,
  )
  assert.equal(grupo.quantidade, 20)
  assert.equal(grupo.pedidos, 1)
})
test('Histórico isolado por empresa preserva parcelas, documentos e folha paga sem nova retirada', async () => {
  const pg = new PGlite()
  try {
    await pg.exec(readFileSync('supabase/schema.sql', 'utf8'))
    const db = embedded(pg)
    const ctx = { empresaId: '1', usuarioId: 'u', perfil: 'admin' as const }
    const snapshot = {
      gestao: {
        funcionarios: [{ id: 1, nome: 'Teste' }],
        folha_pagamento: [
          {
            id: 1,
            funcionario_id: 1,
            competencia: '2026-11',
            status: 'PAGO',
            total_a_receber: 120,
          },
        ],
        vales: [
          {
            id: 1,
            funcionario_id: 1,
            data: '2026-11-01',
            valor_total: 25,
            parcelas: 1,
          },
        ],
        vale_parcelas: [
          {
            id: 5,
            vale_id: 1,
            competencia: '2026-11',
            valor: 25,
            status: 'PAGO',
          },
        ],
        crm_pedidos_documento: [{ id: 2, cliente_id: 4, valor: 45 }],
        resumo_mensal_planilha: [
          { id: 3, competencia: '2026-11', venda_bruta: 15 },
        ],
      },
    }
    await migrarSnapshot(db, snapshot)
    assert.equal((await migrarSnapshot(db, snapshot)).importados, 0)
    assert.equal(
      (await db.query('SELECT payload FROM gestao.parcelas_vale')).rows[0]
        .payload.status,
      'PAGO',
    )
    await pagarFolha(db, ctx, 'gestao:folha_pagamento:1', '2026-11-10')
    assert.equal(
      (await db.query('SELECT id FROM gestao.retiradas_envelope')).rows.length,
      0,
    )
    const resumo = await indicadores(db, ctx, '2026-11-01', '2026-11-30')
    assert.equal(resumo.totalVendas, 0)
    assert.equal(resumo.referenciaPlanilha.venda_bruta, 15)
    assert.equal(
      (await indicadores(db, ctx, '2026-11-01', '2026-11-20'))
        .referenciaPlanilha,
      null,
    )
    await assert.rejects(
      autorizarEmpresa(db, { id: 'u', perfil: 'admin' }, '2', ['admin']),
      /acesso/,
    )
  } finally {
    await pg.close()
  }
})
