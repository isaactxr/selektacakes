'use client'

import type { Parada } from '@/types'
import { linkGoogleMaps, linkWaze } from '@/lib/maps-links'
import { Badge, Button, ButtonLink, Callout, Card, Meter } from '@/components/design-system/components'

interface Props {
  parada: Parada
  indiceAtual: number
  totalParadas: number
  onConcluir: () => void
  concluindo: boolean
}

export default function DeliveryCard({ parada, indiceAtual, totalParadas, onConcluir, concluindo }: Props) {
  return (
    <div className="sc-stack">
      <Card className="sc-stack">
        <div className="sc-row sc-between"><h2 className="sc-section-title">Progresso da rota</h2><Badge tone="info">{indiceAtual + 1} de {totalParadas}</Badge></div>
        <Meter value={((indiceAtual + 1) / totalParadas) * 100} label="Progresso da rota" />
      </Card>
      <Card className="sc-stack">
        <div className="sc-row sc-between"><Badge tone="brand">Pedido #{parada.numeroPedido}</Badge><span className="sc-caption">Parada {indiceAtual + 1}</span></div>
        <h2 className="sc-section-title">{parada.nomeCliente}</h2>
        <div><p className="sc-caption">Endereço</p><p>{parada.endereco}</p></div>
        <Callout tone="info"><p className="sc-caption">Horário combinado</p><p>{parada.horarioEntrega}</p></Callout>
        {parada.observacoes && <Callout tone="warning"><p className="sc-caption">Observações</p><p>{parada.observacoes}</p></Callout>}
      </Card>
      <NavigationButtons endereco={parada.endereco} />
      <Button onClick={onConcluir} disabled={concluindo} loading={concluindo}>{concluindo ? 'Registrando...' : 'Concluir entrega'}</Button>
    </div>
  )
}

function NavigationButtons({ endereco }: { endereco: string }) {
  return (
    <div className="sc-row">
      <ButtonLink href={linkGoogleMaps(endereco)} target="_blank" rel="noopener noreferrer" variant="secondary">Abrir Google Maps<span className="sc-sr-only"> em nova aba</span></ButtonLink>
      <ButtonLink href={linkWaze(endereco)} target="_blank" rel="noopener noreferrer" variant="secondary">Abrir Waze<span className="sc-sr-only"> em nova aba</span></ButtonLink>
    </div>
  )
}
