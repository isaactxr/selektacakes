import { test } from 'node:test'
import assert from 'node:assert/strict'
import { assertOrigin } from '../../src/lib/gestao/access'
test('same-host writes remain valid when Next normalizes the internal request hostname', () => {
  assert.doesNotThrow(() =>
    assertOrigin(
      new Request('http://localhost:3107/api/gestao/pedidos', {
        method: 'POST',
        headers: {
          host: '127.0.0.1:3107',
          origin: 'http://127.0.0.1:3107',
          'sec-fetch-site': 'same-origin',
        },
      }),
    ),
  )
  assert.throws(() =>
    assertOrigin(
      new Request('http://localhost:3107/api/gestao/pedidos', {
        method: 'POST',
        headers: {
          host: '127.0.0.1:3107',
          origin: 'https://untrusted.example',
        },
      }),
    ),
  )
})
