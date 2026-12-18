import { createRequire } from 'node:module'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import path from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { embedded, getDatabase } from '../../src/lib/gestao/database'
import {
  migrarSnapshot,
  reconciliar,
  conferirSnapshot,
  type Snapshot,
} from './migrar'
import { loadEnvConfig } from '@next/env'
loadEnvConfig(process.cwd())
const require = createRequire(import.meta.url)
async function main() {
  const args = process.argv.slice(2),
    get = (k: string) => args[args.indexOf(k) + 1]
  if (!args.includes('--manifest'))
    throw new Error(
      'Informe --manifest <json> com sqlite e/ou jsonDir ou snapshot; --dry-run usa banco descartável.',
    )
  const config = JSON.parse(await readFile(get('--manifest'), 'utf8'))
  let snapshot: Snapshot = {}
  if (config.snapshot)
    snapshot = JSON.parse(await readFile(config.snapshot, 'utf8'))
  if (config.sqlite) {
    const { DatabaseSync, backup } = require('node:sqlite')
    await mkdir('.superpowers/migracao', { recursive: true })
    const target = path.resolve(
      '.superpowers/migracao',
      `snapshot-${Date.now()}.db`,
    )
    const source = new DatabaseSync(path.resolve(config.sqlite), {
      readOnly: true,
    })
    try {
      await backup(source, target)
    } finally {
      source.close()
    }
    const copy = new DatabaseSync(target, { readOnly: true })
    snapshot.gestao = {}
    try {
      for (const { name } of copy
        .prepare(
          "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'",
        )
        .all()) {
        if (!/^[a-z_]+$/.test(name)) continue
        snapshot.gestao![name] = copy.prepare(`SELECT * FROM ${name}`).all()
      }
    } finally {
      copy.close()
    }
  }
  if (config.jsonDir) {
    snapshot.selekta = {}
    for (const [entity, file] of Object.entries({
      usuarios: 'usuarios.json',
      pedidos: 'pedidos.json',
      rotas: 'rotas.json',
      insumos: 'insumos.json',
      movimentacoes: 'movimentacoes-estoque.json',
      eventos: 'eventos.json',
    })) {
      try {
        snapshot.selekta[entity] = JSON.parse(
          await readFile(path.join(config.jsonDir, file), 'utf8'),
        )
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
      }
    }
  }
  const dry = args.includes('--dry-run')
  const pg = dry ? new PGlite() : null
  try {
    if (pg) await pg.exec(await readFile('supabase/schema.sql', 'utf8'))
    const db = pg ? embedded(pg) : await getDatabase()
    const result = await migrarSnapshot(db, snapshot)
    const totals = await reconciliar(db)
    const conferencia = await conferirSnapshot(db, snapshot)
    const report = {
      modo: dry ? 'ensaio' : 'aplicacao',
      ...result,
      ...totals,
      conferencia,
    }
    await mkdir('docs/migracao', { recursive: true })
    await writeFile(
      'docs/migracao/ultimo-relatorio.json',
      JSON.stringify(report, null, 2),
    )
    console.log(JSON.stringify(report, null, 2))
    if (conferencia.some((x) => !x.confere))
      throw new Error('Conferência divergente: não realizar corte.')
  } finally {
    if (pg) await pg.close()
  }
}
main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e.message)
    process.exit(1)
  })
