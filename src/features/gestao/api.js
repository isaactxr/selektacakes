'use client'
let empresaAtual = '1'
const previas = new Map()
export function setEmpresaAtual(id) {
  empresaAtual = String(id)
}
export async function gestaoFetch(path, options = {}) {
  const company = empresaAtual
  const url = new URL(`/api/gestao${path}`, window.location.origin)
  url.searchParams.set('empresa_id', company)
  const res = await fetch(url, {
    ...options,
    headers: {
      ...(!(options.body instanceof FormData)
        ? { 'Content-Type': 'application/json' }
        : {}),
      ...options.headers,
    },
  })
  if (res.ok && options.body instanceof FormData) {
    const preview = await res.clone().json()
    if (preview.previaId)
      previas.set(
        `${company}:${path.split('/')[1]}:${path.includes('banco-horas') ? 'horas' : 'normal'}`,
        preview.previaId,
      )
  }
  return res
}
async function request(path, options = {}) {
  const res = await gestaoFetch(path, options)
  const result = res.status === 204 ? null : await res.json()
  if (!res.ok) throw new Error(result?.error || 'Não foi possível concluir.')
  return result
}
export const api = {
  get: (path) => request(path),
  post: async (path, data) => {
    if (path.includes('/aplicar-'))
      data = {
        ...data,
        previaId: previas.get(
          `${empresaAtual}:${path.split('/')[1]}:${path.includes('banco-horas') ? 'horas' : 'normal'}`,
        ),
      }
    const result = await request(path, {
      method: 'POST',
      body: JSON.stringify(data),
    })
    if (result?.previaId)
      previas.set(
        `${empresaAtual}:${path.split('/')[1]}:${path.includes('banco-horas') ? 'horas' : 'normal'}`,
        result.previaId,
      )
    return result
  },
  put: (path, data) =>
    request(path, { method: 'PUT', body: JSON.stringify(data) }),
  del: (path) => request(path, { method: 'DELETE' }),
}
