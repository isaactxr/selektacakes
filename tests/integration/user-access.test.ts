import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { embedded } from '../../src/lib/gestao/database'
import { autorizarGestaoUsuario } from '../../src/lib/gestao/user-access'
test('company admin cannot manage an outsider or a shared admin with broader access', async () => {
  const pg = new PGlite()
  await pg.exec(readFileSync('supabase/schema.sql', 'utf8') + ";INSERT INTO gestao.empresas VALUES ('2','Empresa teste 2','teste-2'),('3','Empresa teste 3','teste-3') ON CONFLICT DO NOTHING;")
  const db = embedded(pg)
  try {
    await db.query(
      "INSERT INTO gestao.usuarios_empresas VALUES ('a','1'),('b','2'),('shared','1'),('shared','2'),('c','1')",
    )
    const a = { id: 'a', perfil: 'admin' as const }
    await assert.rejects(autorizarGestaoUsuario(db, a, '1', 'b'), {
      status: 404,
    })
    await assert.rejects(autorizarGestaoUsuario(db, a, '1', 'shared'), {
      status: 404,
    })
    assert.equal((await autorizarGestaoUsuario(db, a, '1', 'c')).empresaId, '1')
  } finally {
    await pg.close()
  }
})
