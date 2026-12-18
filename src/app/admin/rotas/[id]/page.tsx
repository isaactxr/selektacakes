'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { Badge, ButtonLink, Card, EmptyState, PageHeader, Skeleton } from '@/components/design-system/components'
import { formatDateTime, pluralize } from '@/lib/formatters'
import type { Rota } from '@/types'

function duracaoMinutos(inicio?: string, fim?: string): string {
  if (!inicio || !fim) return '—'
  const diff = new Date(fim).getTime() - new Date(inicio).getTime()
  const min = Math.round(diff / 60000)
  if (min < 60) return `${min} min`
  return `${Math.floor(min / 60)}h ${min % 60}min`
}

export default function RotaDetalhesPage() {
  const { id } = useParams<{ id: string }>()
  const [rota, setRota] = useState<Rota | null>(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)

  useEffect(() => {
    fetch('/api/rotas')
      .then((r) => r.json())
      .then((rotas: Rota[]) => {
        const encontrada = rotas.find((r) => r.id === id)
        if (!encontrada) {
          setNotFound(true)
        } else {
          setRota(encontrada)
        }
      })
      .finally(() => setLoading(false))
  }, [id])

  if (loading) return <Skeleton label="Carregando rota" />

  if (notFound || !rota) {
    return <Card><EmptyState title="Rota não encontrada" description="Consulte as rotas disponíveis para continuar." action={<ButtonLink href="/admin/rotas">Ver todas as rotas</ButtonLink>} /></Card>
  }

  const entregues = rota.paradas.filter((p) => p.entregue).length
  const duracaoTotal = duracaoMinutos(rota.iniciadaEm, rota.concluidaEm)

  return (
    <div className="sc-stack">
      <PageHeader title="Detalhes da rota" subtitle={`${entregues} de ${pluralize(rota.paradas.length, 'entrega')} ${rota.paradas.length === 1 ? 'concluída' : 'concluídas'}`} actions={<ButtonLink href="/admin/rotas" variant="secondary">Voltar às rotas</ButtonLink>} />
      <Card className="sc-stack">
        <h2 className="sc-section-title">Resumo da rota</h2>
        <div className="sc-grid">
          <div><p className="sc-caption">Status</p><Badge tone={rota.concluida ? 'success' : 'info'}>{rota.concluida ? 'Concluída' : 'Em andamento'}</Badge></div>
          {rota.entregadorNome && <div><p className="sc-caption">Entregador</p><p>{rota.entregadorNome}</p></div>}
          <div><p className="sc-caption">Criada em</p><p>{formatDateTime(rota.criadaEm)}</p></div>
          {rota.iniciadaEm && <div><p className="sc-caption">Iniciada em</p><p>{formatDateTime(rota.iniciadaEm)}</p></div>}
          {rota.concluidaEm && <div><p className="sc-caption">Concluída em</p><p>{formatDateTime(rota.concluidaEm)}</p></div>}
          <div><p className="sc-caption">Duração total</p><p className="sc-numeric">{duracaoTotal}</p></div>
        </div>
      </Card>
      <h2 className="sc-section-title">Paradas</h2>
      {rota.paradas.length === 0 ? <Card><EmptyState title="Nenhuma parada" description="Esta rota não possui paradas registradas." /></Card> : <div className="sc-stack">
        {rota.paradas.map((parada, i) => {
          const duracao = duracaoMinutos(parada.iniciadaEm, parada.concluidaEm)
          return (
            <Card key={parada.pedidoId} className="sc-stack">
              <div className="sc-row sc-between">
                <div className="sc-row"><span className="sc-section-number">{i + 1}</span><div><h3 className="sc-section-title">{parada.nomeCliente}</h3><p className="sc-caption">Pedido #{parada.numeroPedido}</p></div></div>
                <Badge tone={parada.entregue ? 'success' : 'warning'}>{parada.entregue ? 'Entregue' : 'Pendente'}</Badge>
              </div>
              <p>{parada.endereco}</p>
              <p className="sc-caption">Previsão: {parada.horarioEntrega}</p>
              <div className="sc-grid">
                <div><p className="sc-caption">Início</p><p>{parada.iniciadaEm ? new Date(parada.iniciadaEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '—'}</p></div>
                <div><p className="sc-caption">Fim</p><p>{parada.concluidaEm ? new Date(parada.concluidaEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '—'}</p></div>
                <div><p className="sc-caption">Duração</p><p className="sc-numeric">{duracao}</p></div>
              </div>
            </Card>
          )
        })}
      </div>}
    </div>
  )
}
