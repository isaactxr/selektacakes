'use client'
import Historico from '../Historico'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Plus, Users } from 'lucide-react'
import { Badge, Button, Callout, Card, DataTable, Dialog, EmptyState, Field, PageHeader, Skeleton } from '@/components/design-system/components'
import { formatDate, formatPhone, maskCpf, pluralize } from '@/lib/formatters'
import { api } from '../api.js'
import { useEmpresa } from '../EmpresaContext'

function money(value) {
  return Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}
function CustomerBadges({ cliente }) {
  const count = Number(cliente.total_pedidos || 0)
  return <div className="sc-actions">
    <Badge tone={count > 1 ? 'brand' : 'neutral'}>{count > 1 ? 'Recorrente' : count === 1 ? 'Primeiro pedido' : 'Sem pedidos'}</Badge>
    {!cliente.telefone && <Badge tone="warning">Sem telefone</Badge>}
  </div>
}
const clientColumns = [{ key: 'cliente', label: 'Cliente' }, { key: 'contato', label: 'Contato' }, { key: 'pedidos', label: 'Pedidos', numeric: true }, { key: 'tema', label: 'Tema recente' }, { key: 'total', label: 'Total gasto', numeric: true }, { key: 'ultimo', label: 'Último pedido' }, { key: 'situacao', label: 'Relacionamento' }, { key: 'acoes', label: 'Ações' }]
const historyColumns = [{ key: 'pedido', label: 'Pedido' }, { key: 'data', label: 'Data' }, { key: 'tema', label: 'Tema' }, { key: 'bolo', label: 'Bolo' }, { key: 'doces', label: 'Doces' }, { key: 'pessoas', label: 'Pessoas', numeric: true }, { key: 'valor', label: 'Valor', numeric: true }]
const productColumns = [{ key: 'produto', label: 'Produto' }, { key: 'categoria', label: 'Categoria' }, { key: 'unidades', label: 'Unidades', numeric: true }, { key: 'pedidos', label: 'Pedidos', numeric: true }]

export default function CRM() {
  const { empresaId } = useEmpresa()
  const [clientes, setClientes] = useState([])
  const [produtosMaisPedidos, setProdutosMaisPedidos] = useState([])
  const [clienteSelecionado, setClienteSelecionado] = useState(null)
  const [pedidos, setPedidos] = useState([])
  const [erro, setErro] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadingPedidos, setLoadingPedidos] = useState(false)
  const [erroPedidos, setErroPedidos] = useState('')
  const [busca, setBusca] = useState('')
  const [recorrencia, setRecorrencia] = useState('todos')
  const [contato, setContato] = useState('todos')
  const [formAberto, setFormAberto] = useState(false)
  const [editando, setEditando] = useState(null)
  const [form, setForm] = useState({ nome: '', telefone: '', cpf: '' })
  const [erroForm, setErroForm] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [mensagem, setMensagem] = useState('')
  const empresaAtual = useRef(empresaId)
  empresaAtual.current = empresaId
  const listaRequest = useRef(0)
  const historicoRequest = useRef(0)
  const saveRequest = useRef(0)

  const carregarClientes = useCallback(async () => {
    const request = ++listaRequest.current
    setLoading(true)
    setErro('')
    try {
      const resposta = await api.get('/crm')
      if (request !== listaRequest.current || empresaAtual.current !== empresaId) return
      const lista = Array.isArray(resposta) ? resposta : resposta.clientes || []
      setClientes(lista)
      setProdutosMaisPedidos(Array.isArray(resposta) ? [] : resposta.produtosMaisPedidos || [])
      setClienteSelecionado((atual) => atual ? lista.find((cliente) => cliente.id === atual.id) || null : null)
    } catch (err) {
      if (request === listaRequest.current && empresaAtual.current === empresaId) setErro(err.message)
    } finally {
      if (request === listaRequest.current && empresaAtual.current === empresaId) setLoading(false)
    }
  }, [empresaId])

  useEffect(() => {
    const requests = [listaRequest, historicoRequest, saveRequest]
    setClientes([])
    setProdutosMaisPedidos([])
    setClienteSelecionado(null)
    setPedidos([])
    setErroPedidos('')
    setLoadingPedidos(false)
    setFormAberto(false)
    setSalvando(false)
    setMensagem('')
    carregarClientes()
    return () => { requests.forEach((request) => { request.current++ }) }
  }, [carregarClientes])

  async function selecionarCliente(cliente) {
    const request = ++historicoRequest.current
    const empresa = empresaId
    setClienteSelecionado(cliente)
    setPedidos([])
    setErroPedidos('')
    setLoadingPedidos(true)
    try {
      const resposta = await api.get(`/crm/${cliente.id}/pedidos`)
      if (request === historicoRequest.current && empresaAtual.current === empresa) setPedidos(resposta)
    } catch (err) {
      if (request === historicoRequest.current && empresaAtual.current === empresa) setErroPedidos(err.message)
    } finally {
      if (request === historicoRequest.current && empresaAtual.current === empresa) setLoadingPedidos(false)
    }
  }
  function fecharHistorico() {
    historicoRequest.current++
    setClienteSelecionado(null)
    setPedidos([])
    setErroPedidos('')
    setLoadingPedidos(false)
  }
  function abrirForm(cliente = null) {
    if (salvando) return
    setEditando(cliente)
    setForm({ nome: cliente?.nome || '', telefone: cliente?.telefone || '', cpf: cliente?.cpf || '' })
    setErroForm('')
    setFormAberto(true)
  }
  async function salvarCliente(event) {
    event.preventDefault()
    if (salvando) return
    if (!form.nome.trim()) { setErroForm('Informe o nome do cliente.'); return }
    const empresa = empresaId
    const request = ++saveRequest.current
    setSalvando(true)
    setErroForm('')
    try {
      const dados = { nome: form.nome.trim(), telefone: form.telefone.trim(), cpf: form.cpf.trim() }
      if (editando) await api.put(`/clientes/${editando.id}`, dados)
      else await api.post('/clientes', dados)
      if (request !== saveRequest.current || empresaAtual.current !== empresa) return
      setFormAberto(false)
      setMensagem(editando ? 'Cliente atualizado.' : 'Cliente cadastrado.')
      await carregarClientes()
    } catch (err) {
      if (request === saveRequest.current && empresaAtual.current === empresa) setErroForm(err.message)
    } finally {
      if (request === saveRequest.current && empresaAtual.current === empresa) setSalvando(false)
    }
  }
  function limparFiltros() { setBusca(''); setRecorrencia('todos'); setContato('todos') }
  const temFiltros = Boolean(busca || recorrencia !== 'todos' || contato !== 'todos')
  const termo = busca.trim().toLocaleLowerCase('pt-BR')
  const digitos = termo.replace(/\D/g, '')
  const filtrados = clientes.filter((cliente) => {
    const count = Number(cliente.total_pedidos || 0)
    const correspondeBusca = !termo || String(cliente.nome || '').toLocaleLowerCase('pt-BR').includes(termo) || String(cliente.telefone || '').toLocaleLowerCase('pt-BR').includes(termo) || (digitos && String(cliente.telefone || '').replace(/\D/g, '').includes(digitos))
    return correspondeBusca && (recorrencia === 'todos' || (recorrencia === 'recorrentes' ? count > 1 : recorrencia === 'primeiro' ? count === 1 : count === 0)) && (contato === 'todos' || (contato === 'com' ? Boolean(cliente.telefone) : !cliente.telefone))
  })
  function acoes(cliente) {
    return <div className="sc-actions sc-customer-actions"><Button variant="secondary" aria-label={`Ver histórico de ${cliente.nome}`} onClick={() => selecionarCliente(cliente)}>Histórico</Button><Button variant="secondary" disabled={salvando} aria-label={`Editar ${cliente.nome}`} onClick={() => abrirForm(cliente)}>Editar</Button></div>
  }

  return <div className="sc-stack">
    <PageHeader title="Clientes" subtitle="Dados de contato, temas e histórico de pedidos." actions={<Button disabled={salvando} onClick={() => abrirForm()}><Plus size={18} aria-hidden="true" />Novo cliente</Button>} />
    {erro && <div role="alert"><Callout tone="danger"><p>{erro}</p><Button variant="secondary" onClick={carregarClientes}>Tentar novamente</Button></Callout></div>}
    {mensagem && <div role="status"><Callout tone="success">{mensagem}</Callout></div>}
    <Card className="sc-stack">
      <h2 className="sc-section-title">Encontrar clientes</h2>
      <div className="sc-filter-grid">
        <Field label="Busca" placeholder="Nome ou telefone" value={busca} onChange={(event) => setBusca(event.target.value)} />
        <Field as="select" label="Pedidos" value={recorrencia} onChange={(event) => setRecorrencia(event.target.value)}><option value="todos">Todos</option><option value="recorrentes">Recorrentes</option><option value="primeiro">Primeiro pedido</option><option value="sem">Sem pedidos</option></Field>
        <Field as="select" label="Contato" value={contato} onChange={(event) => setContato(event.target.value)}><option value="todos">Todos</option><option value="com">Com telefone</option><option value="sem">Sem telefone</option></Field>
      </div>
      <div className="sc-actions"><p className="sc-caption">{pluralize(filtrados.length, 'cliente')} {temFiltros ? (filtrados.length === 1 ? 'encontrado' : 'encontrados') : (filtrados.length === 1 ? 'cadastrado' : 'cadastrados')}</p>{temFiltros && <Button variant="ghost" onClick={limparFiltros}>Limpar filtros</Button>}</div>
    </Card>
    {loading ? <Card><Skeleton label="Carregando clientes" /></Card> : !erro && filtrados.length === 0 ? <Card>
      <EmptyState icon={<Users size={28} />} title={clientes.length ? 'Nenhum cliente com esses filtros' : 'Seus clientes começam aqui'} description={clientes.length ? 'Ajuste a busca ou limpe os filtros para encontrar um cliente.' : 'Cadastre seu primeiro cliente para organizar os contatos e acompanhar seus pedidos.'} action={<Button onClick={clientes.length ? limparFiltros : () => abrirForm()}>{clientes.length ? 'Limpar filtros' : 'Novo cliente'}</Button>} />
    </Card> : filtrados.length > 0 && <>
      <Card className="sc-stack sc-desktop-only sc-customer-list">
        <h2 className="sc-section-title">Clientes cadastrados</h2>
        <DataTable caption="Clientes cadastrados" columns={clientColumns} rows={filtrados.map((cliente) => ({ cliente: <strong>{cliente.nome}</strong>, contato: <div>{formatPhone(cliente.telefone)}<p className="sc-caption">CPF: {maskCpf(cliente.cpf)}</p></div>, pedidos: Number(cliente.total_pedidos || 0), tema: cliente.tema_mais_recente || 'Não informado', total: cliente.total_gasto == null ? '—' : money(cliente.total_gasto), ultimo: formatDate(cliente.ultimo_pedido), situacao: <CustomerBadges cliente={cliente} />, acoes: acoes(cliente) }))} />
      </Card>
      <div className="sc-mobile-only"><div className="sc-stack">
        {filtrados.map((cliente) => <Card key={cliente.id} className="sc-stack sc-item-card" style={{ overflowWrap: 'anywhere' }}>
          <h2 className="sc-section-title">{cliente.nome}</h2><CustomerBadges cliente={cliente} />
          <div className="sc-detail-grid sc-customer-details">
            <div><p className="sc-caption">Telefone</p><p>{formatPhone(cliente.telefone)}</p></div>
            <div><p className="sc-caption">CPF</p><p>{maskCpf(cliente.cpf)}</p></div>
            <div><p className="sc-caption">Pedidos</p><p>{pluralize(Number(cliente.total_pedidos || 0), 'pedido')}</p></div>
            <div><p className="sc-caption">Tema recente</p><p>{cliente.tema_mais_recente || 'Não informado'}</p></div>
            <div><p className="sc-caption">Total gasto</p><p>{cliente.total_gasto == null ? '—' : money(cliente.total_gasto)}</p></div>
            <div><p className="sc-caption">Último pedido</p><p>{formatDate(cliente.ultimo_pedido)}</p></div>
          </div>{acoes(cliente)}
        </Card>)}
      </div></div>
    </>}
    <Dialog title={clienteSelecionado ? `Histórico de ${clienteSelecionado.nome}` : 'Histórico de pedidos'} open={Boolean(clienteSelecionado)} onClose={fecharHistorico} panel={true} closeLabel="Fechar histórico" className="sc-customer-history">
      {clienteSelecionado && <div className="sc-stack">
      <Historico tipo="cliente" cliente={clienteSelecionado.id} />
      <p className="sc-caption">{formatPhone(clienteSelecionado.telefone)}</p>
      {loadingPedidos ? <Skeleton label="Carregando histórico de pedidos" /> : erroPedidos ? <div role="alert"><Callout tone="danger"><p>{erroPedidos}</p><Button variant="secondary" onClick={() => selecionarCliente(clienteSelecionado)}>Tentar novamente</Button></Callout></div> : pedidos.length === 0 ? <p className="sc-caption">Nenhum pedido encontrado para este cliente.</p> : <DataTable caption={`Histórico de pedidos de ${clienteSelecionado.nome}`} columns={historyColumns} mobileSummary={{ titleKey: 'pedido', subtitleKey: 'data', valueKey: 'valor', detailKey: 'tema' }} rows={pedidos.map((pedido) => ({ pedido: `#${pedido.numero_pedido}`, data: formatDate(pedido.data), tema: pedido.tema || '—', bolo: pedido.bolo || '—', doces: pedido.doces || '—', pessoas: pedido.pessoas || '—', valor: money(pedido.valor) }))} />}
      </div>}
    </Dialog>
    {!loading && produtosMaisPedidos.length > 0 && <>
      <Card className="sc-stack sc-product-ranking">
        <h2 className="sc-section-title">Produtos que mais saem</h2>
        {produtosMaisPedidos.length === 0 ? <p className="sc-caption">O ranking será formado automaticamente ao registrar os próximos pedidos.</p> : <DataTable caption="Produtos que mais saem" columns={productColumns} mobileSummary={{ titleKey: 'produto', subtitleKey: 'categoria', valueKey: 'unidades', hiddenKeys: ['pedidos'] }} rows={produtosMaisPedidos.map((produto) => ({ produto: produto.nome, categoria: produto.categoria || '—', unidades: <><span className="sc-desktop-only">{produto.quantidade}</span><span className="sc-mobile-only">{pluralize(Number(produto.quantidade || 0), 'unidade')} · {produto.pedidos == null ? '— pedidos' : pluralize(Number(produto.pedidos), 'pedido')}</span></>, pedidos: produto.pedidos ?? '—' }))} />}
      </Card>
    </>}
    <Dialog title={editando ? 'Editar cliente' : 'Novo cliente'} preventClose={salvando} open={formAberto} onClose={() => setFormAberto(false)} footer={null}>
      <form className="sc-stack" onSubmit={salvarCliente}>
        {erroForm && <div role="alert"><Callout tone="danger">{erroForm}</Callout></div>}
        <Field label="Nome" required autoComplete="name" value={form.nome} disabled={salvando} onChange={(event) => setForm({ ...form, nome: event.target.value })} />
        <Field label="Telefone" type="tel" autoComplete="tel" value={form.telefone} disabled={salvando} onChange={(event) => setForm({ ...form, telefone: event.target.value })} />
        <Field label="CPF" inputMode="numeric" value={form.cpf} disabled={salvando} onChange={(event) => setForm({ ...form, cpf: event.target.value })} />
        <div className="sc-actions"><Button type="submit" loading={salvando}>{editando ? 'Salvar alterações' : 'Cadastrar cliente'}</Button><Button variant="secondary" disabled={salvando} onClick={() => setFormAberto(false)}>Cancelar</Button></div>
      </form>
    </Dialog>
  </div>
}
