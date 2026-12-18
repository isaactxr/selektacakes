import {test,expect,Page} from '@playwright/test'

const sale={id:'sale-contract',numero_pedido:12,data:'2026-11-08',valor:1234.56,semana:2,cliente:'Cliente contrato',telefone:'85999999999',tema:'Jardim'}
const week={semana:2,quantidade:1,primeiroPedido:12,ultimoPedido:12,total:1234.56,custosQuantidade:0,custosTotal:0}
async function setup(page:Page,{empty=false,closed=false}={}) {
 expect((await page.request.post('/api/auth/login',{data:{usuario:'e2e-admin',senha:process.env.E2E_PASSWORD||'test-only-local-password'}})).status()).toBe(200)
 const writes:{method:string,path:string,body:any}[]=[]
 await page.route('**/api/gestao/**',async route=>{
  const request=route.request(),url=new URL(request.url()),path=url.pathname.replace('/api/gestao','')
  if(request.method()!=='GET') {
   writes.push({method:request.method(),path:path+((path==='/vendas/semana'&&request.method()==='DELETE')?`?mes=${url.searchParams.get('mes')}&semana=${url.searchParams.get('semana')}`:''),body:request.headers()['content-type']?.includes('application/json')?request.postDataJSON():request.postData()})
   if(path==='/vendas/parse-lista-semana')return route.fulfill({json:{previaId:'preview-contract',pedidos:[{cliente:'Importada',valor:42.5,numero_pedido:1}]}})
   return route.fulfill({json:{criados:1,atualizados:0}})
  }
  return route.fulfill({json:path==='/vendas'?(empty?[]:[sale]):path==='/vendas/semanas'?(empty?[]:[week]):path==='/vendas/fechamento'?(closed?{fechado_em:'2026-11-08',total:1234.56}:null):[]})
 })
 await page.goto('/admin');await page.getByRole('tab',{name:'Vendas e semanas'}).click()
 await expect(page.getByRole('heading',{name:'Painel de vendas',exact:true})).toBeVisible()
 return writes
}
test('sales blur sends ISO date and decimal amounts on every blur including unchanged and cleared values',async({page})=>{
 const writes=await setup(page);await page.getByRole('button',{name:/2ª Semana/}).click()
 const reopen=async()=>{await expect(page.getByRole('button',{name:/2ª Semana/})).toHaveAttribute('aria-expanded','false');await page.getByRole('button',{name:/2ª Semana/}).click()}
 const date=page.getByLabel('Data do pedido 12',{exact:true}),amount=page.getByLabel('Valor do pedido 12',{exact:true})
 await date.focus();await date.blur();await expect.poll(()=>writes.length).toBe(1);expect(writes[0]).toEqual({method:'PUT',path:'/vendas/sale-contract',body:{data:'2026-11-08'}})
 await reopen();await amount.focus();await amount.blur();await expect.poll(()=>writes.length).toBe(2);expect(writes[1].body).toEqual({valor:1234.56})
 await reopen();await amount.fill('2.345,67');await amount.blur();await expect.poll(()=>writes.length).toBe(3);expect(writes[2].body).toEqual({valor:2345.67})
 await reopen();await amount.fill('');await amount.blur();await expect.poll(()=>writes.length).toBe(4);expect(writes[3].body).toEqual({valor:0})
 await reopen();await date.fill('09/11/2026');await date.blur();await expect.poll(()=>writes.length).toBe(5);expect(writes[4].body).toEqual({data:'2026-11-09'})
})
test('week quantity dialog validates integers and preserves week creation and undo API',async({page})=>{
 const writes=await setup(page);await page.getByRole('button',{name:/2ª Semana/}).click();await page.getByRole('button',{name:'Acrescentar pedidos',exact:true}).click()
 const dialog=page.getByRole('dialog',{name:'Acrescentar pedidos à 2ª Semana'});await dialog.getByLabel('Quantidade de pedidos',{exact:true}).fill('0');await dialog.getByRole('button',{name:'Acrescentar',exact:true}).click();expect(writes).toHaveLength(0)
 await dialog.getByLabel('Quantidade de pedidos',{exact:true}).fill('3');await dialog.getByRole('button',{name:'Acrescentar',exact:true}).click();await expect.poll(()=>writes.length).toBe(1);expect(writes[0].body).toEqual({mes:'2026-11',semana:2,quantidadePedidos:3})
 await page.getByRole('button',{name:/2ª Semana/}).click();await page.getByRole('button',{name:'Desfazer semana',exact:true}).click();await page.getByRole('button',{name:'Confirmar',exact:true}).click();await expect.poll(()=>writes.length).toBe(2);expect(writes[1]).toEqual({method:'DELETE',path:'/vendas/semana?mes=2026-11&semana=2',body:null})
})

test('calendar selection saves the selected ISO date without prematurely saving the old date',async({page})=>{
 const writes=await setup(page);await page.getByRole('button',{name:/2ª Semana/}).click()
 const field=page.getByLabel('Data do pedido 12',{exact:true})
 await field.focus()
 await page.getByRole('button',{name:'Abrir calendário: Data do pedido 12',exact:true}).click()
 expect(writes).toHaveLength(0)
 await field.locator('xpath=ancestor::div[contains(@class,"sc-date-field")]').locator('input[type="date"]').fill('2026-11-10')
 await expect(field).toBeFocused()
 await page.getByRole('heading',{name:'Painel de vendas',exact:true}).click()
 await expect.poll(()=>writes.length).toBe(1)
 expect(writes[0].body).toEqual({data:'2026-11-10'})
})
test('empty sales keeps one empty state and visible creation and list import actions',async({page})=>{
 await setup(page,{empty:true});await expect(page.locator('.sc-vendas .sc-empty')).toHaveCount(1);await expect(page.getByRole('button',{name:'Registrar pedido',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Gerar nova semana',exact:true})).toBeVisible();await expect(page.getByText('Importar lista de pedidos',{exact:true})).toBeVisible()
})
test('list preview preserves multipart company and file, cancel and apply contracts',async({page})=>{
 const writes=await setup(page);page.on('dialog',dialog=>dialog.accept())
 await page.locator('#lista-nova-semana').setInputFiles({name:'pedidos.csv',mimeType:'text/csv',buffer:Buffer.from('cliente,valor\nImportada,42.5')})
 const dialog=page.getByRole('dialog',{name:'Importar lista — 2ª Semana'});await expect(dialog.getByText('Importada',{exact:true})).toBeVisible();await expect(dialog.getByRole('meter')).toHaveAttribute('aria-valuenow','100');expect(writes[0].body).toContain('name="listaFile"');expect(writes[0].body).toContain('name="empresa_id"')
 await dialog.getByRole('button',{name:'Cancelar',exact:true}).click();expect(writes).toHaveLength(1)
 await page.locator('#lista-nova-semana').setInputFiles({name:'pedidos.csv',mimeType:'text/csv',buffer:Buffer.from('cliente,valor\nImportada,42.5')});await expect(dialog.getByText('Importada',{exact:true})).toBeVisible();await dialog.getByRole('button',{name:'Gerar',exact:true}).click();await expect.poll(()=>writes.length).toBe(3);expect(writes[2].body).toEqual({mes:'2026-11',semana:2,pedidos:[{cliente:'Importada',valor:42.5,numero_pedido:1}],previaId:'preview-contract'})
})
test('month close confirms unchanged payload and closed month hides creation without changing editable server contract',async({page})=>{
 const writes=await setup(page);await page.getByRole('button',{name:'Fechar mês',exact:true}).click();await expect(page.getByRole('dialog',{name:'Confirmar ação'})).toBeVisible();expect(writes).toHaveLength(0);await page.getByRole('button',{name:'Confirmar',exact:true}).click();await expect.poll(()=>writes.length).toBe(1);expect(writes[0]).toEqual({method:'POST',path:'/vendas/fechar-mes',body:{mes:'2026-11'}})
})
test('closed month keeps original server-side edit guard and hides create actions',async({page})=>{
 const writes=await setup(page,{closed:true});await expect(page.getByText(/Mês fechado em/)).toBeVisible();await expect(page.getByRole('button',{name:'Registrar pedido',exact:true})).toHaveCount(0);await page.getByRole('button',{name:/2ª Semana/}).click();await page.getByLabel('Valor do pedido 12',{exact:true}).focus();await page.getByLabel('Valor do pedido 12',{exact:true}).blur();await expect.poll(()=>writes.length).toBe(1);expect(writes[0].body).toEqual({valor:1234.56})
})
test('quick order and new week keep original numeric payloads and omitted automatic week',async({page})=>{
 const writes=await setup(page)
 await page.getByLabel('Data',{exact:true}).fill('09/11/2026');await page.getByLabel('Cliente',{exact:true}).fill('Cliente rápida');await page.getByLabel('Telefone',{exact:true}).fill('85999990000');await page.getByLabel('Tema',{exact:true}).fill('Festa');await page.getByLabel('Bolo',{exact:true}).fill('Naked');await page.getByLabel('Pessoas',{exact:true}).fill('12');await page.getByLabel('Doces',{exact:true}).fill('6 brownies');await page.getByLabel('Valor',{exact:true}).fill('88,50');await page.getByRole('button',{name:'Registrar pedido',exact:true}).click()
 await expect.poll(()=>writes.length).toBe(1);expect(writes[0]).toEqual({method:'POST',path:'/vendas/pedido',body:{data:'2026-11-09',cliente:'Cliente rápida',telefone:'85999990000',tema:'Festa',bolo:'Naked',pessoas:12,doces:'6 brownies',valor:88.5}})
 await page.getByRole('spinbutton',{name:'Quantidade de pedidos',exact:true}).fill('4');await page.getByRole('button',{name:'Gerar nova semana',exact:true}).click();await expect.poll(()=>writes.length).toBe(2);expect(writes[1]).toEqual({method:'POST',path:'/vendas/semana',body:{mes:'2026-11',quantidadePedidos:4}})
})
test('order exclusion has one DS confirmation and keeps the same DELETE endpoint',async({page})=>{
 const writes=await setup(page);await page.getByRole('button',{name:/2ª Semana/}).click();await page.getByRole('button',{name:'Excluir pedido',exact:true}).click();await expect(page.getByRole('dialog',{name:'Confirmar ação'})).toBeVisible();expect(writes).toHaveLength(0);await page.getByRole('button',{name:'Cancelar',exact:true}).click();expect(writes).toHaveLength(0)
 await page.getByRole('button',{name:'Excluir pedido',exact:true}).click();await page.getByRole('button',{name:'Confirmar',exact:true}).click();await expect.poll(()=>writes.length).toBe(1);expect(writes[0]).toEqual({method:'DELETE',path:'/vendas/sale-contract',body:null})
})
