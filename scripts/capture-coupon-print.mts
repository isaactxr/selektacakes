import {chromium,expect} from '@playwright/test'
import {mkdir,readFile,writeFile,access} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {printCases,frozenPrintTime} from '../tests/e2e/fixtures/grupo5-print'
const baseline=process.argv[2]==='baseline-a4'
const out=baseline?'.superpowers/grupo-5/baseline-impressao-a4':'.superpowers/grupo-5/subetapa-3/impressao'
if(baseline){try{await access(`${out}/manifest.json`);throw Error('Baseline A4 já existe; não sobrescrever')}catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error}}
await mkdir(out,{recursive:true})
const browser=await chromium.launch(),context=await browser.newContext({locale:'pt-BR',timezoneId:'America/Sao_Paulo',viewport:{width:1440,height:1000}}),page=await context.newPage()
try {
 expect((await context.request.post('http://127.0.0.1:3107/api/auth/login',{data:{usuario:'e2e-admin',senha:process.env.E2E_PASSWORD||'test-only-local-password'}})).status()).toBe(200)
 await page.clock.install({time:new Date(frozenPrintTime)});await page.clock.setFixedTime(new Date(frozenPrintTime))
 const mutations:string[]=[]
 await page.route('**/api/gestao/**',route=>{
  const path=new URL(route.request().url()).pathname.replace('/api/gestao','')
  if(route.request().method()!=='GET'){mutations.push(path);return route.fulfill({status:409,json:{error:'Captura somente leitura'}})}
  return route.fulfill({json:path==='/pedidos'?printCases.map(c=>c.order):path==='/vendas'?printCases.map(c=>({...c.sale,observacoes:c.order.observacoes})):path==='/vendas/semanas'?[{semana:1,quantidade:3,total:830.5,primeiroPedido:901,ultimoPedido:903,custosQuantidade:0,custosTotal:0}]:path==='/vendas/fechamento'?null:[]})
 })
 await page.goto('http://127.0.0.1:3107/admin');await page.getByRole('tab',{name:'Vendas e semanas'}).click();await page.getByRole('button',{name:'Expandir todas',exact:true}).click()
 const results=[]
 await page.evaluate(()=>{(window as any).__printCalls=0;window.print=()=>{(window as any).__printCalls++}})
 for(const paper of baseline?['a4']:['letter','a4'])for(let index=0;index<printCases.length;index++) {
  const entry=printCases[index]
  await page.emulateMedia({media:'screen'});await page.setViewportSize({width:1440,height:1000})
  await page.getByRole('button',{name:'Cupom',exact:true}).nth(index).click()
  const coupon=page.locator('.cupom-report');await expect(coupon).toBeVisible();await page.evaluate(()=>document.fonts.ready)
  await coupon.locator('img').evaluateAll(async imgs=>Promise.all(imgs.map(img=>(img as HTMLImageElement).decode().catch(()=>{}))))
  await coupon.getByRole('button',{name:'Imprimir / PDF',exact:true}).click();await page.clock.runFor(100)
  const viewport=paper==='a4'?{width:794,height:1123}:{width:816,height:1056}
  await page.setViewportSize(viewport);await page.emulateMedia({media:'print'});await page.evaluate(()=>scrollTo(0,0))
  const prefix=`${entry.name}${baseline?'':`-${paper}`}`,png=`${prefix}.png`,pdf=`${prefix}.pdf`
  await coupon.screenshot({path:`${out}/${png}`,animations:'disabled'})
  await page.pdf({path:`${out}/${pdf}`,format:paper==='a4'?'A4':'Letter',printBackground:true,preferCSSPageSize:true,displayHeaderFooter:false,margin:{top:0,bottom:0,left:0,right:0}})
  const diagnostic=await page.evaluate(()=>({documentHeight:document.documentElement.scrollHeight,bodyHeight:document.body.scrollHeight,elements:['html','body','.sc-shell','.sc-content','.sc-orders','.sc-vendas','.gestao','.cupom-report'].map(selector=>{const el=document.querySelector(selector);if(!el)return {selector};const css=getComputedStyle(el),rect=el.getBoundingClientRect();return {selector,display:css.display,position:css.position,background:css.backgroundColor,minHeight:css.minHeight,height:css.height,padding:css.padding,visibility:css.visibility,rect:{x:rect.x,y:rect.y,width:rect.width,height:rect.height}}})}))
  const geometry=await coupon.evaluate(el=>[el,...el.querySelectorAll('*')].filter(n=>!(n as HTMLElement).closest('.no-print')).map(n=>{const css=getComputedStyle(n),b=n.getBoundingClientRect();return {tag:n.tagName,className:n.className,text:n.childElementCount?null:n.textContent,font:css.font,lineHeight:css.lineHeight,color:css.color,background:css.backgroundColor,width:b.width,height:b.height,x:b.x,y:b.y,padding:css.padding,margin:css.margin}}))
  results.push({fixture:entry.name,paper,png,pdf,couponBox:await coupon.boundingBox(),viewport,diagnostic,geometry,files:await Promise.all([png,pdf].map(async file=>{const data=await readFile(`${out}/${file}`);return {file,bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')}}))})
  await page.emulateMedia({media:'screen'});await page.setViewportSize({width:1440,height:1000});await coupon.getByRole('button',{name:'Fechar',exact:true}).click()
 }
 expect(mutations).toEqual([])
 const printCalls=await page.evaluate(()=>(window as any).__printCalls);expect(printCalls).toBe(baseline?3:6)
 const sourceFiles=['src/features/gestao/pages/Vendas.jsx','src/features/gestao/styles.css','src/components/design-system/components.css',...(baseline?[]:['src/features/gestao/Coupon.jsx','src/features/gestao/coupon-print.css','src/features/gestao/print-scope.css','src/features/gestao/Brand.jsx'])]
 await writeFile(`${out}/manifest.json`,JSON.stringify({locale:'pt-BR',frozenPrintTime,browser:browser.version(),sourceCommit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),physicalPaper:'pendente; A4 e Letter são comparações técnicas',printCalls,operationalMutations:mutations,sourceHashes:await Promise.all(sourceFiles.map(async file=>({file,sha256:createHash('sha256').update(await readFile(file)).digest('hex')}))),results},null,2))
 console.log(JSON.stringify({out,printCalls,files:results.map(r=>({fixture:r.fixture,paper:r.paper,box:r.couponBox,diagnostic:r.diagnostic}))},null,2))
}finally{await browser.close()}
