import crypto from 'crypto'
import {loadEnvConfig} from '@next/env'
loadEnvConfig(process.cwd())
import { lerUsuarios, salvarUsuarios } from '../src/lib/db'
import { hashSenha } from '../src/lib/auth'
import type { PerfilUsuario, Usuario } from '../src/types'
import {getDatabase} from '../src/lib/gestao/database'

function getArg(nome: string): string | undefined {
  const prefixo = `--${nome}=`
  const inline = process.argv.find((arg) => arg.startsWith(prefixo))
  if (inline) return inline.slice(prefixo.length)

  const index = process.argv.indexOf(`--${nome}`)
  return index >= 0 ? process.argv[index + 1] : undefined
}

async function main() {
  const nome = getArg('nome')
  const usuario = getArg('usuario')?.trim().toLowerCase()
  const senha = getArg('senha')
  const perfil = getArg('perfil') as PerfilUsuario | undefined

  if (!nome || !usuario || !senha || !perfil) {
    throw new Error('Uso: npm run criar-usuario -- --nome "Administrador" --usuario admin --senha "senha-forte" --perfil admin')
  }

  if (!['admin', 'entregador'].includes(perfil)) {
    throw new Error('Perfil deve ser admin ou entregador.')
  }

  const usuarios = await lerUsuarios({ incluirInativos: true })
  if (usuarios.some((item) => item.usuario.toLowerCase() === usuario)) {
    throw new Error('Ja existe um usuario com esse login.')
  }

  const agora = new Date().toISOString()
  const novoUsuario: Usuario = {
    id: crypto.randomUUID(),
    nome,
    usuario,
    senhaHash: await hashSenha(senha),
    perfil,
    ativo: true,
    criadoEm: agora,
    atualizadoEm: agora,
  }

  usuarios.push(novoUsuario)
  await salvarUsuarios(usuarios)
  const db=await getDatabase()
  const empresas=(getArg('empresas')||'1').split(',')
  for(const empresa of empresas)await db.query('INSERT INTO gestao.usuarios_empresas(usuario_id,empresa_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[novoUsuario.id,empresa.trim()])
  console.log(`Usuario ${usuario} criado com perfil ${perfil}.`)
}

main().then(()=>process.exit(0)).catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})

