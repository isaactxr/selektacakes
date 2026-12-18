import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { Pool, PoolClient } from 'pg'
import type { PGlite } from '@electric-sql/pglite'
import type { Registro } from '@/types/domain'

export interface Sql {
  query<T extends Registro = Registro>(
    sql: string,
    values?: any[],
  ): Promise<{ rows: T[] }>
  transaction<T>(fn: (tx: Sql) => Promise<T>): Promise<T>
}
function connection(client: Pool | PoolClient): Sql {
  return {
    async query(sql, values) {
      return client.query(sql, values)
    },
    async transaction(fn) {
      const tx = client instanceof Pool ? await client.connect() : client
      try {
        await tx.query('BEGIN')
        const result = await fn(connection(tx))
        await tx.query('COMMIT')
        return result
      } catch (e) {
        await tx.query('ROLLBACK')
        throw e
      } finally {
        if (client instanceof Pool) (tx as PoolClient).release()
      }
    },
  }
}
export function embedded(db: PGlite): Sql {
  return {
    query: (sql, values) => db.query(sql, values),
    transaction: (fn) =>
      db.transaction((tx) => fn(embedded(tx as unknown as PGlite))),
  }
}
const globalDb = globalThis as typeof globalThis & { selektaSql?: Promise<Sql> }
export function getDatabase(): Promise<Sql> {
  if (!globalDb.selektaSql)
    globalDb.selektaSql = (async () => {
      if (process.env.DATABASE_URL)
        return connection(
          new Pool({ connectionString: process.env.DATABASE_URL, max: 10 }),
        )
      if (process.env.NODE_ENV === 'production')
        throw new Error('DATABASE_URL é obrigatório em produção.')
      const { PGlite } = await import('@electric-sql/pglite')
      const db = new PGlite(
        process.env.GESTAO_LOCAL_PATH ||
          path.join(process.cwd(), 'data', 'selekta-cakes-pg'),
      )
      await db.exec(
        await readFile(
          path.join(process.cwd(), 'supabase', 'schema.sql'),
          'utf8',
        ),
      )
      return embedded(db)
    })()
  return globalDb.selektaSql
}
