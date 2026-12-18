import { getDatabase } from '../src/lib/gestao/database'
import { readFile } from 'node:fs/promises'
import { loadEnvConfig } from '@next/env'
loadEnvConfig(process.cwd())
async function main() {
  const db = await getDatabase()
  await db.query(await readFile('supabase/schema.sql', 'utf8'))
  console.log('Schema unificado preparado.')
}
main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e.message)
    process.exit(1)
  })
