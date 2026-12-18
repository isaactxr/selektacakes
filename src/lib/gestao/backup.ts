import { PGlite } from '@electric-sql/pglite'
import { readFile, writeFile, access } from 'node:fs/promises'
export async function backupData(db: PGlite, file: string) {
  const blob = await db.dumpDataDir('gzip')
  await writeFile(file, Buffer.from(await blob.arrayBuffer()), { flag: 'wx' })
}
export async function restoreData(
  file: string,
  destination: string,
): Promise<PGlite> {
  try {
    await access(destination)
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
    const data = await readFile(file)
    const restored = new PGlite(destination, {
      loadDataDir: new Blob([new Uint8Array(data).buffer]),
    })
    await restored.waitReady
    return restored
  }
  throw new Error('O destino de restauração já existe. Use uma pasta nova.')
}
