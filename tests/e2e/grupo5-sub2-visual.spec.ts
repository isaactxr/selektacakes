import {test,expect,type Page} from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import ts from 'typescript'
import postcss from 'postcss'
import {detailCases,sales,weeks,previewOrder} from './fixtures/grupo5-sub2'
const output='.superpowers/grupo-5/subetapa-2'
async function setup(page:Page,detail=detailCases[0].value,filled=true) {
 expect((await page.request.post('/api/auth/login',{data:{usuario:'e2e-admin',senha:process.env.E2E_PASSWORD||'test-only-local-password'}})).status()).toBe(200)
 await page.route('**/api/gestao/**',route=>{
  const request=route.request(),path=new URL(request.url()).pathname.replace('/api/gestao','')
  if(path==='/vendas/parse-lista-semana'&&request.method()==='POST')return route.fulfill({json:{previaId:'preview-visual',pedidos:[previewOrder]}})
  if(request.method()!=='GET')return route.fulfill({status:409,json:{error:'Captura somente com dados fictícios'}})
  return route.fulfill({json:path==='/pedidos/detalhe-demo'?detail:path==='/vendas'?(filled?sales:[]):path==='/vendas/semanas'?(filled?weeks:[]):path==='/vendas/fechamento'?null:[]})
 })
}
async function capture(page:Page,file:string,dialog=false) {
 await page.evaluate(()=>document.fonts.ready)
 if(!dialog)await page.evaluate(()=>scrollTo(0,0))
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
 expect(await page.locator('.sc-button').evaluateAll(items=>items.filter(el=>el.getClientRects().length).every(el=>el.getBoundingClientRect().height>=44))).toBe(true)
 const audit=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()
 expect(audit.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)}))).toEqual([])
 await page.screenshot({path:`${output}/${file}.png`,fullPage:!dialog,animations:'disabled',style:'nextjs-portal{display:none!important}'})
}
for(const entry of detailCases)test(`detail captures ${entry.name}`,async({page})=>{
 await setup(page,entry.value);await page.goto('/admin/pedidos/detalhe-demo')
 await expect(page.getByRole('heading',{name:'Pedido #1101',exact:true})).toBeVisible()
 for(const width of [375,1440]) {
  await page.setViewportSize({width,height:width===375?812:1000})
  await capture(page,`detalhe-${entry.name}-${width}`)
 }
})
for(const state of ['vazio','com-dados','semana-expandida','importacao-previa'])test(`sales captures ${state}`,async({page})=>{
 await setup(page,detailCases[0].value,state!=='vazio');await page.goto('/admin')
 await page.getByRole('tab',{name:'Vendas e semanas'}).click()
 await expect(page.getByRole('heading',{name:'Painel de vendas',exact:true})).toBeVisible()
 if(state==='vazio')await expect(page.locator('.sc-vendas .sc-empty')).toHaveCount(1)
 else await expect(page.getByRole('button',{name:/1ª Semana/})).toBeVisible()
 if(state==='semana-expandida')await page.getByRole('button',{name:/1ª Semana/}).click()
 if(state==='importacao-previa') {
  await page.locator('#lista-nova-semana').setInputFiles({name:'pedidos-demo.csv',mimeType:'text/csv',buffer:Buffer.from('cliente,valor\nCliente da importação,200')})
  await expect(page.getByRole('dialog').getByText(previewOrder.cliente,{exact:true})).toBeVisible()
  await expect(page.getByRole('dialog').getByRole('meter')).toHaveAttribute('aria-valuenow','100')
 }
 for(const width of (state==='importacao-previa'?[375,1024,1440]:[375,1440])) {
  await page.setViewportSize({width,height:width===375?812:1000})
  await capture(page,`vendas-${state}-${width}`,state==='importacao-previa')
 }
})
test('coupon preview and original print button work for all three baseline orders',async({page})=>{
 await setup(page);await page.goto('/admin');await page.getByRole('tab',{name:'Vendas e semanas'}).click()
 await page.getByRole('button',{name:'Expandir todas',exact:true}).click()
 await page.evaluate(()=>{(window as any).__printCalls=0;window.print=()=>{(window as any).__printCalls++}})
 for(let i=0;i<sales.length;i++) {
  await page.getByRole('button',{name:'Cupom',exact:true}).nth(i).click()
  const coupon=page.locator('.cupom-report');await expect(coupon).toBeVisible()
  await expect(coupon).toContainText(String(sales[i].numero_pedido))
  await coupon.getByRole('button',{name:'Imprimir / PDF',exact:true}).click()
  await expect.poll(()=>page.evaluate(()=>(window as any).__printCalls)).toBe(i+1)
  await coupon.getByRole('button',{name:'Fechar',exact:true}).click()
 }
})
test('manifest verifies all17 images, immutable baseline and extracted coupon content',async()=>{
 await mkdir(output,{recursive:true})
 const files=[...detailCases.flatMap(c=>[375,1440].map(w=>`detalhe-${c.name}-${w}.png`)),...['vazio','com-dados','semana-expandida','importacao-previa'].flatMap(s=>[375,1440].map(w=>`vendas-${s}-${w}.png`))]
 files.push('vendas-importacao-previa-1024.png')
 expect(files).toHaveLength(17)
 for(const name of files){const data=await readFile(`${output}/${name}`);expect(data.length).toBeGreaterThan(1000);expect(data.readUInt32BE(16)).toBe(Number(name.match(/-(375|1024|1440)\.png$/)![1]))}
 const baseline=JSON.parse(await readFile('.superpowers/grupo-5/baseline-impressao/manifest.json','utf8'))
 const hashes=[]
 for(const entry of baseline.results)for(const file of entry.files){const hash=createHash('sha256').update(await readFile(`.superpowers/grupo-5/baseline-impressao/${file.file}`)).digest('hex');expect(hash).toBe(file.sha256);hashes.push({file:file.file,sha256:hash})}
 const prior=(file:string)=>execFileSync('git',['show',`0a5dcf8:${file}`],{encoding:'utf8'}).replace(/\r\n/g,'\n')
 const current=async(file:string)=>(await readFile(file,'utf8')).replace(/\r\n/g,'\n')
 const salesPath='src/features/gestao/pages/Vendas.jsx',old=prior(salesPath),now=await current(salesPath),extracted=await current('src/features/gestao/Coupon.jsx')
 const functions=(source:string)=>{const result:Record<string,string>={};const file=ts.createSourceFile('coupon.tsx',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);function visit(node:ts.Node){if(ts.isFunctionDeclaration(node)&&node.name)result[node.name.text]=node.getText(file);ts.forEachChild(node,visit)}visit(file);return result}
 const originalFunctions=functions(old),couponFunctions=functions(extracted)
 for(const name of ['money','descricaoCupom','DescricaoCupom','imprimirCupom'])expect(couponFunctions[name]).toBe(originalFunctions[name])
 expect(functions(now).abrirPreviaCupom).toBe(originalFunctions.abrirPreviaCupom)
 const coupon=(source:string)=>source.slice(source.indexOf('<div className="card print-report cupom-report'),source.indexOf('        </div>',source.indexOf('Obrigado pela preferência. Volte sempre.'))+14)
 expect(coupon(extracted).replace(' sc-print-coupon','').replace(' data-print-document="coupon"','').replace('onClick={onClose}','onClick={() => setCupomVenda(null)}')).toBe(coupon(old))
 const printBlocks=(css:string)=>{const blocks:string[]=[];postcss.parse(css).walkAtRules('media',rule=>{if(rule.params==='print')blocks.push(rule.toString())});return blocks}
 expect(printBlocks(await current('src/components/design-system/components.css'))).toEqual(printBlocks(execFileSync('git',['show','a1dc5e8:src/components/design-system/components.css'],{encoding:'utf8'}).replace(/\r\n/g,'\n')))
 expect(await current('src/features/gestao/Brand.jsx')).toBe(prior('src/features/gestao/Brand.jsx'))
 await writeFile(`${output}/verificacao-cupom.json`,JSON.stringify({againstCommit:'0a5dcf8',baselineFiles:hashes,couponJSX:'preserved except explicit print marker and close callback extraction',couponFunctions:'identical',printBlocks:'isolated in substep3; covered by PDF/text/pixel comparisons',designSystemCSS:'print blocks unchanged since approved a1dc5e8; operational additions authorized in final migration',physicalPaper:'pendente; decisão adiada pelo usuário'},null,2))
 await writeFile(`${output}/manifest.json`,JSON.stringify({locale:'pt-BR',timezone:'America/Sao_Paulo',screens:files,syntheticData:true},null,2))
 await writeFile(`${output}/index.html`,`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Subetapa2</title><style>body{font:16px system-ui;background:#f7f3ee;color:#2b1b22;margin:24px}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:24px}article{background:white;padding:16px;border-radius:12px}img{width:100%}</style><h1>Subetapa 2 · Detalhe e Vendas</h1><p>17 capturas · pt-BR · dados fictícios</p><main>${files.map(file=>`<article><h2>${file}</h2><a href="${file}"><img src="${file}" alt="${file}">Abrir captura</a></article>`).join('')}</main></html>`)
})
