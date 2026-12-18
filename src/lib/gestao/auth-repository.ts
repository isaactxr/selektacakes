import type { Sql } from './database'
import type { Usuario } from '@/types'
import { UsuarioValidationError } from '@/lib/usuarios'
export async function saveUser(db: Sql, user: Usuario) {
  await db.transaction(async (tx) => {
    await tx.query("SELECT id FROM gestao.empresas WHERE id='1' FOR UPDATE")
    const admins = (
      await tx.query(
        "SELECT id FROM gestao.usuarios WHERE ativo AND perfil='admin' AND id<>$1",
        [user.id],
      )
    ).rows
    if ((!user.ativo || user.perfil !== 'admin') && !admins.length)
      throw new UsuarioValidationError(
        'Mantenha pelo menos um administrador ativo.',
      )
    try {
      await tx.query(
        'INSERT INTO gestao.usuarios(id,usuario,ativo,perfil,payload) VALUES($1,$2,$3,$4,$5) ON CONFLICT(id) DO UPDATE SET usuario=excluded.usuario,ativo=excluded.ativo,perfil=excluded.perfil,payload=excluded.payload',
        [
          user.id,
          user.usuario.trim().toLowerCase(),
          user.ativo,
          user.perfil,
          user,
        ],
      )
    } catch (e) {
      if ((e as { code: string }).code === '23505')
        throw new UsuarioValidationError('Já existe um usuário com esse login.')
      throw e
    }
    if (!user.ativo)
      await tx.query('DELETE FROM gestao.sessoes WHERE usuario_id=$1', [
        user.id,
      ])
  })
}
export async function deleteUser(db: Sql, key: string) {
  await db.transaction(async (tx) => {
    await tx.query("SELECT id FROM gestao.empresas WHERE id='1' FOR UPDATE")
    const others = (
      await tx.query(
        "SELECT id FROM gestao.usuarios WHERE ativo AND perfil='admin' AND id<>$1",
        [key],
      )
    ).rows
    if (!others.length)
      throw new UsuarioValidationError(
        'Mantenha pelo menos um administrador ativo.',
      )
    await tx.query('DELETE FROM gestao.sessoes WHERE usuario_id=$1', [key])
    await tx.query('DELETE FROM gestao.usuarios_empresas WHERE usuario_id=$1', [
      key,
    ])
    await tx.query('DELETE FROM gestao.usuarios WHERE id=$1', [key])
  })
}
