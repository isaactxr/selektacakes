import { randomUUID } from 'node:crypto'

import { scryptSync } from 'node:crypto'

import { getDatabase } from '../src/lib/gestao/database'

import { saveUser } from '../src/lib/gestao/auth-repository'

async function main() {
  const password = process.env.E2E_PASSWORD

  if (!password) throw new Error('E2E_PASSWORD obrigatório.')

  if (process.env.DATABASE_URL)
    throw new Error('Testes não podem usar DATABASE_URL remoto.')

  const db = await getDatabase()

  await db.query(
    "INSERT INTO gestao.empresas VALUES ('2','Empresa teste 2','teste-2') ON CONFLICT DO NOTHING",
  )

  const now = new Date().toISOString()

  const salt = randomUUID()

  const hash = `scrypt:${salt}:${scryptSync(password, salt, 64).toString('hex')}`

  for (const [id, login, perfil] of [
    ['e2e-admin', 'e2e-admin', 'admin'],

    ['e2e-driver', 'e2e-driver', 'entregador'],

    ['e2e-multi', 'e2e-multi', 'admin'],
  ] as const) {
    await saveUser(db, {
      id,

      nome: login,

      usuario: login,

      senhaHash: hash,

      perfil,

      ativo: true,

      criadoEm: now,

      atualizadoEm: now,
    })

    await db.query(
      "INSERT INTO gestao.usuarios_empresas VALUES($1,'1') ON CONFLICT DO NOTHING",

      [id],
    )

    if (id === 'e2e-multi')
      await db.query(
        "INSERT INTO gestao.usuarios_empresas VALUES($1,'2') ON CONFLICT DO NOTHING",
        [id],
      )
  }

  console.log('Contas sintéticas preparadas no banco de teste.')
}

main()
  .then(() => process.exit(0))

  .catch((e) => {
    console.error(e.message)

    process.exit(1)
  })
