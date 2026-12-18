// Tipos centrais da aplicação Selekta Cakes

export type StatusPedido = 'pendente' | 'em_rota' | 'entregue'

export type CategoriaInsumo =
  | 'Farinhas'
  | 'Açúcares'
  | 'Chocolates'
  | 'Laticínios'
  | 'Frutas'
  | 'Essências e Aromatizantes'
  | 'Corantes'
  | 'Recheios'
  | 'Coberturas'
  | 'Embalagens'
  | 'Decorativos'
  | 'Outros'

export type UnidadeMedida = 'kg' | 'g' | 'L' | 'ml' | 'unidade' | 'caixa' | 'pacote' | 'lata'

export type StatusInsumo = 'ativo' | 'inativo'

export type PerfilUsuario = 'admin' | 'entregador'

export interface Usuario {
  id: string
  nome: string
  usuario: string
  senhaHash: string
  perfil: PerfilUsuario
  ativo: boolean
  criadoEm: string
  atualizadoEm: string
}

export interface UsuarioPublico {
  id: string
  nome: string
  usuario: string
  perfil: PerfilUsuario
}

export interface SessaoUsuario {
  id: string
  usuarioId: string
  tokenHash: string
  criadoEm: string
  expiraEm: string
}

export type TipoMovimentoEstoque = 'entrada' | 'saida'

export const CATEGORIAS_INSUMO: CategoriaInsumo[] = [
  'Farinhas',
  'Açúcares',
  'Chocolates',
  'Laticínios',
  'Frutas',
  'Essências e Aromatizantes',
  'Corantes',
  'Recheios',
  'Coberturas',
  'Embalagens',
  'Decorativos',
  'Outros',
]

export const UNIDADES_MEDIDA: UnidadeMedida[] = ['kg', 'g', 'L', 'ml', 'unidade', 'caixa', 'pacote', 'lata']

export const TIPOS_MOVIMENTO_ESTOQUE: TipoMovimentoEstoque[] = ['entrada', 'saida']

export interface Pedido {
  id: string
  nomeCliente: string
  endereco: string
  numeroPedido: string
  horarioEntrega: string // formato HH:mm
  observacoes?: string
  status: StatusPedido
  criadoEm: string // ISO date string
  deletadoEm?: string // ISO date string — soft delete
}

export interface Parada {
  pedidoId: string
  nomeCliente: string
  endereco: string
  numeroPedido: string
  horarioEntrega: string
  observacoes?: string
  entregue: boolean
  iniciadaEm?: string
  concluidaEm?: string
}

export interface Rota {
  id: string
  paradas: Parada[]
  indiceAtual: number
  concluida: boolean
  iniciadaEm?: string
  concluidaEm?: string
  criadaEm: string // ISO date string
  entregadorNome?: string
}

export type TipoEventoHistorico =
  | 'pedido_cadastrado'
  | 'pedido_excluido'
  | 'rota_gerada'
  | 'rota_iniciada'
  | 'entrega_iniciada'
  | 'entrega_concluida'

export interface EventoHistorico {
  id: string
  tipo: TipoEventoHistorico
  dataHora: string
  pedidoId?: string
  rotaId?: string
  numeroPedido?: string
  nomeCliente?: string
  detalhes?: string
}

export interface EstadoRota {
  rotaAtiva: boolean
  indiceAtual: number
  listaDeParadas: Parada[]
  rotaId: string | null
}

export interface Insumo {
  id: string
  nome: string
  codigoInterno?: string
  codigoBarras?: string
  descricao?: string
  categoria: CategoriaInsumo
  marca?: string
  status: StatusInsumo
  unidadeMedida: UnidadeMedida
  quantidadeAtual: number
  quantidadePadraoConsumo?: number
  permitirConsumoPorLeitura?: boolean
  estoqueMinimo: number
  estoqueMaximo?: number
  localArmazenamento?: string
  lote?: string
  dataValidade?: string
  custoUnitario?: number
  fornecedor?: string
  fornecedorPrincipal?: string
  telefoneFornecedor?: string
  emailFornecedor?: string
  vinculosProdutos?: string[]
  criadoEm: string
  atualizadoEm: string
  inativadoEm?: string
}

export interface MovimentoEstoque {
  id: string
  insumoId: string
  tipo: TipoMovimentoEstoque
  quantidade: number
  motivo: string
  origem?: string
  observacao?: string
  dataHora: string
  usuarioResponsavel: string
  quantidadeAnterior: number
  quantidadePosterior: number
}
