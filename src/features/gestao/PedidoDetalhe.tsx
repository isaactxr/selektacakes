'use client'
import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import {
  Badge, Button, ButtonLink, Callout, Card, CurrencyField, DataTable,
  DateField, Dialog, EmptyState, Field, PageHeader, Skeleton, StatCard,
  TimeField, type Tone,
} from '@/components/design-system/components'
import { formatDate, pluralize } from '@/lib/formatters'
import { api } from './api'
import type { Registro } from '@/types/domain'

const money = (value: unknown) => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const deliveryStates: Record<string, { label: string; tone: Tone }> = {
  rascunho: { label: 'Rascunho', tone: 'neutral' },
  pendente: { label: 'Pendente', tone: 'warning' },
  em_rota: { label: 'Em rota', tone: 'info' },
  entregue: { label: 'Entregue', tone: 'success' },
  cancelado: { label: 'Cancelado', tone: 'danger' },
}
const paymentLabels: Record<string, string> = {
  nao_informado: 'Não informado', pendente: 'Pendente', parcial: 'Parcial', pago: 'Pago',
}
const paymentTones: Record<string, Tone> = {
  nao_informado: 'neutral', pendente: 'warning', parcial: 'warning', pago: 'success',
}

export default function PedidoDetalhe() {
  const { id } = useParams<{ id: string }>()
  const [p, setP] = useState<Registro | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [paymentValue, setPaymentValue] = useState('')
  const [paymentDate, setPaymentDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [paymentMethod, setPaymentMethod] = useState('Pix')
  const [reverseKey, setReverseKey] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const [reverseError, setReverseError] = useState('')
  const load = () =>
    api.get(`/pedidos/${id}`).then(setP).catch((e: Error) => setError(e.message))
  useEffect(() => {
    load()
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!p) return
    setBusy(true)
    setError('')
    try {
      await api.put(`/pedidos/${id}`, {
        nomeCliente: p.nomeCliente,
        data: p.data,
        valor: p.valor,
        endereco: p.endereco,
        dataEntrega: p.data_entrega,
        horarioEntrega: p.horarioEntrega,
        observacoes: p.observacoes,
      })
      await load()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  async function pay(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setBusy(true)
    setError('')
    try {
      await api.post(`/pedidos/${id}/pagamentos`, {
        valor: f.get('valor'),
        forma: f.get('forma'),
        data: f.get('data'),
        chave: crypto.randomUUID(),
      })
      await load()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  async function reverse(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!reverseKey || !reason) return
    setBusy(true)
    setReverseError('')
    try {
      await api.del(`/pagamentos/${reverseKey}?motivo=${encodeURIComponent(reason)}`)
      await load()
      setReverseKey(null)
    } catch (e) {
      setReverseError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  function closeReverse() {
    if (!busy) setReverseKey(null)
  }
  if (!p) return error
    ? <div role="alert"><Callout tone="danger">{error}</Callout></div>
    : <Skeleton label="Carregando pedido…" />
  const delivery = deliveryStates[p.status] || { label: p.status, tone: 'neutral' as const }
  const payments: Registro[] = p.pagamentos
  return (
    <div className="sc-stack sc-order-detail">
      <PageHeader
        title={`Pedido #${p.numeroPedido}`}
        subtitle={p.nomeCliente}
        actions={<ButtonLink href="/admin" variant="secondary">← Pedidos e vendas</ButtonLink>}
      />
      {error && <div role="alert"><Callout tone="danger">{error}</Callout></div>}
      <div className="sc-kpi-grid">
        <StatCard label="Valor" value={money(p.valor)} />
        <StatCard label="Recebido" value={money(p.total_pago)} tone={p.total_pago > 0 ? 'success' : 'neutral'} />
        <StatCard label="Saldo" value={money(p.saldo)} tone={p.saldo > 0 ? 'warning' : 'neutral'} />
      </div>
      <div className="sc-detail-columns">
        <Card className="sc-stack">
          <div className="sc-row sc-between">
            <h2 className="sc-section-title">Dados do pedido</h2>
            <span className="sc-caption">Entrega: <Badge tone={delivery.tone}>{delivery.label}</Badge></span>
          </div>
          <form onSubmit={save} className="sc-stack">
            <div className="sc-form-grid">
              <Field label="Cliente" value={p.nomeCliente ?? ''} disabled={busy} onChange={e => setP({ ...p, nomeCliente: e.target.value })} />
              <DateField label="Data da venda" value={p.data ?? ''} disabled={busy} onChange={e => setP({ ...p, data: e.target.value })} />
              <CurrencyField label="Valor" value={p.valor ?? ''} disabled={busy} onChange={e => setP({ ...p, valor: e.target.value })} />
              <Field label="Endereço" value={p.endereco ?? ''} disabled={busy} onChange={e => setP({ ...p, endereco: e.target.value })} />
              <DateField label="Data da entrega" value={p.data_entrega ?? ''} disabled={busy} onChange={e => setP({ ...p, data_entrega: e.target.value })} />
              <TimeField label="Horário" value={p.horarioEntrega ?? ''} disabled={busy} onChange={e => setP({ ...p, horarioEntrega: e.target.value })} />
            </div>
            <Field as="textarea" label="Observações" rows={3} value={p.observacoes ?? ''} disabled={busy} onChange={e => setP({ ...p, observacoes: e.target.value })} />
            <div className="sc-actions"><Button type="submit" disabled={busy}>Salvar alterações</Button></div>
          </form>
        </Card>
        <Card className="sc-stack">
          <div className="sc-row sc-between">
            <h2 className="sc-section-title">Pagamento</h2>
            <p className="sc-caption">Situação: <Badge tone={paymentTones[p.status_pagamento] || 'neutral'}>{paymentLabels[p.status_pagamento] || p.status_pagamento.replaceAll('_', ' ')}</Badge></p>
          </div>
          {p.saldo > 0 && (
            <form onSubmit={pay} className="sc-stack">
              <div className="sc-form-grid sc-detail-payment-form">
                <CurrencyField label="Valor recebido" min="0.01" max={p.saldo} required disabled={busy} value={paymentValue} onChange={e => setPaymentValue(e.target.value)} hint={`Saldo disponível: ${money(p.saldo)}`} />
                <DateField label="Data do pagamento" value={paymentDate} onChange={e => setPaymentDate(e.target.value)} required disabled={busy} />
                <Field as="select" label="Forma" name="forma" value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)} disabled={busy}>
                  <option>Pix</option><option>Dinheiro</option><option>Cartão</option><option>Mercado Pago</option>
                </Field>
              </div>
              <input type="hidden" name="valor" value={paymentValue} />
              <input type="hidden" name="data" value={paymentDate} />
              <div className="sc-actions"><Button type="submit" disabled={busy}>Registrar pagamento</Button></div>
            </form>
          )}
          {p.status_pagamento === 'pago' && <Callout tone="success">Pedido quitado</Callout>}
          <div className="sc-row sc-between">
            <h3 className="sc-payment-history-title">Histórico de pagamentos</h3>
            <span className="sc-caption">{pluralize(payments.length, 'pagamento')}</span>
          </div>
          {payments.length ? <div className="sc-payment-history">
            <DataTable
              caption="Pagamentos do pedido"
              columns={[
                { key: 'data', label: 'Data' }, { key: 'forma', label: 'Forma' },
                { key: 'valor', label: 'Valor', numeric: true }, { key: 'situacao', label: 'Situação' },
                { key: 'acoes', label: 'Ações' }, { key: 'motivo', label: 'Motivo do estorno' },
              ]}
              mobileSummary={{ titleKey: 'forma', subtitleKey: 'data', valueKey: 'valor', badgeKey: 'situacao', actionsKey: 'acoes' }}
              rows={payments.map(x => ({
                data: <span data-reversed={x.estornado_em ? 'true' : undefined}>{formatDate(x.data)}</span>, forma: <span data-reversed={x.estornado_em ? 'true' : undefined}>{x.forma}</span>, valor: <span data-reversed={x.estornado_em ? 'true' : undefined}>{money(x.valor)}</span>,
                situacao: <Badge tone={x.estornado_em ? 'neutral' : 'success'}>{x.estornado_em ? 'Estornado' : 'Recebido'}</Badge>,
                acoes: x.estornado_em ? null : <Button variant="danger" className="sc-payment-reverse" disabled={busy} onClick={() => { setReverseKey(x.id); setReason(''); setReverseError('') }}>Estornar</Button>,
                motivo: x.estornado_em && x.motivo ? <span className="sc-payment-reason">{x.motivo}</span> : null,
              }))}
            />
          </div> : <EmptyState title="Nenhum pagamento registrado" description="Os pagamentos deste pedido aparecerão aqui." />}
        </Card>
      </div>
      <Dialog
        title="Estornar pagamento"
        open={reverseKey !== null}
        onClose={closeReverse}
        preventClose={busy}
        footer={<>
          <Button variant="secondary" disabled={busy} onClick={closeReverse}>Cancelar</Button>
          <Button variant="danger" type="submit" form="estornar-pagamento" loading={busy}>Confirmar estorno</Button>
        </>}
      >
        <form id="estornar-pagamento" className="sc-stack" onSubmit={reverse}>
          <p className="sc-description">Confirme o estorno deste pagamento e informe o motivo.</p>
          {reverseError && <div role="alert"><Callout tone="danger">{reverseError}</Callout></div>}
          <Field label="Motivo do estorno" as="textarea" rows={3} required disabled={busy} value={reason} onChange={e => setReason(e.target.value)} />
        </form>
      </Dialog>
    </div>
  )
}
