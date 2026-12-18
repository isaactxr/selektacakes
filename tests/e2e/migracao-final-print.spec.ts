import { test, expect } from '@playwright/test'
import {execFileSync} from 'node:child_process'
import {readFile,writeFile,mkdir} from 'node:fs/promises'

test('reconfere os seis cupons Letter/A4 e doze hashes após a limpeza CSS',async()=>{
 test.setTimeout(120000)
 await mkdir('.superpowers/migracao-final',{recursive:true})
 const capture=execFileSync(process.execPath,['--import','tsx','scripts/capture-coupon-print.mts','current'],{encoding:'utf8',timeout:90000})
 await writeFile('.superpowers/migracao-final/print-capture.log',capture)
 const python='C:/Users/Isaac/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe'
 const result=execFileSync(python,['scripts/compare-coupon-pdfs.py'],{encoding:'utf8',timeout:60000})
 await writeFile('.superpowers/migracao-final/print-comparison.log',result)
 expect(result).toContain('PASS: 6')
 const manifest=JSON.parse(await readFile('.superpowers/grupo-5/subetapa-3/impressao/manifest.json','utf8'))
 expect(manifest.printCalls).toBe(6)
 expect(manifest.operationalMutations).toEqual([])
})
