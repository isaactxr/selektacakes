import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { getCurrentUser, hashSenha } from '@/lib/auth'
import { getDatabase, type Sql } from './database'
import {
  autorizarGestaoUsuario,
  listarUsuariosGerenciaveis,
} from './user-access'
import { DomainError, assertOrigin } from './access'
import { saveUser, deleteUser } from './auth-repository'
import {
  UsuarioValidationError,
  assertNaoEhAutoAcao,
  assertSenhaValida,
  normalizarLoginUsuario,
  validarPerfilUsuario,
  validarAtivoInicial,
  usuarioSemSenha,
  usuariosSemSenha,
} from '@/lib/usuarios'
import { required, id } from './repository'
import type { Usuario } from '@/types'
export async function handleUsers(request: Request) {
  try {
    assertOrigin(request)
    const user = await getCurrentUser()
    if (!user) throw new DomainError('Faça login para continuar.', 401)
    const db = await getDatabase(),
      url = new URL(request.url)
    const parts = url.pathname
      .split('/')
      .filter(Boolean)
      .map(decodeURIComponent)
    const key = parts[2],
      action = parts[3]
    const company =
      url.searchParams.get('empresa_id') ||
      (await cookies()).get('gestao_empresa')?.value ||
      (
        await db.query(
          'SELECT empresa_id FROM gestao.usuarios_empresas WHERE usuario_id=$1 ORDER BY empresa_id LIMIT 1',
          [user.id],
        )
      ).rows[0]?.empresa_id ||
      ''
    const ctx = await autorizarGestaoUsuario(db, user, company, key)
    if (request.method === 'GET') {
      if (action) throw new DomainError('Método não permitido.', 405)
      if (!key)
        return NextResponse.json(
          usuariosSemSenha(await listarUsuariosGerenciaveis(db, ctx)),
        )
      const target = (
        await db.query('SELECT payload FROM gestao.usuarios WHERE id=$1', [key])
      ).rows[0]?.payload
      if (!target) throw new DomainError('Usuário não encontrado.', 404)
      return NextResponse.json(usuarioSemSenha(target))
    }
    if (
      (!key && request.method !== 'POST') ||
      (action && request.method !== 'PATCH') ||
      (key && !action && !['PUT', 'DELETE'].includes(request.method))
    )
      throw new DomainError('Método não permitido.', 405)
    const body = await request.json().catch(() => ({}))
    let senhaHash: string | undefined
    if (!key || action === 'senha') {
      const senha = required(body.senha, 'senha')
      assertSenhaValida(senha)
      senhaHash = await hashSenha(senha)
    }
    const result = await db.transaction(async (tx) => {
      // Serialize membership and user changes, then recheck scope inside the write transaction.
      await tx.query("SELECT id FROM gestao.empresas WHERE id='1' FOR UPDATE")
      await autorizarGestaoUsuario(tx, user, company, key)
      const nested: Sql = {
        query: (s, v) => tx.query(s, v),
        transaction: (fn) => fn(nested),
      }
      const now = new Date().toISOString()
      if (!key) {
        const target: Usuario = {
          id: id(),
          nome: required(body.nome, 'nome'),
          usuario: normalizarLoginUsuario(required(body.usuario, 'usuário')),
          senhaHash: senhaHash!,
          perfil: validarPerfilUsuario(body.perfil),
          ativo: validarAtivoInicial(
            body.ativo,
            Object.prototype.hasOwnProperty.call(body, 'ativo'),
          ),
          criadoEm: now,
          atualizadoEm: now,
        }
        await saveUser(nested, target)
        await tx.query(
          'INSERT INTO gestao.usuarios_empresas(usuario_id,empresa_id) VALUES($1,$2)',
          [target.id, ctx.empresaId],
        )
        return usuarioSemSenha(target)
      }
      const old = (
        await tx.query(
          'SELECT payload FROM gestao.usuarios WHERE id=$1 FOR UPDATE',
          [key],
        )
      ).rows[0]?.payload as Usuario | undefined
      if (!old) throw new DomainError('Usuário não encontrado.', 404)
      if (request.method === 'DELETE') {
        assertNaoEhAutoAcao(key, user.id, 'excluir')
        await deleteUser(nested, key)
        return { ok: true }
      }
      let target = { ...old, atualizadoEm: now }
      if (action === 'senha') target.senhaHash = senhaHash!
      else if (action === 'status') {
        if (typeof body.ativo !== 'boolean')
          throw new DomainError('Informe o status do usuário.')
        if (!body.ativo) assertNaoEhAutoAcao(key, user.id, 'desativar')
        target.ativo = body.ativo
      } else if (action) throw new DomainError('Rota não encontrada.', 404)
      else
        target = {
          ...target,
          nome: required(body.nome, 'nome'),
          usuario: normalizarLoginUsuario(required(body.usuario, 'usuário')),
          perfil: validarPerfilUsuario(body.perfil),
        }
      await saveUser(nested, target)
      if (action === 'senha' || !target.ativo)
        await tx.query('DELETE FROM gestao.sessoes WHERE usuario_id=$1', [key])
      return usuarioSemSenha(target)
    })
    return NextResponse.json(result, { status: !key ? 201 : 200 })
  } catch (e) {
    if (e instanceof DomainError || e instanceof UsuarioValidationError)
      return NextResponse.json(
        { erro: e.message, error: e.message },
        { status: e.status },
      )
    return NextResponse.json(
      {
        erro: 'Não foi possível concluir a operação.',
        error: 'Não foi possível concluir a operação.',
      },
      { status: 500 },
    )
  }
}
