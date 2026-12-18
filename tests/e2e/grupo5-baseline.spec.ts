import {test,expect} from '@playwright/test'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {printCases,frozenPrintTime} from './fixtures/grupo5-print'
const output='.superpowers/grupo-5/baseline-impressao'
const paper=process.env.E2E_PRINT_PAPER
const thermalHeight=process.env.E2E_PRINT_HEIGHT || '600mm'
test('Phase A: preserve three actual coupon previews as print PNG and PDF',async({page,browser})=>{
 test.skip(!paper, 'Baseline is opt-in via E2E_PRINT_PAPER; regular regressions must not overwrite it')
 expect(['browser-default','A4','80mm','58mm']).toContain(paper)
 await mkdir(output,{recursive:true})
 expect((await page.request.post('/api/auth/login',{data:{usuario:'e2e-admin',senha:process.env.E2E_PASSWORD||'test-only-local-password'}})).status()).toBe(200)
 await page.clock.install({time:new Date(frozenPrintTime)})
 await page.clock.setFixedTime(new Date(frozenPrintTime))
 await page.setViewportSize({width:1440,height:1000})
 const mutations:string[]=[]
 await page.route('**/api/gestao/**',route=>{
  const path=new URL(route.request().url()).pathname.replace('/api/gestao','')
  if(route.request().method()!=='GET'){mutations.push(path);return route.fulfill({status:409,json:{error:'Baseline somente leitura'}})}
  if(path==='/pedidos')return route.fulfill({json:printCases.map(c=>({...c.order,observacoes:c.order.observacoes}))})
  if(path==='/vendas')return route.fulfill({json:printCases.map(c=>({...c.sale,observacoes:c.order.observacoes}))})
  if(path==='/vendas/semanas')return route.fulfill({json:[{semana:1,quantidade:3,total:830.5,primeiroPedido:901,ultimoPedido:903,custosQuantidade:0,custosTotal:0}]})
  if(path==='/vendas/fechamento')return route.fulfill({json:null})
  return route.fulfill({json:[]})
 })
 await page.goto('/admin');await page.getByRole('button',{name:'Vendas e semanas',exact:true}).click()
 await expect(page.getByRole('heading',{name:'Vendas',exact:true})).toBeVisible()
 await page.getByRole('button',{name:'Expandir Todas',exact:false}).click()
 const results=[]
 for(const entry of printCases){
  await page.setViewportSize({width:1440,height:1000});await page.emulateMedia({media:'screen'})
  await page.getByRole('row').filter({has:page.getByRole('cell',{name:String(entry.sale.numero_pedido),exact:true})}).getByRole('button',{name:'Cupom',exact:true}).click()
  const coupon=page.locator('.cupom-report');await expect(coupon).toBeVisible();await page.evaluate(()=>document.fonts.ready)
  await coupon.locator('img').evaluateAll(async imgs=>Promise.all(imgs.map(img=>(img as HTMLImageElement).decode().catch(()=>{}))))
  await page.evaluate(()=>{(window as any).__printCalls=0;window.print=()=>{(window as any).__printCalls++}})
  await coupon.getByRole('button',{name:'Imprimir / PDF',exact:true}).click();await page.clock.runFor(100)
  expect(await page.evaluate(()=>(window as any).__printCalls)).toBe(1)
  const printViewport={width:paper==='browser-default'?816:paper==='A4'?794:Math.round(Number(paper!.replace('mm',''))*96/25.4),height:paper==='browser-default'?1056:1123}
  await page.setViewportSize(printViewport);await page.emulateMedia({media:'print'});await page.evaluate(()=>scrollTo(0,0))
  await expect(coupon.getByText('CUPOM NÃO FISCAL',{exact:true})).toBeVisible()
  await expect(coupon.locator('.no-print')).toBeHidden()
  const png=`${entry.name}.png`,pdf=`${entry.name}.pdf`
  await coupon.screenshot({path:`${output}/${png}`,animations:'disabled'})
  await page.pdf({path:`${output}/${pdf}`,printBackground:true,preferCSSPageSize:true,displayHeaderFooter:false,margin:{top:0,bottom:0,left:0,right:0},...(paper==='browser-default'?{}:paper==='A4'?{format:'A4' as const}:{width:paper,height:thermalHeight})})
  const box=await coupon.boundingBox()
  results.push({scenario:entry.scenario,fixture:entry.name,viewport:printViewport,couponBox:box,png,pdf,files:await Promise.all([png,pdf].map(async file=>{const data=await readFile(`${output}/${file}`);return {file,bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')}}))})
  await page.setViewportSize({width:1440,height:1000});await page.emulateMedia({media:'screen'});await coupon.getByRole('button',{name:'Fechar',exact:true}).click()
 }
 expect(mutations).toEqual([])
 const sources=['src/features/gestao/pages/Vendas.jsx','src/features/gestao/styles.css','src/features/gestao/Brand.jsx','src/components/design-system/components.css','src/components/gestao/AppShell.tsx']
 const sourceHashes=await Promise.all(sources.map(async file=>({file,sha256:createHash('sha256').update(await readFile(file)).digest('hex')})))
 await writeFile(`${output}/fixtures.json`,JSON.stringify(printCases,null,2))
 await writeFile(`${output}/manifest.json`,JSON.stringify({phase:'A',locale:'pt-BR',timezone:'America/Sao_Paulo',frozenPrintTime,paper,physicalPaper:'deferred by user',pdfDefault:paper==='browser-default'?'Chromium Letter 8.5×11in (no format override)':null,thermalHeight:paper==='A4'||paper==='browser-default'?null:thermalHeight,cssPageSize:'auto (application has no @page)',browser:browser.version(),sourceCommit:'e1c9d61',sourceHashes,printButtonCalls:3,operationalMutations:mutations,results},null,2))
})
