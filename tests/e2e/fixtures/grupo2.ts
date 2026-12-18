export const month = new Date().toISOString().slice(0, 7)
export const employees = [
  { id: 'foto-dani', nome: 'Dani', nome_completo: 'Daniela Costa', ativo: 1 },
  { id: 'foto-alex', nome: 'Alex', nome_completo: 'Alex Santos', ativo: 1 },
  { id: 'foto-mileni', nome: 'Mileni', nome_completo: 'Mileni', ativo: 1 },
]
export const envelopes = [
  {
    id: 'foto-caixa',
    responsavel: 'Caixa',
    valor: -225.5,
    semana_inicio: `${month}-01`,
    observacao: 'Importado da planilha · demonstração',
  },
  {
    id: 'foto-dani',
    responsavel: 'Dani',
    valor: 728,
    semana_inicio: `${month}-01`,
    observacao: 'Importado da planilha · demonstração',
  },
  {
    id: 'foto-alex',
    responsavel: 'Alex',
    valor: 620,
    semana_inicio: `${month}-01`,
    observacao: 'Importado da planilha · demonstração',
  },
  {
    id: 'foto-parceria',
    responsavel: 'Florescer',
    valor: 200,
    semana_inicio: `${month}-01`,
    observacao: 'Importado da planilha · demonstração',
  },
  {
    id: 'foto-reserva',
    responsavel: 'RESERVA SELEKTA',
    valor: 350,
    semana_inicio: `${month}-01`,
    observacao: 'Importado da planilha · demonstração',
  },
]
export const costs = [
  {
    id: 'foto-custo1',
    data: `${month}-03`,
    categoria: 'Compras/Insumos',
    fornecedor: 'Casa do Chocolate',
    descricao: 'Chocolate artesanal',
    valor: 980,
  },
  {
    id: 'foto-custo2',
    data: `${month}-05`,
    categoria: 'Compras/Insumos',
    fornecedor: 'Moinho artesanal',
    descricao: 'Farinha de trigo',
    valor: 620,
  },
  {
    id: 'foto-custo3',
    data: `${month}-11`,
    categoria: 'Gastos Operacionais',
    fornecedor: 'Energia da confeitaria',
    descricao: 'Conta de energia',
    valor: 380,
  },
]
export const ingredients = [
  {
    fornecedor: 'Casa do Chocolate',
    grupo: 'Chocolates',
    total: 980,
    quantidade: 3,
  },
  {
    fornecedor: 'Moinho artesanal',
    grupo: 'Farinhas',
    total: 620,
    quantidade: 2,
  },
]
export const taxes = [
  { label: 'SIMPLES', total: 740, quantidade: 1 },
  { label: 'CONTADOR', total: 320, quantidade: 1 },
]
export const statements = [
  {
    id: 'foto-extrato-bb',
    nome: 'extrato-confeitaria.csv',
    banco: 'Banco do Brasil',
    empresa: 'Selekta Cakes',
    recebimentos: [
      {
        data: '03/11/2026',
        dataISO: `${month}-03`,
        descricao: 'Pix - Recebido · Bolo de aniversário',
        valor: 800,
      },
      {
        data: '05/11/2026',
        dataISO: `${month}-05`,
        descricao: 'Pix - Recebido · Encomenda de doces',
        valor: 400,
      },
    ],
  },
  {
    id: 'foto-extrato-cora',
    nome: 'extrato-consultoria.csv',
    banco: 'Cora',
    empresa: 'Consultoria demonstração',
    recebimentos: [
      {
        data: '06/11/2026',
        dataISO: `${month}-06`,
        descricao: 'Transf Pix recebida · Consultoria',
        valor: 1000,
      },
    ],
  },
]
