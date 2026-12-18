import test from 'node:test'
import assert from 'node:assert/strict'
import { formatDateTime } from '../../src/lib/formatters'

test('timestamps retain their local business day and hour near UTC midnight', () => {
  assert.equal(formatDateTime('2026-11-09T01:00:00Z'), '08/11/2026 às 22:00')
  assert.equal(formatDateTime('2026-11-08T12:30:00Z'), '08/11/2026 às 09:30')
  assert.equal(formatDateTime(null), '—')
})
import { formatDate, formatMonth, pluralize } from '../../src/lib/formatters'

test('business dates retain their calendar day and always use dd/mm/yyyy', () => {
  assert.equal(formatDate('2026-11-01'), '01/11/2026')
  assert.equal(formatDate('2026-11-01T00:00:00Z'), '01/11/2026')
  assert.equal(formatDate('1/11/2026'), '01/11/2026')
  assert.equal(formatDate('01/11', '2026'), '01/11/2026')
  assert.equal(formatDate(null), '—')
  assert.equal(formatDate('invalid'), '—')
})
test('months and quantities use Portuguese presentation', () => {
  assert.equal(formatMonth('2026-11'), 'novembro de 2026')
  assert.equal(formatMonth(''), 'Todo o histórico')
  assert.equal(pluralize(1, 'custo'), '1 custo')
  assert.equal(pluralize(0, 'lançamento'), '0 lançamentos')
  assert.equal(pluralize(2, 'recebimento'), '2 recebimentos')
  assert.equal(pluralize(2, 'diária'), '2 diárias')
})

test('Brazilian contact numbers use a single display format', async () => {
  const { formatPhone } = await import('../../src/lib/formatters')
  assert.equal(formatPhone('85999990001'), '(85) 99999-0001')
  assert.equal(formatPhone('+55 (85) 99999-0001'), '(85) 99999-0001')
  assert.equal(formatPhone('8533334444'), '(85) 3333-4444')
  assert.equal(formatPhone(null), '—')
  assert.equal(formatPhone('123'), '123')
})
test('CPF lists expose only the final two digits, including malformed values', async () => {
  const { maskCpf } = await import('../../src/lib/formatters')
  assert.equal(maskCpf('12345678912'), '***.***.***-12')
  assert.equal(maskCpf('123.456.789-12'), '***.***.***-12')
  assert.equal(maskCpf(null), '—')
  assert.equal(maskCpf('1234'), '***')
})
