import type { ContextoEmpresa, Empresa } from '@/types/domain'
import type { Sql } from './database'
import { autorizarEmpresa, DomainError } from './access'
import { event, id, required } from './repository'

export async function criarEmpresa(
  db: Sql,
  user: { id: string; perfil: 'admin' | 'entregador' } | null,
  empresaAtual: string,
  body: { nome?: unknown },
): Promise<Empresa> {
  await autorizarEmpresa(db, user, empresaAtual, ['admin'])
  const nome = required(body?.nome, 'o nome da empresa')
  if (nome.length > 120) throw new DomainError('O nome deve ter até 120 caracteres.')
  const slug = nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  if (!slug) throw new DomainError('O nome deve conter letras ou números.')
  try {
    return await db.transaction(async tx => {
      // Mesmo bloqueio usado nas alterações de usuários e associações.
      await tx.query("SELECT id FROM gestao.empresas WHERE id='1' FOR UPDATE")
      const ctx = await autorizarEmpresa(tx, user, empresaAtual, ['admin'])
      const empresa: Empresa = { id: id(), nome, slug }
      await tx.query('INSERT INTO gestao.empresas(id,nome,slug) VALUES($1,$2,$3)', [empresa.id, nome, slug])
      await tx.query('INSERT INTO gestao.usuarios_empresas(usuario_id,empresa_id) VALUES($1,$2)', [ctx.usuarioId, empresa.id])
      await event(tx, { ...ctx, empresaId: empresa.id }, 'empresa_criada', empresa.id, { nome, slug })
      return empresa
    })
  } catch (error) {
    if ((error as { code?: string }).code === '23505')
      throw new DomainError('Já existe uma empresa com esse identificador. Use um nome diferente.', 409, 'DUPLICADO')
    throw error
  }
}

export async function listarUsuariosParaAcesso(db: Sql, ctx: ContextoEmpresa) {
  await autorizarEmpresa(db, { id: ctx.usuarioId, perfil: ctx.perfil }, ctx.empresaId, ['admin'])
  // Só contas com algum vínculo compartilhado e sem empresas fora do escopo do administrador.
  return (await db.query(
    `SELECT u.id,u.usuario,u.perfil,u.ativo,u.payload->>'nome' AS nome
     FROM gestao.usuarios u
     WHERE EXISTS(SELECT 1 FROM gestao.usuarios_empresas e
       JOIN gestao.usuarios_empresas a ON a.empresa_id=e.empresa_id AND a.usuario_id=$1
       WHERE e.usuario_id=u.id)
     AND NOT EXISTS(SELECT 1 FROM gestao.usuarios_empresas e WHERE e.usuario_id=u.id
       AND NOT EXISTS(SELECT 1 FROM gestao.usuarios_empresas a WHERE a.usuario_id=$1 AND a.empresa_id=e.empresa_id))
     ORDER BY u.usuario`, [ctx.usuarioId],
  )).rows
}
