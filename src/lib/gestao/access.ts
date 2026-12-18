import type { Sql } from './database'
import type { ContextoEmpresa } from '@/types/domain'
export class DomainError extends Error {
  constructor(
    message: string,
    public status = 400,
    public code = 'VALIDACAO',
  ) {
    super(message)
  }
}
export async function autorizarEmpresa(
  db: Sql,
  user: { id: string; perfil: 'admin' | 'entregador' } | null,
  empresaId: string,
  perfis: string[],
): Promise<ContextoEmpresa> {
  if (!user)
    throw new DomainError('Faça login para continuar.', 401, 'NAO_AUTENTICADO')
  if (!perfis.includes(user.perfil))
    throw new DomainError('Acesso não permitido.', 403, 'SEM_PERMISSAO')
  const result = await db.query(
    'SELECT 1 FROM gestao.usuarios_empresas WHERE usuario_id=$1 AND empresa_id=$2',
    [user.id, empresaId],
  )
  if (!result.rows.length)
    throw new DomainError(
      'Você não possui acesso a esta empresa.',
      403,
      'EMPRESA_NAO_AUTORIZADA',
    )
  return { empresaId, usuarioId: user.id, perfil: user.perfil }
}
export function assertOrigin(request: Request) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return
  const origin = request.headers.get('origin')
  const url = new URL(request.url)
  const expected = `${url.protocol}//${request.headers.get('host') || url.host}`
  if (origin && origin !== expected)
    throw new DomainError('Origem não permitida.', 403, 'ORIGEM_INVALIDA')
  if (request.headers.get('sec-fetch-site') === 'cross-site')
    throw new DomainError('Origem não permitida.', 403, 'ORIGEM_INVALIDA')
}
