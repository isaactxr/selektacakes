'use client'
import { Fragment, useEffect, useMemo, useState } from 'react'
import { formatDate, formatMonth, pluralize } from '@/lib/formatters'
import { api } from '../api.js'
import {
  Badge,
  Button,
  Callout,
  Card,
  CurrencyField,
  DataTable,
  EmptyState,
  Field,
  MonthField,
  PageHeader,
  StatCard,
  useConfirmation,
} from '@/components/design-system/components'
import { useEmpresa } from '../EmpresaContext'

const valoresPadrao = {
  Dani: 728,
  Alex: 620,
  Naldo: 680,
  Gabi: 525,
  'Maria Clara': 642,
  Nauane: 680,
  Rayane: 525,
  'Ana Karine': 728,
  Mileni: 0,
  Florescer: 200,
  'Alvaro Almeida': 500,
}

const ordemLinhas = [
  'Caixa',
  'Dani',
  'Alex',
  'Florescer',
  'Naldo',
  'Nauane',
  'Maria Clara',
  'Rayane',
  'Gabi',
  'Alvaro Almeida',
  'Ana Karine',
  'Mileni',
  'RESERVA SELEKTA',
]

const ordemVisualizacao = [
  'Caixa',
  'Alex',
  'Ana Karine',
  'Dani',
  'Naldo',
  'Maria Clara',
  'Gabi',
  'Mileni',
  'Nauane',
  'Rayane',
  'Alvaro Almeida',
  'Florescer',
  'RESERVA SELEKTA',
  'Reserva Energia Solar',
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

function dataInicioSemana(mes, semana) {
  const dia = ((Number(semana) || 1) - 1) * 7 + 1
  return `${mes}-${String(Math.min(dia, 28)).padStart(2, '0')}`
}

function dataBR(data) { return formatDate(data) }


function ehLinhaImportada(item) {
  return String(item?.observacao || '').includes('Importado da planilha')
}

function semanaDaData(data) {
  const dia = Number(String(data).slice(8, 10)) || 1
  return Math.floor((dia - 1) / 7) + 1
}

function nomeEnvelope(nome) {
  const lower = String(nome || '')
    .trim()
    .toLowerCase()
  if (lower === 'amor') return 'Alvaro Almeida'
  if (lower === 'maria') return 'Maria Clara'
  if (lower === 'karine') return 'Ana Karine'
  if (lower === 'rayanne') return 'Rayane'
  if (lower === 'reserva' || lower === 'reserva selekta')
    return 'RESERVA SELEKTA'
  if (lower === 'reserva energia solar') return 'Reserva Energia Solar'
  return String(nome || '').trim()
}

function nomeEnvelopeVisual(nome) {
  const lower = String(nome || '')
    .trim()
    .toLowerCase()
  if (lower === 'caixa') return 'Caixa'
  if (lower === 'naldo') return 'Naldo'
  if (lower === 'maria' || lower === 'maria clara') return 'Maria Clara'
  if (lower === 'rayane' || lower === 'rayanne') return 'Rayane'
  if (lower === 'alvaro almeida' || lower === 'amor') return 'Alvaro Almeida'
  if (lower === 'ana karine' || lower === 'karine') return 'Ana Karine'
  if (lower === 'reserva' || lower === 'reserva selekta')
    return 'RESERVA SELEKTA'
  if (lower === 'reserva energia solar') return 'Reserva Energia Solar'
  return String(nome || '').trim()
}

function valorPadraoVisual(nome) {
  const mapa = {
    Dani: valoresPadrao.Dani,
    Alex: valoresPadrao.Alex,
    Florescer: valoresPadrao.Florescer,
    Naldo: valoresPadrao.Naldo,
    Nauane: valoresPadrao.Nauane,
    'Maria Clara': valoresPadrao['Maria Clara'],
    Rayane: valoresPadrao.Rayane,
    Gabi: valoresPadrao.Gabi,
    'Alvaro Almeida': valoresPadrao['Alvaro Almeida'],
    'Ana Karine': valoresPadrao['Ana Karine'],
    Mileni: valoresPadrao.Mileni,
  }
  return Number(mapa[nome] || 0)
}

function chaveFuncionario(nome) {
  const mapa = {
    'Alvaro Almeida': 'Alvaro Almeida',
  }
  return mapa[nome] || nome
}

function mesLabel(mes) { return formatMonth(mes) }

export default function Envelope() {
  const { empresaId } = useEmpresa()
  const { confirm, dialog } = useConfirmation()
  const [mes, setMes] = useState(mesAtual())
  const [semana, setSemana] = useState(1)
  const [funcionarios, setFuncionarios] = useState([])
  const [envelopes, setEnvelopes] = useState([])
  const [vendas, setVendas] = useState([])
  const [custos, setCustos] = useState([])
  const [resumo, setResumo] = useState([])
  const [retiradas, setRetiradas] = useState([])
  const [folhas, setFolhas] = useState([])
  const [editingRetirada, setEditingRetirada] = useState(null)
  const [retiradaForm, setRetiradaForm] = useState({
    funcionario_id: '',
    folha_id: '',
    tipo: 'salario',
    data: new Date().toISOString().slice(0, 10),
    valor: '',
    descricao: 'Pagamento Salário',
  })
  const [semanaVisualizada, setSemanaVisualizada] = useState(1)
  const [mostrarGrid, setMostrarGrid] = useState(false)
  const [error, setError] = useState('')

  function load() {
    const de = `${mes}-01`
    const ate = `${mes}-31`
    Promise.all([
      api.get('/funcionarios'),
      api.get(`/caixa?de=${de}&ate=${ate}`),
      api.get(`/vendas?de=${de}&ate=${ate}`),
      api.get(`/custos?de=${de}&ate=${ate}`),
      api.get(`/envelope?mes=${mes}`),
      api.get('/folha'),
    ])
      .then(
        ([
          listaFuncionarios,
          listaEnvelopes,
          listaVendas,
          listaCustos,
          dadosEnvelope,
          listaFolhas,
        ]) => {
          setFolhas(listaFolhas)
          setFuncionarios(listaFuncionarios.filter((f) => f.ativo !== 0))
          setEnvelopes(listaEnvelopes)
          setVendas(listaVendas)
          setCustos(listaCustos)
          setResumo(dadosEnvelope.resumo || [])
          setRetiradas(dadosEnvelope.retiradas || [])
        },
      )
      .catch((err) => setError(err.message))
  }

  useEffect(load, [empresaId, mes])

  const funcionariosEnvelope = useMemo(
    () =>
      funcionarios
        .filter((funcionario) => valoresPadrao[funcionario.nome] !== undefined)
        .sort(
          (a, b) => ordemLinhas.indexOf(a.nome) - ordemLinhas.indexOf(b.nome),
        ),
    [funcionarios],
  )

  const semanasDisponiveis = [1, 2, 3, 4, 5].map((num) => ({
    numero: num,
    data:
      [...new Set(envelopes.map((item) => item.semana_inicio))]
        .sort()
        .filter((data) => semanaDaData(data) === num)[0] ||
      dataInicioSemana(mes, num),
  }))

  const totaisOperacao = useMemo(() => {
    const porSemana = Object.fromEntries(
      [1, 2, 3, 4, 5].map((numero) => [
        numero,
        {
          vendas: 0,
          gastos: 0,
        },
      ]),
    )

    for (const venda of vendas) {
      const numSemana = Number(venda.semana) || semanaDaData(venda.data)
      if (porSemana[numSemana])
        porSemana[numSemana].vendas += Number(venda.valor || 0)
    }

    for (const custo of custos) {
      const numSemana = semanaDaData(custo.data)
      if (porSemana[numSemana])
        porSemana[numSemana].gastos += Number(custo.valor || 0)
    }

    return porSemana
  }, [vendas, custos])

  const matriz = useMemo(() => {
    const linhas = Object.fromEntries(
      ordemLinhas.map((nome) => [
        nome,
        {
          nome,
          semanas: {},
          reservado: 0,
          retirado: 0,
          folha: 0,
          saldoEnvelope: 0,
          faltaFolha: 0,
        },
      ]),
    )

    for (const envelope of envelopes) {
      const nome = nomeEnvelope(envelope.responsavel)
      if (!linhas[nome]) {
        linhas[nome] = {
          nome,
          semanas: {},
          reservado: 0,
          retirado: 0,
          folha: 0,
          saldoEnvelope: 0,
          faltaFolha: 0,
        }
      }
      const numSemana = semanaDaData(envelope.semana_inicio)
      linhas[nome].semanas[numSemana] =
        (linhas[nome].semanas[numSemana] || 0) + Number(envelope.valor || 0)
      linhas[nome].reservado += Number(envelope.valor || 0)
    }

    for (const item of resumo) {
      const nome = nomeEnvelope(item.nome)
      if (!linhas[nome]) continue
      linhas[nome].retirado = Number(item.retirado || 0)
      linhas[nome].folha = Number(item.folha || 0)
      linhas[nome].saldoEnvelope = Number(item.saldo_envelope || 0)
      linhas[nome].faltaFolha = Number(item.saldo_folha || 0)
    }

    for (const numeroSemana of [1, 2, 3, 4, 5]) {
      const envelopesSemana = ordemLinhas
        .filter((nome) => !['Caixa', 'Reserva'].includes(nome))
        .reduce(
          (soma, nome) =>
            soma + Number(linhas[nome]?.semanas[numeroSemana] || 0),
          0,
        )
      linhas.Caixa.semanas[numeroSemana] =
        Number(totaisOperacao[numeroSemana]?.vendas || 0) -
        (Number(totaisOperacao[numeroSemana]?.gastos || 0) + envelopesSemana)
    }
    linhas.Caixa.reservado = Object.values(linhas.Caixa.semanas).reduce(
      (soma, valor) => soma + Number(valor || 0),
      0,
    )
    linhas.Caixa.retirado = Object.values(totaisOperacao).reduce(
      (soma, item) => soma + Number(item.gastos || 0),
      0,
    )
    linhas.Caixa.folha = Object.values(totaisOperacao).reduce(
      (soma, item) => soma + Number(item.vendas || 0),
      0,
    )
    linhas.Caixa.saldoEnvelope = linhas.Caixa.reservado
    linhas.Caixa.faltaFolha = 0

    return ordemLinhas.map((nome) => linhas[nome]).filter(Boolean)
  }, [envelopes, resumo, totaisOperacao])

  const linhasEnvelope = matriz.filter(
    (item) => !['Caixa', 'RESERVA SELEKTA'].includes(item.nome),
  )
  const totalReservado = linhasEnvelope.reduce(
    (soma, item) => soma + Number(item.reservado || 0),
    0,
  )
  const totalRetirado = linhasEnvelope.reduce(
    (soma, item) => soma + Number(item.retirado || 0),
    0,
  )
  const totalFolha = linhasEnvelope.reduce(
    (soma, item) => soma + Number(item.folha || 0),
    0,
  )
  const totalVendas = Object.values(totaisOperacao).reduce(
    (soma, item) => soma + Number(item.vendas || 0),
    0,
  )
  const totalGastos = Object.values(totaisOperacao).reduce(
    (soma, item) => soma + Number(item.gastos || 0),
    0,
  )
  const totalCaixa = totalVendas - (totalGastos + totalReservado)
  const totalSemanaPadrao =
    funcionariosEnvelope.reduce(
      (soma, funcionario) =>
        soma + Number(valoresPadrao[funcionario.nome] || 0),
      0,
    ) +
    valoresPadrao.Florescer +
    valoresPadrao['Alvaro Almeida']
  const semanaInicio =
    semanasDisponiveis.find((item) => item.numero === semana)?.data ||
    dataInicioSemana(mes, semana)
  const semanaSelecionada =
    semanasDisponiveis.find((item) => item.numero === semanaVisualizada) ||
    semanasDisponiveis[0]
  const nomesCompletos = useMemo(() => {
    const mapa = {}
    funcionarios.forEach((funcionario) => {
      mapa[funcionario.nome] = funcionario.nome_completo || funcionario.nome
    })
    return mapa
  }, [funcionarios])

  function nomeExibicaoEnvelope(nome) {
    if (
      [
        'Caixa',
        'Florescer',
        'RESERVA SELEKTA',
        'Reserva Energia Solar',
      ].includes(nome)
    )
      return nome
    return nomesCompletos[chaveFuncionario(nome)] || nome
  }

  const snapshotSemana = useMemo(() => {
    const valores = Object.fromEntries(
      ordemVisualizacao.map((nome) => [nome, null]),
    )
    const data = semanaSelecionada?.data
    const linhasDaSemana = envelopes.filter(
      (item) => item.semana_inicio === data,
    )
    const veioDaPlanilha = linhasDaSemana.some(ehLinhaImportada)
    let envelopesDaSemanaParaCaixa = 0

    if (veioDaPlanilha) {
      linhasDaSemana.forEach((item) => {
        const nome = nomeEnvelopeVisual(item.responsavel)
        valores[nome] = (Number(valores[nome]) || 0) + Number(item.valor || 0)
      })
    } else {
      const dataAnterior = [
        ...new Set(
          envelopes
            .map((item) => item.semana_inicio)
            .filter((itemData) => itemData && itemData < data),
        ),
      ]
        .sort()
        .at(-1)
      const anteriores = envelopes.filter(
        (item) => item.semana_inicio === dataAnterior,
      )
      anteriores.forEach((item) => {
        const nome = nomeEnvelopeVisual(item.responsavel)
        valores[nome] = (Number(valores[nome]) || 0) + Number(item.valor || 0)
      })
      const caixaAnterior = Number(valores.Caixa || 0)

      const incrementos = Object.fromEntries(
        ordemVisualizacao.map((nome) => [nome, 0]),
      )
      linhasDaSemana.forEach((item) => {
        const nome = nomeEnvelopeVisual(item.responsavel)
        incrementos[nome] =
          (Number(incrementos[nome]) || 0) + Number(item.valor || 0)
      })

      ordemVisualizacao
        .filter(
          (nome) =>
            !['Caixa', 'RESERVA SELEKTA', 'Reserva Energia Solar'].includes(
              nome,
            ),
        )
        .forEach((nome) => {
          const incremento = linhasDaSemana.length
            ? Number(incrementos[nome] || 0)
            : valorPadraoVisual(nome)
          if (incremento || valores[nome] !== null) {
            valores[nome] = Number(valores[nome] || 0) + incremento
          }
          envelopesDaSemanaParaCaixa += incremento
        })

      valores.Caixa =
        caixaAnterior +
        Number(totaisOperacao[semanaVisualizada]?.vendas || 0) -
        (Number(totaisOperacao[semanaVisualizada]?.gastos || 0) +
          envelopesDaSemanaParaCaixa)
    }

    return ordemVisualizacao.map((nome) => ({ nome, valor: valores[nome] }))
  }, [envelopes, semanaSelecionada, semanaVisualizada, totaisOperacao])

  async function gerarSemana() {
    setError('')
    try {
      const existentes = envelopes.filter(
        (item) => item.semana_inicio === semanaInicio,
      )
      if (
        existentes.length &&
        !(await confirm(
          `A ${semana}ª semana já tem ${pluralize(existentes.length, 'envelope')}. Deseja incluir novamente?`,
        ))
      )
        return

      const lancamentos = [
        ...funcionariosEnvelope.map((funcionario) => ({
          responsavel: funcionario.nome,
          valor: valoresPadrao[funcionario.nome],
        })),
        { responsavel: 'Florescer', valor: valoresPadrao.Florescer },
        {
          responsavel: 'Alvaro Almeida',
          valor: valoresPadrao['Alvaro Almeida'],
        },
      ].filter((item) => Number(item.valor || 0) > 0)

      await Promise.all(
        lancamentos.map((item) =>
          api.post('/caixa', {
            semana_inicio: semanaInicio,
            responsavel: item.responsavel,
            valor: item.valor,
            observacao: `${semana}ª Semana - Envelope semanal`,
          }),
        ),
      )
      load()
    } catch (err) {
      setError(err.message)
    }
  }

  async function registrarRetirada(event) {
    event.preventDefault()
    setError('')
    try {
      await (editingRetirada ? api.put : api.post)(
        editingRetirada
          ? `/envelope/retiradas/${editingRetirada}`
          : '/envelope/retiradas',
        {
          ...retiradaForm,
          valor: Number(retiradaForm.valor) || 0,
        },
      )
      setEditingRetirada(null)
      setRetiradaForm((atual) => ({
        ...atual,
        valor: '',
        descricao: 'Pagamento Salário',
      }))
      load()
    } catch (err) {
      setError(err.message)
    }
  }

  async function removerRetirada(id) {
    if (!(await confirm('Remover esta retirada?'))) return
    try {
      await api.del(`/envelope/retiradas/${id}`)
      load()
    } catch (err) {
      setError(err.message)
    }
  }

  const caixaVisualizado = snapshotSemana.find(
    (linha) => linha.nome === 'Caixa',
  )

  return (
    <div className="sc-stack sc-envelope-page">
      <PageHeader
        title="Envelopes"
        subtitle={`${mesLabel(mes)} · Controle semanal de envelopes, pagamentos e fechamento com a folha.`}
        actions={
          <>
            <MonthField label="Mês" value={mes} onChange={setMes} />
            <Field
              as="select"
              label="Semana"
              value={semana}
              onChange={(e) => setSemana(Number(e.target.value))}
            >
              {semanasDisponiveis.map((item) => (
                <option key={item.numero} value={item.numero}>
                  {item.numero}ª Semana
                </option>
              ))}
            </Field>
            <Button
              variant="secondary"
              onClick={() => setSemanaVisualizada(semana)}
            >
              Visualizar
            </Button>
            <Button onClick={gerarSemana}>Gerar envelopes da semana</Button>
          </>
        }
      />
      {error && <Callout tone="danger">{error}</Callout>}

      <StatCard
        label={`Caixa · ${semanaVisualizada}ª semana`}
        value={
          !envelopes.length || caixaVisualizado?.valor === null
            ? '—'
            : money(caixaVisualizado?.valor)
        }
        tone={
          !envelopes.length
            ? 'neutral'
            : Number(caixaVisualizado?.valor || 0) < 0
              ? 'danger'
              : 'success'
        }
        detail="Saldo da semana visualizada"
      />
      {!envelopes.length && (
        <Card>
          <EmptyState
            title="Vamos organizar os envelopes deste mês?"
            description="Ainda não há envelopes registrados. Gere a semana selecionada para começar."
            action={
              <Button onClick={gerarSemana}>Gerar envelopes da semana</Button>
            }
          />
        </Card>
      )}
      {envelopes.length > 0 && (
        <Card className="sc-envelope-summary">
          <div className="sc-envelope-month">
            <h2 className="sc-section-title">{mesLabel(mes)}</h2>
            <p>
              {semanaVisualizada}ª semana ·{' '}
              {semanaVisualizada === 1
                ? formatMonth(mes)
                : dataBR(semanaSelecionada?.data)}
            </p>
          </div>
          <div className="sc-envelope-list">
            {snapshotSemana
              .filter((linha) => linha.nome !== 'Caixa')
              .map((linha) => (
                <Fragment key={linha.nome}>
                  {linha.nome === 'Florescer' && (
                    <div className="sc-envelope-section">
                      <h3 className="sc-section-title">% de parceria</h3>
                    </div>
                  )}
                  {linha.nome === 'RESERVA SELEKTA' && (
                    <div className="sc-envelope-section">
                      <h3 className="sc-section-title">Reserva Selekta</h3>
                    </div>
                  )}
                  <dl className="sc-envelope-person">
                    <dt>{nomeExibicaoEnvelope(linha.nome)}</dt>
                    <dd
                      className={`sc-numeric ${Number(linha.valor || 0) < 0 ? 'sc-envelope-negative' : ''}`}
                    >
                      {linha.valor === null ? (
                        <Badge tone="neutral">Sem envelope</Badge>
                      ) : (
                        money(linha.valor)
                      )}
                    </dd>
                  </dl>
                </Fragment>
              ))}
          </div>
        </Card>
      )}
      <div className="sc-actions">
        <Button
          variant="secondary"
          aria-expanded={mostrarGrid}
          onClick={() => setMostrarGrid((atual) => !atual)}
        >
          {mostrarGrid ? 'Recolher grid mensal' : 'Mostrar grid mensal'}
        </Button>
      </div>
      {mostrarGrid && (
        <div className="sc-stack">
          <div className="sc-kpi-grid">
            <StatCard label="Reservado no mês" value={money(totalReservado)} />
            <StatCard
              label="Vendas - (gastos + envelopes)"
              value={money(totalCaixa)}
              tone={totalCaixa < 0 ? 'danger' : 'success'}
            />
            <StatCard label="Gastos do mês" value={money(totalGastos)} />
            <StatCard label="Folha do mês" value={money(totalFolha)} />
          </div>
          <DataTable
            caption="Envelopes semanais e fechamento mensal"
            mobileSummary={{ titleKey: 'nome', valueKey: 'reservado' }}
            columns={[
              { key: 'nome', label: 'Envelopes semanais' },
              ...semanasDisponiveis.map((item) => ({
                key: `semana${item.numero}`,
                label: `${item.numero}ª Semana · ${formatDate(item.data)}`,
                numeric: true,
              })),
              { key: 'reservado', label: 'Total', numeric: true },
              { key: 'retirado', label: 'Gastos/Pago', numeric: true },
              { key: 'folha', label: 'Venda/Folha', numeric: true },
              { key: 'saldo', label: 'Saldo', numeric: true },
              { key: 'falta', label: 'Falta folha', numeric: true },
            ]}
            rows={matriz.map((linha) => ({
              nome: linha.nome,
              ...Object.fromEntries(
                semanasDisponiveis.map((item) => [
                  `semana${item.numero}`,
                  linha.semanas[item.numero]
                    ? money(linha.semanas[item.numero])
                    : '—',
                ]),
              ),
              reservado: (
                <strong>
                  {linha.reservado ? money(linha.reservado) : '—'}
                </strong>
              ),
              retirado: linha.retirado ? money(linha.retirado) : '—',
              folha: linha.folha ? money(linha.folha) : '—',
              saldo: (
                <span
                  className={
                    linha.saldoEnvelope < 0 ? 'sc-envelope-negative' : ''
                  }
                >
                  {linha.saldoEnvelope ? money(linha.saldoEnvelope) : '—'}
                </span>
              ),
              falta: (
                <span
                  className={
                    linha.faltaFolha > 0
                      ? 'sc-envelope-negative'
                      : 'sc-envelope-positive'
                  }
                >
                  {linha.faltaFolha ? money(linha.faltaFolha) : '—'}
                </span>
              ),
            }))}
          />
        </div>
      )}
      <Card className="sc-panel sc-stack">
        <h2 className="sc-section-title">
          Registrar retirada relacionada à folha
        </h2>
        <form className="sc-filter-grid" onSubmit={registrarRetirada}>
          <Field
            label="Data"
            type="date"
            required
            value={retiradaForm.data}
            onChange={(e) =>
              setRetiradaForm({ ...retiradaForm, data: e.target.value })
            }
          />
          <Field
            as="select"
            label="Colaborador"
            required
            value={retiradaForm.funcionario_id}
            onChange={(e) =>
              setRetiradaForm({
                ...retiradaForm,
                funcionario_id: e.target.value,
                folha_id: '',
              })
            }
          >
            <option value="">Selecione</option>
            {funcionarios.map((funcionario) => (
              <option key={funcionario.id} value={funcionario.id}>
                {funcionario.nome_completo || funcionario.nome}
              </option>
            ))}
          </Field>
          <Field
            as="select"
            label="Folha vinculada"
            required
            value={retiradaForm.folha_id || ''}
            onChange={(e) =>
              setRetiradaForm({
                ...retiradaForm,
                folha_id: e.target.value,
                tipo: 'salario',
              })
            }
          >
            <option value="">Selecione a competência</option>
            {folhas
              .filter((f) => f.funcionario_id === retiradaForm.funcionario_id)
              .map((f) => (
                <option key={f.id} value={f.id}>
                  {formatMonth(f.competencia)} · {money(f.valor)}
                </option>
              ))}
          </Field>
          <CurrencyField label="Valor"
            required
            value={retiradaForm.valor}
            onChange={(e) =>
              setRetiradaForm({ ...retiradaForm, valor: e.target.value })
            }
          />
          <Field
            label="Descrição"
            value={retiradaForm.descricao}
            onChange={(e) =>
              setRetiradaForm({ ...retiradaForm, descricao: e.target.value })
            }
          />
          <div className="sc-actions">
            <Button type="submit">
              {editingRetirada ? 'Salvar vínculo' : 'Registrar retirada'}
            </Button>
          </div>
        </form>
      </Card>
      {(envelopes.length > 0 || retiradas.length > 0) && <Card className="sc-stack">
        <h2 className="sc-section-title">Retiradas e pagamentos do mês</h2>
        {retiradas.length ? (
          <DataTable
            caption="Retiradas e pagamentos do mês"
            columns={[
              { key: 'data', label: 'Data' },
              { key: 'colaborador', label: 'Colaborador' },
              { key: 'descricao', label: 'Descrição' },
              { key: 'valor', label: 'Valor', numeric: true },
              { key: 'acoes', label: 'Ações' },
            ]}
            rows={retiradas.map((item) => ({
              data: formatDate(item.data),
              colaborador:
                item.funcionario_nome_completo || item.funcionario_nome,
              descricao: item.descricao || item.tipo,
              valor: money(item.valor),
              acoes: (
                <div className="sc-actions">
                  {!item.folha_id && (
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setEditingRetirada(item.id)
                        setRetiradaForm({
                          ...item,
                          folha_id: '',
                          tipo: 'salario',
                        })
                      }}
                    >
                      Vincular à folha
                    </Button>
                  )}
                  <Button
                    variant="danger"
                    onClick={() => removerRetirada(item.id)}
                  >
                    Remover
                  </Button>
                </div>
              ),
            }))}
          />
        ) : (
          <EmptyState
            title="Nenhuma retirada neste mês"
            description="As retiradas e os pagamentos aparecerão aqui após o registro."
          />
        )}
      </Card>}
      {dialog}
    </div>
  )
}
