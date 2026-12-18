import crypto from 'crypto'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { NextResponse } from 'next/server'
import type { PerfilUsuario, SessaoUsuario, Usuario, UsuarioPublico } from '@/types'
import {
  buscarUsuarioPorUsuario,
  criarSessaoPersistida,
  lerSessoes,
  lerUsuarios,
  removerSessaoPorTokenHash,
  removerSessoesExpiradas,
} from '@/lib/db'
export { SESSION_COOKIE_NAME } from './session'
import { SESSION_COOKIE_NAME } from './session'

const SESSION_DAYS = 7
const SCRYPT_KEYLEN = 64

function usuarioPublico(usuario: Usuario): UsuarioPublico {
  return {
    id: usuario.id,
    nome: usuario.nome,
    usuario: usuario.usuario,
    perfil: usuario.perfil,
  }
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex')
}

export function gerarTokenSessao(): string {
  return crypto.randomBytes(32).toString('base64url')
}

export async function hashSenha(senha: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(senha, salt, SCRYPT_KEYLEN, (error, key) => {
      if (error) reject(error)
      else resolve(key as Buffer)
    })
  })
  return `scrypt:${salt}:${derived.toString('hex')}`
}

export async function verificarSenha(senha: string, senhaHash: string): Promise<boolean> {
  const [algoritmo, salt, hash] = senhaHash.split(':')
  if (algoritmo !== 'scrypt' || !salt || !hash) return false

  const esperado = Buffer.from(hash, 'hex')
  if (esperado.length !== SCRYPT_KEYLEN) return false

  const derived = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(senha, salt, SCRYPT_KEYLEN, (error, key) => {
      if (error) reject(error)
      else resolve(key as Buffer)
    })
  })

  return crypto.timingSafeEqual(esperado, derived)
}

export async function autenticarUsuario(usuario: string, senha: string): Promise<UsuarioPublico | null> {
  const encontrado = await buscarUsuarioPorUsuario(usuario)
  if (!encontrado || !encontrado.ativo) return null

  const senhaOk = await verificarSenha(senha, encontrado.senhaHash)
  if (!senhaOk) return null

  return usuarioPublico(encontrado)
}

export async function criarSessao(usuarioId: string): Promise<string> {
  await removerSessoesExpiradas()

  const agora = new Date()
  const expira = new Date(agora)
  expira.setDate(expira.getDate() + SESSION_DAYS)

  const token = gerarTokenSessao()
  const sessao: SessaoUsuario = {
    id: crypto.randomUUID(),
    usuarioId,
    tokenHash: hashToken(token),
    criadoEm: agora.toISOString(),
    expiraEm: expira.toISOString(),
  }

  await criarSessaoPersistida(sessao)
  return token
}

export async function encerrarSessaoPorToken(token: string): Promise<void> {
  const tokenHash = hashToken(token)
  await removerSessaoPorTokenHash(tokenHash)
}

export async function obterUsuarioPorToken(token?: string): Promise<UsuarioPublico | null> {
  if (!token) return null

  await removerSessoesExpiradas()
  const tokenHash = hashToken(token)
  const sessoes = await lerSessoes()
  const sessao = sessoes.find((item) => item.tokenHash === tokenHash)
  if (!sessao || sessao.expiraEm <= new Date().toISOString()) return null

  const usuarios = await lerUsuarios()
  const usuario = usuarios.find((item) => item.id === sessao.usuarioId && item.ativo)
  return usuario ? usuarioPublico(usuario) : null
}

function perfilPermitido(usuario: UsuarioPublico, perfis?: PerfilUsuario[]): boolean {
  if (!perfis || perfis.length === 0) return true
  return perfis.includes(usuario.perfil)
}

export function getSessionCookieOptions(expiraEm?: Date) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiraEm,
  }
}

export async function getCurrentUser(): Promise<UsuarioPublico | null> {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value
  return obterUsuarioPorToken(token)
}

export async function requirePageUser(perfis?: PerfilUsuario[]): Promise<UsuarioPublico> {
  const usuario = await getCurrentUser()
  if (!usuario) redirect('/login')
  if (!perfilPermitido(usuario, perfis)) redirect('/sistema')
  return usuario
}

export async function requireApiUser(perfis?: PerfilUsuario[]): Promise<UsuarioPublico | NextResponse> {
  const usuario = await getCurrentUser()
  if (!usuario) {
    return NextResponse.json({ erro: 'Nao autenticado.' }, { status: 401 })
  }
  if (!perfilPermitido(usuario, perfis)) {
    return NextResponse.json({ erro: 'Acesso nao permitido.' }, { status: 403 })
  }
  return usuario
}

