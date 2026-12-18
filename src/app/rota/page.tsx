'use client'

import { useEffect, useState, useCallback } from 'react'
import { Badge, Button, ButtonLink, Callout, Card, EmptyState, PageHeader, Skeleton } from '@/components/design-system/components'
import { pluralize } from '@/lib/formatters'
import type { Rota, EstadoRota } from '@/types'
import {
  salvarEstadoRota,
  limparEstadoRota,
  estadoRotaVazio,
} from '@/lib/storage'
import DeliveryCard from '@/components/DeliveryCard'

export default function RotaPage() {
  const [rota, setRota] = useState<Rota | null>(null)
  const [estado, setEstado] = useState<EstadoRota>(estadoRotaVazio())
  const [loading, setLoading] = useState(true)
  const [concluindo, setConcluindo] = useState(false)
  const [rotaConcluida, setRotaConcluida] = useState(false)
  const [feedback, setFeedback] = useState('')

  // Carregar rota ativa do servidor
  const carregarRota = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/rota')
      if(!res.ok)throw new Error('Não foi possível carregar a rota.')
      const data: Rota | null = await res.json()
      if (!data) {
        setRota(null)
        setEstado(estadoRotaVazio())
        limparEstadoRota()
        return
      }

      setRota(data)

      // Tentar restaurar estado salvo localmente
      {
        // Novo estado baseado nos dados do servidor
        const novoEstado: EstadoRota = {
          rotaAtiva: !data.concluida,
          indiceAtual: data.indiceAtual,
          listaDeParadas: data.paradas,
          rotaId: data.id,
        }
        setEstado(novoEstado)
        salvarEstadoRota(novoEstado)
      }

      if (data.concluida) setRotaConcluida(true)
    } catch {
      setFeedback('Erro ao carregar rota.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    carregarRota()
  }, [carregarRota])

  async function handleConcluirParada() {
    if (!rota || concluindo) return
    setConcluindo(true)
    try {
      const res = await fetch(`/api/rota/${rota.id}/concluir-parada`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ indiceAtual: estado.indiceAtual }),
      })
      const rotaAtualizada: Rota = await res.json()
      setRota(rotaAtualizada)

      const novoEstado: EstadoRota = {
        rotaAtiva: !rotaAtualizada.concluida,
        indiceAtual: rotaAtualizada.indiceAtual,
        listaDeParadas: rotaAtualizada.paradas,
        rotaId: rotaAtualizada.id,
      }
      setEstado(novoEstado)
      salvarEstadoRota(novoEstado)

      if (rotaAtualizada.concluida) {
        setRotaConcluida(true)
        limparEstadoRota()
      } else {
        setFeedback('✅ Entrega concluída! Próxima parada carregada.')
        setTimeout(() => setFeedback(''), 2500)
      }
    } catch {
      setFeedback('Erro ao concluir entrega.')
    } finally {
      setConcluindo(false)
    }
  }

  async function handleIniciarRota() {
    if (!rota) return
    try {
      const res = await fetch(`/api/rota/${rota.id}/iniciar`, {
        method: 'PATCH',
      })
      if (!res.ok) throw new Error('Falha ao iniciar rota')

      const rotaAtualizada: Rota = await res.json()
      setRota(rotaAtualizada)

      const novoEstado: EstadoRota = {
        rotaAtiva: true,
        indiceAtual: rotaAtualizada.indiceAtual,
        listaDeParadas: rotaAtualizada.paradas,
        rotaId: rotaAtualizada.id,
      }
      setEstado(novoEstado)
      salvarEstadoRota(novoEstado)
    } catch {
      setFeedback('Erro ao iniciar rota.')
    }
  }

  // ─── Tela de carregamento ─────────────────────────────────────────────────
  if (loading) return <Skeleton label="Carregando rota" />

  // ─── Sem rota ativa ───────────────────────────────────────────────────────
  if (!rota || (!estado.rotaAtiva && !rotaConcluida)) {
    return <div className="sc-stack"><PageHeader title="Entregas" />
      <Card><EmptyState title="Nenhuma rota ativa" description="Acesse o painel de pedidos para gerar uma rota." action={<ButtonLink href="/sistema">Voltar ao início</ButtonLink>} /></Card>
    </div>
  }

  // ─── Rota concluída ───────────────────────────────────────────────────────
  if (rotaConcluida) {
    return <div className="sc-stack"><PageHeader title="Entregas" />
      <Card><EmptyState title="Rota concluída!" description={`${pluralize(estado.listaDeParadas.length, 'entrega')} ${estado.listaDeParadas.length === 1 ? 'realizada' : 'realizadas'}.`} action={<ButtonLink href="/sistema">Voltar ao início</ButtonLink>} /></Card>
    </div>
  }

  const paradaAtual = estado.listaDeParadas[estado.indiceAtual]

  // ─── Rota não iniciada ────────────────────────────────────────────────────
  if (!estado.rotaAtiva || !paradaAtual) {
    return <div className="sc-stack"><PageHeader title="Entregas" />
      <Card><EmptyState title="Rota pronta!" description={`${pluralize(estado.listaDeParadas.length, 'parada')} na rota.`} action={<Button onClick={handleIniciarRota}>Iniciar rota</Button>} /></Card>
    </div>
  }

  // ─── Execução da rota ─────────────────────────────────────────────────────
  return (
    <div className="sc-stack">
      <PageHeader title="Entregas" subtitle="Confira o endereço e registre cada entrega ao concluir a parada." actions={<ButtonLink href="/sistema" variant="secondary">Voltar ao início</ButtonLink>} />
      <div className="sc-actions"><Badge tone="info">Em rota</Badge></div>
      {feedback && <div role="status"><Callout tone={feedback.startsWith('Erro') ? 'danger' : 'success'}>{feedback}</Callout></div>}
      <DeliveryCard parada={paradaAtual} indiceAtual={estado.indiceAtual} totalParadas={estado.listaDeParadas.length} onConcluir={handleConcluirParada} concluindo={concluindo} />
      {estado.listaDeParadas.length > 1 && (
        <section className="sc-stack" aria-labelledby="outras-paradas">
          <h2 id="outras-paradas" className="sc-section-title">Outras paradas</h2>
          {estado.listaDeParadas.map((p, i) => {
            if (i === estado.indiceAtual) return null
            return (
              <Card key={p.pedidoId} className="sc-stack">
                <div className="sc-row sc-between"><span className="sc-caption">Parada {i + 1}</span><Badge tone={p.entregue ? 'success' : 'neutral'}>{p.entregue ? 'Entregue' : 'Pendente'}</Badge></div>
                <h3 className="sc-section-title">{p.nomeCliente}</h3>
                <p className="sc-caption">{p.endereco}</p>
              </Card>
            )
          })}
        </section>
      )}
    </div>
  )
}
