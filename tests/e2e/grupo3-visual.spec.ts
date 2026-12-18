import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { mkdir, writeFile, stat } from 'node:fs/promises'
import { emptySummary, fullSummary } from './fixtures/etapa2'
import { month, envelopes, costs, ingredients, taxes, statements } from './fixtures/grupo2'
import { employees, payroll, advances, daily } from './fixtures/grupo3'

async function login(page:Page) {
  expect((await page.request.post('/api/auth/login',{data:{usuario:'e2e-admin',senha:process.env.E2E_PASSWORD || 'test-only-local-password'}})).status()).toBe(200)
}
async function fixtures(page:Page, filled:boolean) {
 await page.route('**/api/gestao/**', route => {
  const endpoint=new URL(route.request().url()).pathname.replace('/api/gestao','')
  if(endpoint==='/conciliacao/parse-extratos') return route.fulfill({json:{arquivos:statements}})
  if(route.request().method()!=='GET') return route.fulfill({status:409,json:{error:'Mutação não preparada no teste'}})
  const data:Record<string,unknown>={
   '/dashboard/resumo':filled?fullSummary:emptySummary,
   '/funcionarios':filled?employees:[], '/caixa':filled?envelopes:[],
   '/vendas':filled?[{id:'foto-venda',data:`${month}-03`,semana:1,valor:4200}]:[],
   '/custos':filled?costs:[], '/envelope':{resumo:[],retiradas:[]},
   '/folha':filled?payroll:[], '/vales':filled?advances:[], '/diarias':filled?daily:[],
   '/custos/fechamento':null, '/custos/sugestoes':{categorias:[],descricoes:[]},
   '/custos/insumos':filled?ingredients:[], '/custos/impostos':filled?taxes:[]
  }
  return endpoint in data ? route.fulfill({json:data[endpoint]}) : route.fulfill({json:[]})
 })
}
const screens=[
 {name:'dashboard',url:'/admin/dashboard',title:'Dashboard (Visão Geral)',ready:'Resultados do período'},
 {name:'envelopes',url:'/admin/envelopes',title:'Envelopes',ready:'Registrar retirada relacionada à folha'},
 {name:'funcionarios',url:'/admin/funcionarios',title:'Funcionários',ready:'Equipe cadastrada'},
 {name:'folha',url:'/admin/folha',title:'Folha de pagamento',ready:'Adicionar lançamento'},
 {name:'vales',url:'/admin/vales',title:'Vales e adiantamentos',ready:'Registrar vale'},
 {name:'diarias',url:'/admin/diarias',title:'Diárias e diaristas',ready:'Registrar diária'},
]
const extras=[{name:'custos',url:'/admin/custos',title:'Custos',ready:'Registrar custo'}, {name:'conciliacao',url:'/admin/conciliacao',title:'Conciliação bancária',ready:'Importar extratos'}]
for(const screen of [...screens,...extras]) test(`${screen.name}: empty/data in375/1440 with accessible compact rows`, async({page})=>{
 await login(page)
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message))
 for(const filled of [false,true]) {
  await page.unrouteAll({behavior:'wait'});await fixtures(page,filled);await page.goto(screen.url)
  await expect(page.getByRole('heading',{name:screen.title,exact:true})).toBeVisible()
  await expect(page.getByRole('heading',{name:screen.ready,exact:true}).first()).toBeVisible()
  if(screen.name==='dashboard') await expect(page.getByText('Período selecionado: 01/11/2026 a 30/11/2026',{exact:true})).toBeVisible()
  if(screen.name==='funcionarios' && filled) await expect(page.getByRole('table')).toContainText('Daniela Costa')
  if(screen.name==='folha' && filled) { await expect(page.getByRole('table',{name:'Lançamentos da folha',exact:true})).toContainText('Daniela Costa');await page.getByRole('button',{name:/Gasto com folha por período/}).click() }
  if(screen.name==='vales' && filled) await expect(page.getByRole('table')).toContainText('Adiantamento de demonstração')
  if(screen.name==='diarias' && filled) await expect(page.getByRole('table')).toContainText('Apoio à confeitaria')
  if(screen.name==='custos' && filled) await page.getByRole('button',{name:'Expandir Todas',exact:true}).click()
  if(screen.name==='conciliacao' && filled) {
   await page.getByLabel('Extratos',{exact:true}).setInputFiles({name:'demo.csv',mimeType:'text/csv',buffer:Buffer.from('demo')})
   await expect(page.getByText('extrato-confeitaria.csv',{exact:true})).toBeVisible()
   while(await page.locator('.sc-accordion-trigger[aria-expanded="false"]').count()) await page.locator('.sc-accordion-trigger[aria-expanded="false"]').first().click()
  }
  for(const width of [375,1440]) {
   await page.setViewportSize({width,height:width===375?812:1000});await page.evaluate(()=>document.fonts.ready)
   await page.evaluate(()=>scrollTo(0,0))
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
   expect(await page.locator('.sc-button').evaluateAll(elements=>elements.filter(el=>el.getClientRects().length).every(el=>el.getBoundingClientRect().height>=44))).toBe(true)
   expect(await page.locator('.sc-table').evaluateAll(elements=>elements.every(el=>el.scrollWidth<=el.clientWidth+1))).toBe(true)
   const audit=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()
   expect(audit.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)}))).toEqual([])
   const prefix=`.superpowers/grupo-3/${screen.name}-${filled?'com-dados':'vazio'}-${width}`
   await page.screenshot({path:`${prefix}.png`,fullPage:true,animations:'disabled',style:'nextjs-portal{display:none!important}'})
   await page.screenshot({path:`${prefix}-preview.png`,animations:'disabled',style:'nextjs-portal{display:none!important}'})
  }
 }
 expect(errors).toEqual([])
})
test('required24 capture manifest and gallery are complete', async()=>{
 const files=screens.flatMap(screen=>['vazio','com-dados'].flatMap(state=>[375,1440].map(width=>`${screen.name}-${state}-${width}.png`)))
 expect(files).toHaveLength(24)
 for(const file of files) expect((await stat(`.superpowers/grupo-3/${file}`)).size).toBeGreaterThan(1000)
 await mkdir('.superpowers/grupo-3',{recursive:true})
 await writeFile('.superpowers/grupo-3/manifest.json',JSON.stringify({locale:'pt-BR',screens:files,extras:extras.flatMap(screen=>['vazio','com-dados'].flatMap(state=>[375,1440].map(width=>`${screen.name}-${state}-${width}.png`)))},null,2))
 await writeFile('.superpowers/grupo-3/index.html',`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Selekta Cakes · Grupo 3</title><style>body{font:16px system-ui;background:#faf7f2;color:#2b1b22;margin:24px}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:24px}article{background:white;border:1px solid #ddd;border-radius:16px;padding:16px}img{width:100%;border-radius:8px}a{color:#742c48}</style><h1>Grupo 3 — revisão visual</h1><p>24 capturas obrigatórias · pt-BR · dados fictícios · 375px e 1440px</p><main>${[...screens,...extras].map(screen=>`<article><h2>${screen.title}</h2>${['vazio','com-dados'].map(state=>[375,1440].map(width=>{const name=`${screen.name}-${state}-${width}`;return `<h3>${state} · ${width}px</h3><a href="${name}.png"><img src="${name}-preview.png" alt="${screen.title} ${state} ${width}px">Abrir captura completa</a>`}).join('')).join('')}</article>`).join('')}</main></html>`)
})
test('currency entries keep numeric contracts and linked staff APIs',async({page})=>{
 await login(page);await fixtures(page,true)
 const mutations:{endpoint:string,body:Record<string,unknown>}[]=[]
 await page.route('**/api/gestao/**',route=>{
  if(route.request().method()==='GET')return route.fallback()
  mutations.push({endpoint:new URL(route.request().url()).pathname,body:route.request().postDataJSON()})
  return route.fulfill({json:{id:'foto-created'}})
 })
 await page.goto('/admin/vales');await expect(page.getByRole('table')).toBeVisible()
 await page.getByLabel('Funcionário',{exact:true}).selectOption('foto-dani')
 await page.getByLabel('Valor total',{exact:true}).fill('1,234');await page.getByLabel('Valor total',{exact:true}).press('Tab');await expect(page.getByLabel('Valor total',{exact:true})).toHaveValue('1,234');expect(await page.getByLabel('Valor total',{exact:true}).evaluate((el:HTMLInputElement)=>el.checkValidity())).toBe(false)
 await page.getByLabel('Valor total',{exact:true}).fill('1.234,56');await page.getByLabel('Valor total',{exact:true}).press('Tab')
 await expect(page.getByLabel('Valor total',{exact:true})).toHaveValue('1.234,56')
 await page.getByLabel('Parcelas',{exact:true}).fill('3');await page.getByRole('button',{name:'Registrar vale',exact:true}).click()
 await expect.poll(()=>mutations.length).toBe(1)
 expect(mutations[0]).toMatchObject({endpoint:'/api/gestao/vales',body:{funcionario_id:'foto-dani',valor_total:1234.56,parcelas:3}})
 await page.goto('/admin/diarias');await expect(page.getByRole('table')).toBeVisible()
 await page.getByLabel('Funcionário',{exact:true}).selectOption('foto-dani');await page.getByLabel('Valor',{exact:true}).fill('120,50')
 await page.getByRole('button',{name:'Registrar diária de funcionário',exact:true}).click();await expect.poll(()=>mutations.length).toBe(2)
 expect(mutations[1]).toMatchObject({endpoint:'/api/gestao/diarias',body:{funcionario_id:'foto-dani',valor:120.5}})
 await page.getByRole('button',{name:'Diarista externo',exact:true}).click();await page.getByLabel('Nome do(a) diarista',{exact:true}).fill('Prestador demo');await page.getByLabel('Valor',{exact:true}).fill('150,75')
 await page.getByRole('button',{name:'Registrar diária de diarista',exact:true}).click();await expect.poll(()=>mutations.length).toBe(3)
 expect(mutations[2]).toMatchObject({endpoint:'/api/gestao/custos',body:{categoria:'Diarista',fornecedor:'Prestador demo',valor:150.75,descricao:'Diarista - Prestador demo'}})
 await page.goto('/admin/folha');await expect(page.getByRole('table',{name:'Lançamentos da folha',exact:true})).toBeVisible()
 await page.getByLabel('Funcionário',{exact:true}).selectOption('foto-dani');await page.getByLabel('Salário líquido',{exact:true}).fill('2.200,00');await page.getByLabel('Vale (desconto)',{exact:true}).fill('100,00')
 await page.getByRole('button',{name:'Adicionar lançamento',exact:true}).click();await expect.poll(()=>mutations.length).toBe(4)
 expect(mutations[3]).toMatchObject({endpoint:'/api/gestao/folha',body:{funcionario_id:'foto-dani',salario_liquido:2200,vale_descontado:100,competencia:month}})
})
test('empty cost action focuses form; compact table footer and bank import are standardized',async({page})=>{
 await login(page);await fixtures(page,false);await page.setViewportSize({width:375,height:812});await page.goto('/admin/custos')
 await expect(page.locator('.sc-empty')).toHaveCount(1)
 await page.locator('.sc-empty').getByRole('button',{name:'Registrar custo',exact:true}).click();await expect(page.getByLabel('Data',{exact:true})).toBeFocused()
 await page.unrouteAll({behavior:'wait'});await fixtures(page,true);await page.goto('/admin/custos');await page.getByRole('button',{name:'Expandir Todas',exact:true}).click()
 await expect(page.locator('.sc-table tbody').first()).toContainText('03/11/2026')
 expect(await page.locator('.sc-table tfoot').first().locator('td:visible').count()).toBe(2)
 await expect(page.locator('.sc-table caption').first()).toHaveClass(/sc-sr-only/)
 await page.goto('/admin/conciliacao');await expect(page.locator('.sc-empty')).toHaveCount(1)
 await expect(page.getByLabel('Banco',{exact:true})).toHaveAttribute('placeholder','Opcional')
 await expect(page.getByText('Preencha se o cabeçalho do extrato não identificar o banco',{exact:true})).toBeVisible()
 const cards=page.locator('.sc-stat');await expect(cards).toHaveCount(5)
 const bounds=await cards.evaluateAll(elements=>elements.map(el=>el.getBoundingClientRect().width))
 expect(bounds[4]).toBeGreaterThan(bounds[0]*1.9)
 await page.setViewportSize({width:1440,height:1000})
 const tops=await cards.evaluateAll(elements=>elements.map(el=>el.getBoundingClientRect().top));expect(new Set(tops).size).toBe(1)
})

test('mobile table actions do not overlap details and dates stay Portuguese',async({page})=>{
 await login(page);await fixtures(page,true);await page.setViewportSize({width:375,height:812});await page.goto('/admin/funcionarios');await expect(page.getByRole('table')).toBeVisible()
 const row=page.locator('.sc-table tbody tr').first()
 const detail=await row.locator('[data-mobile-part="detail"]').boundingBox()
 const actions=await row.locator('[data-mobile-part="actions"]').boundingBox()
 expect(detail&&actions&&actions.y>=detail.y+detail.height).toBeTruthy()
 const admission=page.getByLabel('Data de admissão',{exact:true})
 await expect(admission).toHaveAttribute('placeholder','dd/mm/aaaa')
 await admission.fill('10/03/2025');await admission.press('Tab');await expect(admission).toHaveValue('10/03/2025')
})
test('staff removals confirm/cancel and date-picker correction unblocks the form',async({page})=>{
 await login(page);await fixtures(page,true)
 const deleted:string[]=[]
 await page.route('**/api/gestao/**',route=>{if(route.request().method()!=='DELETE')return route.fallback();deleted.push(new URL(route.request().url()).pathname);return route.fulfill({json:{ok:true}})})
 for(const [screen,expected] of [['vales','/api/gestao/vales/foto-vale'],['diarias','/api/gestao/diarias/foto-diaria']]) {
  await page.goto(`/admin/${screen}`);await page.getByRole('button',{name:/^Remover/}).first().click()
  const dialog=page.getByRole('dialog',{name:'Confirmar ação',exact:true});await expect(dialog).toBeVisible()
  await dialog.getByRole('button',{name:'Cancelar',exact:true}).click();expect(deleted).not.toContain(expected)
  await page.getByRole('button',{name:/^Remover/}).first().click();await dialog.getByRole('button',{name:'Confirmar',exact:true}).click();await expect.poll(()=>deleted.includes(expected)).toBe(true)
 }
 await page.goto('/admin/funcionarios');const date=page.getByLabel('Data de admissão',{exact:true});await date.fill('invalida');await date.press('Tab')
 await page.locator('.sc-native-date').fill('2025-03-10');await expect(date).toHaveValue('10/03/2025')
 expect(await date.evaluate((el:HTMLInputElement)=>el.checkValidity())).toBe(true)
 await page.goto('/admin/folha');await expect(page.getByLabel('Competência do lançamento: mês',{exact:true})).toHaveAttribute('required','')
})
test('payroll imports retain preview edits, competence and separate contractor control',async({page})=>{
 await login(page);await fixtures(page,true)
 const applied:{endpoint:string,body:Record<string,unknown>}[]=[]
 await page.route('**/api/gestao/folha/**',route=>{
  const endpoint=new URL(route.request().url()).pathname
  if(endpoint.endsWith('/parse-banco-horas')) return route.fulfill({json:{funcionarios:[{nome:'Daniela Costa',funcionario_id:'foto-dani',hora_extra:100,horas:2,strHora:'02:00',linha_original:'Dani 02:00'}],diaristas:[{nome:'Prestadora demo',hora_extra:50,horas:1,strHora:'01:00',linha_original:'Prestadora demo 01:00'}]}})
  if(endpoint.endsWith('/parse-folha-contabilidade')) return route.fulfill({json:{competencia:month,funcionarios:[{nome:'Daniela Costa',funcionario_id:'foto-dani',nome_pdf:'DANIELA COSTA',salario_liquido:2200}]}})
  if(route.request().method()==='GET') return route.fallback()
  applied.push({endpoint,body:route.request().postDataJSON()});return route.fulfill({json:{atualizados:1,criados:0}})
 })
 await page.goto('/admin/folha');await expect(page.getByRole('table',{name:'Lançamentos da folha',exact:true})).toBeVisible()
 await page.getByRole('button',{name:'Importar banco de horas',exact:true}).click()
 let modal=page.getByRole('dialog',{name:'Importar banco de horas',exact:true})
 await modal.getByLabel('Texto do relatório',{exact:true}).fill('Relatório de demonstração')
 await modal.getByRole('button',{name:'Analisar arquivo ou texto',exact:true}).click()
 await expect(modal.getByRole('heading',{name:'Diaristas e prestadores (1)',exact:true})).toBeVisible()
 await modal.getByLabel('Hora extra de Daniela Costa',{exact:true}).fill('125,50')
 await modal.getByRole('button',{name:/Aplicar à folha de/}).click();await expect(modal).not.toBeVisible()
 expect(applied[0]).toMatchObject({endpoint:'/api/gestao/folha/aplicar-banco-horas',body:{competencia:month,itens:[{nome:'Daniela Costa',funcionario_id:'foto-dani',hora_extra:125.5}]}})
 expect((applied[0].body.itens as unknown[])).toHaveLength(1)
 await page.getByRole('button',{name:'Pré-preencher via PDF',exact:true}).click()
 modal=page.getByRole('dialog',{name:'Pré-preencher folha via PDF',exact:true})
 await modal.getByLabel('Arquivo da contabilidade',{exact:true}).setInputFiles({name:'folha-demo.pdf',mimeType:'application/pdf',buffer:Buffer.from('demo')})
 await modal.getByRole('button',{name:'Ler PDF da contabilidade',exact:true}).click()
 await modal.getByLabel('Salário líquido de Daniela Costa',{exact:true}).fill('2.350,75')
 await modal.getByRole('button',{name:/Confirmar e pré-preencher/}).click();await expect(modal).not.toBeVisible()
 expect(applied[1]).toMatchObject({endpoint:'/api/gestao/folha/aplicar-folha-contabilidade',body:{competencia:month,itens:[{funcionario_id:'foto-dani',salario_liquido:2350.75}]}})
 await page.getByRole('button',{name:'Marcar todas como pagas',exact:true}).click();await page.getByRole('dialog',{name:'Confirmar ação',exact:true}).getByRole('button',{name:'Confirmar',exact:true}).click()
 await expect.poll(()=>applied.length).toBe(3);expect(applied[2]).toEqual({endpoint:'/api/gestao/folha/marcar-todas-pagas',body:{}})
})
test('employee edits keep salary/status contracts and month filters only change the view',async({page})=>{
 await login(page);await fixtures(page,true)
 let updated:Record<string,unknown>|undefined
 await page.route('**/api/gestao/funcionarios/*',route=>{updated=route.request().postDataJSON();return route.fulfill({json:{id:'foto-dani'}})})
 await page.goto('/admin/funcionarios');await expect(page.getByRole('table')).toContainText('Daniela Costa')
 await page.getByLabel('Mês de admissão: mês',{exact:true}).selectOption('03');await page.getByLabel('Mês de admissão: ano',{exact:true}).fill('2025');await page.getByLabel('Mês de admissão: ano',{exact:true}).press('Tab');await expect(page.getByRole('table')).toContainText('Daniela Costa')
 await page.getByLabel('Mês de admissão: mês',{exact:true}).selectOption('04');await expect(page.getByRole('heading',{name:'Nenhuma admissão neste mês',exact:true})).toBeVisible()
 await page.getByRole('button',{name:'Ver todos',exact:true}).click();await page.getByRole('button',{name:'Editar',exact:true}).first().click()
 const form=page.locator('.sc-card').filter({has:page.getByRole('heading',{name:'Editar funcionário',exact:true})})
 await form.getByLabel('Salário base',{exact:true}).fill('1,234');await form.getByLabel('Salário base',{exact:true}).press('Tab');await form.getByLabel('Data de admissão',{exact:true}).fill('invalida');await page.getByRole('button',{name:'Editar',exact:true}).nth(1).click();expect(await form.getByLabel('Salário base',{exact:true}).evaluate((el:HTMLInputElement)=>el.checkValidity())).toBe(true);expect(await form.getByLabel('Data de admissão',{exact:true}).evaluate((el:HTMLInputElement)=>el.checkValidity())).toBe(true);await page.getByRole('button',{name:'Editar',exact:true}).first().click()
 await form.getByLabel('Salário base',{exact:true}).fill('2.350,75');await form.getByLabel('Status',{exact:true}).selectOption('0');await form.getByRole('button',{name:'Salvar alterações',exact:true}).click()
 await expect.poll(()=>updated).toBeTruthy();expect(updated).toMatchObject({nome:'Dani',salario_base:2350.75,insalubridade:324.2,produtividade:120,data_admissao:'2025-03-10',ativo:0})
 await page.goto('/admin/vales');await expect(page.getByRole('table')).toBeVisible();await page.getByLabel('Mês de referência: mês',{exact:true}).selectOption('01');await expect(page.getByRole('heading',{name:'Nenhum vale encontrado',exact:true})).toBeVisible();await page.getByRole('button',{name:'Ver todo o histórico',exact:true}).click();await expect(page.getByRole('table')).toContainText('300,00')
})
