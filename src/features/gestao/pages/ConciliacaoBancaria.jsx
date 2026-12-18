'use client'
import Historico from '../Historico'
import { formatDate, pluralize } from '@/lib/formatters'
import { useMemo, useState } from 'react'
import { BrandLogo } from '../Brand.jsx'
import { api, gestaoFetch } from '../api.js'
import {
  Accordion,
  Button,
  Callout,
  Card,
  DataTable,
  EmptyState,
  Field,
  FileUpload,
  PageHeader,
  Skeleton,
  StatCard,
} from '../../../components/design-system/components'

const bancosSugeridos = [
  'Banco do Brasil',
  'Bradesco',
  'Caixa',
  'Cora',
  'Inter',
  'Itaú',
  'Mercado Pago',
  'Nubank',
  'Santander',
  'Sicoob',
]

const nomesMeses = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
]

function money(v) {
  return Number(v || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })
}

function mesAtual() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

function normalizarTexto(texto) {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

function palavraChaveArquivo(arquivo) {
  const banco = normalizarTexto(arquivo?.banco)
  const empresa = normalizarTexto(arquivo?.empresa)
  if (banco === 'banco do brasil') return 'Pix - Recebido'
  if (banco === 'mercado pago') return 'Liberação de dinheiro'
  if (banco === 'cora' && empresa.includes('consultoria'))
    return 'Transf Pix recebida'
  if (banco === 'cora') return 'Pagamento recebido'
  return 'Regra não identificada'
}

function percentualContador(item) {
  const banco = normalizarTexto(item?.banco)
  const empresa = normalizarTexto(item?.empresa)
  if (banco === 'cora' && empresa.includes('consultoria')) return 0.3
  return 1
}

function mesesConciliacao() {
  const atual = new Date()
  const meses = []
  for (let offset = -14; offset <= 3; offset += 1) {
    const data = new Date(atual.getFullYear(), atual.getMonth() + offset, 1)
    const value = `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}`
    meses.push({
      value,
      label: `${nomesMeses[data.getMonth()]} de ${data.getFullYear()}`,
    })
  }
  return meses.reverse()
}

export default function ConciliacaoBancaria() {
  const [arquivos, setArquivos] = useState([])
  const [banco, setBanco] = useState('')
  const [mes, setMes] = useState(mesAtual())
  const [busca, setBusca] = useState('')
  const [carregando, setCarregando] = useState(false)
  const [error, setError] = useState('')
  const [envioContador, setEnvioContador] = useState(null)
  const [bancosExpandidos, setBancosExpandidos] = useState({})

  async function importarArquivos(event) {
    const selecionados = Array.from(event.target.files || [])
    if (!selecionados.length) return

    setError('')
    setCarregando(true)
    try {
      const formData = new FormData()
      formData.append('banco', banco || 'Banco não informado')
      selecionados.forEach((file) => formData.append('extratos', file))
      const res = await gestaoFetch('/conciliacao/parse-extratos', {
        method: 'POST',
        body: formData,
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Erro ao importar extratos')
      setArquivos((atuais) => [...atuais, ...(data.arquivos || [])])
      setEnvioContador(null)
      setBancosExpandidos({})
      event.target.value = ''
    } catch (err) {
      setError(`Não foi possível ler o arquivo: ${err.message}`)
    } finally {
      setCarregando(false)
    }
  }

  function removerArquivo(id) {
    setArquivos((atuais) => atuais.filter((arquivo) => arquivo.id !== id))
    setEnvioContador(null)
    setBancosExpandidos({})
  }

  function limparConciliacao() {
    setArquivos([])
    setBanco('')
    setBusca('')
    setError('')
    setEnvioContador(null)
    setBancosExpandidos({})
  }

  function alternarBanco(nomeBanco) {
    setBancosExpandidos((atual) => ({
      ...atual,
      [nomeBanco]: !atual[nomeBanco],
    }))
  }

  function abrirHistorico({ extrato: data, envio }) {
    if (data) {
      const arquivos = data.accounts.map((a) => ({
        id: `${mes}-${a.account}`,
        nome: a.file,
        banco: a.bank,
        empresa: a.company,
        empresa_id: a.companyId,
        sourceHash: a.sourceHash || null,
        totalLido: data.transactions.filter((t) => t.account === a.account)
          .length,
        recebimentos: data.transactions
          .filter((t) => t.account === a.account && t.eligible)
          .map((t) => ({
            id: t.id,
            data: t.date.split('-').reverse().join('/'),
            dataISO: t.date,
            descricao: t.description,
            valor: t.amount / 100,
            direcao: 'recebido',
          })),
      }))

      setArquivos(arquivos)
      setBancosExpandidos({})
      setBusca('')
    }
    setEnvioContador(envio || null)
  }
  async function gerarEnvioContador() {
    setError('')
    if (!transacoesFiltradas.length) {
      setError(
        'Importe ao menos um extrato com recebimentos por Pix ou Mercado Pago antes de gerar o envio para o contador.',
      )
      return
    }

    const geradoEm = new Date().toLocaleString('pt-BR')
    const arquivosResumo = arquivos
      .map((arquivo) => {
        const recebidos = filtrarTransacoes(arquivo.recebimentos).reduce(
          (soma, item) => soma + item.valor,
          0,
        )

        return {
          nome: arquivo.nome,
          banco: arquivo.banco,
          empresa: arquivo.empresa,
          recebidos,
          percentualContador: percentualContador(arquivo),
          valorContador: recebidos * percentualContador(arquivo),
          quantidade: filtrarTransacoes(arquivo.recebimentos).length,
        }
      })
      .filter((arquivo) => arquivo.quantidade > 0)

    const bancosResumo = arquivosResumo.reduce((mapa, arquivo) => {
      const chave = `${arquivo.banco}||${arquivo.empresa}`
      if (!mapa[chave]) {
        mapa[chave] = {
          banco: arquivo.banco,
          empresa: arquivo.empresa || 'Empresa não identificada',
          quantidade: 0,
          recebidos: 0,
          valorContador: 0,
          percentualContador: arquivo.percentualContador,
        }
      }
      mapa[chave].quantidade += arquivo.quantidade
      mapa[chave].recebidos += arquivo.recebidos
      mapa[chave].valorContador += arquivo.valorContador
      return mapa
    }, {})

    const empresasResumo = arquivosResumo.reduce((mapa, arquivo) => {
      const empresa = arquivo.empresa || 'Empresa não identificada'
      if (!mapa[empresa]) mapa[empresa] = { empresa, recebido: 0 }
      mapa[empresa].recebido += arquivo.valorContador
      return mapa
    }, {})

    const relatorio = {
      geradoEm,
      total: arquivosResumo.reduce(
        (soma, item) => soma + item.valorContador,
        0,
      ),
      bancos: Object.values(bancosResumo).sort(
        (a, b) => b.valorContador - a.valorContador,
      ),
      empresas: Object.values(empresasResumo).sort(
        (a, b) => b.recebido - a.recebido,
      ),
    }

    try {
      setEnvioContador(
        await api.post('/historico/bancos?mes=' + mes, relatorio),
      )
    } catch (err) {
      setError(err.message)
      return
    }
    setTimeout(() => window.print(), 150)
  }

  function filtrarTransacoes(transacoes) {
    const termo = normalizarTexto(busca)
    return transacoes.filter((item) => {
      const bateMes =
        !mes || !item.dataISO || item.dataISO.startsWith(`${mes}-`)
      const bateBusca =
        !termo || normalizarTexto(item.descricao).includes(termo)
      return bateMes && bateBusca
    })
  }

  const transacoesFiltradas = useMemo(() => {
    return arquivos.flatMap((arquivo) =>
      filtrarTransacoes(arquivo.recebimentos).map((item) => ({
        ...item,
        banco: arquivo.banco,
        empresa: arquivo.empresa,
        arquivo: arquivo.nome,
      })),
    )
  }, [arquivos, mes, busca])

  const resumoPorBanco = useMemo(() => {
    const mapa = {}
    for (const arquivo of arquivos) {
      const transacoes = filtrarTransacoes(arquivo.recebimentos)
      if (!mapa[arquivo.banco])
        mapa[arquivo.banco] = {
          banco: arquivo.banco,
          empresas: new Set(),
          arquivos: 0,
          lancamentos: 0,
          total: 0,
        }
      if (arquivo.empresa) mapa[arquivo.banco].empresas.add(arquivo.empresa)
      mapa[arquivo.banco].arquivos += 1
      mapa[arquivo.banco].lancamentos += transacoes.length
      mapa[arquivo.banco].recebidos =
        (mapa[arquivo.banco].recebidos || 0) +
        transacoes.reduce((soma, item) => soma + item.valor, 0)
      mapa[arquivo.banco].total = mapa[arquivo.banco].recebidos
    }
    return Object.values(mapa)
      .map((item) => ({
        ...item,
        empresas:
          Array.from(item.empresas).join(', ') || 'Empresa não identificada',
      }))
      .sort((a, b) => b.total - a.total)
  }, [arquivos, mes, busca])

  const resumoPorEmpresa = useMemo(() => {
    const mapa = {}
    for (const item of transacoesFiltradas) {
      const empresa = item.empresa || 'Empresa não identificada'
      if (!mapa[empresa])
        mapa[empresa] = {
          empresa,
          bancos: new Set(),
          lancamentos: 0,
          recebidos: 0,
        }
      mapa[empresa].bancos.add(item.banco)
      mapa[empresa].lancamentos += 1
      mapa[empresa].recebidos += item.valor
    }
    return Object.values(mapa)
      .map((item) => ({
        ...item,
        bancos: Array.from(item.bancos).join(', ') || 'Banco não identificado',
      }))
      .sort((a, b) => b.recebidos - a.recebidos)
  }, [transacoesFiltradas])

  const totalRecebido = resumoPorBanco.reduce(
    (soma, item) => soma + item.recebidos,
    0,
  )
  const opcoesMes = useMemo(mesesConciliacao, [])
  const transacoesPorBanco = useMemo(() => {
    const mapa = {}
    for (const item of transacoesFiltradas) {
      if (!mapa[item.banco]) mapa[item.banco] = []
      mapa[item.banco].push(item)
    }
    return resumoPorBanco.map((banco) => ({
      ...banco,
      transacoes: mapa[banco.banco] || [],
    }))
  }, [transacoesFiltradas, resumoPorBanco])

  const acaoImportar = (
    <Button
      variant="secondary"
      disabled={carregando}
      onClick={() => document.getElementById('extratos-conciliacao')?.click()}
    >
      Importar extratos
    </Button>
  )

  return (
    <div className="sc-stack">
      <PageHeader
        title="Conciliação bancária"
        subtitle="Conferência consolidada de todos os arquivos importados, independente da empresa selecionada no sistema."
        actions={
          <>
            <Button onClick={gerarEnvioContador} disabled={carregando}>
              Envio para o Contador
            </Button>
            <Button variant="secondary" onClick={limparConciliacao}>
              Nova conciliação
            </Button>
          </>
        }
      />
      {error && <Callout tone="danger">{error}</Callout>}

      <Historico
        tipo="bancos"
        mes={mes}
        versao={envioContador}
        abrir={abrirHistorico}
      />
      <Card className="sc-stack">
        <h2 className="sc-section-title">Importar extratos</h2>
        <form className="sc-form-grid" onSubmit={(e) => e.preventDefault()}>
          <div>
            <Field
              label="Banco"
              list="bancos"
              value={banco}
              onChange={(e) => setBanco(e.target.value)}
              placeholder="Opcional"
              hint="Preencha se o cabeçalho do extrato não identificar o banco"
              role="combobox"
              aria-autocomplete="list"
              aria-controls="bancos"
              aria-expanded={false}
            />
            <datalist id="bancos">
              {bancosSugeridos.map((nome) => (
                <option key={nome} value={nome} />
              ))}
            </datalist>
          </div>
          <FileUpload
            id="extratos-conciliacao"
            label="Extratos"
            multiple
            accept=".csv,.pdf"
            onChange={importarArquivos}
            disabled={carregando}
          />
        </form>
      </Card>
      <div className="sc-compact-filters">
        <Field
          as="select"
          label="Mês da conciliação"
          value={mes}
          onChange={(e) => {
            setMes(e.target.value)
            setEnvioContador(null)
            setArquivos([])
          }}
        >
          {opcoesMes.map((opcao) => (
            <option key={opcao.value} value={opcao.value}>
              {opcao.label}
            </option>
          ))}
        </Field>
        <Field
          label="Buscar"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar recebimento"
        />
      </div>

      {carregando && <Skeleton label="Importando extratos" />}

      {envioContador && (
        <Card
          className="sc-print-report sc-stack"
          data-print-document="accounting"
        >
          <div className="sc-row">
            <BrandLogo />
          </div>
          <div className="sc-row sc-between">
            <div>
              <h2 className="sc-section-title">Envio para o Contador</h2>
              <p className="sc-stat-value">{money(envioContador.total)}</p>
            </div>
            <p className="sc-caption">Gerado em {envioContador.geradoEm}</p>
          </div>
          <DataTable
            caption="Resumo por banco"
            columns={[
              { key: 'banco', label: 'Banco' },
              { key: 'empresa', label: 'Empresa' },
              { key: 'recebido', label: 'Recebido', numeric: true },
            ]}
            rows={envioContador.bancos.map((item) => ({
              banco: item.banco,
              empresa: item.empresa,
              recebido: money(item.valorContador),
            }))}
          />
          <DataTable
            caption="Resumo por empresa"
            columns={[
              { key: 'empresa', label: 'Empresa' },
              { key: 'recebido', label: 'Recebido', numeric: true },
            ]}
            rows={envioContador.empresas.map((item) => ({
              empresa: item.empresa,
              recebido: money(item.recebido),
            }))}
          />
        </Card>
      )}

      <div className="sc-kpi-grid">
        <StatCard
          label="Recebimentos conferidos"
          value={money(totalRecebido)}
        />
        <StatCard
          label="Bancos conferidos"
          value={String(resumoPorBanco.length)}
        />
        <StatCard label="Arquivos importados" value={String(arquivos.length)} />
        <StatCard
          label="Empresas identificadas"
          value={String(resumoPorEmpresa.length)}
        />
        <StatCard
          label="Transferências recebidas"
          value={String(transacoesFiltradas.length)}
        />
      </div>

      {!arquivos.length ? (
        <Card>
          <EmptyState
            title="Vamos começar a conferência?"
            description="Importe um extrato para acompanhar os bancos, as empresas e os recebimentos em um só lugar."
            action={acaoImportar}
          />
        </Card>
      ) : (
        <>
          <Card className="sc-stack">
            <h2 className="sc-section-title">Resumo por empresa</h2>
            {resumoPorEmpresa.length ? (
              <DataTable
                caption="Resumo por empresa"
                columns={[
                  { key: 'empresa', label: 'Empresa' },
                  { key: 'bancos', label: 'Bancos' },
                  { key: 'recebidos', label: 'Recebidos', numeric: true },
                  { key: 'lancamentos', label: 'Recebimentos', numeric: true },
                ]}
                rows={resumoPorEmpresa.map((item) => ({
                  ...item,
                  recebidos: money(item.recebidos),
                }))}
              />
            ) : (
              <EmptyState
                title="Vamos conferir suas empresas"
                description="Importe os extratos para acompanhar os recebimentos consolidados por empresa."
                action={acaoImportar}
              />
            )}
          </Card>

          <Card className="sc-stack">
            <h2 className="sc-section-title">Resumo por banco</h2>
            {resumoPorBanco.length ? (
              <DataTable
                caption="Resumo por banco"
                columns={[
                  { key: 'banco', label: 'Banco' },
                  { key: 'empresas', label: 'Empresa' },
                  { key: 'recebidos', label: 'Recebidos', numeric: true },
                  { key: 'lancamentos', label: 'Recebimentos', numeric: true },
                  { key: 'arquivos', label: 'Arquivos', numeric: true },
                ]}
                rows={resumoPorBanco.map((item) => ({
                  ...item,
                  recebidos: money(item.recebidos),
                }))}
              />
            ) : (
              <EmptyState
                title="Seus bancos aparecerão aqui"
                description="Envie um ou mais extratos para iniciar a conferência de cada banco."
                action={acaoImportar}
              />
            )}
          </Card>

          <Card className="sc-stack">
            <h2 className="sc-section-title">Recebimentos conferidos</h2>
            {!transacoesPorBanco.length && (
              <EmptyState
                title="Pronto para conferir os recebimentos"
                description="Nenhum recebimento por Pix ou Mercado Pago foi encontrado nos filtros atuais. Importe extratos para começar."
                action={acaoImportar}
              />
            )}
            {transacoesPorBanco.map((grupo) => {
              const aberto = Boolean(bancosExpandidos[grupo.banco])
              return (
                <Accordion
                  key={grupo.banco}
                  title={grupo.banco}
                  summary={
                    <>
                      {money(grupo.recebidos)} ·{' '}
                      {pluralize(grupo.lancamentos, 'recebimento')}
                    </>
                  }
                  expanded={aberto}
                  onToggle={() => alternarBanco(grupo.banco)}
                >
                  <DataTable
                    caption={`Recebimentos de ${grupo.banco}`}
                    mobileSummary={{
                      titleKey: 'descricao',
                      subtitleKey: 'data',
                      valueKey: 'valor',
                      detailKey: 'empresa',
                    }}
                    columns={[
                      { key: 'data', label: 'Data' },
                      { key: 'empresa', label: 'Empresa' },
                      { key: 'descricao', label: 'Descrição' },
                      { key: 'valor', label: 'Valor', numeric: true },
                    ]}
                    rows={grupo.transacoes.map((item) => ({
                      ...item,
                      data: formatDate(item.dataISO || item.data),
                      valor: money(item.valor),
                    }))}
                  />
                </Accordion>
              )
            })}
          </Card>

          <Card className="sc-stack">
            <h2 className="sc-section-title">Arquivos importados</h2>
            {arquivos.length ? (
              <DataTable
                caption="Arquivos importados"
                columns={[
                  { key: 'nome', label: 'Arquivo' },
                  { key: 'banco', label: 'Banco' },
                  { key: 'empresa', label: 'Empresa' },
                  { key: 'palavraChave', label: 'Palavra-chave' },
                  {
                    key: 'recebidos',
                    label: 'Recebidos no mês',
                    numeric: true,
                  },
                  { key: 'acoes', label: 'Ações' },
                ]}
                rows={arquivos.map((arquivo) => {
                  const recebidosFiltrados = filtrarTransacoes(
                    arquivo.recebimentos,
                  ).reduce((soma, item) => soma + item.valor, 0)
                  return {
                    nome: arquivo.nome,
                    banco: arquivo.banco,
                    empresa: arquivo.empresa,
                    palavraChave: palavraChaveArquivo(arquivo),
                    recebidos: money(recebidosFiltrados),
                    acoes: (
                      <Button
                        variant="secondary"
                        onClick={() => removerArquivo(arquivo.id)}
                        aria-label={`Remover ${arquivo.nome}`}
                      >
                        Remover
                      </Button>
                    ),
                  }
                })}
              />
            ) : (
              <EmptyState
                title="Seu primeiro extrato começa aqui"
                description="Arraste arquivos CSV ou PDF para a área de envio ou selecione os extratos do seu dispositivo."
                action={acaoImportar}
              />
            )}
          </Card>
        </>
      )}
    </div>
  )
}
