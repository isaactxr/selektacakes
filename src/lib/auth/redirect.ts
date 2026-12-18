const DEFAULT_POST_LOGIN_PATH = '/sistema'
const ALLOWED_POST_LOGIN_PREFIXES = ['/sistema', '/admin', '/rota']

function isAllowedInternalPath(path: string): boolean {
  if (!path.startsWith('/') || path.startsWith('//') || path.startsWith('/\\')) return false
  return ALLOWED_POST_LOGIN_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`) || path.startsWith(`${prefix}?`) || path.startsWith(`${prefix}#`))
}

export function getSafePostLoginPath(value: string | null): string {
  if (!value || !value.startsWith('/')) return DEFAULT_POST_LOGIN_PATH

  try {
    const decoded = decodeURIComponent(value)
    if (decoded.startsWith('//') || decoded.startsWith('/\\')) return DEFAULT_POST_LOGIN_PATH

    const base = 'https://selekta-cakes.internal'
    const target = new URL(value, base)
    if (target.origin !== base) return DEFAULT_POST_LOGIN_PATH

    const path = `${target.pathname}${target.search}${target.hash}`
    return isAllowedInternalPath(path) ? path : DEFAULT_POST_LOGIN_PATH
  } catch {
    return DEFAULT_POST_LOGIN_PATH
  }
}
