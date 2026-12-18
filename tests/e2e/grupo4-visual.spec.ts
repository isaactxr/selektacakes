import {test,expect,type Page} from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {crm,products,history} from './fixtures/grupo4'
async function login(page:Page,user='e2e-admin') {expect((await page.request.post('/api/auth/login',{data:{usuario:user,senha:process.env.E2E_PASSWORD||'test-only-local-password'}})).status()).toBe(200)}
async function fixtures(page:Page,filled=true) {
 await page.route('**/api/gestao/**',route=>{
  const endpoint=new URL(route.request().url()).pathname.replace('/api/gestao','')
  if(route.request().method()!=='GET')return route.fulfill({status:409,json:{error:'Mutação não preparada no teste'}})
  if(endpoint==='/produtos')return route.fulfill({json:filled?products:[]})
  if(endpoint==='/crm')return route.fulfill({json:filled?crm:{clientes:[],clientesRecorrentes:[],produtosMaisPedidos:[]}})
  if(endpoint.match(/^\/crm\/[^/]+\/pedidos$/))return route.fulfill({json:filled?history:[]})
  return route.fulfill({json:[]})
 })
}
test('CurrencyField preserves nonnegative price validation in text entry',async({page})=>{
 await login(page);await page.goto('/design-system')
 const field=page.getByLabel('Valor em reais',{exact:true});await field.fill('-10,50');await field.press('Tab')
 expect(await field.evaluate((el:HTMLInputElement)=>el.checkValidity())).toBe(false)
 await field.fill('1.234,56');await field.press('Tab');await expect(field).toHaveValue('1.234,56')
 expect(await field.evaluate((el:HTMLInputElement)=>el.checkValidity())).toBe(true)
})
const screens=[{name:'clientes',title:'Clientes'},{name:'produtos',title:'Produtos e preços'}]
for(const screen of screens)test(`${screen.name}: complete screenshots empty/data375/1440`,async({page})=>{
 await login(page);const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message))
 for(const filled of [false,true]) {
  await page.unrouteAll({behavior:'wait'});await fixtures(page,filled);await page.goto(`/admin/${screen.name}`)
  await expect(page.getByRole('heading',{name:screen.title,exact:true})).toBeVisible()
  if(filled) await expect(page.getByText(screen.name==='clientes'?'Ana Ribeiro':'Bolo de chocolate artesanal',{exact:true}).first()).toBeVisible()
  else await expect(page.locator('.sc-empty')).toHaveCount(1)
  if(!filled && screen.name==='produtos') await expect(page.getByLabel('Buscar produto',{exact:true})).toHaveCount(0)
  for(const width of [375,1440]) {
   await page.setViewportSize({width,height:width===375?812:1000});await page.evaluate(()=>document.fonts.ready);await page.evaluate(()=>scrollTo(0,0))
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
   expect(await page.locator('.sc-button').evaluateAll(items=>items.filter(el=>el.getClientRects().length).every(el=>el.getBoundingClientRect().height>=44))).toBe(true)
   expect(await page.locator('.sc-table').evaluateAll(items=>items.filter(el=>el.getClientRects().length).every(el=>el.scrollWidth<=el.clientWidth+1))).toBe(true)
   const audit=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();expect(audit.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)}))).toEqual([])
   const file=`.superpowers/grupo-4/${screen.name}-${filled?'com-dados':'vazio'}-${width}`
   await page.screenshot({path:`${file}.png`,fullPage:true,animations:'disabled',style:'nextjs-portal{display:none!important}'})
   await page.screenshot({path:`${file}-preview.png`,animations:'disabled',style:'nextjs-portal{display:none!important}'})
   await page.locator('.sc-page-header').getByRole('button',{name:screen.name==='clientes'?'Novo cliente':'Adicionar produto',exact:true}).click()
   const creation=page.getByRole('dialog',{name:screen.name==='clientes'?'Novo cliente':'Novo produto',exact:true})
   await expect(creation).toBeVisible()
   await page.screenshot({path:`${file}-cadastro.png`,fullPage:false,animations:'disabled',style:'nextjs-portal{display:none!important}'})
   await creation.getByRole('button',{name:'Cancelar',exact:true}).click()
   if(filled && screen.name==='clientes') {
    const opener=page.getByRole('button',{name:'Ver histórico de Ana Ribeiro',exact:true}).filter({visible:true})
    await opener.click();const drawer=page.getByRole('dialog',{name:'Histórico de Ana Ribeiro',exact:true})
    await expect(drawer.getByRole('table')).toContainText('#120')
    await expect(drawer).toContainText('(85) 99999-0001')
    const box=await drawer.boundingBox();expect(box!.height).toBe(width===375?812:1000)
    if(width===375)expect(box!.width).toBe(375)
    const close=drawer.getByRole('button',{name:'Fechar histórico',exact:true});await expect(close).toBeFocused()
    await close.press('Shift+Tab');await expect(drawer.getByRole('button',{name:'Fechar',exact:true})).toBeFocused()
    await close.focus();await drawer.evaluate(el=>el.scrollTop=0)
    expect(box!.y).toBe(0)
    await page.screenshot({path:`${file}-historico.png`,fullPage:false,animations:'disabled',style:'nextjs-portal{display:none!important}'})
    await close.click();await expect(opener).toBeFocused()
    await expect(page.getByText('***.***.***-00',{exact:false}).filter({visible:true}).first()).toBeVisible()
    await expect(page.getByText('Telefone não informado',{exact:true})).toHaveCount(0)
   }

  }
 }
 expect(errors).toEqual([])
})
test('manifest confirms all18 mandatory PNGs and widths',async()=>{
 const files=screens.flatMap(screen=>['vazio','com-dados'].flatMap(state=>[375,1440].map(width=>`${screen.name}-${state}-${width}.png`)))
 files.push(...screens.flatMap(screen=>['vazio','com-dados'].flatMap(state=>[375,1440].map(width=>`${screen.name}-${state}-${width}-cadastro.png`))),... [375,1440].map(width=>`clientes-com-dados-${width}-historico.png`))
 expect(files).toHaveLength(18)
 for(const name of files){const data=await readFile(`.superpowers/grupo-4/${name}`);expect(data.length).toBeGreaterThan(1000);expect(data.readUInt32BE(16)).toBe(Number(name.match(/-(375|1440)(?:-(?:cadastro|historico))?\.png$/)![1]))}
 await mkdir('.superpowers/grupo-4',{recursive:true});await writeFile('.superpowers/grupo-4/manifest.json',JSON.stringify({locale:'pt-BR',screens:files},null,2))
 await writeFile('.superpowers/grupo-4/index.html',`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Selekta Cakes · Grupo4</title><style>body{font:16px system-ui;background:#f7f3ee;color:#2b1b22;margin:24px}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:24px}article{background:white;border:1px solid #eadfd8;border-radius:14px;padding:16px}img{width:100%}a{color:#8e3b58}</style><h1>Grupo4 — Clientes e Produtos e preços</h1><p>18 capturas obrigatórias · pt-BR · dados fictícios</p><main>${files.map(file=>`<article><h2>${file.replace('.png','')}</h2><a href="${file}"><img src="${file}" alt="${file}">Abrir captura completa</a></article>`).join('')}</main></html>`)
})
test('catalog creation, price editing, filters and status confirmation preserve payloads',async({page})=>{
 await login(page);await fixtures(page)
 const sent:{method:string,endpoint:string,body:Record<string,unknown>}[]=[]
 await page.route('**/api/gestao/**',route=>{if(route.request().method()==='GET')return route.fallback();sent.push({method:route.request().method(),endpoint:new URL(route.request().url()).pathname,body:route.request().postDataJSON()});return route.fulfill({json:{id:'foto-novo'}})})
 await page.goto('/admin/produtos');await expect(page.getByRole('table')).toBeVisible()
 await page.getByLabel('Buscar produto',{exact:true}).fill('chocolate');await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(1)
 await page.getByLabel('Buscar produto',{exact:true}).fill('')
 const filters=page.locator('.sc-product-list');await filters.getByLabel('Status',{exact:true}).selectOption('inativos');await expect(page.getByRole('table')).toContainText('Caixa de mimos especial');await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(1)
 await filters.getByLabel('Status',{exact:true}).selectOption('todos')
 await page.getByRole('button',{name:'Editar Bolo de chocolate artesanal',exact:true}).click()
 let dialog=page.getByRole('dialog',{name:'Editar produto',exact:true})
 await dialog.getByLabel('Preço de referência',{exact:true}).fill('999,99');await dialog.getByRole('button',{name:'Cancelar',exact:true}).click();expect(sent).toEqual([])
 await page.getByRole('button',{name:'Editar Bolo de chocolate artesanal',exact:true}).click();dialog=page.getByRole('dialog',{name:'Editar produto',exact:true})
 await dialog.getByLabel('Preço de referência',{exact:true}).fill('-1,00');await dialog.getByRole('button',{name:'Salvar produto',exact:true}).click();expect(sent).toEqual([]);await expect(dialog).toBeVisible()
 await dialog.getByLabel('Preço de referência',{exact:true}).fill('1.234,56');await dialog.getByRole('button',{name:'Salvar produto',exact:true}).click();await expect(dialog).not.toBeVisible()
 expect(sent).toEqual([{method:'PUT',endpoint:'/api/gestao/produtos/foto-bolo',body:{preco_referencia:1234.56}}])
 await page.getByRole('button',{name:'Inativar Bolo de chocolate artesanal',exact:true}).click()
 let confirmation=page.getByRole('dialog',{name:'Confirmar ação',exact:true});await confirmation.getByRole('button',{name:'Cancelar',exact:true}).click();expect(sent).toHaveLength(1)
 await page.getByRole('button',{name:'Inativar Bolo de chocolate artesanal',exact:true}).click();confirmation=page.getByRole('dialog',{name:'Confirmar ação',exact:true});await confirmation.getByRole('button',{name:'Confirmar',exact:true}).click();await expect.poll(()=>sent.length).toBe(2)
 expect(sent[1]).toEqual({method:'PUT',endpoint:'/api/gestao/produtos/foto-bolo',body:{ativo:0}})
 await page.getByRole('button',{name:'Ativar Caixa de mimos especial',exact:true}).click();await expect.poll(()=>sent.length).toBe(3);expect(sent[2].body).toEqual({ativo:1})
 await expect(page.locator('form')).toHaveCount(0)
 await page.getByRole('button',{name:'Adicionar produto',exact:true}).click()
 const form=page.getByRole('dialog',{name:'Novo produto',exact:true})
 const category=form.getByLabel('Categoria',{exact:true});await expect(category).toHaveValue('');await expect(category).toHaveAttribute('placeholder','Ex.: Bolos');await expect(category).toHaveAttribute('list',/.+/)
 expect(await category.evaluate((el:HTMLInputElement)=>Array.from(el.list?.options||[],option=>option.value))).toEqual(['Bolos','Doces','Mimos'])
 await form.getByLabel('Produto',{exact:true}).fill('Produto de demonstração');await category.fill('Categoria livre');await form.getByLabel('Preço de referência',{exact:true}).fill('25,75');await form.getByRole('button',{name:'Salvar produto',exact:true}).click();await expect(form).not.toBeVisible();await expect.poll(()=>sent.length).toBe(4)
 expect(sent[3]).toEqual({method:'POST',endpoint:'/api/gestao/produtos',body:{nome:'Produto de demonstração',categoria:'Categoria livre',preco_referencia:25.75}})
})
test('company changes discard late customer/catalog responses',async({page})=>{
 await login(page,'e2e-multi');await fixtures(page)
 for(const screen of ['produtos','clientes']) {
  let release:(()=>void)|undefined
  const delayed=new Promise<void>(resolve=>{release=resolve})
  let observed=false
  await page.route('**/api/gestao/**',async route=>{
   const url=new URL(route.request().url());const resource=url.pathname.replace('/api/gestao','')
   if(resource!==(screen==='produtos'?'/produtos':'/crm'))return route.fallback()
   if(url.searchParams.get('empresa_id')==='1') {observed=true;await delayed;return route.fulfill({json:screen==='produtos'?products:crm})}
   return route.fulfill({json:screen==='produtos'?[{...products[0],id:'empresa2-produto',nome:'Produto outra empresa'}]:{clientes:[{...crm.clientes[0],id:'empresa2-cliente',nome:'Cliente outra empresa'}],clientesRecorrentes:[],produtosMaisPedidos:[]}})
  })
  await page.context().addCookies([{name:'gestao_empresa',value:'1',url:'http://127.0.0.1:3107/'}])
  await page.goto(`/admin/${screen}`);await expect.poll(()=>observed).toBe(true)
  await page.locator('.sc-sidebar').getByLabel('Empresa',{exact:true}).selectOption('2')
  await expect(page.getByText(screen==='produtos'?'Produto outra empresa':'Cliente outra empresa',{exact:true}).first()).toBeVisible()
  release!();await page.waitForResponse(response=>response.url().includes(screen==='produtos'?'/api/gestao/produtos':'/api/gestao/crm') && new URL(response.url()).searchParams.get('empresa_id')==='1')
  await expect(page.getByText(screen==='produtos'?'Bolo de chocolate artesanal':'Ana Ribeiro',{exact:true})).toHaveCount(0)
  await page.unrouteAll({behavior:'wait'});await fixtures(page)
 }
})
test('customers search phone/name, history and create/edit keep existing IDs and payloads',async({page})=>{
 await login(page);await fixtures(page)
 const sent:{method:string,endpoint:string,body:Record<string,unknown>}[]=[]
 await page.route('**/api/gestao/**',route=>{if(route.request().method()==='GET')return route.fallback();sent.push({method:route.request().method(),endpoint:new URL(route.request().url()).pathname,body:route.request().postDataJSON()});return route.fulfill({json:{id:'cliente-criado'}})})
 await page.goto('/admin/clientes');await expect(page.getByRole('table',{name:'Clientes cadastrados',exact:true})).toBeVisible()
 await page.getByLabel('Busca',{exact:true}).fill('(85) 99999-0001');await expect(page.getByRole('table',{name:'Clientes cadastrados',exact:true}).locator('tbody tr')).toHaveCount(1)
 await page.getByLabel('Busca',{exact:true}).fill('bruno');await expect(page.getByRole('table',{name:'Clientes cadastrados',exact:true})).toContainText('Bruno Lima')
 await page.getByLabel('Busca',{exact:true}).fill('');await page.getByLabel('Contato',{exact:true}).selectOption('sem');await expect(page.getByRole('table',{name:'Clientes cadastrados',exact:true})).toContainText('Clara · demonstração')
 await page.getByLabel('Contato',{exact:true}).selectOption('todos');await page.getByRole('button',{name:'Ver histórico de Ana Ribeiro',exact:true}).click()
 const historic=page.getByRole('table',{name:'Histórico de pedidos de Ana Ribeiro',exact:true});await expect(historic).toContainText('#120');await expect(historic).toContainText('05/11/2026');await expect(historic).toContainText('12 brigadeiros');await expect(historic).toContainText('250,50')
 await page.getByRole('button',{name:'Fechar histórico',exact:true}).click()
 await page.getByRole('button',{name:'Novo cliente',exact:true}).click();let dialog=page.getByRole('dialog',{name:'Novo cliente',exact:true})
 await dialog.getByLabel('Nome',{exact:true}).fill('Nova cliente demo');await dialog.getByLabel('Telefone',{exact:true}).fill('(85) 98888-1212');await dialog.getByLabel('CPF',{exact:true}).fill('00000000000');await dialog.getByRole('button',{name:'Cadastrar cliente',exact:true}).click();await expect(dialog).not.toBeVisible()
 expect(sent[0]).toEqual({method:'POST',endpoint:'/api/gestao/clientes',body:{nome:'Nova cliente demo',telefone:'(85) 98888-1212',cpf:'00000000000'}})
 await page.getByRole('button',{name:'Editar Ana Ribeiro',exact:true}).click();dialog=page.getByRole('dialog',{name:'Editar cliente',exact:true});await dialog.getByLabel('Nome',{exact:true}).fill('Alteração cancelada');await dialog.getByRole('button',{name:'Cancelar',exact:true}).click();expect(sent).toHaveLength(1)
 await page.getByRole('button',{name:'Editar Ana Ribeiro',exact:true}).click();dialog=page.getByRole('dialog',{name:'Editar cliente',exact:true});await dialog.getByLabel('Nome',{exact:true}).fill('Ana Ribeiro atualizada');await dialog.getByRole('button',{name:'Salvar alterações',exact:true}).click();await expect(dialog).not.toBeVisible()
 expect(sent[1]).toEqual({method:'PUT',endpoint:'/api/gestao/clientes/foto-cliente-ana',body:{nome:'Ana Ribeiro atualizada',telefone:'85999990001',cpf:'00000000000'}})
})
test('customer history ignores the previous selection when its response arrives late',async({page})=>{
 await login(page);await fixtures(page)
 let release:(()=>void)|undefined;const pending=new Promise<void>(resolve=>{release=resolve})
 await page.route('**/api/gestao/crm/*/pedidos?**',async route=>{
  if(route.request().url().includes('/foto-cliente-ana/')){await pending;return route.fulfill({json:history})}
  return route.fulfill({json:[{...history[0],id:'foto-pedido-bruno',numero_pedido:201,cliente_id:'foto-cliente-bruno',tema:'Tema de Bruno'}]})
 })
 await page.goto('/admin/clientes');await page.getByRole('button',{name:'Ver histórico de Ana Ribeiro',exact:true}).click();await page.getByRole('button',{name:'Fechar histórico',exact:true}).click();await page.getByRole('button',{name:'Ver histórico de Bruno Lima',exact:true}).click()
 const table=page.getByRole('table',{name:'Histórico de pedidos de Bruno Lima',exact:true});await expect(table).toContainText('#201')
 const response=page.waitForResponse(res=>res.url().includes('/crm/foto-cliente-ana/pedidos'));release!();await response
 await expect(table).toContainText('#201');await expect(table).not.toContainText('#120')
})
test('customer creation failure keeps fields and allows a safe retry',async({page})=>{
 await login(page);await fixtures(page,false)
 let attempts=0
 await page.route('**/api/gestao/clientes?**',route=>{attempts++;return route.fulfill(attempts===1?{status:409,json:{error:'Não foi possível salvar o contato de demonstração.'}}:{json:{id:'cliente-novo'}})})
 await page.goto('/admin/clientes');await page.locator('.sc-empty').getByRole('button',{name:'Novo cliente',exact:true}).click()
 const dialog=page.getByRole('dialog',{name:'Novo cliente',exact:true});await dialog.getByLabel('Nome',{exact:true}).fill('Cliente de teste');await dialog.getByRole('button',{name:'Cadastrar cliente',exact:true}).click();await expect(dialog.getByRole('alert')).toContainText('Não foi possível salvar');await expect(dialog.getByLabel('Nome',{exact:true})).toHaveValue('Cliente de teste')
 await dialog.getByRole('button',{name:'Cadastrar cliente',exact:true}).click();await expect(dialog).not.toBeVisible();expect(attempts).toBe(2)
})
test('catalog editor keeps pending fields and failed-save error for a safe retry',async({page})=>{
 await login(page);await fixtures(page)
 let release:(()=>void)|undefined;const pending=new Promise<void>(resolve=>{release=resolve})
 const sent:Record<string,unknown>[]=[]
 await page.route('**/api/gestao/produtos/foto-bolo?**',async route=>{
  sent.push(route.request().postDataJSON())
  if(sent.length===1){await pending;return route.fulfill({status:409,json:{error:'Falha de gravação de demonstração'}})}
  return route.fulfill({json:{id:'foto-bolo'}})
 })
 await page.goto('/admin/produtos');await page.getByRole('button',{name:'Editar Bolo de chocolate artesanal',exact:true}).click()
 const dialog=page.getByRole('dialog',{name:'Editar produto',exact:true});await dialog.getByLabel('Preço de referência',{exact:true}).fill('200,00')
 const requested=page.waitForRequest(request=>request.method()==='PUT'&&request.url().includes('/produtos/foto-bolo?'))
 await dialog.getByRole('button',{name:'Salvar produto',exact:true}).click();await requested
 await expect(dialog.getByRole('button',{name:'Cancelar',exact:true})).toBeDisabled();await expect(dialog.getByLabel('Preço de referência',{exact:true})).toBeDisabled()
 await expect(dialog.getByRole('button',{name:'Fechar diálogo',exact:true})).toBeDisabled();await page.keyboard.press('Escape');await expect(dialog).toBeVisible()
 release!()
 await expect(dialog.getByRole('alert')).toContainText('Falha de gravação de demonstração')
 await expect(dialog.getByLabel('Preço de referência',{exact:true})).toHaveValue('200,00');await expect(dialog.getByLabel('Produto',{exact:true})).toHaveValue('Bolo de chocolate artesanal');await expect(dialog.getByLabel('Categoria',{exact:true})).toHaveValue('Bolos')
 await expect(dialog.getByRole('button',{name:'Salvar produto',exact:true})).toBeEnabled()
 await dialog.getByRole('button',{name:'Salvar produto',exact:true}).click();await expect(dialog).not.toBeVisible()
 expect(sent).toEqual([{preco_referencia:200},{preco_referencia:200}])
})

test('customer pending save cannot hide fields or failed-save feedback',async({page})=>{
 await login(page);await fixtures(page,false)
 let release:(()=>void)|undefined;const pending=new Promise<void>(resolve=>{release=resolve})
 await page.route('**/api/gestao/clientes?**',async route=>{await pending;return route.fulfill({status:409,json:{error:'Falha de contato de demonstração'}})})
 await page.goto('/admin/clientes');await expect(page.locator('.sc-empty')).toBeVisible();await page.locator('.sc-page-header').getByRole('button',{name:'Novo cliente',exact:true}).click()
 const dialog=page.getByRole('dialog',{name:'Novo cliente',exact:true})
 await dialog.getByLabel('Nome',{exact:true}).fill('Contato preservado')
 const request=page.waitForRequest(req=>req.method()==='POST'&&req.url().includes('/api/gestao/clientes?'))
 await dialog.getByRole('button',{name:'Cadastrar cliente',exact:true}).click();await request
 const blocked=await dialog.getByRole('button',{name:'Fechar diálogo',exact:true}).isDisabled()
 await page.keyboard.press('Escape');const remained=await dialog.isVisible()
 release!()
 expect(blocked).toBe(true);expect(remained).toBe(true)
 await expect(dialog.getByRole('alert')).toContainText('Falha de contato')
 await expect(dialog.getByLabel('Nome',{exact:true})).toHaveValue('Contato preservado')
})
