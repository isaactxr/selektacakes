import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'

test('schema rejects cross-company relationships, repeated origins and fractional money', async () => {
  const db = new PGlite()
  try {
    await db.exec(readFileSync('supabase/schema.sql', 'utf8') + ";INSERT INTO gestao.empresas VALUES ('2','Empresa teste 2','teste-2'),('3','Empresa teste 3','teste-3') ON CONFLICT DO NOTHING;")
    await db.exec(
      "INSERT INTO gestao.clientes(id,empresa_id,nome) VALUES ('c','1','Teste');",
    )
    await assert.rejects(
      db.exec(
        "INSERT INTO gestao.pedidos(id,empresa_id,cliente_id,nome_cliente,data,numero_pedido) VALUES ('p','2','c','Teste','2026-11-07',1)",
      ),
    )
    await db.exec(
      "INSERT INTO gestao.pedidos(id,empresa_id,nome_cliente,data,numero_pedido) VALUES ('p','1','Teste','2026-11-07',1)",
    )
    await assert.rejects(
      db.exec(
        "INSERT INTO gestao.pedidos(id,empresa_id,nome_cliente,data,numero_pedido) VALUES ('p2','1','Outro','2026-11-08',1)",
      ),
    )
    await assert.rejects(
      db.exec(
        "INSERT INTO gestao.pagamentos(id,empresa_id,pedido_id,valor_centavos,data,chave) VALUES ('pay','1','p',10.5,'2026-11-07','x')",
      ),
    )
    await db.exec(
      "INSERT INTO gestao.origens_migracao(sistema,entidade,id_origem,id_destino) VALUES ('gestao','vendas','1','p')",
    )
    await assert.rejects(
      db.exec(
        "INSERT INTO gestao.origens_migracao(sistema,entidade,id_origem,id_destino) VALUES ('gestao','vendas','1','p2')",
      ),
    )
    const result = await db.query<{ n: number }>(
      "SELECT count(*)::int AS n FROM pg_tables WHERE schemaname='gestao' AND NOT rowsecurity",
    )
    assert.equal(result.rows[0].n, 0)
  } finally {
    await db.close()
  }
})
