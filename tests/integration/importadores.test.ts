import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { parseCsv } = require('../../src/lib/importacao/extratos.cjs')
import { parseTextoFolha } from '../../src/lib/importacao/folha'
import { gerarParcelasVale } from '../../src/lib/gestao/service'
test('CSV parser respects quoted descriptions and Brazilian amounts', () => {
  const rows = parseCsv(
    'data;descricao;valor;tipo\n07/11/2026;"Pix; cliente";1.234,56;credito\n07/11/2026;Compra;-20,00;debito',
  )
  assert.equal(rows[0].valor, 1234.56)
  assert.equal(rows[0].descricao, 'Pix; cliente')
  assert.equal(rows[1].direcao, 'enviado')
})
test('payroll matching does not silently choose between ambiguous employees', () => {
  const out = parseTextoFolha(
    'Ana 100:00',
    [
      { id: 'a', nome: 'Ana Silva', salario_base: 2200 },
      { id: 'b', nome: 'Ana Souza', salario_base: 2200 },
    ],
    'horas',
  )
  assert.equal(out.itens[0].funcionario_id, null)
  assert.equal(out.itens[0].candidatos.length, 2)
  assert.deepEqual(
    gerarParcelasVale(10000, 3, '2026-11').map((x) => x.valorCentavos),
    [3334, 3333, 3333],
  )
})
test('colored Excel list parser keeps customer and amount', () => {
  const {
    parsePlanilhaListaComCores,
  } = require('../../src/lib/importacao/listas.cjs')
  const out = parsePlanilhaListaComCores({
    '!ref': 'A1:B2',
    A1: { v: 'Cliente Exemplo', t: 's' },
    A2: { v: 'Bolo', t: 's' },
    B2: { v: 150, t: 'n', s: { font: { color: { rgb: 'FFFF0000' } } } },
  })
  assert.equal(out.length, 1)
  assert.equal(out[0].valor, 150)
})
