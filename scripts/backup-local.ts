import { PGlite } from '@electric-sql/pglite'
import { backupData, restoreData } from '../src/lib/gestao/backup'
async function main() {
  const args = process.argv.slice(2),
    get = (s: string) => args[args.indexOf(s) + 1]
  if (!args.includes('--offline'))
    throw new Error(
      'Pare o servidor e informe --offline. Nunca abra dois processos no banco local.',
    )
  if (args.includes('--restore')) {
    const restored = await restoreData(get('--restore'), get('--destino'))
    await restored.close()
    console.log('Backup restaurado em um novo destino.')
    return
  }
  if (!args.includes('--origem') || !args.includes('--arquivo'))
    throw new Error(
      'Uso: --offline --origem <diretório PG local> --arquivo <backup novo>',
    )
  const db = new PGlite(get('--origem'))
  try {
    await backupData(db, get('--arquivo'))
    console.log('Backup local criado.')
  } finally {
    await db.close()
  }
}
main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e.message)
    process.exit(1)
  })
