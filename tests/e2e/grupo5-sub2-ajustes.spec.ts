import {test,expect,type Page} from '@playwright/test'
import {detailCases,sales,weeks,previewOrder} from './fixtures/grupo5-sub2'
async function open(page:Page,screen='vendas',filled=true) {
 expect((await page.request.post('/api/auth/login',{data:{usuario:'e2e-admin',senha:process.env.E2E_PASSWORD||'test-only-local-password'}})).status()).toBe(200)
 await page.route('**/api/gestao/**',route=>{
  const path=new URL(route.request().url()).pathname.replace('/api/gestao','')
  if(route.request().method()==='DELETE'&&path==='/vendas/semana')return route.fulfill({status:404,json:{error:'Registro não encontrado.'}})
  if(path==='/vendas/parse-lista-semana')return route.fulfill({json:{previaId:'ajuste-preview',pedidos:[previewOrder]}})
  return route.fulfill({json:path==='/pedidos/detalhe-demo'?detailCases.find(c=>c.name===screen)?.value:path==='/vendas'?(filled?sales:[]):path==='/vendas/semanas'?(filled?weeks:[]):path==='/vendas/fechamento'?null:[]})
 })
 await page.goto(screen==='vendas'?'/admin':'/admin/pedidos/detalhe-demo')
 if(screen==='vendas'){await page.getByRole('tab',{name:'Vendas e semanas'}).click();await expect(page.getByRole('heading',{name:'Painel de vendas',exact:true})).toBeVisible()}
 else await expect(page.getByRole('heading',{name:'Pedido #1101',exact:true})).toBeVisible()
}
test('reversed payment is muted and struck, exposes API reason, compact mobile action has44px',async({page})=>{
 await page.setViewportSize({width:375,height:812});await open(page,'com-estorno')
 await expect(page.getByLabel('Valor',{exact:true})).toBeVisible()
 await expect(page.getByText('Parcial',{exact:true})).toBeVisible()
 await expect(page.getByText('Cancelamento solicitado pela cliente.',{exact:true})).toBeVisible()
 const reverse=page.getByRole('button',{name:'Estornar',exact:true});expect(await reverse.evaluate(el=>el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44)
 await expect(reverse).toHaveClass(/sc-button--danger/)
 const reversed=page.getByRole('row').filter({has:page.getByText('Estornado',{exact:true})})
 expect(await reversed.locator('s, del, [data-reversed="true"]').count()).toBeGreaterThan(0)
})
test('sales only actions and empty state explain new order without duplicate upload',async({page})=>{
 await open(page,'vendas',false)
 await expect(page.getByRole('link',{name:/Executar rota/})).toHaveCount(0)
 await expect(page.getByRole('heading',{name:'Registro rápido de venda',exact:true})).toBeVisible()
 await expect(page.getByRole('heading',{name:'Maiores vendas',exact:true})).toHaveCount(0)
 await expect(page.getByRole('button',{name:'Importar lista',exact:true})).toHaveCount(0)
 await expect(page.getByLabel('Cliente',{exact:true})).toHaveAttribute('placeholder','Nome do cliente')
 await expect(page.getByLabel('Pessoas',{exact:true})).toHaveAttribute('placeholder','Ex.: 20')
 await expect(page.getByLabel('Telefone',{exact:true})).toHaveAttribute('placeholder','(85) 99999-0000')
 await expect(page.locator('.sc-vendas .sc-card .sc-empty')).toHaveCount(1)
})
test('weekly undo remains confirmed and its404 becomes explicit visible failure',async({page})=>{
 await open(page);await page.getByRole('button',{name:/1ª Semana/}).click()
 await page.getByRole('button',{name:'Desfazer semana',exact:true}).click()
 await expect(page.getByRole('dialog',{name:'Confirmar ação'})).toBeVisible()
 await page.getByRole('button',{name:'Confirmar',exact:true}).click()
 await expect(page.locator('.sc-vendas').getByRole('alert')).toContainText(/Não foi possível desfazer/)
 await expect(page.getByRole('button',{name:/1ª Semana/})).toBeVisible()
})
for(const width of [1024,1440])test(`import preview value is fully visible at${width}`,async({page})=>{
 await page.setViewportSize({width,height:1000});await open(page)
 await page.locator('#lista-nova-semana').setInputFiles({name:'demo.csv',mimeType:'text/csv',buffer:Buffer.from('cliente,valor\nExemplo,200')})
 const dialog=page.getByRole('dialog');await expect(dialog.getByText(previewOrder.cliente,{exact:true})).toBeVisible()
 const box=await dialog.boundingBox(),value=dialog.getByRole('cell',{name:/R\$\s*200,00/});await expect(value).toBeVisible()
 const cell=await value.boundingBox();expect(cell!.x+cell!.width).toBeLessThanOrEqual(box!.x+box!.width)
 expect(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true)
 expect(await dialog.locator('.sc-table-wrap').evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true)
})
