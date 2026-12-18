import {test,expect} from '@playwright/test'
import {orders} from './fixtures/grupo5-orders'
import {products} from './fixtures/grupo4'
const login=async(page:any)=>expect((await page.request.post('/api/auth/login',{data:{usuario:'e2e-admin',senha:process.env.E2E_PASSWORD||'test-only-local-password'}})).status()).toBe(200)
async function setup(page:any,missingTime=false){await login(page);await page.route('**/api/gestao/**',(route:any)=>{const path=new URL(route.request().url()).pathname.replace('/api/gestao','');return route.fulfill({json:path==='/pedidos'?(missingTime?orders.map(o=>({...o,horarioEntrega:null})):orders):path==='/produtos'?products:[]})});await page.goto('/admin');await expect(page.getByRole('table')).toBeVisible()}
test('mobile tabs remain side by side and the order form is fullscreen with fixed actions and24h time',async({page})=>{
 await page.setViewportSize({width:375,height:812});await setup(page)
 const open=await page.getByRole('link',{name:'Abrir →',exact:true}).first().boundingBox();expect(open!.width).toBeGreaterThanOrEqual(300)
 const tabs=page.getByRole('tablist');await expect(tabs).toBeVisible();const one=await tabs.getByRole('tab').nth(0).boundingBox(),two=await tabs.getByRole('tab').nth(1).boundingBox();expect(one!.y).toBe(two!.y)
 await expect(page.locator('.sc-page-header').getByLabel('De',{exact:true})).toHaveCount(0)
 await expect(page.getByLabel('Data da venda (De)',{exact:true})).toBeVisible()
 await expect(page.getByRole('button',{name:'Gerar rota (0)',exact:true})).toHaveCount(0)
 await page.getByRole('button',{name:'+ Novo pedido',exact:true}).click();const dialog=page.getByRole('dialog',{name:'Novo pedido',exact:true});await expect(dialog).toBeVisible()
 const box=await dialog.boundingBox();expect(box!.width).toBe(375);expect(box!.height).toBe(812);expect(box!.y).toBe(0)
 const time=dialog.getByLabel('Horário',{exact:true});await time.fill('15:30');await expect(time).toHaveValue('15:30');await expect(time).toHaveAttribute('type','text')
 await time.fill('25:00');expect(await time.evaluate((e:HTMLInputElement)=>e.checkValidity())).toBe(false);await time.fill('15:30')
 await dialog.getByRole('button',{name:'Cancelar',exact:true}).click();await page.getByRole('button',{name:'+ Novo pedido',exact:true}).click();await expect(page.getByLabel('Horário',{exact:true})).toHaveValue('15:30')
})
test('route missing-time refusal stays a server decision with a clear message and accessible checkbox',async({page})=>{
 await setup(page,true)
 await page.route('**/api/gestao/rota?**',route=>route.fulfill({status:400,json:{error:'Pedido sem dados de entrega ou indisponível para rota.'}}))
 const checkbox=page.getByLabel('Selecionar pedido 901',{exact:true});await checkbox.check();await page.getByRole('button',{name:'Gerar rota (1)',exact:true}).click()
 await expect(page.locator('.sc-orders').getByRole('alert')).toContainText(/horário/i)
 await expect(checkbox).toBeChecked()
 const label=page.locator('label').filter({has:checkbox});await expect(label.locator('span')).toHaveClass(/sc-sr-only/)
})

test('required fields expose standardized messages before submitting',async({page})=>{
 await setup(page);let sent=0;await page.route('**/api/gestao/pedidos?**',route=>{if(route.request().method()==='POST')sent++;return route.fallback()})
 await page.getByRole('button',{name:'+ Novo pedido',exact:true}).click();const dialog=page.getByRole('dialog',{name:'Novo pedido',exact:true})
 await dialog.getByRole('button',{name:'Salvar pedido',exact:true}).click()
 await expect(dialog.getByText('Informe cliente.',{exact:true})).toBeVisible();await expect(dialog.getByText('Informe valor cobrado.',{exact:true})).toBeVisible();expect(sent).toBe(0)
 await dialog.getByLabel('Cliente',{exact:true}).fill('Cliente obrigatório');await expect(dialog.getByText('Informe cliente.',{exact:true})).toHaveCount(0)
 await dialog.getByRole('button',{name:'+ Adicionar produto',exact:true}).click();await dialog.getByLabel('Produto 1',{exact:true}).selectOption('foto-bolo');await dialog.getByRole('button',{name:'Usar total dos produtos',exact:true}).click()
 await expect(dialog.getByText('Informe valor cobrado.',{exact:true})).toHaveCount(0);await expect(dialog.getByLabel('Valor cobrado',{exact:true})).not.toHaveAttribute('aria-invalid','true')
})
