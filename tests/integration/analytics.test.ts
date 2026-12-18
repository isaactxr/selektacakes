import { test } from 'node:test'
import assert from 'node:assert/strict'
import { analisarCustos, responderConsulta } from '../../src/lib/gestao/analytics'
test('cost categories keep taxes and utilities out of ingredient rankings', () => {
  const c = [
    { fornecedor: 'Fornecedor Farinha', categoria: 'Insumos', valor: 100 },
    { fornecedor: 'SIMPLES PARCELA', valor: 40 },
    { fornecedor: 'Cagece', valor: 20 },
  ]
  const a = analisarCustos(c)
  assert.equal(a.insumos.length, 1)
  assert.equal(a.insumos[0].total, 100)
  assert.equal(a.impostos.find((x) => x.label === 'SIMPLES PARCELA')?.total, 40)
  assert.equal(a.utilidades.find((x) => x.label === 'Cagece')?.total, 20)
})
test('assistant filters requested supplier instead of answering unrelated overall totals', () => {
  const r = responderConsulta(
    'Quanto gastei com farinha?',
    [
      { fornecedor: 'Farinha', valor: 100 },
      { fornecedor: 'Chocolate', valor: 50 },
    ],
    [],
    {
      totalVendas: 0,
      totalCustos: 150,
      totalFolha: 0,
      totalVales: 0,
      resultado: -150,
    },
  )
  assert.match(r.resposta, /100,00/)
  assert.equal(r.detalhes.length, 1)
})
