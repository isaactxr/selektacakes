import { getSafePostLoginPath } from '../src/lib/auth/redirect'

const cases: Array<[string | null, string]> = [
  ['/sistema', '/sistema'],
  ['/admin?aba=pedidos', '/admin?aba=pedidos'],
  ['/rota#atual', '/rota#atual'],
  ['/admin/estoque', '/admin/estoque'],
  ['//example.com', '/sistema'],
  ['/%2F%2Fexample.com', '/sistema'],
  ['/\\example.com', '/sistema'],
  ['/..//example.com', '/sistema'],
  ['/foo/..//example.com', '/sistema'],
  ['/%2E%2E//example.com', '/sistema'],
  ['/foo/%2E%2E//example.com', '/sistema'],
  ['https://example.com', '/sistema'],
  ['/outro', '/sistema'],
  ['admin', '/sistema'],
]

for (const [input, expected] of cases) {
  const actual = getSafePostLoginPath(input)
  if (actual !== expected) {
    throw new Error(`Redirect ${JSON.stringify(input)}: expected ${expected}, got ${actual}`)
  }
}

console.log('Login redirect checks passed.')
