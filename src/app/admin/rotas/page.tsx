'use client'

import { useEffect, useState } from 'react'
import type { Rota } from '@/types'
import { Badge, ButtonLink, Card, EmptyState, PageHeader, Skeleton } from '@/components/design-system/components'
import { formatDateTime, pluralize } from '@/lib/formatters'

export default function RotasPage() {
  const [rotas, setRotas] = useState<Rota[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/rotas')
      .then((r) => r.json())
      .then((data) => setRotas(data))
      .finally(() => setLoading(false))
  }, [])

  function duracaoMinutos(inicio?: string, fim?: string): string {
    if (!inicio || !fim) return '—'
    const diff = new Date(fim).getTime() - new Date(inicio).getTime()
    const min = Math.round(diff / 60000)
    if (min < 60) return `${min} min`
    return `${Math.floor(min / 60)}h ${min % 60}min`
  }

  return (
    <div className="sc-stack">
      <PageHeader title="Rotas" subtitle={pluralize(rotas.length, 'rota')} />
      {loading ? <Skeleton label="Carregando rotas" /> : rotas.length === 0 ? (
        <Card><EmptyState title="Nenhuma rota gerada" description="As rotas geradas no painel de pedidos aparecerão aqui." action={<ButtonLink href="/admin">Ver pedidos</ButtonLink>} /></Card>
      ) : (
        <div className="sc-stack">
          {rotas.map((rota) => (
            <Card key={rota.id} className="sc-stack">
              <div className="sc-row sc-between">
                <div className="sc-row">
                  <Badge tone={rota.concluida ? 'success' : 'info'}>{rota.concluida ? 'Concluída' : 'Em andamento'}</Badge>
                  {rota.entregadorNome && <span>{rota.entregadorNome}</span>}
                </div>
                <span className="sc-caption">{pluralize(rota.paradas.length, 'parada')}</span>
              </div>
              <p className="sc-caption">Criada em {formatDateTime(rota.criadaEm)}</p>
              {rota.iniciadaEm && rota.concluidaEm && <p className="sc-caption">Duração: {duracaoMinutos(rota.iniciadaEm, rota.concluidaEm)}</p>}
              <div className="sc-actions"><ButtonLink variant="secondary" href={`/admin/rotas/${rota.id}`}>Ver detalhes<span className="sc-sr-only"> da rota criada em {formatDateTime(rota.criadaEm)}</span></ButtonLink></div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
