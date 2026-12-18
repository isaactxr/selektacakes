// Camada de persistência usando arquivo JSON (via API Routes no servidor)
// No cliente, usamos localStorage como cache/estado da rota

import type { Pedido, Rota, EstadoRota } from '@/types'

// ─── Chaves do localStorage ────────────────────────────────────────────────
let ESTADO_ROTA_KEY = 'selekta_estado_rota'
export function configurarEscopoRota(usuarioId:string,empresaId:string) {ESTADO_ROTA_KEY=`selekta_estado_rota:${usuarioId}:${empresaId}`}

// ─── Estado da Rota (client-side) ─────────────────────────────────────────

export function salvarEstadoRota(estado: EstadoRota): void {
  if (typeof window === 'undefined') return
  localStorage.setItem(ESTADO_ROTA_KEY, JSON.stringify(estado))
}

export function carregarEstadoRota(): EstadoRota | null {
  if (typeof window === 'undefined') return null
  const raw = localStorage.getItem(ESTADO_ROTA_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as EstadoRota
  } catch {
    return null
  }
}

export function limparEstadoRota(): void {
  if (typeof window === 'undefined') return
  for(const key of Object.keys(localStorage))if(key.startsWith('selekta_estado_rota'))localStorage.removeItem(key)
}

// ─── Estado inicial de rota vazio ─────────────────────────────────────────
export function estadoRotaVazio(): EstadoRota {
  return {
    rotaAtiva: false,
    indiceAtual: 0,
    listaDeParadas: [],
    rotaId: null,
  }
}
