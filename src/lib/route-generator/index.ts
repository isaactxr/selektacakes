// Geração de rota de entregas
// Atualmente usa ordem de inserção; estrutura preparada para algoritmos futuros

import { v4 as uuidv4 } from 'uuid'
import type { Pedido, Rota, Parada } from '@/types'

/** Endereço fixo de origem da Selekta Cakes */
export const ENDERECO_ORIGEM = 'Selekta Cakes, Rua da Confeitaria, 123 - São Paulo, SP'

function horarioParaMinutos(horario: string): number {
  const [h, m] = horario.split(':').map((valor) => Number(valor))
  if (Number.isNaN(h) || Number.isNaN(m)) return Number.MAX_SAFE_INTEGER
  return h * 60 + m
}

/**
 * Gera uma rota a partir dos pedidos selecionados.
 * A ordem atual é: sequência de seleção (pode ser substituída por algoritmo real).
 */
export function gerarRota(pedidos: Pedido[]): Rota {
  // Filtrar apenas pedidos pendentes ou em rota
  const pedidosValidos = pedidos.filter(
    (p) => p.status === 'pendente' || p.status === 'em_rota'
  )

  // Ordenação por horário de entrega e, em empate, por endereço.
  const ordenados = [...pedidosValidos].sort((a, b) => {
    const diffHorario = horarioParaMinutos(a.horarioEntrega) - horarioParaMinutos(b.horarioEntrega)
    if (diffHorario !== 0) return diffHorario
    return a.endereco.localeCompare(b.endereco)
  })

  const paradas: Parada[] = ordenados.map((p) => ({
    pedidoId: p.id,
    nomeCliente: p.nomeCliente,
    endereco: p.endereco,
    numeroPedido: p.numeroPedido,
    horarioEntrega: p.horarioEntrega,
    observacoes: p.observacoes,
    entregue: p.status === 'entregue',
  }))

  return {
    id: uuidv4(),
    paradas,
    indiceAtual: 0,
    concluida: false,
    criadaEm: new Date().toISOString(),
  }
}

/**
 * Retorna o índice da próxima parada não entregue a partir do índice atual.
 * Retorna -1 se todas estiverem entregues.
 */
export function proximaParada(paradas: Parada[], indiceAtual: number): number {
  for (let i = indiceAtual + 1; i < paradas.length; i++) {
    if (!paradas[i].entregue) return i
  }
  return -1
}
