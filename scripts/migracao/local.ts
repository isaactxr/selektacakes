const { DatabaseSync } = require('node:sqlite')
import { readFileSync, readdirSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { embedded } from '../../src/lib/gestao/database'
import { migrarSnapshot, conferirSnapshot, type Snapshot } from './migrar'
async function main() {
  if (process.env.DATABASE_URL || process.env.NODE_ENV === 'production')
    throw Error('Somente local')
  const src = new DatabaseSync('data/gestao.db', { readOnly: true })
  const gestao: NonNullable<Snapshot['gestao']> = {}
  for (const { name } of src
    .prepare(
      "select name from sqlite_master where type='table' and name not like 'sqlite_%'",
    )
    .all()) {
    if (typeof name !== 'string' || !/^\w+$/.test(name))
      throw Error('Tabela inválida')
    gestao[name] = src.prepare('select * from ' + name).all()
  }
  src.close()
  const base = 'arquivo-local/gestao/backend/data'
  for (const file of readdirSync(base + '/envios-contador').filter((f) =>
    /^\d{4}-\d{2}\.json$/.test(f),
  )) {
    const id = file.slice(0, 7)
    for (const [kind, path] of [
      ['envio_contador', 'envios-contador/' + file],
      ['conciliacao_mensal', 'conciliacao-' + id + '/conciliacao.json'],
    ]) {
      ;(gestao[kind] ??= []).push({
        id,
        empresa_id: 1,
        relatorio: JSON.parse(readFileSync(base + '/' + path, 'utf8')),
      })
    }
  }
  const pg = new PGlite(
    process.env.GESTAO_LOCAL_PATH || 'data/selekta-cakes-pg',
  )
  try {
    await pg.exec(readFileSync('supabase/schema.sql', 'utf8'))
    const db = embedded(pg)
    await db.transaction(async (tx) => {
      const result = await migrarSnapshot(
        { ...tx, transaction: (fn) => fn(tx) },
        { gestao },
      )
      const checks = await conferirSnapshot(tx, { gestao })
      const contagens = (
        await tx.query(
          "select entidade,count(*)::int as total from gestao.origens_migracao where sistema='gestao' group by entidade",
        )
      ).rows
      const conferidas = new Map(contagens.map((r) => [r.entidade, r.total]))
      for (const [entidade, linhas] of Object.entries(gestao)) {
        if (!linhas.length || entidade === 'empresas') continue
        const nomes =
          entidade === 'produtos'
            ? gestao.empresas.map((e) => 'produtos_' + e.id)
            : [entidade]
        for (const nome of nomes)
          if (conferidas.get(nome) !== linhas.length)
            throw Error('Contagem divergente em ' + nome)
      }
      console.log({
        importados: result.importados,
        ignorados: result.ignorados,
        pendencias: result.pendencias.length,
        conferencias: checks.length,
        divergencias: checks.filter((c) => !c.confere).length,
      })
      if (result.pendencias.length || checks.some((c) => !c.confere))
        throw Error('Divergências')
    })
  } finally {
    await pg.close()
  }
}
main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(
      e.message,
      e.code,
      e.constraint,
      e.stack?.split('\n').slice(1, 4),
    )
    process.exit(1)
  })
