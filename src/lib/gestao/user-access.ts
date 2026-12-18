import type { Sql } from './database'
import { autorizarEmpresa, DomainError } from './access'
import type { ContextoEmpresa } from '@/types/domain'
import type { UsuarioPublico, Usuario } from '@/types'
export async function autorizarGestaoUsuario(
  db: Sql,
  user: Pick<UsuarioPublico, 'id' | 'perfil'> | null,
  empresaId: string,
  targetId?: string,
): Promise<ContextoEmpresa> {
  const ctx = await autorizarEmpresa(db, user, empresaId, ['admin'])
  if (targetId) {
    const scopes = (
      await db.query(
        'SELECT empresa_id FROM gestao.usuarios_empresas WHERE usuario_id=$1',
        [targetId],
      )
    ).rows.map((x) => x.empresa_id)
    const allowed = (
      await db.query(
        'SELECT empresa_id FROM gestao.usuarios_empresas WHERE usuario_id=$1',
        [ctx.usuarioId],
      )
    ).rows.map((x) => x.empresa_id)
    if (
      !scopes.includes(ctx.empresaId) ||
      scopes.some((x) => !allowed.includes(x))
    )
      throw new DomainError('Usuário não encontrado.', 404, 'NAO_ENCONTRADO')
  }
  return ctx
}
export async function listarUsuariosGerenciaveis(
  db: Sql,
  ctx: ContextoEmpresa,
): Promise<Usuario[]> {
  const allowed = (
    await db.query(
      'SELECT empresa_id FROM gestao.usuarios_empresas WHERE usuario_id=$1',
      [ctx.usuarioId],
    )
  ).rows.map((x) => x.empresa_id)
  return (
    await db.query(
      'SELECT u.payload FROM gestao.usuarios u WHERE EXISTS(SELECT 1 FROM gestao.usuarios_empresas e WHERE e.usuario_id=u.id AND e.empresa_id=$1) AND NOT EXISTS(SELECT 1 FROM gestao.usuarios_empresas e WHERE e.usuario_id=u.id AND NOT(e.empresa_id=ANY($2::text[]))) ORDER BY u.usuario',
      [ctx.empresaId, allowed],
    )
  ).rows.map((x) => x.payload)
}
