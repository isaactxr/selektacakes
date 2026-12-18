import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { mkdir, writeFile, readFile } from 'node:fs/promises'
import { stock, users } from './fixtures/etapa2'
const out='.superpowers/migracao-final/novas'
const routeDemo={id:'rota-demo',criadaEm:'2026-11-08T12:00:00Z',iniciadaEm:'2026-11-08T12:10:00Z',concluida:false,indiceAtual:0,entregadorNome:'Marina Costa',paradas:[{pedidoId:'pedido-demo',numeroPedido:'901',nomeCliente:'Ana Ribeiro de Albuquerque e família',endereco:'Rua das Flores, 150, bairro Jardim da Confeitaria',horarioEntrega:'14:00',observacoes:'Entregar na portaria. Cliente de demonstração.',entregue:false},{pedidoId:'pedido-demo-2',numeroPedido:'902',nomeCliente:'Bruno Lima',endereco:'Rua do Sol, 8',horarioEntrega:'15:00',entregue:true,iniciadaEm:'2026-11-08T12:00:00Z',concluidaEm:'2026-11-08T12:09:00Z'}]}
async function setup(page:Page,filled:boolean) {
 expect((await page.request.post('/api/auth/login',{data:{usuario:'e2e-admin',senha:process.env.E2E_PASSWORD||'test-only-local-password'}})).status()).toBe(200)
 await page.route('**/api/**',route=>{
  const req=route.request(),path=new URL(req.url()).pathname
  if(req.method()!=='GET')return route.fulfill({status:409,json:{error:'Mutação não preparada no teste',erro:'Não foi possível entrar com os dados informados.'}})
  if(path==='/api/rotas')return route.fulfill({json:filled?[routeDemo]:[]})
  if(path==='/api/rota')return route.fulfill({json:filled?routeDemo:null})
  if(path==='/api/usuarios')return route.fulfill({json:filled?users:[]})
  if(path==='/api/insumos')return route.fulfill({json:filled?stock:[]})
  if(path==='/api/insumos/foto-farinha')return route.fulfill({status:filled?200:404,json:filled?stock[0]:{erro:'Não encontrado'}})
  if(path==='/api/insumos/foto-farinha/movimentacoes')return route.fulfill({json:filled?[{id:'mov-demo',tipo:'entrada',origem:'manual',quantidade:12.5,quantidadeAnterior:12,quantidadePosterior:24.5,dataHora:'2026-11-08T12:00:00Z',usuarioResponsavel:'Marina Costa',motivo:'Compra de demonstração'}]:[]})
  if(path.startsWith('/api/insumos/buscar'))return route.fulfill({json:filled?stock:[]})
  if(path.startsWith('/api/gestao/')) {
   const endpoint=path.replace('/api/gestao','')
   const data:Record<string,unknown>={
    '/insumos':filled?stock.map(x=>({...x,ativo:x.status==='ativo'})):[],
    '/fechamentos':filled?[{tipo:'vendas',competencia:'2026-10',total_centavos:1234500,fechado_em:'2026-11-01T12:00:00Z'},{tipo:'custos',competencia:'2026-10',total_centavos:345600,fechado_em:'2026-11-01T12:10:00Z'}]:[],
    '/historico':filled?[{id:'hist-demo',tipo:'pedido_cadastrado',usuario_id:'Marina Costa',criado_em:'2026-11-08T12:00:00Z'},{id:'hist-demo-2',tipo:'entrega_concluida',usuario_id:'migracao',criado_em:'2026-11-07T12:00:00Z'}]:[],
    '/acessos':filled?[users[0].id]:[]
   }
   return route.fulfill({json:data[endpoint]??[]})
  }
  return route.fallback()
 })
}
async function capture(page:Page,file:string) {
 await page.evaluate(()=>document.fonts.ready)
 await page.evaluate(()=>scrollTo(0,0))
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),file+' overflow').toBe(true)
 expect(await page.locator('.sc-button').evaluateAll(items=>items.filter(el=>el.getClientRects().length).every(el=>el.getBoundingClientRect().height>=44)),file+' toque').toBe(true)
 const audit=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()
 expect(audit.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)})),file).toEqual([])
 await page.screenshot({path:`${out}/${file}.png`,fullPage:true,animations:'disabled',style:'nextjs-portal{display:none!important}'})
}
const screens=[
 {name:'rotas',url:'/admin/rotas',title:'Entregas e rotas'},
 {name:'rota-detalhe',url:'/admin/rotas/rota-demo',title:''},
 {name:'entregador',url:'/rota',title:'Entregas'},
 {name:'insumo-detalhe',url:'/admin/estoque/foto-farinha',title:''},
 {name:'insumo-consumir',url:'/admin/estoque/consumir',title:'Registrar uso de insumo'},
 {name:'compras',url:'/admin/compras',title:'Compras'},
 {name:'fechamentos',url:'/admin/fechamentos',title:'Fechamentos mensais'},
 {name:'historico',url:'/admin/historico',title:'Histórico'},
 {name:'empresas',url:'/admin/empresas',title:'Empresas e acessos'},
]
for(const screen of screens)test(`${screen.name}: vazio e dados com axe e overflow 375/1440`,async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 for(const filled of [false,true]) {
  await page.unrouteAll({behavior:'wait'});await setup(page,filled);await page.goto(screen.url)
  await page.waitForLoadState('networkidle')
  await expect(page.locator('.sc-page-title,.sc-empty h3').first()).toBeVisible()
  await expect(page.getByRole('status').filter({hasText:/Carregando/})).toHaveCount(0)
  if(filled&&screen.name==='rotas')await expect(page.getByText('Marina Costa',{exact:true}).last()).toBeVisible()
  if(filled&&screen.name==='insumo-detalhe')await expect(page.getByRole('heading',{name:stock[0].nome,exact:true})).toBeVisible()
  if(filled&&screen.name==='empresas')await expect(page.getByRole('table')).toContainText('Marina Costa')
  if(filled&&screen.name==='compras') {
   await page.getByLabel('Fornecedor',{exact:true}).fill('Casa do Chocolate · demonstração')
   await page.getByLabel('Descrição',{exact:true}).fill('Insumos para a produção da semana')
   await page.getByLabel('Valor total',{exact:true}).fill('1.234,56')
   await page.getByLabel('Valor total',{exact:true}).press('Tab')
   await page.getByLabel('Insumo',{exact:true}).selectOption('foto-farinha')
   await page.getByLabel('Quantidade na unidade do insumo',{exact:true}).fill('12.5')
  }
  if(filled&&screen.name==='insumo-consumir') {
   await page.getByLabel('Localizar insumo',{exact:true}).fill('Farinha')
   await expect(page.getByLabel('Localizar insumo',{exact:true})).toHaveValue('Farinha')
   const response=page.waitForResponse(r=>r.url().includes('/api/insumos?q='),{timeout:10000})
   await page.getByRole('button',{name:'Buscar insumo',exact:true}).click()
   expect((await response).status()).toBe(200)
   await page.getByRole('button',{name:/Farinha de trigo especial/}).click()
   await expect(page.getByLabel('Quantidade a usar',{exact:true})).toBeVisible()
  }
  for(const width of [375,1440]) {
   await page.setViewportSize({width,height:width===375?812:1000});await capture(page,`${screen.name}-${filled?'com-dados':'vazio'}-${width}`)
   if(screen.name==='insumo-detalhe'&&filled) {
    await page.getByRole('button',{name:'Editar insumo',exact:true}).click();await expect(page.getByRole('dialog')).toBeVisible()
    await capture(page,`${screen.name}-edicao-${width}`);await page.getByRole('dialog').getByRole('button',{name:'Cancelar',exact:true}).click()
   }
  }
 }
 expect(errors).toEqual([])
})
test('login vazio preenchido erro em375/1440',async({page})=>{
 await page.route('**/api/auth/login',r=>r.fulfill({status:401,json:{erro:'Não foi possível entrar com os dados informados.'}}))
 for(const state of ['vazio','preenchido','erro']) {
  await page.goto('/login')
  if(state!=='vazio'){await page.getByLabel('Usuário',{exact:true}).fill('usuario.demo');await page.getByLabel('Senha',{exact:true}).fill('senha-demo')}
  if(state==='erro'){await page.getByRole('button',{name:'Entrar',exact:true}).click();await expect(page.getByRole('alert')).toBeVisible()}
  for(const width of [375,1440]){await page.setViewportSize({width,height:width===375?812:1000});await capture(page,`login-${state}-${width}`)}
 }
})
test('compras preserva payload decimal, quantidade e idempotência; fechamento exige confirmação',async({page})=>{
 await setup(page,true)
 const sent:{path:string;body:any}[]=[]
 await page.route('**/api/gestao/**',r=>{if(r.request().method()==='GET')return r.fallback();sent.push({path:new URL(r.request().url()).pathname,body:r.request().postDataJSON()});return r.fulfill({json:{id:'demo-created'}})})
 await page.goto('/admin/compras');await page.getByLabel('Fornecedor',{exact:true}).fill('Fornecedor demo');await page.getByLabel('Valor total',{exact:true}).fill('1.234,56');await page.getByLabel('Insumo',{exact:true}).selectOption('foto-farinha');await page.getByLabel('Quantidade na unidade do insumo',{exact:true}).fill('0.125');await page.getByRole('button',{name:'Registrar compra',exact:true}).click()
 await expect.poll(()=>sent.length).toBe(1);expect(sent[0].body).toMatchObject({valor:'1234.56',fornecedor:'Fornecedor demo',itens:[{insumoId:'foto-farinha',quantidade:0.125}]});expect(sent[0].body.chave).toMatch(/^[0-9a-f-]{36}$/)
 await page.goto('/admin/fechamentos');await page.getByRole('button',{name:'Fechar mês',exact:true}).click();await expect(page.getByRole('dialog')).toBeVisible();expect(sent.length).toBe(1)
 await page.getByRole('button',{name:'Cancelar',exact:true}).click();expect(sent.length).toBe(1)
 await page.getByRole('button',{name:'Fechar mês',exact:true}).click();await page.getByRole('button',{name:'Confirmar',exact:true}).click();await expect.poll(()=>sent.length).toBe(2);expect(sent[1].path).toBe('/api/gestao/vendas/fechar-mes')
 await page.goto('/admin/empresas');const access=page.getByLabel('Permitir acesso: Marina Costa',{exact:true});await expect(access).toBeChecked();await access.click();await expect(page.getByRole('dialog')).toBeVisible();expect(sent.length).toBe(2);await page.getByRole('button',{name:'Cancelar',exact:true}).click();await expect(access).toBeChecked()
})
test('entregador concluído em375/1440 sem alterações operacionais',async({page})=>{
 await setup(page,true)
 await page.route('**/api/rota',route=>route.fulfill({json:{...routeDemo,concluida:true,indiceAtual:2,paradas:routeDemo.paradas.map(p=>({...p,entregue:true}))}}))
 await page.goto('/rota');await expect(page.getByRole('heading',{name:'Rota concluída!',exact:true})).toBeVisible()
 for(const width of [375,1440]){await page.setViewportSize({width,height:width===375?812:1000});await capture(page,`entregador-concluida-${width}`)}
})
test('manifesto novas telas completo',async()=>{
 const files=[...screens.flatMap(s=>['vazio','com-dados'].flatMap(state=>[375,1440].map(w=>`${s.name}-${state}-${w}.png`))),...[375,1440].map(w=>`insumo-detalhe-edicao-${w}.png`),...['vazio','preenchido','erro'].flatMap(state=>[375,1440].map(w=>`login-${state}-${w}.png`))]
 files.push(...[375,1440].map(w=>`entregador-concluida-${w}.png`))
 for(const file of files){const data=await readFile(`${out}/${file}`);expect(data.length).toBeGreaterThan(1000)}
 await mkdir(out,{recursive:true});await writeFile(`${out}/manifest.json`,JSON.stringify({locale:'pt-BR',screens:files,syntheticData:true},null,2))
})
