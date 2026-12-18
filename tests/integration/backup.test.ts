import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PGlite } from '@electric-sql/pglite'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { backupData, restoreData } from '../../src/lib/gestao/backup'
test('backup restores records into a new database and refuses overwriting a destination', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'selekta-backup-'))
  const pg = new PGlite()
  try {
    await pg.exec(
      'CREATE TABLE ledger(valor numeric); INSERT INTO ledger VALUES(12345)',
    )
    const file = path.join(root, 'backup.tar.gz')
    await backupData(pg, file)
    const restored = await restoreData(file, path.join(root, 'restore'))
    try {
      assert.equal(
        Number(
          (await restored.query<{ valor: string }>('SELECT valor FROM ledger'))
            .rows[0].valor,
        ),
        12345,
      )
    } finally {
      await restored.close()
    }
    await assert.rejects(restoreData(file, path.join(root, 'restore')))
  } finally {
    await pg.close()
    await rm(root, { recursive: true, force: true })
  }
})
