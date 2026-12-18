'use client'
import Historico from '../Historico'
import { useEffect, useMemo, useState } from 'react'
import { formatDate, pluralize } from '@/lib/formatters'
import { api } from '../api.js'
import { useEmpresa } from '../EmpresaContext'
import {
  Button,
  ButtonLink,
  Badge,
  Card,
  StatCard,
  Field,
  MonthField,
  PageHeader,
  Callout,
  EmptyState,
  Skeleton,
  DataTable,
} from '@/components/design-system/components'
import {
  Search,
  Receipt,
  ChartNoAxesCombined,
  Wallet,
  UsersRound,
  Ticket,
  TrendingUp,
  ArrowDownToLine,
  ArrowUpFromLine,
  ArrowLeftRight,
} from 'lucide-react'

const chartColors = [
  'rgb(var(--sc-wine))',
  'rgb(var(--sc-warning))',
  'rgb(var(--sc-success))',
  'rgb(var(--sc-plum))',
  'rgb(var(--sc-rose))',
  'rgb(var(--sc-muted))',
  'rgb(var(--sc-warning-text))',
  'rgb(var(--sc-success-text))',
  'rgb(var(--sc-neutral))',
  'rgb(var(--sc-wine-hover))',
]
function formatMoney(value) {
  return Number(value || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })
}

function mesAtual() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

function diasNoMes(anoMes) {
  const [ano, mes] = anoMes.split('-').map(Number)
  return new Date(ano, mes, 0).getDate()
}

const anoAtual = new Date().getFullYear()
const anosDisponiveis = Array.from({ length: 6 }, (_, i) => anoAtual - 4 + i)

function GraficoPizza({ titulo, subtitulo, itens, coresPadrao }) {
  const [hoverIdx, setHoverIdx] = useState(null)

  const totalGeral = useMemo(() => {
    return (itens || []).reduce((sum, item) => sum + Number(item.total || 0), 0)
  }, [itens])

  const slices = useMemo(() => {
    if (!itens || itens.length === 0 || totalGeral <= 0) return []

    let currentAngle = -Math.PI / 2 // Começa no topo (12h)
    const R_out = 75
    const R_in = 40
    const CX = 90
    const CY = 90

    return itens.map((item, idx) => {
      const val = Number(item.total || 0)
      const pct = val / totalGeral
      const angle = pct * 2 * Math.PI

      const startAngle = currentAngle
      const endAngle = currentAngle + angle
      currentAngle = endAngle

      const color =
        (coresPadrao && coresPadrao[idx]) ||
        chartColors[idx % chartColors.length]

      if (pct >= 0.999) {
        const pathData = `
          M ${CX} ${CY - R_out}
          A ${R_out} ${R_out} 0 1 1 ${CX - 0.001} ${CY - R_out}
          Z
          M ${CX} ${CY - R_in}
          A ${R_in} ${R_in} 0 1 0 ${CX + 0.001} ${CY - R_in}
          Z
        `
        return { label: item.label, total: val, pct, color, pathData }
      }

      const x1_out = CX + R_out * Math.cos(startAngle)
      const y1_out = CY + R_out * Math.sin(startAngle)
      const x2_out = CX + R_out * Math.cos(endAngle)
      const y2_out = CY + R_out * Math.sin(endAngle)

      const x1_in = CX + R_in * Math.cos(startAngle)
      const y1_in = CY + R_in * Math.sin(startAngle)
      const x2_in = CX + R_in * Math.cos(endAngle)
      const y2_in = CY + R_in * Math.sin(endAngle)

      const largeArc = angle > Math.PI ? 1 : 0

      const pathData = `
        M ${x1_out} ${y1_out}
        A ${R_out} ${R_out} 0 ${largeArc} 1 ${x2_out} ${y2_out}
        L ${x2_in} ${y2_in}
        A ${R_in} ${R_in} 0 ${largeArc} 0 ${x1_in} ${y1_in}
        Z
      `

      return { label: item.label, total: val, pct, color, pathData }
    })
  }, [itens, totalGeral, coresPadrao])

  const activeSlice = hoverIdx !== null ? slices[hoverIdx] : null

  return (
    <Card className="sc-chart-card">
      <div className="sc-row sc-between">
        <div>
          <h3 className="sc-section-title">{titulo}</h3>
          <p className="sc-caption">{subtitulo}</p>
        </div>
        <strong className="sc-numeric">{formatMoney(totalGeral)}</strong>
      </div>
      {slices.length > 0 ? (
        <>
          <p className="sc-chart-tooltip" aria-live="polite">
            {activeSlice ? (
              <>
                <strong>{activeSlice.label}</strong> ·{' '}
                {formatMoney(activeSlice.total)} (
                {(activeSlice.pct * 100).toFixed(1)}%)
              </>
            ) : (
              ''
            )}
          </p>
          <div className="sc-chart-body">
            <svg
              viewBox="0 0 180 180"
              className="sc-chart-svg"
              role="img"
              aria-label={titulo + ': distribuição dos valores'}
            >
              {slices.map((s, idx) => (
                <path
                  key={idx}
                  d={s.pathData}
                  fill={s.color}
                  stroke="rgb(var(--sc-white))"
                  strokeWidth={hoverIdx === idx ? '3' : '2'}
                  opacity={hoverIdx !== null && hoverIdx !== idx ? 0.45 : 1}
                  onMouseEnter={() => setHoverIdx(idx)}
                  onMouseLeave={() => setHoverIdx(null)}
                >
                  <title>
                    {s.label}: {formatMoney(s.total)} (
                    {(s.pct * 100).toFixed(1)}%)
                  </title>
                </path>
              ))}
            </svg>
            <div className="sc-chart-legend">
              {slices.map((s, idx) => (
                <Button
                  key={idx}
                  variant="ghost"
                  title={s.label + ': ' + formatMoney(s.total)}
                  onMouseEnter={() => setHoverIdx(idx)}
                  onMouseLeave={() => setHoverIdx(null)}
                  onFocus={() => setHoverIdx(idx)}
                  onBlur={() => setHoverIdx(null)}
                  onClick={() => setHoverIdx(hoverIdx === idx ? null : idx)}
                >
                  <span className="sc-row sc-wrap">
                    <span
                      className="sc-chart-dot"
                      style={{ '--slice-color': s.color }}
                      aria-hidden="true"
                    />
                    {s.label}
                  </span>
                  <span className="sc-numeric">
                    {formatMoney(s.total)} · {Math.round(s.pct * 100)}%
                  </span>
                </Button>
              ))}
            </div>
          </div>
        </>
      ) : (
        <EmptyState
          icon={<ChartNoAxesCombined size={26} />}
          title="Ainda sem lançamentos por aqui"
          description="Os valores deste período aparecerão aqui conforme forem registrados."
        />
      )}
    </Card>
  )
}

export default function Dashboard() {
  const { empresaId } = useEmpresa()
  const [tipoPeriodo, setTipoPeriodo] = useState('mes') // 'mes' | 'semestre' | 'ano'
  const [mes, setMes] = useState(mesAtual())
  const [ano, setAno] = useState(anoAtual)
  const [semestre, setSemestre] = useState(1)
  const [resumo, setResumo] = useState(null)
  const [pergunta, setPergunta] = useState('')
  const [respostaAjuda, setRespostaAjuda] = useState(null)
  const [carregandoAjuda, setCarregandoAjuda] = useState(false)
  const [error, setError] = useState('')

  const periodo = useMemo(() => {
    if (tipoPeriodo === 'ano') {
      return { de: `${ano}-01-01`, ate: `${ano}-12-31` }
    }
    if (tipoPeriodo === 'semestre') {
      return semestre === 1
        ? { de: `${ano}-01-01`, ate: `${ano}-06-30` }
        : { de: `${ano}-07-01`, ate: `${ano}-12-31` }
    }
    return {
      de: `${mes}-01`,
      ate: `${mes}-${String(diasNoMes(mes)).padStart(2, '0')}`,
    }
  }, [tipoPeriodo, mes, ano, semestre])

  useEffect(() => {
    api
      .get(`/dashboard/resumo?de=${periodo.de}&ate=${periodo.ate}`)
      .then(setResumo)
      .catch((err) => setError(err.message))
  }, [periodo, empresaId])

  async function perguntarAjuda(event) {
    event.preventDefault()
    if (!pergunta.trim()) return
    setCarregandoAjuda(true)
    setRespostaAjuda(null)
    setError('')
    try {
      const resposta = await api.post('/assistente/perguntar', {
        pergunta,
        de: periodo.de,
        ate: periodo.ate,
      })
      setRespostaAjuda(resposta)
    } catch (err) {
      setError(err.message)
    } finally {
      setCarregandoAjuda(false)
    }
  }

  if (error)
    return (
      <>
        <PageHeader
          title="Dashboard (Visão Geral)"
          subtitle="Um olhar atento para os resultados da confeitaria."
        />
        <Callout tone="danger">{error}</Callout>
      </>
    )
  if (!resumo)
    return (
      <>
        <PageHeader
          title="Dashboard (Visão Geral)"
          subtitle="Um olhar atento para os resultados da confeitaria."
        />
        <Skeleton label="Carregando indicadores" />
      </>
    )

  return (
    <>
      <PageHeader
        title="Dashboard (Visão Geral)"
        eyebrow="VISÃO GERAL"
        subtitle="Um olhar atento para os resultados da confeitaria."
        actions={<div className="sc-actions sc-period-controls">          <Field
            label="Período"
            as="select"
            value={tipoPeriodo}
            onChange={(e) => setTipoPeriodo(e.target.value)}
          >
            <option value="mes">Mês</option>
            <option value="semestre">Semestre</option>
            <option value="ano">Ano</option>
          </Field>
          {tipoPeriodo === 'mes' && (
            <MonthField label="Mês" value={mes} onChange={setMes} />
          )}
          {tipoPeriodo !== 'mes' && (
            <Field
              label="Ano"
              as="select"
              value={ano}
              onChange={(e) => setAno(Number(e.target.value))}
            >
              {anosDisponiveis.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </Field>
          )}
          {tipoPeriodo === 'semestre' && (
            <Field
              label="Semestre"
              as="select"
              value={semestre}
              onChange={(e) => setSemestre(Number(e.target.value))}
            >
              <option value={1}>1º semestre (jan-jun)</option>
              <option value={2}>2º semestre (jul-dez)</option>
            </Field>
          )}
</div>}
      />
      <Historico tipo="painel" mes={periodo.de.slice(0,7)} periodo={periodo} />
      <p className="sc-caption">Período selecionado: {formatDate(resumo.periodo.inicio)} a {formatDate(resumo.periodo.fim)}</p>
      <Card className="sc-search-panel sc-stack">
        <div className="sc-row">
          <Search size={22} aria-hidden="true" />
          <h2 className="sc-section-title">Ajuda do Senhor</h2>
        </div>
        <form onSubmit={perguntarAjuda} className="sc-search-form">
          <Field
            label="O que você gostaria de consultar?"
            value={pergunta}
            onChange={(e) => setPergunta(e.target.value)}
            placeholder="Ex.: Quanto gastei com ovos?"
          />
          <Button type="submit" loading={carregandoAjuda}>
            <Search size={16} aria-hidden="true" />
            {carregandoAjuda ? 'Buscando...' : 'Buscar'}
          </Button>
        </form>
        {respostaAjuda && (
          <div className="sc-stack">
            <p>
              <strong>{respostaAjuda.resposta}</strong>
            </p>
            {respostaAjuda.resumo?.length > 0 && (
              <div className="sc-row">
                {respostaAjuda.resumo.slice(0, 8).map((item) => (
                  <Badge key={item.nome}>
                    {item.nome}: {formatMoney(item.total)}
                  </Badge>
                ))}
              </div>
            )}
            {respostaAjuda.detalhes?.length > 0 && (
              <DataTable
                caption="Detalhes da consulta"
                columns={[
                  { key: 'data', label: 'Data' },
                  { key: 'fornecedor', label: 'Fornecedor' },
                  { key: 'descricao', label: 'Descrição' },
                  { key: 'valor', label: 'Valor', numeric: true },
                ]}
                rows={respostaAjuda.detalhes.slice(0, 8).map((item) => ({
                  ...item,
                  data: formatDate(item.data),
                  fornecedor: item.fornecedor || '-',
                  descricao: item.descricao || '-',
                  valor: formatMoney(item.valor),
                }))}
              />
            )}
          </div>
        )}
      </Card>
      <section className="sc-stack" aria-labelledby="dashboard-resultados">
        <h2 className="sc-section-title" id="dashboard-resultados">
          Resultados do período
        </h2>
        <div className="sc-kpi-grid">
          <StatCard
            label="Vendas Brutas"
            value={formatMoney(resumo.totalVendas)}
            detail={'Total: ' + pluralize(resumo.quantidadeVendas || 0, 'pedido')}
            icon={<ChartNoAxesCombined size={18} />}
          />
          <StatCard
            label="Custos Operacionais"
            value={formatMoney(resumo.totalCustos)}
            icon={<Receipt size={18} />}
          />
          <StatCard
            label="Folha de Pagamento"
            icon={<UsersRound size={18} />}
            value={formatMoney(resumo.totalFolha)}
          />
          <StatCard
            label="Vales Concedidos"
            icon={<Ticket size={18} />}
            value={formatMoney(resumo.totalVales)}
          />
          <StatCard
            label="Resultado por competência"
            icon={<TrendingUp size={18} />}
            wideMobile
            value={formatMoney(resumo.saldo)}
            tone={resumo.saldo >= 0 ? 'success' : 'danger'}
          />
          <StatCard
            label="Recebimentos identificados"
            icon={<ArrowDownToLine size={18} />}
            value={formatMoney(resumo.recebimentos)}
          />
          <StatCard
            label="Desembolsos registrados"
            icon={<ArrowUpFromLine size={18} />}
            value={formatMoney(resumo.desembolsos)}
          />
          <StatCard
            label="Fluxo líquido identificado"
            icon={<ArrowLeftRight size={18} />}
            wideMobile
            value={formatMoney(resumo.fluxoLiquido)}
          />
        </div>
      </section>
      <Callout tone="info">
        Recebimentos históricos sem confirmação de pagamento não são presumidos.
        Reservas de envelope não representam nova despesa.
      </Callout>
      <section className="sc-stack" aria-labelledby="dashboard-distribuicao">
        <h2 className="sc-section-title" id="dashboard-distribuicao">
          Para onde vão os recursos
        </h2>
        <p className="sc-caption">
          Toque em uma legenda ou passe o mouse para explorar os valores.
        </p>
        {[resumo.top5Custos, resumo.impostos, resumo.top10Diarias, resumo.utilidades, resumo.terceirizados].some((items) => items?.length) ? <div className="sc-grid">
          <GraficoPizza
            titulo="Custos (Os 5 maiores insumos)"
            subtitulo="Principais insumos por valor gasto"
            itens={resumo.top5Custos}
          />
          <GraficoPizza
            titulo="Impostos & Encargos"
            subtitulo="SIMPLES, SIMPLES PARCELA, FGTS, INSS e CONTADOR"
            itens={resumo.impostos}
          />
          <GraficoPizza
            titulo="Diárias (Top 10 Colaboradores)"
            subtitulo="Gastos com diárias de funcionários e diaristas"
            itens={resumo.top10Diarias}
          />
          <GraficoPizza
            titulo="Contas de Consumo & Espaço"
            subtitulo="Energia, Cagece e Box"
            itens={resumo.utilidades}
          />
          <GraficoPizza
            titulo="Terceirizados"
            subtitulo="Sildene, Bell Biscuit, Dani Flor e Topo Fátima"
            itens={resumo.terceirizados}
          />
        </div> : <Card><EmptyState title="Os resultados começam com o primeiro registro" description="Registre as vendas e os gastos para acompanhar a distribuição dos recursos neste período." action={<ButtonLink href="/admin">Registrar venda</ButtonLink>} /></Card>}
      </section>
      {resumo.vendasPorSemana && resumo.vendasPorSemana.length > 0 && (
        <Card className="sc-stack">
          <h2 className="sc-section-title">Vendas por Semana (Calendário)</h2>
          <DataTable
            caption="Vendas por semana no período"
            mobileSummary={{
              titleKey: 'semana',
              subtitleKey: 'periodo',
              valueKey: 'total',
              detailKey: 'quantidade',
            }}
            columns={[
              { key: 'semana', label: 'Semana' },
              { key: 'periodo', label: 'Período' },
              { key: 'quantidade', label: 'Qtde. vendas', numeric: true },
              { key: 'total', label: 'Total', numeric: true },
            ]}
            rows={resumo.vendasPorSemana.map((s) => ({
              semana: s.semana + 'ª semana',
              periodo: formatDate(s.inicio, periodo.de.slice(0, 4)) + ' a ' + formatDate(s.fim, periodo.de.slice(0, 4)),
              quantidade: s.quantidade,
              total: formatMoney(s.total),
            }))}
            footer={{
              semana: 'Total do mês',
              periodo: '',
              quantidade:
                pluralize(resumo.vendasPorSemana.reduce((sum, s) => sum + s.quantidade, 0), 'venda'),
              total: formatMoney(resumo.totalVendas),
            }}
          />
        </Card>
      )}
      {resumo.referenciaPlanilha && (
        <section className="sc-stack">
          <h2 className="sc-section-title">
            Referência da planilha original (conferência)
          </h2>
          <div className="sc-kpi-grid">
            <StatCard
              label="Venda bruta (planilha)"
              icon={<Wallet size={18} />}
              value={formatMoney(resumo.referenciaPlanilha.venda_bruta)}
            />
            <StatCard
              label="Custo bruto (planilha)"
              icon={<Receipt size={18} />}
              value={formatMoney(resumo.referenciaPlanilha.custo_bruto)}
            />
            <StatCard
              label="Lucro bruto (planilha)"
              icon={<TrendingUp size={18} />}
              value={formatMoney(resumo.referenciaPlanilha.lucro_bruto)}
            />
          </div>
        </section>
      )}
    </>
  )
}
