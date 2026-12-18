'use client'
import { useEffect, useMemo, useState } from 'react'
import { api, gestaoFetch } from '../api.js'
import { formatDate, formatMonth, formatPhone, pluralize } from '@/lib/formatters'
import { useEmpresa } from '../EmpresaContext'
import Coupon from '../Coupon.jsx'

import { Accordion, Badge, Button, Callout, Card, CurrencyField, DataTable, DateField, Dialog, EmptyState, Field, FileUpload, Meter, MonthField, useConfirmation } from '../../../components/design-system/components'

function SaleDate({ venda, onSave }) {
  const [value, setValue] = useState(venda.data || '')
  useEffect(() => setValue(venda.data || ''), [venda.data])
  return <div className="sc-sales-inline-field"><span className="sc-sales-inline-label" aria-hidden="true">Data</span><DateField label={`Data do pedido ${venda.numero_pedido || venda.id}`} value={value} onChange={(event) => setValue(event.target.value)} onBlur={() => onSave(venda, 'data', value)} /></div>
}
function SaleValue({ venda, onSave }) {
  const [value, setValue] = useState(String(venda.valor ?? ''))
  useEffect(() => setValue(String(venda.valor ?? '')), [venda.valor])
  return <div className="sc-sales-inline-field"><span className="sc-sales-inline-label" aria-hidden="true">Valor</span><CurrencyField label={`Valor do pedido ${venda.numero_pedido || venda.id}`} value={value} onChange={(event) => setValue(event.target.value)} onBlur={() => onSave(venda, 'valor', Number(value) || 0)} /></div>
}

function mesAtual() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

function money(v) {
  return Number(v || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })
}

const pedidoVazio = () => ({
  data: new Date().toISOString().slice(0, 10),
  cliente: '',
  telefone: '',
  tema: '',
  bolo: '',
  pessoas: '',
  doces: '',
  valor: '',
})

export default function Vendas() {
  const { empresaId } = useEmpresa()
  const [mes, setMes] = useState(mesAtual())
  const [vendas, setVendas] = useState([])
  const [semanas, setSemanas] = useState([])
  const [semSemana, setSemSemana] = useState([])
  const [fechamento, setFechamento] = useState(null)
  const [quantidadePedidos, setQuantidadePedidos] = useState('')
  const [numeroSemana, setNumeroSemana] = useState('')
  const [error, setError] = useState('')
  const [vendasAnalyticsPeriodo, setVendasAnalyticsPeriodo] = useState('mes') // 'mes' | 'todos'
  const [vendasAnalytics, setVendasAnalytics] = useState([])
  const [semanasRecolhidas, setSemanasRecolhidas] = useState({})
  const [pedidoRapido, setPedidoRapido] = useState(pedidoVazio)
  const [importandoLista, setImportandoLista] = useState(false)
  const [listaSemana, setListaSemana] = useState(null)
  const [listaPedidos, setListaPedidos] = useState([])
  const [listaProgress, setListaProgress] = useState({
    etapa: '',
    percentual: 0,
  })
  const [cupomVenda, setCupomVenda] = useState(null)
  const confirmation = useConfirmation()
  const [adicionarSemana, setAdicionarSemana] = useState(null)
  const [quantidadeAdicionar, setQuantidadeAdicionar] = useState('')
  const [erroAdicionar, setErroAdicionar] = useState('')

  function toggleSemanaRecolhida(numSemana) {
    setSemanasRecolhidas((prev) => ({ ...prev, [numSemana]: !prev[numSemana] }))
  }

  function recolherTodasSemanas() {
    const map = {}
    semanas.forEach((s) => {
      map[s.semana] = true
    })
    setSemanasRecolhidas(map)
  }

  function expandirTodasSemanas() {
    setSemanasRecolhidas({})
  }

  function load(anoMes) {
    const de = `${anoMes}-01`
    const ate = `${anoMes}-31`
    return Promise.all([
      api.get(`/vendas?de=${de}&ate=${ate}`),
      api.get(`/vendas/semanas?mes=${anoMes}`),
      api.get(`/vendas/fechamento?mes=${anoMes}`),
    ])
      .then(([listaVendas, listaSemanas, fechamentoMes]) => {
        setVendas(listaVendas)
        setSemanas(listaSemanas)
        setSemSemana(listaVendas.filter((v) => !v.semana))
        setFechamento(fechamentoMes)
        setSemanasRecolhidas(
          Object.fromEntries(
            listaSemanas.map((semana) => [semana.semana, true]),
          ),
        )
      })
      .catch((err) => setError(err.message))
  }

  useEffect(() => {
    load(mes)
  }, [mes, empresaId])

  useEffect(() => {
    const query =
      vendasAnalyticsPeriodo === 'mes' ? `?de=${mes}-01&ate=${mes}-31` : ''
    api
      .get(`/vendas${query}`)
      .then(setVendasAnalytics)
      .catch((err) => setError(err.message))
  }, [empresaId, mes, vendasAnalyticsPeriodo])

  const top5Vendas = useMemo(() => {
    return [...vendasAnalytics]
      .sort((a, b) => Number(b.valor || 0) - Number(a.valor || 0))
      .slice(0, 5)
  }, [vendasAnalytics])

  const vendasPorSemana = useMemo(() => {
    const mapa = {}
    for (const v of vendas) {
      const s = v.semana || 1
      if (!mapa[s]) mapa[s] = []
      mapa[s].push(v)
    }
    Object.values(mapa).forEach((lista) =>
      lista.sort((a, b) => (a.numero_pedido || 0) - (b.numero_pedido || 0)),
    )
    return mapa
  }, [vendas])

  const totalMes = useMemo(
    () => vendas.reduce((soma, v) => soma + Number(v.valor || 0), 0),
    [vendas],
  )

  async function criarSemana() {
    const quantidade = Number(quantidadePedidos)
    if (!quantidade || quantidade <= 0) return
    setError('')
    try {
      await api.post('/vendas/semana', {
        mes,
        semana: numeroSemana ? Number(numeroSemana) : undefined,
        quantidadePedidos: quantidade,
      })
      setQuantidadePedidos('')
      setNumeroSemana('')
      load(mes)
    } catch (err) {
      setError(err.message)
    }
  }

  async function registrarPedidoRapido(event) {
    event.preventDefault()
    setError('')
    try {
      await api.post('/vendas/pedido', {
        ...pedidoRapido,
        valor: Number(pedidoRapido.valor),
        pessoas: pedidoRapido.pessoas ? Number(pedidoRapido.pessoas) : null,
      })
      setPedidoRapido(pedidoVazio())
      load(mes)
    } catch (err) {
      setError(err.message)
    }
  }

  async function adicionarPedidosSemana(event) {
    event.preventDefault()
    const numSemana = adicionarSemana
    const quantidade = Number(quantidadeAdicionar)
    if (!Number.isInteger(quantidade) || quantidade <= 0) {
      setErroAdicionar('Informe uma quantidade inteira de pedidos maior que zero.')
      return
    }

    setError('')
    try {
      await api.post('/vendas/semana', {
        mes,
        semana: numSemana,
        quantidadePedidos: quantidade,
      })
      setAdicionarSemana(null)
      setQuantidadeAdicionar('')
      load(mes)
    } catch (err) {
      setError(err.message)
    }
  }

  async function removerSemana(numSemana) {
    if (
      !(await confirmation.confirm(
        `Desfazer a ${numSemana}ª Semana? Todos os pedidos dela serão removidos para que você possa criá-la novamente.`,
      ))
    )
      return
    setError('')
    try {
      await api.del(`/vendas/semana?mes=${mes}&semana=${numSemana}`)
      load(mes)
    } catch (err) {
      setError(`Não foi possível desfazer a ${numSemana}ª semana. ${err.message}`)
    }
  }

  function fecharSemana(semana) {
    if (!semana.custosQuantidade) {
      setError(
        `Preencha os custos da ${semana.semana}ª semana antes de fechar.`,
      )
      return
    }
    alert(
      `${semana.semana}ª semana pronta para fechamento. Custos preenchidos: ${money(semana.custosTotal)}.`,
    )
  }

  async function fecharMes() {
    if (
      !(await confirmation.confirm(
        `Fechar ${mes}? Depois disso as vendas do mês não poderão mais ser editadas.`,
      ))
    )
      return
    setError('')
    try {
      await api.post('/vendas/fechar-mes', { mes })
      load(mes)
    } catch (err) {
      setError(err.message)
    }
  }

  async function atualizarPedido(venda, campo, valor) {
    try {
      await api.put(`/vendas/${venda.id}`, { [campo]: valor })
      load(mes)
    } catch (err) {
      setError(err.message)
    }
  }

  async function remover(id) {
    if (!(await confirmation.confirm('Remover este pedido?'))) return
    try {
      await api.del(`/vendas/${id}`)
      load(mes)
    } catch (err) {
      setError(err.message)
    }
  }

  async function importarListaSemana(event, semana) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setError('')
    setListaSemana({ semana, arquivo: file.name })
    setListaPedidos([])
    setListaProgress({
      etapa: 'Enviando arquivo para análise...',
      percentual: 25,
    })
    setImportandoLista(true)
    try {
      const formData = new FormData()
      formData.append('listaFile', file)
      formData.append('empresa_id', empresaId)
      setListaProgress({ etapa: 'Lendo lista de pedidos...', percentual: 55 })
      const res = await gestaoFetch('/vendas/parse-lista-semana', {
        method: 'POST',
        body: formData,
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || 'Erro ao analisar lista')
      }
      setListaProgress({
        etapa: 'Montando prévia para conferência...',
        percentual: 85,
      })
      const data = await res.json()
      setListaSemana({ semana, arquivo: file.name })
      setListaPedidos(data.pedidos || [])
      setListaProgress({
        etapa: 'Prévia pronta para conferência.',
        percentual: 100,
      })
    } catch (err) {
      setError(err.message)
      setListaSemana(null)
    } finally {
      setImportandoLista(false)
    }
  }

  async function gerarListaSemana() {
    if (!listaSemana || !listaPedidos.length) return
    setError('')
    setListaProgress({
      etapa: 'Gerando semana, vendas, CRM e produtos...',
      percentual: 35,
    })
    setImportandoLista(true)
    try {
      const resultado = await api.post('/vendas/aplicar-lista-semana', {
        mes,
        semana: listaSemana.semana,
        pedidos: listaPedidos,
      })
      setListaProgress({ etapa: 'Atualizando vendas e CRM...', percentual: 75 })
      await load(mes)
      setListaProgress({ etapa: 'Importação concluída.', percentual: 100 })
      setListaSemana(null)
      setListaPedidos([])
      alert(
        `${resultado.criados || 0} pedido(s) criado(s) e ${resultado.atualizados || 0} pedido(s) atualizado(s). CRM e produtos processados.${resultado.avisos?.length ? `\n\nAvisos:\n${resultado.avisos.join('\n')}` : ''}`,
      )
    } catch (err) {
      setError(err.message)
    } finally {
      setImportandoLista(false)
    }
  }

  function abrirPreviaCupom(venda) {
    setCupomVenda({
      ...venda,
      geradoEm: new Date().toLocaleString('pt-BR'),
    })
    setTimeout(() => {
      document
        .querySelector('.cupom-report')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 50)
  }

  function tabelaPedidos(lista, caption, total) {
    return <DataTable caption={caption}
      columns={[{key:'numero',label:'Pedido nº'},{key:'data',label:'Data'},{key:'valor',label:'Valor',numeric:true},{key:'cliente',label:'Cliente'},{key:'telefone',label:'Telefone'},{key:'tema',label:'Tema'},{key:'acoes',label:'Ações'}]}
      rows={lista.map(v => ({
        numero: v.numero_pedido ?? '—',
        data: <SaleDate venda={v} onSave={atualizarPedido} />,
        valor: <SaleValue venda={v} onSave={atualizarPedido} />,
        cliente: v.cliente_nome || v.cliente || '—', telefone: formatPhone(v.telefone), tema: v.tema || '—',
        acoes: <div className="sc-actions"><Button variant="secondary" title="Pré-visualizar cupom não fiscal deste pedido" onClick={() => abrirPreviaCupom(v)}>Cupom</Button><Button variant="danger" className="sc-sales-delete" onClick={() => remover(v.id)}>Excluir pedido</Button></div>,
      }))}
      footer={total === undefined ? undefined : {numero:'Total da semana',valor:money(total)}}
      mobileSummary={{titleKey:'cliente',valueKey:'valor',subtitleKey:'tema',actionsKey:'acoes'}} />
  }

  return (
    <div className="sc-vendas sc-stack">
      {confirmation.dialog}
      {error && <div role="alert"><Callout tone="danger">{error}</Callout></div>}
      <div className="gestao">
      {cupomVenda && <Coupon cupomVenda={cupomVenda} onClose={() => setCupomVenda(null)} />}

      </div>
      <Card className="sc-stack sc-sales-panel">
        <div className="sc-section-header">
          <div><h2 className="sc-section-title">Painel de vendas</h2><p className="sc-description">Acompanhe pedidos, semanas e o fechamento do mês.</p></div>
          <MonthField label="Competência" value={mes} onChange={setMes} />
        </div>
        {fechamento && <Callout tone="success">Mês fechado em {formatDate(fechamento.fechado_em)} — total consolidado: {money(fechamento.total)}. Não é mais possível criar semanas ou editar vendas deste mês.</Callout>}
        <div className="sc-sales-total"><span className="sc-description">Total consolidado do mês · {formatMonth(mes)}</span><strong className="sc-numeric">{money(totalMes)}</strong>{fechamento && <Badge tone="success">Mês fechado e consolidado</Badge>}</div>
        {!fechamento && <div className="sc-sales-panel-footer"><Button variant="secondary" onClick={fecharMes}>Fechar mês</Button></div>}
      </Card>

      {!!vendas.length && <Card className="sc-stack sc-sales-highlights">
        <div className="sc-section-header"><div><h3 className="sc-section-title">Maiores vendas</h3><p className="sc-description">Os cinco maiores pedidos em ordem decrescente de valor.</p></div>
          <Field as="select" label="Período do painel" value={vendasAnalyticsPeriodo} onChange={(e) => setVendasAnalyticsPeriodo(e.target.value)}><option value="mes">Mês selecionado ({formatMonth(mes)})</option><option value="todos">Todo o histórico</option></Field>
        </div>
        {top5Vendas.length ? <ol className="sc-sales-ranking">{top5Vendas.map((item,idx) => {
          const maxVal = top5Vendas[0]?.valor || 1
          const pctBar = Math.round((item.valor / maxVal) * 100)
          const nomeItem = item.numero_pedido ? `Pedido #${item.numero_pedido}` : item.descricao || 'Venda'
          return <li key={item.id}><div className="sc-section-header"><div><strong>{idx + 1}. {nomeItem}</strong><p className="sc-description">{formatDate(item.data)}{item.forma_pagamento ? ` · ${item.forma_pagamento}` : ''}</p></div><strong className="sc-numeric">{money(item.valor)}</strong></div><Meter value={pctBar} label={`${nomeItem}: ${money(item.valor)}`} /></li>
        })}</ol> : <p className="sc-description">Nenhuma venda registrada para o período.</p>}
      </Card>}

      {!fechamento && <Card className="sc-stack sc-sales-quick">
        <div><h3 className="sc-section-title">Registro rápido de venda</h3><p className="sc-description">Registre uma venda e os dados do cliente.</p></div>
        <form onSubmit={registrarPedidoRapido} className="sc-stack">
          <div className="sc-form-grid">
            <DateField label="Data" required value={pedidoRapido.data} onChange={(e) => setPedidoRapido({...pedidoRapido,data:e.target.value})} />
            <Field label="Cliente" required placeholder="Nome do cliente" value={pedidoRapido.cliente} onChange={(e) => setPedidoRapido({...pedidoRapido,cliente:e.target.value})} />
            <Field label="Telefone" type="tel" placeholder="(85) 99999-0000" value={pedidoRapido.telefone} onChange={(e) => setPedidoRapido({...pedidoRapido,telefone:e.target.value})} />
            <Field label="Tema" placeholder="Ex.: Frozen" value={pedidoRapido.tema} onChange={(e) => setPedidoRapido({...pedidoRapido,tema:e.target.value})} />
            <Field label="Bolo" placeholder="Ex.: Fake + naked 15p" value={pedidoRapido.bolo} onChange={(e) => setPedidoRapido({...pedidoRapido,bolo:e.target.value})} />
            <Field label="Pessoas" type="number" min="1" placeholder="Ex.: 20" value={pedidoRapido.pessoas} onChange={(e) => setPedidoRapido({...pedidoRapido,pessoas:e.target.value})} />
            <Field label="Doces" placeholder="Ex.: 6 brow + 6 cupcake" value={pedidoRapido.doces} onChange={(e) => setPedidoRapido({...pedidoRapido,doces:e.target.value})} />
            <CurrencyField label="Valor" required value={pedidoRapido.valor} onChange={(e) => setPedidoRapido({...pedidoRapido,valor:e.target.value})} />
          </div>
          <div className="sc-actions"><Button type="submit">Registrar pedido</Button></div>
        </form>
      </Card>}

      {!fechamento && <Card className="sc-stack sc-sales-week-create">
        <div><h3 className="sc-section-title">Incluir semana de vendas</h3><p className="sc-description">A numeração dos pedidos continuará automaticamente da sequência do mês vigente.</p></div>
        <div className="sc-form-grid">
          <Field label="Número da semana" type="number" min="1" max="10" value={numeroSemana} placeholder={`Ex.: ${(semanas.length || 0) + 1}`} onChange={(e) => setNumeroSemana(e.target.value)} />
          <Field label="Quantidade de pedidos" type="number" min="1" value={quantidadePedidos} placeholder="Ex.: 25" onChange={(e) => setQuantidadePedidos(e.target.value)} />
        </div>
        <div className="sc-actions"><Button onClick={criarSemana}>Gerar nova semana</Button></div>
        <FileUpload id="lista-nova-semana" label="Importar lista de pedidos" accept=".xlsx,.xls,.csv,.txt,.pdf" disabled={importandoLista} onChange={(e) => {
          const semanaAlvo = numeroSemana ? Number(numeroSemana) : (semanas.length || 0) + 1
          if (!Number.isInteger(semanaAlvo) || semanaAlvo <= 0) {
            e.target.value = ''
            setError('Informe um número de semana válido antes de importar a lista.')
            return
          }
          importarListaSemana(e, semanaAlvo)
        }} />
        <p className="sc-description">Arquivos XLSX, XLS, CSV, TXT ou PDF. Confira a prévia antes de gerar.</p>
      </Card>}

      {!vendas.length && !semanas.length && <Card><EmptyState title="Nenhuma venda neste mês" description="Registre um pedido, gere uma semana ou importe uma lista para começar." /></Card>}
      {!!semanas.length && <div className="sc-section-header"><h3 className="sc-section-title">Lançamentos por semana · {formatMonth(mes)}</h3><div className="sc-actions"><Button variant="secondary" onClick={recolherTodasSemanas}>Recolher todas</Button><Button variant="secondary" onClick={expandirTodasSemanas}>Expandir todas</Button></div></div>}
      {semanas.map(s => <Accordion key={s.semana} title={<><strong>{s.semana}ª Semana</strong><span className="sc-description">{pluralize(s.quantidade, 'pedido')} · do nº {s.primeiroPedido ?? 1} ao nº {s.ultimoPedido ?? s.quantidade}</span></>} summary={money(s.total)} expanded={!semanasRecolhidas[s.semana]} onToggle={() => toggleSemanaRecolhida(s.semana)}>
        {!fechamento && <><div className="sc-actions"><Button variant="secondary" onClick={() => {setAdicionarSemana(s.semana);setQuantidadeAdicionar('');setErroAdicionar('')}}>Acrescentar pedidos</Button><Button variant="secondary" onClick={() => fecharSemana(s)} disabled={!s.custosQuantidade} title={s.custosQuantidade ? `Custos preenchidos: ${money(s.custosTotal)}` : 'Preencha os custos desta semana para conferir'}>Conferir custos da semana</Button><Button variant="danger" onClick={() => removerSemana(s.semana)}>Desfazer semana</Button></div><p className="sc-description">Verifica os custos preenchidos desta semana; o fechamento do mês é feito separadamente.</p></>}
        {tabelaPedidos(vendasPorSemana[s.semana] || [],`Pedidos da ${s.semana}ª semana`,s.total)}
      </Accordion>)}

      <Dialog title={`Acrescentar pedidos à ${adicionarSemana}ª Semana`} open={adicionarSemana !== null} onClose={() => setAdicionarSemana(null)} footer={<><Button variant="secondary" onClick={() => setAdicionarSemana(null)}>Cancelar</Button><Button type="submit" form="adicionar-pedidos-semana">Acrescentar</Button></>}>
        <form id="adicionar-pedidos-semana" onSubmit={adicionarPedidosSemana} noValidate><Field label="Quantidade de pedidos" type="number" min="1" step="1" value={quantidadeAdicionar} error={erroAdicionar} onChange={(e) => {setQuantidadeAdicionar(e.target.value);setErroAdicionar('')}} /><p className="sc-description">Informe uma quantidade inteira de pedidos maior que zero.</p></form>
      </Dialog>
      <Dialog wide responsiveFullScreen className="sc-sales-import-dialog" title={`Importar lista — ${listaSemana?.semana}ª Semana`} open={!!listaSemana} onClose={() => {setListaSemana(null);setListaPedidos([])}} footer={<><Button variant="secondary" disabled={importandoLista} onClick={() => {setListaSemana(null);setListaPedidos([]);setListaProgress({etapa:'',percentual:0})}}>Cancelar</Button><Button onClick={gerarListaSemana} disabled={importandoLista || !listaPedidos.length}>{importandoLista ? 'Gerando...' : 'Gerar'}</Button></>}>
        <p className="sc-description">{listaSemana?.arquivo} · {pluralize(listaPedidos.length, 'pedido encontrado', 'pedidos encontrados')}</p>
        {(importandoLista || listaProgress.etapa) && <div role="status"><p className="sc-description">{listaProgress.etapa} {listaProgress.percentual}%</p><Meter value={listaProgress.percentual} label="Progresso da importação" /></div>}
        {listaPedidos.length ? <DataTable caption="Prévia da lista de pedidos" mobileSummary={{titleKey:'cliente',valueKey:'valor',subtitleKey:'tema',detailKey:'bolo'}} columns={[{key:'ordem',label:'Ordem'},{key:'cliente',label:'Cliente'},{key:'telefone',label:'Telefone'},{key:'tema',label:'Tema'},{key:'bolo',label:'Bolo'},{key:'pessoas',label:'Pessoas'},{key:'doces',label:'Doces'},{key:'valor',label:'Valor',numeric:true}]} rows={listaPedidos.map((pedido,idx) => ({ordem:pedido.numero_pedido || idx + 1,cliente:pedido.cliente || '—',telefone:formatPhone(pedido.telefone),tema:pedido.tema || '—',bolo:pedido.bolo || '—',pessoas:pedido.pessoas || '—',doces:pedido.doces || '—',valor:pedido.valor ? money(pedido.valor) : '—'}))} /> : <p className="sc-description">Nenhum pedido foi identificado nesse arquivo.</p>}
      </Dialog>
    </div>
  )
}
