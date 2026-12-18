import assert from 'node:assert/strict'
import test from 'node:test'
import type { Usuario } from '@/types'
import {
  SENHA_MINIMA_CARACTERES,
  UsuarioValidationError,
  assertLoginDisponivel,
  assertMantemAdminAtivo,
  assertNaoEhAutoAcao,
  assertSenhaValida,
  normalizarLoginUsuario,
  usuarioSemSenha,
  validarAtivoInicial,
  validarPerfilUsuario,
} from './index'

function usuario(overrides: Partial<Usuario> = {}): Usuario {
  return {
    id: 'usr_1',
    nome: 'Administrador',
    usuario: 'admin',
    senhaHash: 'hash-secreto',
    perfil: 'admin',
    ativo: true,
    criadoEm: '2026-07-23T00:00:00.000Z',
    atualizadoEm: '2026-07-23T00:00:00.000Z',
    ...overrides,
  }
}

test('normaliza login removendo espacos e usando minusculas', () => {
  assert.equal(normalizarLoginUsuario('  Admin.SeLeKtA  '), 'admin.selekta')
})

test('valida perfil aceitando somente admin e entregador', () => {
  assert.equal(validarPerfilUsuario('admin'), 'admin')
  assert.equal(validarPerfilUsuario('entregador'), 'entregador')
  assert.throws(() => validarPerfilUsuario('gerente'), UsuarioValidationError)
})

test('bloqueia login duplicado ignorando maiusculas e espacos', () => {
  const usuarios = [usuario({ id: 'usr_1', usuario: 'admin' })]

  assert.throws(
    () => assertLoginDisponivel(usuarios, ' ADMIN '),
    /Ja existe um usuario com este login/
  )
})

test('permite manter o proprio login ao editar usuario existente', () => {
  const usuarios = [usuario({ id: 'usr_1', usuario: 'admin' })]

  assert.doesNotThrow(() => assertLoginDisponivel(usuarios, 'ADMIN', 'usr_1'))
})

test('bloqueia exclusao ou desativacao do proprio usuario logado', () => {
  assert.throws(
    () => assertNaoEhAutoAcao('usr_1', 'usr_1', 'excluir'),
    /Nao e permitido excluir o proprio usuario/
  )

  assert.throws(
    () => assertNaoEhAutoAcao('usr_1', 'usr_1', 'desativar'),
    /Nao e permitido desativar o proprio usuario/
  )
})

test('bloqueia remocao do ultimo admin ativo', () => {
  const usuariosDepois = [
    usuario({ id: 'usr_1', perfil: 'admin', ativo: false }),
    usuario({ id: 'usr_2', perfil: 'entregador', usuario: 'rota', ativo: true }),
  ]

  assert.throws(() => assertMantemAdminAtivo(usuariosDepois), /pelo menos um administrador ativo/)
})

test('permite remover admin quando outro admin ativo permanece', () => {
  const usuariosDepois = [
    usuario({ id: 'usr_1', perfil: 'admin', ativo: false }),
    usuario({ id: 'usr_2', usuario: 'admin2', perfil: 'admin', ativo: true }),
  ]

  assert.doesNotThrow(() => assertMantemAdminAtivo(usuariosDepois))
})

test('valida senha com minimo de caracteres', () => {
  assert.equal(SENHA_MINIMA_CARACTERES, 8)
  assert.throws(() => assertSenhaValida('1234567'), /pelo menos 8 caracteres/)
  assert.doesNotThrow(() => assertSenhaValida('12345678'))
})

test('valida status inicial aceitando omissao ou booleano', () => {
  assert.equal(validarAtivoInicial(undefined, false), true)
  assert.equal(validarAtivoInicial(false, true), false)
  assert.equal(validarAtivoInicial(true, true), true)
  assert.throws(() => validarAtivoInicial('false', true), /Status inicial do usuario invalido/)
})

test('remove senhaHash antes de responder a API', () => {
  const publico = usuarioSemSenha(usuario())

  assert.deepEqual(publico, {
    id: 'usr_1',
    nome: 'Administrador',
    usuario: 'admin',
    perfil: 'admin',
    ativo: true,
    criadoEm: '2026-07-23T00:00:00.000Z',
    atualizadoEm: '2026-07-23T00:00:00.000Z',
  })
  assert.equal('senhaHash' in publico, false)
})
