import {printCases} from './grupo5-print'
const base={id:'detalhe-demo',numeroPedido:1101,nomeCliente:'Ana Ribeiro · demonstração',data:'2026-11-07',valor:300,endereco:'Rua das Flores, 15',data_entrega:'2026-11-09',horarioEntrega:'15:30',observacoes:'Entrega na portaria principal.',status:'pendente'}
const paid={id:'pagamento-demo-1',data:'2026-11-07',forma:'Pix',valor:100,chave:'demo-chave-1',estornado_em:null}
export const detailCases=[
 {name:'sem-pagamento',value:{...base,total_pago:0,saldo:300,status_pagamento:'pendente',pagamentos:[]}},
 {name:'parcial',value:{...base,total_pago:100,saldo:200,status_pagamento:'parcial',pagamentos:[paid]}},
 {name:'pago',value:{...base,total_pago:300,saldo:0,status_pagamento:'pago',pagamentos:[{...paid,valor:300}]}},
 {name:'com-estorno',value:{...base,total_pago:100,saldo:200,status_pagamento:'parcial',pagamentos:[paid,{...paid,id:'pagamento-demo-2',valor:200,forma:'Cartão',estornado_em:'2026-11-08T15:00:00Z',motivo:'Cancelamento solicitado pela cliente.'}]}},
]
export const sales=printCases.map((c,index)=>({...c.sale,semana:index===2?2:1}))
export const weeks=[{semana:1,quantidade:2,total:410.5,primeiroPedido:901,ultimoPedido:902,custosQuantidade:3,custosTotal:88},{semana:2,quantidade:1,total:420,primeiroPedido:903,ultimoPedido:903,custosQuantidade:1,custosTotal:32}]
export const previewOrder={cliente:'Cliente da importação · demonstração',telefone:'85966660004',tema:'Flores',bolo:'Chocolate',pessoas:20,doces:'12 brigadeiros',valor:200,numero_pedido:904}
