'use client'
import Historico from '../Historico'
import { useEffect, useMemo, useState } from 'react'
import { api } from '../api.js'
import { Badge, Button, Callout, Card, CurrencyField, DataTable, EmptyState, Field, Meter, MonthField, PageHeader, useConfirmation } from '@/components/design-system/components'
import { formatDate, formatMonth, pluralize } from '@/lib/formatters'
import { useEmpresa } from '../EmpresaContext'

const today = () => new Date().toISOString().slice(0, 10)
const empty = {
  funcionario_id: '',
  data: today(),
  valor_total: '',
  parcelas: 1,
  observacao: '',
}

function money(v) {
  return Number(v || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })
}

export default function Vales() {
  const { empresaId } = useEmpresa()
  const { confirm, dialog } = useConfirmation()
  const [items, setItems] = useState([])
  const [mes, setMes] = useState('')
  const [funcionarios, setFuncionarios] = useState([])
  const [form, setForm] = useState(empty)
  const [error, setError] = useState('')

  function load() {
    api
      .get('/vales')
      .then(setItems)
      .catch((err) => setError(err.message))
    api
      .get('/funcionarios')
      .then(setFuncionarios)
      .catch((err) => setError(err.message))
  }

  useEffect(load, [empresaId])

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    try {
      await api.post('/vales', {
        ...form,
        valor_total: Number(form.valor_total) || 0,
        parcelas: Number(form.parcelas) || 1,
      })
      setForm({ ...empty, data: today() })
      load()
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleDelete(id) {
    if (!(await confirm('Remover este vale?'))) return
    await api.del(`/vales/${id}`)
    load()
  }

  function nomeFuncionario(id) {
    const funcionario = funcionarios.find((f) => f.id === id)
    return funcionario ? funcionario.nome_completo || funcionario.nome : '—'
  }

  const visibleItems = useMemo(() => mes ? items.filter((item) => String(item.data || '').slice(0, 7) === mes) : items, [items, mes])

  const rankingVales = useMemo(() => {
    const map = {}
    visibleItems.forEach((item) => {
      const nome = nomeFuncionario(item.funcionario_id)
      if (!map[nome]) {
        map[nome] = { nome, total: 0, quantidade: 0 }
      }
      map[nome].total += Number(item.valor_total || 0)
      map[nome].quantidade += 1
    })
    return Object.values(map).sort((a, b) => b.total - a.total)
  }, [visibleItems, funcionarios])

  const totalValesAcumulado = rankingVales.reduce((sum, f) => sum + f.total, 0)

  function focusForm() {
    document.getElementById('vale-funcionario')?.focus()
  }

  return (
    <div className="sc-stack">
      <PageHeader title="Vales e adiantamentos" subtitle="Registre adiantamentos e acompanhe o total concedido por funcionário." actions={<>
        <MonthField label="Mês de referência" value={mes} onChange={setMes} />
        {mes ? <Button variant="secondary" onClick={() => setMes('')}>Ver todo o histórico</Button> : <Badge>Todo o histórico</Badge>}
      </>} />
      {error && <Callout tone="danger"><span role="alert">{error}</span></Callout>}
      <Historico tipo="vales" mes={mes} versao={items} />
      {visibleItems.length > 0 && (
        <Card className="sc-stack">
          <div className="sc-row sc-between">
            <div><h2 className="sc-section-title">Vales por funcionário</h2><p className="sc-caption">{mes ? formatMonth(mes) : 'Todo o histórico'} · Total concedido, em ordem decrescente.</p></div>
            <div><p className="sc-caption">Total em vales</p><strong className="sc-numeric">{money(totalValesAcumulado)}</strong></div>
          </div>
          {rankingVales.map((item, idx) => (
            <div className="sc-stack" key={item.nome}>
              <div className="sc-row sc-between">
                <strong>{idx + 1}. {item.nome}</strong>
                <span className="sc-row"><Badge>{pluralize(item.quantidade, 'vale')}</Badge><strong className="sc-numeric">{money(item.total)}</strong></span>
              </div>
              <Meter value={Math.round((item.total / (rankingVales[0]?.total || 1)) * 100)} label={`Vales de ${item.nome}`} />
            </div>
          ))}
        </Card>
      )}
      <Card className="sc-stack">
        <h2 className="sc-section-title">Registrar vale</h2>
        <form className="sc-form-grid" onSubmit={handleSubmit}>
          <Field as="select" id="vale-funcionario" label="Funcionário" required value={form.funcionario_id} onChange={(e) => setForm({ ...form, funcionario_id: e.target.value })}>
            <option value="">Selecione</option>
            {funcionarios.map((f) => <option key={f.id} value={f.id}>{f.nome_completo || f.nome}</option>)}
          </Field>
          <Field label="Data" type="date" required value={form.data} onChange={(e) => setForm({ ...form, data: e.target.value })} />
          <CurrencyField label="Valor total" required value={form.valor_total} onChange={(e) => setForm({ ...form, valor_total: e.target.value })} />
          <Field label="Parcelas" type="number" min="1" value={form.parcelas} onChange={(e) => setForm({ ...form, parcelas: e.target.value })} />
          <Field label="Observação" placeholder="Opcional" value={form.observacao} onChange={(e) => setForm({ ...form, observacao: e.target.value })} />
          <div className="sc-actions"><Button type="submit">Registrar vale</Button></div>
        </form>
      </Card>
      {visibleItems.length ? (
        <Card className="sc-stack">
          <h2 className="sc-section-title">Histórico de vales</h2>
          <DataTable caption="Vales e adiantamentos registrados" columns={[
            { key: 'nome', label: 'Funcionário' }, { key: 'data', label: 'Data' },
            { key: 'valor', label: 'Valor total', numeric: true }, { key: 'parcelas', label: 'Parcelas', numeric: true },
            { key: 'observacao', label: 'Observação' }, { key: 'acoes', label: 'Ações' },
          ]} rows={visibleItems.map((v) => ({
            nome: nomeFuncionario(v.funcionario_id), data: formatDate(v.data), valor: money(v.valor_total), parcelas: v.parcelas,
            observacao: v.observacao || '—', acoes: <Button variant="ghost" aria-label={`Remover vale de ${nomeFuncionario(v.funcionario_id)} em ${formatDate(v.data)}`} onClick={() => handleDelete(v.id)}>Remover</Button>,
          }))} footer={{ nome: 'Total', valor: money(totalValesAcumulado) }} mobileSummary={{ titleKey: 'nome', subtitleKey: 'data', valueKey: 'valor', detailKey: 'observacao', actionsKey: 'acoes' }} />
        </Card>
      ) : <EmptyState title="Nenhum vale encontrado" description="Registre um adiantamento para acompanhar os valores concedidos à equipe. O mês selecionado pode limitar os resultados." action={<Button onClick={focusForm}>Registrar primeiro vale</Button>} />}
      {dialog}
    </div>
  )
}
