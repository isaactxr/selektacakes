import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { embedded } from '../../src/lib/gestao/database'
import { autorizarEmpresa } from '../../src/lib/gestao/access'

test('access requires session, role and membership even for administrators', async () => {
  const db = new PGlite()
  await db.exec(readFileSync('supabase/schema.sql', 'utf8') + ";INSERT INTO gestao.empresas VALUES ('2','Empresa teste 2','teste-2'),('3','Empresa teste 3','teste-3') ON CONFLICT DO NOTHING;")
  const sql = embedded(db)
  try {
    await assert.rejects(autorizarEmpresa(sql, null, '1', ['admin']), {
      status: 401,
    })
    await assert.rejects(
      autorizarEmpresa(sql, { id: 'a', perfil: 'admin' }, '1', ['admin']),
      { status: 403 },
    )
    await sql.query(
      "INSERT INTO gestao.usuarios_empresas VALUES ('a','1'),('d','1')",
    )
    assert.equal(
      (
        await autorizarEmpresa(sql, { id: 'a', perfil: 'admin' }, '1', [
          'admin',
        ])
      ).empresaId,
      '1',
    )
    await assert.rejects(
      autorizarEmpresa(sql, { id: 'a', perfil: 'admin' }, '2', ['admin']),
      { status: 403 },
    )
    await assert.rejects(
      autorizarEmpresa(sql, { id: 'd', perfil: 'entregador' }, '1', ['admin']),
      { status: 403 },
    )
  } finally {
    await db.close()
  }
})
