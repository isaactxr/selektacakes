import {test,expect,type Page} from '@playwright/test'
import {mkdir} from 'node:fs/promises'
import {printCases,frozenPrintTime} from './fixtures/grupo5-print'
import {statements} from './fixtures/grupo2'
const parsePdf=require('pdf-parse') as (data:Buffer)=>Promise<{numpages:number;text:string}>
async function login(page:Page) {
 expect((await page.request.post('/api/auth/login',{data:{usuario:'e2e-admin',senha:process.env.E2E_PASSWORD||'test-only-local-password'}})).status()).toBe(200)
 await page.clock.install({time:new Date(frozenPrintTime)})
 await page.clock.setFixedTime(new Date(frozenPrintTime))
 await page.setViewportSize({width:1440,height:1000})
}
test('coupon prints only its original content on one white page for all three orders',async({page})=>{
 await login(page)
 const writes:string[]=[]
 await page.route('**/api/gestao/**',route=>{
  const path=new URL(route.request().url()).pathname.replace('/api/gestao','')
  if(route.request().method()!=='GET'){writes.push(path);return route.fulfill({status:409,json:{error:'Teste somente leitura'}})}
  return route.fulfill({json:path==='/vendas'?printCases.map(c=>c.sale):path==='/vendas/semanas'?[{semana:1,quantidade:3,total:830.5,primeiroPedido:901,ultimoPedido:903,custosQuantidade:0,custosTotal:0}]:path==='/vendas/fechamento'?null:[]})
 })
 await page.goto('/admin');await page.getByRole('tab',{name:'Vendas e semanas'}).click();await page.getByRole('button',{name:'Expandir todas',exact:true}).click()
 await page.evaluate(()=>{(window as any).__prints=0;window.print=()=>{(window as any).__prints++}})
 for(let index=0;index<printCases.length;index++) {
  await page.emulateMedia({media:'screen'});await page.getByRole('button',{name:'Cupom',exact:true}).nth(index).click()
  const coupon=page.locator('.cupom-report');await expect(coupon).toBeVisible();await page.evaluate(()=>document.fonts.ready)
  if(index===0) {
   await mkdir('.superpowers/grupo-5/subetapa-3',{recursive:true})
   for(const width of [375,1440]) {
    await page.setViewportSize({width,height:width===375?812:1000});await coupon.scrollIntoViewIfNeeded()
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
    await page.screenshot({path:`.superpowers/grupo-5/subetapa-3/cupom-tela-${width}.png`,animations:'disabled',style:'nextjs-portal{display:none!important}'})
   }
   await page.evaluate(()=>{const other=document.createElement('section');other.dataset.printDocument='accounting';other.textContent='RELATÓRIO INATIVO DE TESTE';document.body.append(other)})
  }
  await coupon.getByRole('button',{name:'Imprimir / PDF',exact:true}).click();await page.clock.runFor(100)
  expect(await page.evaluate(()=>(window as any).__prints)).toBe(index+1)
  await page.emulateMedia({media:'print'})
  const pdf=await parsePdf(await page.pdf({format:'A4',printBackground:true,preferCSSPageSize:true,margin:{top:0,bottom:0,left:0,right:0}}))
  expect(pdf.numpages).toBe(1)
  expect(pdf.text).toContain('CUPOM NÃO FISCAL');expect(pdf.text).toContain(printCases[index].sale.cliente)
  expect(pdf.text).not.toMatch(/Painel de vendas|Registro rápido de venda|Maiores vendas|Importar extratos|Resumo por banco/)
  expect(pdf.text).not.toContain('RELATÓRIO INATIVO DE TESTE')
  await expect(page.locator('.sc-vendas > .sc-card').first()).toBeHidden()
  await expect(page.locator('.cupom-report .no-print')).toBeHidden()
  expect(await page.evaluate(()=>getComputedStyle(document.body).backgroundColor)).toBe('rgb(255, 255, 255)')
  await page.emulateMedia({media:'screen'});await coupon.getByRole('button',{name:'Fechar',exact:true}).click()
  await expect(page.getByRole('heading',{name:'Painel de vendas',exact:true})).toBeVisible()
 }
 expect(writes).toEqual([])
})
test('accountant button prints only its report and screen content returns afterward',async({page})=>{
 await login(page)
 await page.route('**/api/gestao/**',route=>route.fulfill({json:new URL(route.request().url()).pathname.endsWith('/conciliacao/parse-extratos')?{arquivos:statements}:[]}))
 await page.goto('/admin/conciliacao')
 await page.getByLabel('Extratos',{exact:true}).setInputFiles({name:'demo.csv',mimeType:'text/csv',buffer:Buffer.from('dados fictícios')})
 await expect(page.getByText('extrato-confeitaria.csv',{exact:true})).toBeVisible()
 await page.evaluate(()=>{(window as any).__prints=0;window.print=()=>{(window as any).__prints++}})
 await page.getByRole('button',{name:'Envio para o Contador',exact:true}).click();await page.clock.runFor(200)
 expect(await page.evaluate(()=>(window as any).__prints)).toBe(1)
 await expect(page.locator('.sc-print-report')).toContainText('1.500,00')
 await page.emulateMedia({media:'print'});await page.evaluate(()=>document.fonts.ready)
 await mkdir('.superpowers/grupo-5/subetapa-3/impressao',{recursive:true})
 const buffer=await page.pdf({path:'.superpowers/grupo-5/subetapa-3/impressao/conciliacao-contador-a4.pdf',format:'A4',printBackground:true,preferCSSPageSize:true,margin:{top:0,bottom:0,left:0,right:0}})
 const pdf=await parsePdf(buffer);expect(pdf.numpages).toBe(1);expect(pdf.text).toContain('Envio para o Contador');expect(pdf.text).toContain('1.500,00')
 expect(pdf.text).not.toMatch(/Importar extratos|Recebimentos conferidos|Arquivos importados|CUPOM NÃO FISCAL/)
 await expect(page.getByRole('heading',{name:'Importar extratos',exact:true})).toBeHidden()
 await expect(page.locator('.sc-print-report')).toBeVisible()
 await page.emulateMedia({media:'screen'});await expect(page.getByRole('heading',{name:'Importar extratos',exact:true})).toBeVisible()
 await page.getByRole('button',{name:'Nova conciliação',exact:true}).click();await expect(page.locator('.sc-print-report')).toHaveCount(0)
 await expect(page.getByRole('heading',{name:'Conciliação bancária',exact:true})).toBeVisible()
})
