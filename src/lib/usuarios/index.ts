import type { PerfilUsuario, Usuario } from '@/types'

export const SENHA_MINIMA_CARACTERES = 8

export type UsuarioAdministrativo = Omit<Usuario, 'senhaHash'>

export class UsuarioValidationError extends Error {
  status: number

  constructor(message: string, status = 400) {
    super(message)
    this.name = 'UsuarioValidationError'
    this.status = status
  }
}

export function normalizarLoginUsuario(usuario: string): string {
  return usuario.trim().toLowerCase()
}

export function usuarioSemSenha(usuario: Usuario): UsuarioAdministrativo {
  const { senhaHash: _senhaHash, ...publico } = usuario
  return publico
}

export function usuariosSemSenha(usuarios: Usuario[]): UsuarioAdministrativo[] {
  return usuarios.map(usuarioSemSenha)
}

export function validarPerfilUsuario(perfil: unknown): PerfilUsuario {
  if (perfil === 'admin' || perfil === 'entregador') return perfil
  throw new UsuarioValidationError('Perfil de usuario invalido.')
}

export function assertLoginDisponivel(
  usuarios: Usuario[],
  login: string,
  ignorarId?: string
): void {
  const loginNormalizado = normalizarLoginUsuario(login)
  const duplicado = usuarios.some(
    (usuario) => usuario.id !== ignorarId && normalizarLoginUsuario(usuario.usuario) === loginNormalizado
  )

  if (duplicado) {
    throw new UsuarioValidationError('Ja existe um usuario com este login.', 409)
  }
}

export function assertNaoEhAutoAcao(
  usuarioAlvoId: string,
  usuarioAtualId: string,
  acao: 'excluir' | 'desativar'
): void {
  if (usuarioAlvoId !== usuarioAtualId) return

  const verbo = acao === 'excluir' ? 'excluir' : 'desativar'
  throw new UsuarioValidationError(`Nao e permitido ${verbo} o proprio usuario.`, 409)
}

export function assertMantemAdminAtivo(usuariosDepois: Usuario[]): void {
  const temAdminAtivo = usuariosDepois.some((usuario) => usuario.perfil === 'admin' && usuario.ativo)
  if (!temAdminAtivo) {
    throw new UsuarioValidationError('O sistema precisa manter pelo menos um administrador ativo.', 409)
  }
}

export function assertSenhaValida(senha: string): void {
  if (senha.length < SENHA_MINIMA_CARACTERES) {
    throw new UsuarioValidationError('A senha deve ter pelo menos 8 caracteres.')
  }
}

export function validarAtivoInicial(valor: unknown, informado: boolean): boolean {
  if (!informado) return true
  if (typeof valor === 'boolean') return valor
  throw new UsuarioValidationError('Status inicial do usuario invalido.')
}
