import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { embedded, type Sql } from '../../src/lib/gestao/database'
import { criarEmpresa, listarUsuariosParaAcesso } from '../../src/lib/gestao/empresas'
import { autorizarEmpresa } from '../../src/lib/gestao/access'

test('cadastro valida admin, cria vínculo e histórico, mantém isolamento e rejeita duplicidade', async () => {
  const db = new PGlite()
  try {
    await db.exec(readFileSync('supabase/schema.sql', 'utf8'))
    await db.exec("INSERT INTO gestao.usuarios VALUES ('a','admin',true,'admin','{}'),('b','outro',true,'admin','{}'),('d','entregador',true,'entregador','{}'); INSERT INTO gestao.usuarios_empresas VALUES ('a','1'),('b','1'),('d','1')")
    const sql = embedded(db), admin = { id: 'a', perfil: 'admin' as const }
    await assert.rejects(criarEmpresa(sql, null, '1', { nome: 'Nova' }), { status: 401 })
    await assert.rejects(criarEmpresa(sql, { id: 'd', perfil: 'entregador' }, '1', { nome: 'Nova' }), { status: 403 })
    await assert.rejects(criarEmpresa(sql, admin, 'inacessivel', { nome: 'Nova' }), { status: 403 })
    for (const nome of ['', '  ', null, 123, '!!!', 'a'.repeat(121)]) {
      await assert.rejects(criarEmpresa(sql, admin, '1', { nome }), { status: 400 })
    }
    const dadosInjetados = { nome: '  Café São José  ', id: '1', slug: 'selekta-cakes' }
    const empresa = await criarEmpresa(sql, admin, '1', dadosInjetados)
    assert.equal(empresa.nome, 'Café São José')
    assert.equal(empresa.slug, 'cafe-sao-jose')
    assert.notEqual(empresa.id, '1')
    await autorizarEmpresa(sql, admin, empresa.id, ['admin'])
    await assert.rejects(autorizarEmpresa(sql, { id: 'b', perfil: 'admin' }, empresa.id, ['admin']), { status: 403 })
    assert.equal((await sql.query('SELECT * FROM gestao.produtos WHERE empresa_id=$1', [empresa.id])).rows.length, 0)
    assert.equal((await sql.query('SELECT * FROM gestao.eventos WHERE empresa_id=$1 AND usuario_id=$2 AND tipo=$3', [empresa.id, 'a', 'empresa_criada'])).rows.length, 1)
    await assert.rejects(criarEmpresa(sql, admin, '1', { nome: 'Cafe Sao Jose' }), { status: 409 })
    assert.equal((await sql.query('SELECT * FROM gestao.empresas')).rows.length, 2)
    // Conta só da empresa original pode receber acesso explícito à nova empresa.
    assert.deepEqual((await listarUsuariosParaAcesso(sql, await autorizarEmpresa(sql, admin, empresa.id, ['admin']))).map(x => x.id).sort(), ['a','b','d'])
    await db.exec("INSERT INTO gestao.empresas VALUES ('privada','Privada','privada'); INSERT INTO gestao.usuarios_empresas VALUES ('b','privada')")
    assert.deepEqual((await listarUsuariosParaAcesso(sql, await autorizarEmpresa(sql, admin, empresa.id, ['admin']))).map(x => x.id).sort(), ['a','d'])
    const broken: Sql = { query: sql.query, transaction: fn => sql.transaction(tx => fn({ query: async (q, v) => { if (q.includes('INSERT INTO gestao.eventos')) throw new Error('falha simulada'); return tx.query(q,v) }, transaction: tx.transaction })) }
    await assert.rejects(criarEmpresa(broken, admin, '1', { nome: 'Rollback' }), /falha simulada/)
    assert.equal((await sql.query("SELECT * FROM gestao.empresas WHERE slug='rollback'")).rows.length, 0)
    assert.equal((await sql.query('SELECT * FROM gestao.usuarios_empresas WHERE usuario_id=$1', ['a'])).rows.length, 2)
  } finally { await db.close() }
})
