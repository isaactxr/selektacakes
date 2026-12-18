'use client'
import Historico from '../Historico'
import { useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../api.js'
import {
  Accordion,
  Badge,
  Button,
  Callout,
  Card,
  CurrencyField,
  DataTable,
  EmptyState,
  Field,
  Meter,
  MonthField,
  PageHeader,
  useConfirmation,
} from '@/components/design-system/components'
import { useEmpresa } from '../EmpresaContext'
import { formatDate, formatMonth, pluralize } from '@/lib/formatters'

const today = () => new Date().toISOString().slice(0, 10)
const empty = {
  data: today(),
  categoria: '',
  descricao: '',
  fornecedor: '',
  valor: '',
}
const categoriasPadrao = [
  'Compras/Insumos',
  'Diarista',
  'Gastos Operacionais',
  'Manutenção',
  'Outros',
]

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

export default function Custos() {
  const { empresaId } = useEmpresa()
  const { confirm, dialog } = useConfirmation()
  const [mes, setMes] = useState(mesAtual())
  const [items, setItems] = useState([])
  const [fechamento, setFechamento] = useState(null)
  const [form, setForm] = useState(empty)
  const [error, setError] = useState('')
  const [insumos, setInsumos] = useState([])
  const [impostos, setImpostos] = useState([])
  const [analyticsPeriodo, setAnalyticsPeriodo] = useState('todos') // 'todos' | 'mes'
  const [sugestoes, setSugestoes] = useState({ categorias: [], descricoes: [] })
  const [semanasRecolhidas, setSemanasRecolhidas] = useState({})
  const [resumoFechamento, setResumoFechamento] = useState(null)
  const fornecedorInputRef = useRef(null)
  const dataInputRef = useRef(null)

  function load() {
    const de = `${mes}-01`
    const ate = `${mes}-31`
    Promise.all([
      api.get(`/custos?de=${de}&ate=${ate}`),
      api.get(`/custos/fechamento?mes=${mes}`),
    ])
      .then(([listaCustos, fechamentoMes]) => {
        setItems(listaCustos)
        setFechamento(fechamentoMes)
        setSemanasRecolhidas(
          Object.fromEntries(
            listaCustos.map((custo) => [semanaDoCusto(custo), true]),
          ),
        )
      })
      .catch((err) => setError(err.message))
  }

  useEffect(load, [empresaId, mes])

  useEffect(() => setResumoFechamento(null), [empresaId, mes])

  useEffect(() => {
    api
      .get('/custos/sugestoes')
      .then(setSugestoes)
      .catch((err) => setError(err.message))
  }, [empresaId])

  useEffect(() => {
    const query =
      analyticsPeriodo === 'mes' ? `?de=${mes}-01&ate=${mes}-31` : ''
    Promise.all([
      api.get(`/custos/insumos${query}`),
      api.get(`/custos/impostos${query}`),
    ])
      .then(([dadosInsumos, dadosImpostos]) => {
        setInsumos(dadosInsumos)
        setImpostos(dadosImpostos)
      })
      .catch((err) => setError(err.message))
  }, [empresaId, mes, analyticsPeriodo])

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    try {
      const fornecedor = form.fornecedor.trim()
      await api.post('/custos', {
        ...form,
        fornecedor,
        descricao: fornecedor,
        valor: Number(form.valor) || 0,
      })
      setForm((atual) => ({
        ...empty,
        data: atual.data,
        categoria: atual.categoria,
      }))
      load()
      setTimeout(() => fornecedorInputRef.current?.focus(), 0)
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleDelete(id) {
    if (!(await confirm('Remover este custo?'))) return
    try {
      await api.del(`/custos/${id}`)
      load()
    } catch (err) {
      setError(err.message)
    }
  }

  function atualizarDescricao(descricao) {
    const sugestao = sugestoes.descricoes.find(
      (item) =>
        item.descricao.trim().toLowerCase() === descricao.trim().toLowerCase(),
    )
    setForm({
      ...form,
      descricao,
      categoria: sugestao?.categoria || form.categoria,
      fornecedor: sugestao?.fornecedor || form.fornecedor,
    })
  }

  function semanaDoCusto(custo) {
    const dia = Number(String(custo.data).slice(8, 10)) || 1
    return Math.floor((dia - 1) / 7) + 1
  }

  function toggleSemana(numSemana) {
    setSemanasRecolhidas((atual) => ({
      ...atual,
      [numSemana]: !atual[numSemana],
    }))
  }

  function recolherTodasSemanas() {
    setSemanasRecolhidas(
      Object.fromEntries(
        Object.keys(custosPorSemana).map((semana) => [semana, true]),
      ),
    )
  }

  function expandirTodasSemanas() {
    setSemanasRecolhidas({})
  }

  async function fecharMes() {
    if (
      !(await confirm(
        `Fechar ${formatMonth(mes)}? Depois disso os custos do mês não poderão mais ser editados.`,
      ))
    )
      return
    setError('')
    try {
      const resultado = await api.post('/custos/fechar-mes', { mes })
      setResumoFechamento(resultado.resumo)
      load()
    } catch (err) {
      setError(err.message)
    }
  }

  const totalMes = items.reduce((soma, c) => soma + Number(c.valor || 0), 0)
  const categorias = [
    ...new Set([...categoriasPadrao, ...sugestoes.categorias]),
  ]
  const semanaForm = semanaDoCusto(form)
  const custosPorSemana = useMemo(() => {
    return items.reduce((grupos, custo) => {
      const semana = semanaDoCusto(custo)
      if (!grupos[semana]) grupos[semana] = []
      grupos[semana].push(custo)
      return grupos
    }, {})
  }, [items])

  return (
    <div className="sc-stack">
      <PageHeader
        title="Custos"
        subtitle="Lançamentos, análise de fornecedores e fechamento mensal."
        actions={<div className="sc-compact-month"><MonthField label="Mês" value={mes} onChange={setMes} /></div>}
      />
      {error && <Callout tone="danger">{error}</Callout>}

      {fechamento && (
        <Callout tone="success">
          Mês fechado em {formatDate(fechamento.fechado_em)} — total consolidado:{' '}
          {money(fechamento.total)}. Não é mais possível editar custos deste
          mês.
        </Callout>
      )}

      <Historico tipo="custos" mes={mes} versao={items} />
      {(insumos.length > 0 || impostos.length > 0) && <Card className="sc-stack">
        <div className="sc-row sc-between">
          <div>
            <h2 className="sc-section-title">
              Gráficos &amp; Análise de Custos
            </h2>
            <p className="sc-caption">
              Acompanhamento de insumos principais e encargos
              fiscais/trabalhistas
            </p>
          </div>
          <Field
            as="select"
            label="Filtrar gráficos"
            value={analyticsPeriodo}
            onChange={(e) => setAnalyticsPeriodo(e.target.value)}
          >
            <option value="todos">Todo o histórico (2026)</option>
            <option value="mes">Mês selecionado ({formatMonth(mes)})</option>
          </Field>
        </div>

        {insumos.length > 0 && <div className="sc-stack">
          <div>
            <h3 className="sc-section-title">5 Maiores Insumos em Destaque</h3>
            <p className="sc-caption">Top 5 fornecedores por valor acumulado</p>
          </div>
          {insumos.slice(0, 5).map((item, idx) => {
            const maxVal = insumos[0]?.total || 1
            const pct = Math.round((item.total / maxVal) * 100)
            return (
              <div
                className="sc-stack"
                key={item.fornecedor}
                title={`${item.fornecedor}: ${money(item.total)} (${pluralize(item.quantidade, 'compra')})${item.grupo ? ' - ' + item.grupo : ''}`}
              >
                <div className="sc-row sc-between">
                  <div className="sc-row">
                    <Badge tone="brand">{idx + 1}º</Badge>
                    <strong>{item.fornecedor}</strong>
                    {item.grupo && <Badge>{item.grupo}</Badge>}
                  </div>
                  <div className="sc-numeric">
                    <strong>{money(item.total)}</strong>
                    <p className="sc-caption">{pluralize(item.quantidade, 'compra')}</p>
                  </div>
                </div>
                <Meter
                  value={pct}
                  label={`${item.fornecedor}: ${pct}% do maior fornecedor`}
                />
              </div>
            )
          })}
        </div>}

        {impostos.length > 0 && <div className="sc-stack">
          <div className="sc-row sc-between">
            <div>
              <h3 className="sc-section-title">
                Gastos com Impostos &amp; Encargos
              </h3>
              <p className="sc-caption">
                Demonstrativo: SIMPLES, SIMPLES PARCELA, FGTS, INSS e CONTADOR
              </p>
            </div>
            <div className="sc-numeric">
              <p className="sc-caption">Total acumulado</p>
              <strong>
                {money(
                  impostos.reduce((sum, i) => sum + Number(i.total || 0), 0),
                )}
              </strong>
            </div>
          </div>
          {impostos.map((item) => {
            const totalImpostos =
              impostos.reduce((sum, i) => sum + Number(i.total || 0), 0) || 1
            const maxVal = Math.max(...impostos.map((i) => i.total), 1)
            const pctShare = Math.round((item.total / totalImpostos) * 100)
            const pctBar = Math.round((item.total / maxVal) * 100)
            return (
              <div
                className="sc-stack"
                key={item.label}
                title={`${item.label}: ${money(item.total)} (${pctShare}% dos tributos)`}
              >
                <div className="sc-row sc-between">
                  <div className="sc-row">
                    <strong>{item.label}</strong>
                    <Badge tone="info">{pctShare}% dos tributos</Badge>
                  </div>
                  <div className="sc-numeric">
                    <strong>{money(item.total)}</strong>
                    {item.quantidade > 0 && (
                      <p className="sc-caption">
                        {pluralize(item.quantidade, 'lançamento')}
                      </p>
                    )}
                  </div>
                </div>
                <Meter
                  value={pctBar}
                  label={`${item.label}: ${pctBar}% do maior tributo`}
                  tone="warning"
                />
              </div>
            )
          })}
        </div>}
      </Card>}

      {items.length > 0 && (
        <div className="sc-row sc-between">
          <h2 className="sc-section-title">Custos por semana · {formatMonth(mes)}</h2>
          <div className="sc-actions">
            <Button variant="secondary" onClick={recolherTodasSemanas}>
              Recolher Todas
            </Button>
            <Button variant="secondary" onClick={expandirTodasSemanas}>
              Expandir Todas
            </Button>
          </div>
        </div>
      )}
      {items.length === 0 && (
        <Card >
          <EmptyState
            title="Nenhum custo neste mês"
            description="Os lançamentos do mês selecionado serão organizados por semana."
            action={!fechamento && <Button onClick={() => dataInputRef.current?.focus()}>Registrar custo</Button>}
          />
        </Card>
      )}
      {Object.entries(custosPorSemana)
        .sort(([semanaA], [semanaB]) => Number(semanaA) - Number(semanaB))
        .map(([semana, custos]) => {
          const semanaRecolhida = semanasRecolhidas[semana]
          const totalSemana = custos.reduce(
            (soma, custo) => soma + Number(custo.valor || 0),
            0,
          )
          return (
            <Card key={semana} >
              <Accordion
                title={<>{semana}ª semana <Badge>{pluralize(custos.length, 'custo')}</Badge></>}
                summary={<strong className="sc-numeric">{money(totalSemana)}</strong>}
                expanded={!semanaRecolhida}
                onToggle={() => toggleSemana(semana)}
              >
                  <DataTable
                    caption={`Custos da ${semana}ª semana`}
                    mobileSummary={{ titleKey: 'data', subtitleKey: 'categoria', valueKey: 'valor', actionsKey: 'acoes', hiddenKeys: ['fornecedor'] }}
                    columns={[
                      { key: 'data', label: 'Data' },
                      { key: 'categoria', label: 'Categoria' },
                      { key: 'fornecedor', label: 'Fornecedor' },
                      { key: 'valor', label: 'Valor', numeric: true },
                      { key: 'acoes', label: 'Ações' },
                    ]}
                    rows={custos.map((c) => ({
                      data: <><span className="sc-desktop-only">{formatDate(c.data)}</span><span className="sc-mobile-only">{formatDate(c.data)} · {c.fornecedor || 'Sem fornecedor'}</span></>,
                      categoria: <Badge>{c.categoria}</Badge>,
                      fornecedor: c.fornecedor,
                      valor: money(c.valor),
                      acoes: !fechamento && (
                        <Button
                          variant="ghost"
                          aria-label={`Remover custo de ${c.fornecedor || 'fornecedor não informado'}`}
                          onClick={() => handleDelete(c.id)}
                        >
                          Remover
                        </Button>
                      ),
                    }))}
                    footer={{
                      fornecedor: 'Total da semana',
                      valor: money(totalSemana),
                    }}
                  />
              </Accordion>
            </Card>
          )
        })}

      {!fechamento && (
        <Card className="sc-stack">
          <h2 className="sc-section-title">Registrar custo</h2>
          <form className="sc-stack" onSubmit={handleSubmit}>
            <div className="sc-filter-grid">
              <Field
                label="Data"
                inputRef={dataInputRef}
                type="date"
                required
                value={form.data}
                onChange={(e) => setForm({ ...form, data: e.target.value })}
              />
              <Field
                as="select"
                label="Categoria"
                value={form.categoria}
                onChange={(e) =>
                  setForm({ ...form, categoria: e.target.value })
                }
              >
                <option value="">Selecione</option>
                {categorias.map((categoria) => (
                  <option key={categoria} value={categoria}>
                    {categoria}
                  </option>
                ))}
              </Field>
              <Field
                label="Fornecedor"
                placeholder="Nome do fornecedor"
                inputRef={fornecedorInputRef}
                required
                value={form.fornecedor}
                onChange={(e) =>
                  setForm({
                    ...form,
                    fornecedor: e.target.value,
                    descricao: e.target.value,
                  })
                }
              />
              <CurrencyField
                label="Valor"
                placeholder="0,00"
                required
                value={form.valor}
                onChange={(e) => setForm({ ...form, valor: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    e.currentTarget.form?.requestSubmit()
                  }
                }}
              />
            </div>
            <p className="sc-caption">
              Este custo será lançado na {semanaForm}ª Semana
            </p>
            <div className="sc-actions">
              <Button type="submit">Registrar custo</Button>
            </div>
          </form>
        </Card>
      )}

      <Card >
      <div className="sc-row sc-between sc-month-total-footer">
        <div><p className="sc-caption">Total do mês</p><strong className="sc-stat-value sc-numeric">{money(totalMes)}</strong></div>
        {!fechamento && (
          <Button variant="secondary" onClick={fecharMes}>
            Fechar mês
          </Button>
        )}
      </div>
      </Card>
      {resumoFechamento && (
        <Callout tone="success">
          <div className="sc-stack">
            <strong>Fechamento atualizado:</strong>
            <span>
              Vendas do mês:{' '}
              <strong className="sc-numeric">
                {money(resumoFechamento.totalVendas)}
              </strong>
            </span>
            <span>
              Custos do mês:{' '}
              <strong className="sc-numeric">
                {money(resumoFechamento.totalCustos)}
              </strong>
            </span>
            <span>
              Lucratividade:{' '}
              <strong className="sc-numeric">
                {money(resumoFechamento.lucratividade)}
              </strong>
            </span>
          </div>
        </Callout>
      )}
      {dialog}
    </div>
  )
}
