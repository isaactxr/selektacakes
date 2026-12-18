import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { embedded } from '../../src/lib/gestao/database'
import { saveUser, deleteUser } from '../../src/lib/gestao/auth-repository'
test('user changes preserve unrelated accounts and cannot remove the last administrator', async () => {
  const pg = new PGlite()
  await pg.exec(readFileSync('supabase/schema.sql', 'utf8') + ";INSERT INTO gestao.empresas VALUES ('2','Empresa teste 2','teste-2'),('3','Empresa teste 3','teste-3') ON CONFLICT DO NOTHING;")
  const db = embedded(pg)
  const a = {
    id: 'a',
    nome: 'Admin',
    usuario: 'admin',
    senhaHash: 'scrypt:hash',
    perfil: 'admin' as const,
    ativo: true,
    criadoEm: new Date().toISOString(),
    atualizadoEm: new Date().toISOString(),
  }
  try {
    await saveUser(db, a)
    await saveUser(db, { ...a, id: 'b', usuario: 'b', perfil: 'entregador' })
    await assert.rejects(deleteUser(db, 'a'))
    await saveUser(db, { ...a, nome: 'Atualizado' })
    assert.equal(
      (await db.query('SELECT * FROM gestao.usuarios')).rows.length,
      2,
    )
  } finally {
    await pg.close()
  }
})
