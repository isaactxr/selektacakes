import {test,expect,type Page} from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {orders} from './fixtures/grupo5-orders'
import {products} from './fixtures/grupo4'
async function login(page:Page,user='e2e-admin'){expect((await page.request.post('/api/auth/login',{data:{usuario:user,senha:process.env.E2E_PASSWORD||'test-only-local-password'}})).status()).toBe(200)}
async function fixtures(page:Page,filled=true){await page.route('**/api/gestao/**',route=>{const path=new URL(route.request().url()).pathname.replace('/api/gestao','');if(route.request().method()!=='GET')return route.fulfill({status:409,json:{error:'Mutação não preparada no teste'}});return route.fulfill({json:path==='/pedidos'?(filled?orders:[]):path==='/produtos'?products:path==='/vendas/fechamento'?null:[]})})}

test('presentation filters combine dates/status/search without changing API requests',async({page})=>{
 await login(page);await fixtures(page);const requests:string[]=[];page.on('request',r=>{if(r.url().includes('/api/gestao/pedidos?'))requests.push(r.url())})
 await page.goto('/admin');await expect(page.getByRole('table',{name:'Pedidos cadastrados',exact:true})).toBeVisible()
 const count=requests.length
 await page.getByLabel('Situação do pedido',{exact:true}).selectOption('pendente')
 await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(1)
 await page.getByLabel('Data da venda (De)',{exact:true}).fill('01/11/2026');await page.getByLabel('Data da venda (Até)',{exact:true}).fill('30/11/2026')
 await page.getByLabel('Buscar pedido',{exact:true}).fill('Ana');await expect(page.getByRole('table')).toContainText('Ana Ribeiro')
 await page.getByLabel('Buscar pedido',{exact:true}).fill('Bruno');await expect(page.locator('.sc-empty')).toContainText('Nenhum pedido com esses filtros')
 await page.getByRole('button',{name:'Limpar filtros',exact:true}).last().click();await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(3)
 expect(requests).toHaveLength(count);expect(new URL(requests[0]).searchParams.size).toBe(1)
})

test('legacy risks: weekly undo fails, clearing delivery retains date, and missing time is rejected',async({page})=>{
 await login(page)
 const prefix='/api/gestao',query='?empresa_id=1'
 const created=await page.request.post(`${prefix}/pedidos${query}`,{data:{nomeCliente:'Caracterização de entrega',data:'2041-03-01',valor:100,endereco:'Rua de teste, 1',dataEntrega:'2041-03-02'}});expect(created.status()).toBe(201)
 const order=await created.json()
 const updated=await page.request.put(`${prefix}/pedidos/${order.id}${query}`,{data:{dataEntrega:''}});expect(updated.status()).toBe(200)
 const after=await (await page.request.get(`${prefix}/pedidos/${order.id}${query}`)).json();expect(after.data_entrega).toBe('2041-03-02')
 const rejected=await page.request.post(`${prefix}/rota${query}`,{data:{pedidoIds:[order.id]}});expect(rejected.status()).toBe(400);expect(await rejected.json()).toHaveProperty('error')
 expect((await page.request.post(`${prefix}/vendas/semana${query}`,{data:{mes:'2041-04',semana:1,quantidadePedidos:1}})).status()).toBe(200)
 const undo=await page.request.delete(`${prefix}/vendas/semana?empresa_id=1&mes=2041-04&semana=1`);expect(undo.status()).toBe(404)
 const retained=await (await page.request.get(`${prefix}/vendas?empresa_id=1&de=2041-04-01&ate=2041-04-30`)).json();expect(retained.length).toBeGreaterThan(0)
})

test('current company remount discards old responses/draft while missing delivery time remains selectable',async({page})=>{
 await login(page,'e2e-multi');await fixtures(page)
 await page.context().addCookies([{name:'gestao_empresa',value:'1',url:'http://127.0.0.1:3107/'}])
 let release:()=>void=()=>{};const delayed=new Promise<void>(r=>{release=r});let seen=false
 await page.route('**/api/gestao/pedidos?**',async route=>{const company=new URL(route.request().url()).searchParams.get('empresa_id');if(company==='1'){seen=true;await delayed;return route.fulfill({json:[{...orders[0],nomeCliente:'Resposta anterior'}]})}return route.fulfill({json:[{...orders[0],id:'outra-empresa',nomeCliente:'Cliente empresa dois',horarioEntrega:null}]})})
 await page.goto('/admin');await expect.poll(()=>seen).toBe(true)
 await page.getByRole('button',{name:'+ Novo pedido',exact:true}).click();await page.getByLabel('Cliente',{exact:true}).fill('Rascunho preservado')
 await page.getByRole('dialog',{name:'Novo pedido',exact:true}).getByRole('button',{name:'Cancelar',exact:true}).click()
 await page.locator('.sc-sidebar').getByLabel('Empresa',{exact:true}).selectOption('2')
 await expect(page.getByRole('table')).toContainText('Cliente empresa dois')
 const checkbox=page.getByLabel('Selecionar pedido 901',{exact:true});await expect(checkbox).toBeEnabled();await checkbox.check()
 const response=page.waitForResponse(r=>r.url().includes('/api/gestao/pedidos?')&&new URL(r.url()).searchParams.get('empresa_id')==='1');release();await response
 await expect(page.getByRole('table')).toContainText('Cliente empresa dois');await expect(page.getByRole('table')).not.toContainText('Resposta anterior');await expect(page.getByLabel('Cliente',{exact:true})).toHaveCount(0)
 await expect(page.getByRole('button',{name:'Gerar rota (1)',exact:true})).toBeEnabled()
})

test('order draft and item reference total stay explicit; save preserves the original payload',async({page})=>{
 await login(page);await fixtures(page)
 const sent:any[]=[];await page.route('**/api/gestao/pedidos?**',route=>{if(route.request().method()==='GET')return route.fallback();sent.push(route.request().postDataJSON());return route.fulfill(sent.length===1?{status:409,json:{error:'Falha de demonstração, revise e tente novamente.'}}:{status:201,json:{id:'novo-demo'}})})
 await page.goto('/admin');await page.getByRole('button',{name:'+ Novo pedido',exact:true}).click()
 await page.getByLabel('Cliente',{exact:true}).fill('Cliente do rascunho');await page.getByLabel('Valor cobrado',{exact:true}).fill('100')
 await page.getByRole('button',{name:'+ Adicionar produto',exact:true}).click();await page.getByLabel('Produto 1',{exact:true}).selectOption('foto-bolo');await page.getByLabel('Quantidade 1',{exact:true}).fill('2')
 await expect(page.getByLabel('Produto 1',{exact:true}).locator('option')).toHaveCount(3)
 await expect(page.getByLabel('Valor cobrado',{exact:true})).toHaveValue(/100/)
 await page.getByRole('button',{name:'Cancelar',exact:true}).click();await page.getByRole('button',{name:'+ Novo pedido',exact:true}).click()
 await expect(page.getByLabel('Cliente',{exact:true})).toHaveValue('Cliente do rascunho');await expect(page.getByLabel('Quantidade 1',{exact:true})).toHaveValue('2')
 await page.getByRole('button',{name:'Usar total dos produtos',exact:true}).click();await expect(page.getByLabel('Valor cobrado',{exact:true})).toHaveValue('291,00')
 await page.getByLabel('Data da venda',{exact:true}).fill('07/11/2026')
 await page.getByRole('button',{name:'Salvar pedido',exact:true}).click();await expect(page.getByRole('dialog',{name:'Novo pedido',exact:true}).getByRole('alert')).toContainText('Falha de demonstração');await expect(page.getByLabel('Cliente',{exact:true})).toHaveValue('Cliente do rascunho')
 expect(sent[0]).toEqual({nomeCliente:'Cliente do rascunho',telefone:'',data:'2026-11-07',valor:'291.00',tema:'',bolo:'',pessoas:'',doces:'',endereco:'',dataEntrega:'',horarioEntrega:'',observacoes:'',itens:[{produtoId:'foto-bolo',quantidade:2}]})
 await page.getByRole('button',{name:'Salvar pedido',exact:true}).click();await expect(page.getByRole('heading',{name:'Novo pedido',exact:true})).toHaveCount(0);expect(sent[1]).toEqual(sent[0])
 await page.getByRole('button',{name:'+ Novo pedido',exact:true}).click();await expect(page.getByLabel('Cliente',{exact:true})).toHaveValue('');await expect(page.getByLabel('Produto 1',{exact:true})).toHaveCount(0)
})

test('company switch clears selected orders and form using the existing provider remount',async({page})=>{
 await login(page,'e2e-multi');await fixtures(page);await page.goto('/admin')
 await page.getByLabel('Selecionar pedido 901',{exact:true}).check();await page.getByRole('button',{name:'+ Novo pedido',exact:true}).click();await page.getByLabel('Cliente',{exact:true}).fill('Rascunho da empresa anterior')
 await page.getByRole('dialog',{name:'Novo pedido',exact:true}).getByRole('button',{name:'Cancelar',exact:true}).click()
 await page.locator('.sc-sidebar').getByLabel('Empresa',{exact:true}).selectOption('2')
 await expect(page.getByRole('table')).toBeVisible();await expect(page.getByLabel('Selecionar pedido 901',{exact:true})).not.toBeChecked()
 await expect(page.getByRole('heading',{name:'Novo pedido',exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'Gerar rota (0)',exact:true})).toHaveCount(0)
 await page.getByRole('button',{name:'+ Novo pedido',exact:true}).click();await expect(page.getByLabel('Cliente',{exact:true})).toHaveValue('')
})

test('order form validates dates/currency and removing an item does not change the manual total',async({page})=>{
 await login(page);await fixtures(page);await page.goto('/admin');await page.getByRole('button',{name:'+ Novo pedido',exact:true}).click()
 await page.getByLabel('Cliente',{exact:true}).fill('Validação demonstrativa');const value=page.getByLabel('Valor cobrado',{exact:true})
 await value.fill('-1,00');expect(await value.evaluate((e:HTMLInputElement)=>e.checkValidity())).toBe(false);await value.fill('80,00')
 const date=page.getByLabel('Data da venda',{exact:true});await date.fill('31/02/2026');expect(await date.evaluate((e:HTMLInputElement)=>e.checkValidity())).toBe(false);await date.fill('07/11/2026')
 await page.getByRole('button',{name:'+ Adicionar produto',exact:true}).click();await page.getByLabel('Produto 1',{exact:true}).selectOption('foto-doces')
 await page.getByRole('button',{name:'Remover item',exact:true}).click();await expect(value).toHaveValue('80,00');await expect(page.getByLabel('Produto 1',{exact:true})).toHaveCount(0)
 await page.getByRole('button',{name:'Cancelar',exact:true}).click();await expect(page.getByRole('button',{name:'+ Novo pedido',exact:true})).toBeFocused()
})

test('orders captures empty/data/form in375/1440 with pt-BR and accessible mobile layout',async({page})=>{
 await login(page);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await mkdir('.superpowers/grupo-5/subetapa-1',{recursive:true})
 for(const filled of [false,true]){
  await page.unrouteAll({behavior:'wait'});await fixtures(page,filled)
  for(const width of [375,1440]){
   await page.setViewportSize({width,height:width===375?812:1000});await page.goto('/admin')
   if(filled)await expect(page.getByRole('table')).toContainText('Ana Ribeiro');else await expect(page.locator('.sc-empty')).toHaveCount(1)
   for(const form of [false,true]){
    if(form){
     await page.getByRole('button',{name:'+ Novo pedido',exact:true}).click()
     if(filled){await page.getByLabel('Cliente',{exact:true}).fill('Cliente de demonstração');await page.getByLabel('Telefone',{exact:true}).fill('(85) 99999-0001');await page.getByLabel('Tema',{exact:true}).fill('Jardim encantado');await page.getByLabel('Endereço',{exact:true}).fill('Rua das Flores, 15');await page.getByLabel('Data da entrega',{exact:true}).fill('08/11/2026');await page.getByLabel('Horário',{exact:true}).fill('10:00');await page.getByRole('button',{name:'+ Adicionar produto',exact:true}).click();await page.getByLabel('Produto 1',{exact:true}).selectOption('foto-bolo');await page.getByLabel('Quantidade 1',{exact:true}).fill('2');await page.getByRole('button',{name:'Usar total dos produtos',exact:true}).click()}
    }
    await page.evaluate(()=>document.fonts.ready);await page.evaluate(()=>scrollTo(0,0))
    if(form) await page.locator('#novo-pedido').evaluate(el=>el.scrollTop=0)
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
    expect(await page.locator('.sc-orders .sc-button').evaluateAll(items=>items.filter(el=>el.getClientRects().length).every(el=>el.getBoundingClientRect().height>=44))).toBe(true)
    const violations=(await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()).violations
    expect(violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)}))).toEqual([])
    const path=`.superpowers/grupo-5/subetapa-1/pedidos-${filled?'com-dados':'vazio'}-${width}${form?'-formulario':''}.png`
    await page.screenshot({path,fullPage:!form,animations:'disabled',style:'nextjs-portal{display:none!important}'})
   }
  }
 }
 expect(errors).toEqual([])
})

test('substep1 manifest confirms all8 order captures',async()=>{
 const files=['vazio','com-dados'].flatMap(state=>[375,1440].flatMap(width=>['','-formulario'].map(form=>`pedidos-${state}-${width}${form}.png`)))
 for(const file of files){const data=await readFile(`.superpowers/grupo-5/subetapa-1/${file}`);expect(data.length).toBeGreaterThan(1000);expect(data.readUInt32BE(16)).toBe(Number(file.match(/-(375|1440)/)![1]))}
 await writeFile('.superpowers/grupo-5/subetapa-1/manifest.json',JSON.stringify({locale:'pt-BR',screens:files,synthetic:true},null,2))
 await writeFile('.superpowers/grupo-5/subetapa-1/index.html',`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Pedidos · Subetapa1</title><style>body{font:16px system-ui;background:#f7f3ee;color:#2b1b22;margin:24px}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:24px}article{background:white;padding:16px;border-radius:12px}img{width:100%}a{color:#8e3b58}</style><h1>Grupo5 · Subetapa1</h1><p>8 capturas · pt-BR · dados fictícios · 375/1440px</p><main>${files.map(file=>`<article><h2>${file}</h2><a href="${file}"><img src="${file}" alt="${file}"></a></article>`).join('')}</main></html>`)
})
