'use client'
import { useEffect, useRef, useState } from 'react'
import { Plus, ShoppingBag } from 'lucide-react'
import { Badge, Button, ButtonLink, Callout, Card, Checkbox, CurrencyField, DataTable, DateField, Dialog, EmptyState, Field, PageHeader, Skeleton, Tabs, TimeField, type Tone } from '@/components/design-system/components'
import { formatDate, pluralize } from '@/lib/formatters'
import { api } from './api'
import { useEmpresa } from './EmpresaContext'
import Vendas from './pages/Vendas'
import ItensPedido, { type ItemForm } from './ItensPedido'
import type { Registro } from '@/types/domain'
const date = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
const vazio = () => ({
  nomeCliente: '',
  telefone: '',
  data: date(),
  valor: '',
  tema: '',
  bolo: '',
  pessoas: '',
  doces: '',
  endereco: '',
  dataEntrega: '',
  horarioEntrega: '',
  observacoes: '',
})
export default function Pedidos() {
  const { empresaId } = useEmpresa()
  const [tab, setTab] = useState('pedidos')
  const [items, setItems] = useState<Registro[]>([])
  const [form, setForm] = useState(vazio)
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [search, setSearch] = useState('')
  const [itens, setItens] = useState<ItemForm[]>([])
  const [produtos, setProdutos] = useState<Registro[]>([])
  const [loading, setLoading] = useState(true)
  const [de, setDe] = useState('')
  const [ate, setAte] = useState('')
  const [status, setStatus] = useState('todos')
  const clienteRef = useRef<HTMLInputElement>(null)
  const novoRef = useRef<HTMLButtonElement>(null)
  useEffect(() => { if (show) clienteRef.current?.focus() }, [show])
  useEffect(() => {
    api
      .get('/produtos')
      .then(setProdutos)
      .catch((e: Error) => setError(e.message))
  }, [empresaId])
  const load = () =>
    api
      .get('/pedidos')
      .then(setItems)
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false))
  useEffect(() => {
    load()
  }, [empresaId]) // eslint-disable-line react-hooks/exhaustive-deps
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await api.post('/pedidos', { ...form, itens })
      setForm(vazio())
      setItens([])
      setShow(false)
      await load()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  async function route() {
    setBusy(true)
    setError('')
    try {
      await api.post('/rota', { pedidoIds: selected })
      setSelected([])
      await load()
      window.location.assign('/admin/rotas')
    } catch (e) {
      const message = (e as Error).message
      const faltaHorario = items.some(item => selected.includes(item.id) && !item.horarioEntrega)
      setError(faltaHorario && /hor[aá]rio|sem dados de entrega/i.test(message) ? 'Não foi possível gerar a rota. Informe o horário de entrega nos pedidos selecionados e tente novamente. Sua seleção foi mantida.' : message)
    } finally {
      setBusy(false)
    }
  }
  function fecharForm() { setShow(false); requestAnimationFrame(() => novoRef.current?.focus()) }
  function limparFiltros() { setSearch(''); setDe(''); setAte(''); setStatus('todos') }
  const temFiltros = Boolean(search || de || ate || status !== 'todos')
  const filtrados = items.filter(x =>
    `${x.nomeCliente} ${x.numeroPedido}`.toLowerCase().includes(search.toLowerCase()) &&
    (status === 'todos' || x.status === status) &&
    (!de || (x.data && x.data >= de)) && (!ate || (x.data && x.data <= ate)),
  )
  const totalVisivel = filtrados.reduce((n, x) => n + Number(x.valor || 0), 0)
  const estados: Record<string, {label: string; tone: Tone}> = {
    rascunho: { label: 'Rascunho', tone: 'neutral' }, pendente: { label: 'Pendente', tone: 'warning' },
    em_rota: { label: 'Em rota', tone: 'info' }, entregue: { label: 'Entregue', tone: 'success' }, cancelado: { label: 'Cancelado', tone: 'danger' },
  }
  const pagamentos: Record<string, {label: string; tone: Tone}> = {
    nao_informado: { label: 'Não informado', tone: 'neutral' }, pendente: { label: 'Pendente', tone: 'warning' },
    parcial: { label: 'Parcial', tone: 'warning' }, pago: { label: 'Pago', tone: 'success' },
  }
  const money = (value: number) => Number(value || 0).toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'})
  return <div className="sc-stack sc-orders">
    <PageHeader title="Pedidos e vendas" subtitle="Do pedido ao pagamento e à entrega, em um só lugar." actions={<>
      {tab === 'pedidos' && <ButtonLink href="/rota" variant="secondary" className="sc-order-execute">Executar rota ↗</ButtonLink>}
      <Button className="sc-order-new" ref={novoRef} disabled={busy} aria-label="+ Novo pedido" aria-expanded={show} aria-controls="novo-pedido" onClick={() => show ? fecharForm() : setShow(true)}><Plus size={18} aria-hidden="true" />Novo pedido</Button>
    </>} />
    {tab === 'vendas' && <p className="sc-caption">Novo pedido abre o cadastro completo de pedido e entrega.</p>}
    <Tabs items={[{value:'pedidos',label:'Pedidos e entregas'},{value:'vendas',label:'Vendas e semanas'}]} value={tab} onChange={setTab} />
    {error && <div role="alert"><Callout tone="danger">{error}</Callout></div>}
    {show && <Dialog responsiveFullScreen wide open={show} onClose={fecharForm} preventClose={busy} title="Novo pedido" footer={null} className="sc-order-dialog">
      <form id="novo-pedido" className="sc-stack" onSubmit={submit}>
        <p className="sc-caption">Campos com * são obrigatórios.</p>
        {error && <div role="alert"><Callout tone="danger">{error}</Callout></div>}
        <fieldset className="sc-stack sc-order-form-section"><legend className="sc-section-title">Cliente</legend>
        <div className="sc-form-grid">
          <Field label="Cliente" inputRef={clienteRef} required disabled={busy} placeholder="Nome do cliente" value={form.nomeCliente} onChange={e => setForm({...form, nomeCliente:e.target.value})} />
          <Field label="Telefone" type="tel" disabled={busy} placeholder="(85) 99999-0000" value={form.telefone} onChange={e => setForm({...form, telefone:e.target.value})} />
        </div></fieldset>
        <fieldset className="sc-stack sc-order-form-section"><legend className="sc-section-title">Pedido</legend>
        <div className="sc-form-grid">
          <DateField label="Data da venda" required disabled={busy} value={form.data} onChange={e => setForm({...form, data:e.target.value})} />
          <CurrencyField label="Valor cobrado" required min="0" disabled={busy} value={form.valor} onChange={e => setForm({...form, valor:e.target.value})} />
          <Field label="Tema" disabled={busy} placeholder="Ex.: Jardim encantado" value={form.tema} onChange={e => setForm({...form, tema:e.target.value})} />
          <Field label="Bolo" disabled={busy} placeholder="Ex.: Chocolate artesanal" value={form.bolo} onChange={e => setForm({...form, bolo:e.target.value})} />
          <Field label="Pessoas" type="number" disabled={busy} placeholder="Ex.: 20" value={form.pessoas} onChange={e => setForm({...form, pessoas:e.target.value})} />
          <Field label="Doces" disabled={busy} placeholder="Ex.: 12 brigadeiros" value={form.doces} onChange={e => setForm({...form, doces:e.target.value})} />
          <Field label="Observações" as="textarea" disabled={busy} placeholder="Detalhes para preparar este pedido" value={form.observacoes} onChange={e => setForm({...form, observacoes:e.target.value})} />
        </div></fieldset>
        <fieldset className="sc-stack sc-order-form-section"><legend className="sc-section-title">Entrega</legend>
        <div className="sc-form-grid">
          <Field label="Endereço" disabled={busy} placeholder="Rua, número e referência" value={form.endereco} onChange={e => setForm({...form, endereco:e.target.value})} />
          <DateField label="Data da entrega" disabled={busy} value={form.dataEntrega} onChange={e => setForm({...form, dataEntrega:e.target.value})} />
          <TimeField label="Horário" disabled={busy} value={form.horarioEntrega} onChange={e => setForm({...form, horarioEntrega:e.target.value})} />
        </div></fieldset>
        <ItensPedido produtos={produtos} itens={itens} onChange={setItens} onTotal={v => setForm({...form, valor:v.toFixed(2)})} disabled={busy} />
        <div className="sc-order-form-footer">
          <div><p className="sc-caption">Valor cobrado</p><strong className="sc-numeric">{form.valor === '' ? 'A informar' : money(Number(form.valor))}</strong></div>
          <div className="sc-actions"><Button variant="secondary" disabled={busy} onClick={fecharForm}>Cancelar</Button><Button type="submit" loading={busy}>Salvar pedido</Button></div>
        </div>
      </form>
    </Dialog>}
    {tab === 'vendas' ? <Vendas /> : <>
      <Card className="sc-stack">
        <div className="sc-filter-grid">
          <Field label="Buscar pedido" type="search" placeholder="Cliente ou número" value={search} onChange={e => setSearch(e.target.value)} />
          <Field label="Situação do pedido" as="select" value={status} onChange={e => setStatus(e.target.value)}><option value="todos">Todas as situações</option>{Object.entries(estados).map(([key,value]) => <option key={key} value={key}>{value.label}</option>)}</Field>
          <DateField label="Data da venda (De)" value={de} onChange={e => setDe(e.target.value)} />
          <DateField label="Data da venda (Até)" value={ate} onChange={e => setAte(e.target.value)} />
        </div>
        <div className="sc-actions"><p className="sc-caption">{filtrados.length.toLocaleString('pt-BR')} de {pluralize(items.length, 'pedido')}</p>{temFiltros && <Button variant="ghost" onClick={limparFiltros}>Limpar filtros</Button>}</div>
      </Card>
      {selected.length > 0 && <Card className="sc-order-selection sc-actions"><p className="sc-caption">{pluralize(selected.length, 'pedido selecionado', 'pedidos selecionados')}</p><Button disabled={busy} loading={busy && !show} onClick={route}>Gerar rota ({selected.length})</Button><Button variant="ghost" disabled={busy} onClick={() => setSelected([])}>Limpar seleção</Button></Card>}
      {loading ? <Card><Skeleton label="Carregando pedidos" /></Card> : !filtrados.length ? <Card><EmptyState icon={<ShoppingBag size={28} />} title={items.length ? 'Nenhum pedido com esses filtros' : 'Seu próximo pedido começa aqui'} description={items.length ? 'Ajuste os filtros para encontrar o pedido que procura.' : 'Cadastre o primeiro pedido para organizar os produtos e acompanhar a entrega.'} action={<Button onClick={items.length ? limparFiltros : () => setShow(true)}>{items.length ? 'Limpar filtros' : 'Novo pedido'}</Button>} /></Card> : <Card className="sc-stack sc-order-list">
        <h2 className="sc-section-title">Pedidos cadastrados</h2>
        <DataTable caption="Pedidos cadastrados" columns={[
          {key:'cliente',label:'Cliente'}, {key:'pedido',label:'Pedido / venda'}, {key:'valor',label:'Valor',numeric:true},
          {key:'entrega',label:'Entrega'}, {key:'status',label:'Situação'}, {key:'pagamento',label:'Pagamento'},
          {key:'selecao',label:'Rota'}, {key:'acoes',label:'Ações'},
        ]} mobileSummary={{titleKey:'cliente',subtitleKey:'pedido',valueKey:'valor',detailKey:'entrega',badgeKeys:['status','pagamento'],actionsKey:'acoes'}} rows={filtrados.map(x => ({
          cliente:<strong>{x.nomeCliente}</strong>, pedido:<span className="sc-order-identity"><span>#{x.numeroPedido}</span><br /><span>{x.data ? formatDate(x.data) : 'Histórico'}</span></span>,
          valor:x.valor == null ? 'Não informado' : money(x.valor),
          entrega:<span className="sc-order-delivery">{x.data_entrega ? formatDate(x.data_entrega) : 'A programar'}{x.horarioEntrega && <><br />{x.horarioEntrega}</>}</span>,
          status:<Badge tone={estados[x.status]?.tone || 'neutral'}>{estados[x.status]?.label || String(x.status).replaceAll('_',' ')}</Badge>,
          pagamento:x.status === 'rascunho' ? <span className="sc-caption">—</span> : x.status_pagamento ? <Badge tone={pagamentos[x.status_pagamento]?.tone || 'neutral'}>{pagamentos[x.status_pagamento]?.label || String(x.status_pagamento).replaceAll('_',' ')}</Badge> : <span className="sc-caption">Consultar no detalhe</span>,
          selecao:<Checkbox hideLabel label={`Selecionar pedido ${x.numeroPedido}`} disabled={x.status !== 'pendente' || !x.data_entrega || !x.endereco} checked={selected.includes(x.id)} onChange={e => setSelected(e.target.checked ? [...selected,x.id] : selected.filter(id => id !== x.id))} />,
          acoes:<ButtonLink variant="secondary" href={`/admin/pedidos/${encodeURIComponent(x.id)}`}>Abrir →</ButtonLink>,
        }))} footer={{cliente:'Total exibido',valor:money(totalVisivel)}} />
      </Card>}
    </>}
  </div>
}
