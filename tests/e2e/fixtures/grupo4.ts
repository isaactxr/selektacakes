export const products = [
 {id:'foto-bolo',nome:'Bolo de chocolate artesanal',categoria:'Bolos',preco_referencia:145.5,ativo:1},
 {id:'foto-doces',nome:'Brigadeiro tradicional',categoria:'Doces',preco_referencia:3.75,ativo:1},
 {id:'foto-mimo',nome:'Caixa de mimos especial',categoria:'Mimos',preco_referencia:42,ativo:0},
]
export const customers = [
 {id:'foto-cliente-ana',nome:'Ana Ribeiro',telefone:'85999990001',cpf:'00000000000',total_pedidos:3,total_gasto:580.5,ultimo_pedido:'2026-11-05',tema_mais_recente:'Jardim encantado'},
 {id:'foto-cliente-bruno',nome:'Bruno Lima',telefone:'85988880002',cpf:null,total_pedidos:1,total_gasto:145.5,ultimo_pedido:'2026-11-06',tema_mais_recente:'Aniversário'},
 {id:'foto-cliente-clara',nome:'Clara · demonstração',telefone:null,cpf:null,total_pedidos:0,total_gasto:0,ultimo_pedido:null},
]
export const crm = {clientes:customers,clientesRecorrentes:[customers[0]],produtosMaisPedidos:[{...products[0],quantidade:5,pedidos:3},{...products[1],quantidade:24,pedidos:2}]}
export const history = [
 {id:'foto-pedido-ana',numero_pedido:120,data:'2026-11-05',cliente_id:'foto-cliente-ana',tema:'Jardim encantado',bolo:'Chocolate artesanal',pessoas:20,doces:'12 brigadeiros',valor:250.5},
 {id:'foto-pedido-ana-anterior',numero_pedido:98,data:'2026-10-21',cliente_id:'foto-cliente-ana',tema:'Celebração em família',bolo:'Cenoura com chocolate',pessoas:15,doces:'Doces variados',valor:180},
]
