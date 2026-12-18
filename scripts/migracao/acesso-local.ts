import { PGlite } from '@electric-sql/pglite'
import { createInterface } from 'node:readline/promises'
import { randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { hashSenha } from '../../src/lib/auth'
import { embedded } from '../../src/lib/gestao/database'
import { saveUser } from '../../src/lib/gestao/auth-repository'
import { SENHA_MINIMA_CARACTERES } from '../../src/lib/usuarios'
async function main() {
  if (
    process.env.DATABASE_URL ||
    process.env.NODE_ENV === 'production' ||
    !process.stdin.isTTY
  )
    throw Error('Use o Terminal local.')
  const pg = new PGlite('data/selekta-cakes-pg')
  try {
    const db = embedded(pg)
    if ((await db.query('SELECT 1 FROM gestao.usuarios LIMIT 1')).rows.length)
      return
    const rl = createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: false,
    })
    const echo = (on: boolean) =>
      execFileSync('stty', [on ? 'echo' : '-echo'], { stdio: 'inherit' })
    try {
      console.log(
        'Primeiro administrador local para as três empresas importadas',
      )
      const nome = (await rl.question('Nome: ')).trim()
      const usuario = (await rl.question('Login: ')).trim().toLowerCase()
      echo(false)
      let senha: string
      try {
        senha = await rl.question('Senha: ')
        if (!nome || !usuario || senha.length < SENHA_MINIMA_CARACTERES)
          throw Error(
            'Informe nome, login e senha com pelo menos ' +
              SENHA_MINIMA_CARACTERES +
              ' caracteres.',
          )
        if (senha !== (await rl.question('\nConfirme a senha: ')))
          throw Error('Senhas diferentes.')
      } finally {
        echo(true)
        console.log()
      }
      const id = randomUUID(),
        agora = new Date().toISOString(),
        senhaHash = await hashSenha(senha)
      await db.transaction(async (tx) => {
        await saveUser(
          { ...tx, transaction: (fn) => fn(tx) },
          {
            id,
            nome,
            usuario,
            senhaHash,
            ativo: true,
            perfil: 'admin',
            criadoEm: agora,
            atualizadoEm: agora,
          },
        )
        await tx.query(
          "INSERT INTO gestao.usuarios_empresas(usuario_id,empresa_id) SELECT $1,id FROM gestao.empresas WHERE id IN ('1','2','3')",
          [id],
        )
      })
    } finally {
      rl.close()
    }
  } finally {
    await pg.close()
  }
}
main().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
