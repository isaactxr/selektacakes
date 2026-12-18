import {test,expect} from '@playwright/test'
test('payment API preserves partial/paid/excess/idempotency and reason-required reversal',async({request})=>{
 expect((await request.post('/api/auth/login',{data:{usuario:'e2e-admin',senha:process.env.E2E_PASSWORD||'test-only-local-password'}})).status()).toBe(200)
 const base='/api/gestao',q='?empresa_id=1'
 const created=await request.post(`${base}/pedidos${q}`,{data:{nomeCliente:'Contrato financeiro fictício',data:'2042-05-01',valor:100}});expect(created.status()).toBe(201);const order=await created.json()
 const pay=async(valor:string,chave:string)=>request.post(`${base}/pedidos/${order.id}/pagamentos${q}`,{data:{valor,forma:'Pix',data:'2042-05-01',chave}})
 const key=`contrato-${order.id}`
 expect((await pay('40.00',key)).status()).toBe(200)
 let state=await (await request.get(`${base}/pedidos/${order.id}${q}`)).json();expect(state.total_pago).toBe(40);expect(state.saldo).toBe(60);expect(state.status_pagamento).toBe('parcial')
 expect((await pay('40.00',key)).status()).toBe(200);state=await (await request.get(`${base}/pedidos/${order.id}${q}`)).json();expect(state.pagamentos).toHaveLength(1)
 const over=await pay('60.01',`${key}-excesso`);expect(over.status()).toBe(409);expect((await over.json()).error).toMatch(/saldo/i)
 expect((await pay('60.00',`${key}-saldo`)).status()).toBe(200);state=await (await request.get(`${base}/pedidos/${order.id}${q}`)).json();expect(state.total_pago).toBe(100);expect(state.saldo).toBe(0);expect(state.status_pagamento).toBe('pago')
 const target=state.pagamentos[0];expect((await request.delete(`${base}/pagamentos/${target.id}${q}`)).status()).toBe(400)
 state=await (await request.get(`${base}/pedidos/${order.id}${q}`)).json();expect(state.total_pago).toBe(100)
 expect((await request.delete(`${base}/pagamentos/${target.id}?empresa_id=1&motivo=Confer%C3%AAncia%20de%20teste`)).status()).toBe(204)
 state=await (await request.get(`${base}/pedidos/${order.id}${q}`)).json();expect(state.total_pago).toBe(100-target.valor);expect(state.saldo).toBe(target.valor);expect(state.status_pagamento).toBe('parcial');expect(state.pagamentos.find((p:any)=>p.id===target.id).estornado_em).toBeTruthy()
})
test('closed month blocks sale date/value editing without changing stored finance',async({request})=>{
 expect((await request.post('/api/auth/login',{data:{usuario:'e2e-admin',senha:process.env.E2E_PASSWORD||'test-only-local-password'}})).status()).toBe(200)
 const base='/api/gestao',q='?empresa_id=1';let month='2045-06';for(let year=2045;year<2500;year++){month=`${year}-06`;const closed=await(await request.get(`${base}/vendas/fechamento?empresa_id=1&mes=${month}`)).json();if(!closed)break}
 const created=await request.post(`${base}/pedidos${q}`,{data:{nomeCliente:'Contrato de fechamento fictício',data:`${month}-02`,valor:100}});expect(created.status()).toBe(201);const p=await created.json()
 const entries=await (await request.get(`${base}/vendas?empresa_id=1&de=${month}-01&ate=${month}-30`)).json();const sale=entries.find((x:any)=>x.pedido_id===p.id);expect(sale).toBeTruthy()
 expect((await request.post(`${base}/vendas/fechar-mes${q}`,{data:{mes:month}})).status()).toBe(200)
 const change=await request.put(`${base}/vendas/${sale.id}${q}`,{data:{valor:250}});expect(change.status()).toBe(409)
 const date=await request.put(`${base}/vendas/${sale.id}${q}`,{data:{data:`${month}-03`}});expect(date.status()).toBe(409)
 const after=await (await request.get(`${base}/pedidos/${p.id}${q}`)).json();expect(after.valor).toBe(100);expect(after.data).toBe(`${month}-02`)
})
