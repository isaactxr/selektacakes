import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
test('fresh installation contains only new company configuration and no old accounts', async () => {
  const pg = new PGlite()
  try {
    await pg.exec(readFileSync('supabase/schema.sql', 'utf8'))
    const firms = await pg.query('SELECT nome FROM gestao.empresas')
    assert.deepEqual(firms.rows, [{ nome: 'Selekta Cakes' }])
    assert.equal(
      (await pg.query('SELECT * FROM gestao.usuarios')).rows.length,
      0,
    )
  } finally {
    await pg.close()
  }
})
test('reset removes legacy tables and accounts instead of migrating any records', async () => {
  const pg = new PGlite()
  try {
    await pg.exec(
      "CREATE SCHEMA auth;CREATE TABLE auth.users(id text PRIMARY KEY);CREATE TABLE auth.sessions(id text, user_id text REFERENCES auth.users);INSERT INTO auth.users VALUES('antigo');INSERT INTO auth.sessions VALUES('sessao','antigo');CREATE TABLE public.pedidos(id text);INSERT INTO public.pedidos VALUES('antigo');",
    )
    await pg.exec(
      readFileSync(
        'supabase/migrations/20261107175427_reset_selekta_cakes.sql',
        'utf8',
      ),
    )
    assert.equal(
      (
        await pg.query<{ t: string | null }>(
          "SELECT to_regclass('public.pedidos') AS t",
        )
      ).rows[0].t,
      null,
    )
    assert.equal((await pg.query('SELECT * FROM auth.users')).rows.length, 0)
    assert.equal((await pg.query('SELECT * FROM auth.sessions')).rows.length, 0)
    assert.equal(
      (await pg.query('SELECT * FROM gestao.usuarios')).rows.length,
      0,
    )
    assert.deepEqual(
      (await pg.query('SELECT nome FROM gestao.empresas')).rows,
      [{ nome: 'Selekta Cakes' }],
    )
  } finally {
    await pg.close()
  }
})
