'use client'
import { useEffect, useMemo, useState } from 'react'
import { api } from '../api.js'
import { Badge, Button, Callout, Card, CurrencyField, DataTable, EmptyState, Field, Meter, MonthField, PageHeader, useConfirmation } from '@/components/design-system/components'
import { formatDate, formatMonth, pluralize } from '@/lib/formatters'
import { useEmpresa } from '../EmpresaContext'

const today = () => new Date().toISOString().slice(0, 10)

const emptyFunc = {
  funcionario_id: '',
  data: today(),
  valor: '',
  observacao: '',
}
const emptyDiarista = {
  fornecedor: '',
  data: today(),
  valor: '',
  observacao: '',
}

function money(v) {
  return Number(v || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })
}

export default function Diarias() {
  const { empresaId } = useEmpresa()
  const { confirm, dialog } = useConfirmation()
  const [filtroTipo, setFiltroTipo] = useState('todos') // 'todos' | 'funcionarios' | 'diaristas'
  const [mes, setMes] = useState('') // '' para todo o histórico, ou 'YYYY-MM'
  const [items, setItems] = useState([])
  const [funcionarios, setFuncionarios] = useState([])
  const [formTipo, setFormTipo] = useState('funcionario') // 'funcionario' | 'diarista'
  const [formFunc, setFormFunc] = useState(emptyFunc)
  const [formDiarista, setFormDiarista] = useState(emptyDiarista)
  const [error, setError] = useState('')

  function load() {
    const queryMes = mes ? `&mes=${mes}` : ''
    api
      .get(`/diarias?tipo=${filtroTipo}${queryMes}`)
      .then(setItems)
      .catch((err) => setError(err.message))
    api
      .get('/funcionarios')
      .then(setFuncionarios)
      .catch((err) => setError(err.message))
  }

  useEffect(load, [empresaId, filtroTipo, mes])

  async function handleSubmitFunc(e) {
    e.preventDefault()
    setError('')
    try {
      await api.post('/diarias', {
        ...formFunc,
        valor: Number(formFunc.valor) || 0,
      })
      setFormFunc({ ...emptyFunc, data: today() })
      load()
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleSubmitDiarista(e) {
    e.preventDefault()
    setError('')
    try {
      await api.post('/custos', {
        categoria: 'Diarista',
        fornecedor: formDiarista.fornecedor,
        data: formDiarista.data,
        valor: Number(formDiarista.valor) || 0,
        descricao:
          formDiarista.observacao || `Diarista - ${formDiarista.fornecedor}`,
      })
      setFormDiarista({ ...emptyDiarista, data: today() })
      load()
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleDelete(item) {
    const nome =
      item.tipo === 'funcionario' ? item.nome_completo || item.nome : item.nome
    const rotulo =
      item.tipo === 'diarista'
        ? `a diária do(a) diarista ${nome}`
        : `a diária do(a) funcionário(a) ${nome}`
    if (!(await confirm(`Remover ${rotulo}?`))) return
    setError('')
    try {
      if (item.tipo === 'diarista') {
        await api.del(`/custos/${item.id}`)
      } else {
        await api.del(`/diarias/${item.id}`)
      }
      load()
    } catch (err) {
      setError(err.message)
    }
  }

  function nomeFuncionario(id) {
    const funcionario = funcionarios.find((f) => f.id === id)
    return funcionario ? funcionario.nome_completo || funcionario.nome : '—'
  }

  const rankingDiarias = useMemo(() => {
    const map = {}
    items.forEach((item) => {
      const nome =
        item.tipo === 'funcionario'
          ? item.nome_completo || item.nome || 'Não identificado'
          : item.nome || 'Não identificado'
      if (!map[nome]) {
        map[nome] = { nome, total: 0, quantidade: 0, tipo: item.tipo }
      }
      map[nome].total += Number(item.valor || 0)
      map[nome].quantidade += 1
    })
    return Object.values(map).sort((a, b) => b.total - a.total)
  }, [items])

  const totalDiariasAcumulado = rankingDiarias.reduce(
    (sum, f) => sum + f.total,
    0,
  )

  function focusForm() {
    document.getElementById(formTipo === 'funcionario' ? 'diaria-funcionario' : 'diaria-fornecedor')?.focus()
  }

  return (
    <div className="sc-stack">
      <PageHeader title="Diárias e diaristas" subtitle="Registre pagamentos e acompanhe os gastos com a equipe e prestadores." actions={<>
        <MonthField label="Mês de referência" value={mes} onChange={setMes} />
        {mes ? <Button variant="secondary" onClick={() => setMes('')}>Ver todo o histórico</Button> : <Badge>Todo o histórico</Badge>}
      </>} />
      {error && <Callout tone="danger"><span role="alert">{error}</span></Callout>}
      <div className="sc-actions" role="group" aria-label="Filtrar diárias por tipo">
        <Button variant={filtroTipo === 'todos' ? 'primary' : 'secondary'} aria-pressed={filtroTipo === 'todos'} onClick={() => setFiltroTipo('todos')}>Todos ({items.length})</Button>
        <Button variant={filtroTipo === 'funcionarios' ? 'primary' : 'secondary'} aria-pressed={filtroTipo === 'funcionarios'} onClick={() => setFiltroTipo('funcionarios')}>Funcionários</Button>
        <Button variant={filtroTipo === 'diaristas' ? 'primary' : 'secondary'} aria-pressed={filtroTipo === 'diaristas'} onClick={() => setFiltroTipo('diaristas')}>Diaristas</Button>
      </div>
      {items.length > 0 && <Card className="sc-stack">
        <div className="sc-row sc-between">
          <div><h2 className="sc-section-title">Gastos com diárias</h2><p className="sc-caption">{filtroTipo === 'funcionarios' ? 'Funcionários' : filtroTipo === 'diaristas' ? 'Diaristas' : 'Todos'} · {mes ? formatMonth(mes) : 'Todo o histórico'}</p></div>
          <div><p className="sc-caption">Total {mes ? 'do mês' : 'acumulado'}</p><strong className="sc-numeric">{money(totalDiariasAcumulado)}</strong></div>
        </div>
        {rankingDiarias.map((item, idx) => <div className="sc-stack" key={item.nome}>
          <div className="sc-row sc-between">
            <div><strong>{idx + 1}. {item.nome}</strong><p className="sc-caption">{item.tipo === 'diarista' ? 'Diarista' : 'Funcionário'} · {pluralize(item.quantidade, 'diária')}</p></div>
            <strong className="sc-numeric">{money(item.total)}</strong>
          </div>
          <Meter value={Math.round((item.total / (rankingDiarias[0]?.total || 1)) * 100)} label={`Diárias de ${item.nome}`} />
        </div>)}
      </Card>}
      <Card className="sc-stack">
        <h2 className="sc-section-title">Registrar diária</h2>
        <div className="sc-actions" role="group" aria-label="Tipo de diária para registro">
          <Button variant={formTipo === 'funcionario' ? 'primary' : 'secondary'} aria-pressed={formTipo === 'funcionario'} onClick={() => setFormTipo('funcionario')}>Funcionário registrado</Button>
          <Button variant={formTipo === 'diarista' ? 'primary' : 'secondary'} aria-pressed={formTipo === 'diarista'} onClick={() => setFormTipo('diarista')}>Diarista externo</Button>
        </div>
        {formTipo === 'funcionario' ? <form className="sc-form-grid" onSubmit={handleSubmitFunc}>
          <Field as="select" id="diaria-funcionario" label="Funcionário" required value={formFunc.funcionario_id} onChange={(e) => setFormFunc({ ...formFunc, funcionario_id: e.target.value })}>
            <option value="">Selecione</option>
            {funcionarios.map((f) => <option key={f.id} value={f.id}>{f.nome_completo || f.nome}</option>)}
          </Field>
          <Field label="Data" type="date" required value={formFunc.data} onChange={(e) => setFormFunc({ ...formFunc, data: e.target.value })} />
          <CurrencyField label="Valor" required value={formFunc.valor} onChange={(e) => setFormFunc({ ...formFunc, valor: e.target.value })} />
          <Field label="Observação" placeholder="Opcional" value={formFunc.observacao} onChange={(e) => setFormFunc({ ...formFunc, observacao: e.target.value })} />
          <div className="sc-actions"><Button type="submit">Registrar diária de funcionário</Button></div>
        </form> : <form className="sc-form-grid" onSubmit={handleSubmitDiarista}>
          <Field id="diaria-fornecedor" label="Nome do(a) diarista" required placeholder="Nome do prestador" value={formDiarista.fornecedor} onChange={(e) => setFormDiarista({ ...formDiarista, fornecedor: e.target.value })} />
          <Field label="Data" type="date" required value={formDiarista.data} onChange={(e) => setFormDiarista({ ...formDiarista, data: e.target.value })} />
          <CurrencyField label="Valor" required value={formDiarista.valor} onChange={(e) => setFormDiarista({ ...formDiarista, valor: e.target.value })} />
          <Field label="Observação" placeholder="Opcional" value={formDiarista.observacao} onChange={(e) => setFormDiarista({ ...formDiarista, observacao: e.target.value })} />
          <div className="sc-actions"><Button type="submit">Registrar diária de diarista</Button></div>
        </form>}
      </Card>
      {items.length ? <Card className="sc-stack">
        <h2 className="sc-section-title">Lançamentos</h2>
        <DataTable caption="Diárias e diaristas registrados" columns={[
          { key: 'nome', label: 'Nome' }, { key: 'data', label: 'Data' }, { key: 'valor', label: 'Valor', numeric: true },
          { key: 'tipo', label: 'Tipo' }, { key: 'observacao', label: 'Observação' }, { key: 'acoes', label: 'Ações' },
        ]} rows={items.map((d) => ({
          nome: d.nome, data: formatDate(d.data), valor: money(d.valor),
          tipo: <Badge tone={d.tipo === 'diarista' ? 'success' : 'info'}>{d.tipo === 'diarista' ? 'Diarista' : 'Funcionário'}</Badge>,
          observacao: d.observacao || '—', acoes: <Button variant="ghost" aria-label={`Remover diária de ${d.nome} em ${formatDate(d.data)}`} onClick={() => handleDelete(d)}>Remover</Button>,
        }))} footer={{ nome: 'Total', valor: money(totalDiariasAcumulado) }} mobileSummary={{ titleKey: 'nome', subtitleKey: 'data', valueKey: 'valor', detailKey: 'observacao', badgeKey: 'tipo', actionsKey: 'acoes' }} />
      </Card> : <EmptyState title="Nenhuma diária encontrada" description="Registre uma diária de funcionário ou prestador para acompanhar os gastos. Os filtros selecionados podem limitar os resultados." action={<Button onClick={focusForm}>Registrar diária</Button>} />}
      {dialog}
    </div>
  )
}
