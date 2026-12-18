'use client'

import { formatDate } from '@/lib/formatters'

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Badge,
  Meter,
  Button,
  ButtonLink,
  Card,
  Checkbox,
  Dialog,
  EmptyState,
  Field,
  PageHeader,
  Skeleton,
  StatCard,
  Toast,
  useConfirmation,
} from '@/components/design-system/components'
import InsumoForm from '@/components/InsumoForm'
import type { Insumo } from '@/types'

const PRAZO_VENCIMENTO_DIAS = 30

type PropsInsumoForm = Partial<
  Omit<Insumo, 'id' | 'criadoEm' | 'atualizadoEm' | 'inativadoEm'>
>

function diasParaVencer(dataValidade?: string): number | null {
  if (!dataValidade) return null
  const validade = new Date(`${dataValidade}T00:00:00`)
  if (Number.isNaN(validade.getTime())) return null
  const diff = validade.getTime() - new Date().setHours(0, 0, 0, 0)
  return Math.ceil(diff / 86400000)
}

function formatarQuantidade(valor: number): string {
  if (Number.isInteger(valor)) return String(valor)
  return valor.toFixed(3).replace(/0+$/, '').replace(/\.$/, '')
}

export default function EstoquePage() {
  const { confirm, dialog: confirmationDialog } = useConfirmation()
  const [insumos, setInsumos] = useState<Insumo[]>([])
  const [loading, setLoading] = useState(true)
  const [mostrarForm, setMostrarForm] = useState(false)
  const [busca, setBusca] = useState('')
  const [categoria, setCategoria] = useState('todas')
  const [fornecedor, setFornecedor] = useState('todos')
  const [status, setStatus] = useState('todos')
  const [somenteBaixo, setSomenteBaixo] = useState(false)
  const [somenteVencimento, setSomenteVencimento] = useState(false)
  const [valoresIniciaisForm, setValoresIniciaisForm] = useState<
    PropsInsumoForm | undefined
  >(undefined)
  const [feedback, setFeedback] = useState<{
    tipo: 'ok' | 'erro'
    msg: string
  } | null>(null)

  const mostrarFeedback = useCallback((tipo: 'ok' | 'erro', msg: string) => {
    setFeedback({ tipo, msg })
    setTimeout(() => setFeedback(null), 3000)
  }, [])

  const carregarInsumos = useCallback(async () => {
    try {
      const res = await fetch('/api/insumos')
      const data = await res.json()
      setInsumos(data)
    } catch {
      mostrarFeedback('erro', 'Erro ao carregar insumos.')
    } finally {
      setLoading(false)
    }
  }, [mostrarFeedback])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const buscaInicial = params.get('busca') ?? params.get('codigoBarras') ?? ''
    const codigoBarrasInicial = params.get('codigoBarras') ?? ''
    if (buscaInicial) setBusca(buscaInicial)
    if (codigoBarrasInicial) {
      setValoresIniciaisForm({ codigoBarras: codigoBarrasInicial })
    }
    if (params.get('novo') === '1') setMostrarForm(true)
    carregarInsumos()
  }, [carregarInsumos])

  async function handleCriarInsumo(
    dados: Omit<Insumo, 'id' | 'criadoEm' | 'atualizadoEm' | 'inativadoEm'>,
  ) {
    const res = await fetch('/api/insumos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dados),
    })

    if (!res.ok) throw new Error('Falha ao criar insumo')

    mostrarFeedback('ok', 'Insumo cadastrado!')
    setMostrarForm(false)
    setValoresIniciaisForm(undefined)
    carregarInsumos()
  }

  async function handleInativar(id: string) {
    if (!(await confirm('Inativar este insumo? Ele continuará no histórico.')))
      return

    const res = await fetch(`/api/insumos/${id}`, { method: 'DELETE' })
    if (!res.ok) {
      mostrarFeedback('erro', 'Erro ao inativar insumo.')
      return
    }

    mostrarFeedback('ok', 'Insumo inativado.')
    carregarInsumos()
  }

  const contatos = useMemo(
    () =>
      Array.from(
        new Set(
          insumos
            .map((item) => item.fornecedorPrincipal || item.fornecedor)
            .filter(Boolean) as string[],
        ),
      ).sort(),
    [insumos],
  )

  const filtrados = useMemo(() => {
    return insumos.filter((insumo) => {
      const texto =
        `${insumo.nome} ${insumo.codigoInterno ?? ''} ${insumo.codigoBarras ?? ''} ${insumo.descricao ?? ''} ${insumo.marca ?? ''}`.toLowerCase()
      const termo = busca.trim().toLowerCase()
      const vencimento = diasParaVencer(insumo.dataValidade)
      const estoqueBaixo = insumo.quantidadeAtual < insumo.estoqueMinimo
      const vencendo =
        vencimento !== null && vencimento <= PRAZO_VENCIMENTO_DIAS

      if (termo && !texto.includes(termo)) return false
      if (categoria !== 'todas' && insumo.categoria !== categoria) return false
      if (
        fornecedor !== 'todos' &&
        (insumo.fornecedorPrincipal || insumo.fornecedor) !== fornecedor
      )
        return false
      if (status !== 'todos' && insumo.status !== status) return false
      if (somenteBaixo && !estoqueBaixo) return false
      if (somenteVencimento && !vencendo) return false
      return true
    })
  }, [
    insumos,
    busca,
    categoria,
    fornecedor,
    status,
    somenteBaixo,
    somenteVencimento,
  ])

  const totalInsumos = insumos.length
  const insumosBaixo = insumos.filter(
    (insumo) =>
      insumo.status === 'ativo' &&
      insumo.quantidadeAtual < insumo.estoqueMinimo,
  ).length
  const insumosVencimento = insumos.filter((insumo) => {
    const dias = diasParaVencer(insumo.dataValidade)
    return (
      insumo.status === 'ativo' &&
      dias !== null &&
      dias <= PRAZO_VENCIMENTO_DIAS
    )
  }).length
  const valorTotalEstoque = insumos.reduce(
    (total, insumo) =>
      total + insumo.quantidadeAtual * (insumo.custoUnitario ?? 0),
    0,
  )

  const temFiltros = Boolean(
    busca ||
    categoria !== 'todas' ||
    fornecedor !== 'todos' ||
    status !== 'todos' ||
    somenteBaixo ||
    somenteVencimento,
  )

  function limparFiltros() {
    setBusca('')
    setCategoria('todas')
    setFornecedor('todos')
    setStatus('todos')
    setSomenteBaixo(false)
    setSomenteVencimento(false)
  }

  return (
    <div className="sc-stack">
      <PageHeader
        title="Estoque"
        subtitle="Cadastro, estoque, validade e movimentações"
        actions={
          <>
            <Button onClick={() => setMostrarForm(true)}>+ Novo insumo</Button>
            <ButtonLink href="/admin/estoque/consumir" variant="secondary">
              Registrar uso de insumo
            </ButtonLink>
          </>
        }
      />
      {feedback && (
        <Toast
          tone={feedback.tipo === 'ok' ? 'success' : 'danger'}
          onClose={() => setFeedback(null)}
        >
          {feedback.msg}
        </Toast>
      )}
      <div className="sc-kpi-grid">
        <StatCard label="Total cadastrados" value={String(totalInsumos)} />
        <StatCard
          label="Estoque baixo"
          value={String(insumosBaixo)}
          tone="warning"
        />
        <StatCard
          label="Próximos do vencimento"
          value={String(insumosVencimento)}
          tone="warning"
        />
        <StatCard
          label="Valor total"
          value={`R$ ${valorTotalEstoque.toFixed(2)}`}
        />
      </div>
      <Dialog
        open={mostrarForm}
        onClose={() => setMostrarForm(false)}
        title="Novo insumo"
        wide
        footer={null}
      >
        <p className="sc-caption">
          O estoque mínimo define quando o item aparece como estoque baixo.
        </p>
        {mostrarForm && (
          <InsumoForm
            valoresIniciais={valoresIniciaisForm}
            onSalvar={handleCriarInsumo}
            onCancelar={() => setMostrarForm(false)}
            textoBotao="Cadastrar insumo"
          />
        )}
      </Dialog>
      <Card className="sc-stack">
        <h2 className="sc-section-title">Encontre seus insumos</h2>
        <div className="sc-filter-grid">
          <Field
            label="Busca"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar insumo"
          />
          <Field
            as="select"
            label="Categoria"
            value={categoria}
            onChange={(e) => setCategoria(e.target.value)}
          >
            <option value="todas">Todas</option>
            {[
              'Farinhas',
              'Açúcares',
              'Chocolates',
              'Laticínios',
              'Frutas',
              'Essências e Aromatizantes',
              'Corantes',
              'Recheios',
              'Coberturas',
              'Embalagens',
              'Decorativos',
              'Outros',
            ].map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </Field>
          <Field
            as="select"
            label="Contato"
            value={fornecedor}
            onChange={(e) => setFornecedor(e.target.value)}
          >
            <option value="todos">Todos</option>
            {contatos.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </Field>
          <Field
            as="select"
            label="Status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="todos">Todos</option>
            <option value="ativo">Ativo</option>
            <option value="inativo">Inativo</option>
          </Field>
        </div>
        <div className="sc-actions">
          <Checkbox
            label="Estoque baixo"
            checked={somenteBaixo}
            onChange={() => setSomenteBaixo((valor) => !valor)}
          />
          <Checkbox
            label="Próximos do vencimento"
            checked={somenteVencimento}
            onChange={() => setSomenteVencimento((valor) => !valor)}
          />
          {temFiltros && (
            <Button variant="ghost" onClick={limparFiltros}>
              Limpar filtros
            </Button>
          )}
        </div>
      </Card>
      {loading ? (
        <Skeleton label="Carregando insumos" />
      ) : filtrados.length === 0 ? (
        <Card>
          <EmptyState
            title={
              temFiltros ? 'Nenhum insumo por aqui' : 'Seu estoque começa aqui'
            }
            description={
              temFiltros
                ? 'Tente ajustar os filtros para encontrar o que procura.'
                : 'Cadastre seu primeiro insumo para acompanhar quantidades e validades.'
            }
            action={
              <div className="sc-actions">
                {temFiltros && (
                  <Button variant="secondary" onClick={limparFiltros}>
                    Limpar filtros
                  </Button>
                )}
                <Button onClick={() => setMostrarForm(true)}>
                  Cadastrar insumo
                </Button>
              </div>
            }
          />
        </Card>
      ) : (
        <div className="sc-grid">
          {filtrados.map((insumo) => {
            const vencimento = diasParaVencer(insumo.dataValidade)
            const estoqueBaixo = insumo.quantidadeAtual < insumo.estoqueMinimo
            const vencido = vencimento !== null && vencimento < 0
            const vencendo =
              vencimento !== null && vencimento <= PRAZO_VENCIMENTO_DIAS
            const percentualMinimo =
              insumo.estoqueMinimo > 0
                ? Math.min(
                    100,
                    Math.round(
                      (insumo.quantidadeAtual / insumo.estoqueMinimo) * 100,
                    ),
                  )
                : 100

            return (
              <Card key={insumo.id} className="sc-stack sc-item-card">
                <div className="sc-actions">
                  <h2
                    className="sc-section-title"
                    style={{ overflowWrap: 'anywhere' }}
                  >
                    {insumo.nome}
                  </h2>
                  <Badge
                    tone={insumo.status === 'ativo' ? 'success' : 'neutral'}
                  >
                    {insumo.status === 'ativo' ? 'Ativo' : 'Inativo'}
                  </Badge>
                  {estoqueBaixo && <Badge tone="warning">Estoque baixo</Badge>}
                  {vencendo && (
                    <Badge tone={vencido ? 'danger' : 'warning'}>
                      {vencido ? 'Vencido' : 'Vence em breve'}
                    </Badge>
                  )}
                </div>
                <div
                  className="sc-detail-grid"
                  style={{ overflowWrap: 'anywhere' }}
                >
                  <div>
                    <p className="sc-caption">Categoria</p>
                    <p>{insumo.categoria}</p>
                  </div>
                  <div>
                    <p className="sc-caption">Barras</p>
                    <p>{insumo.codigoBarras || '—'}</p>
                  </div>
                  <div>
                    <p className="sc-caption">Validade</p>
                    <p>
                      {insumo.dataValidade
                        ? formatDate(insumo.dataValidade)
                        : '—'}
                    </p>
                  </div>
                  <div>
                    <p className="sc-caption">Contato</p>
                    <p>
                      {insumo.fornecedorPrincipal || insumo.fornecedor || '—'}
                    </p>
                  </div>
                </div>
                {insumo.descricao && (
                  <p
                    className="sc-description"
                    style={{ overflowWrap: 'anywhere' }}
                  >
                    {insumo.descricao}
                  </p>
                )}
                <div className="sc-panel sc-stack sc-card-footer">
                  <div className="sc-row sc-between">
                    <div>
                      <p className="sc-caption">Atual</p>
                      <p>
                        <strong>
                          {formatarQuantidade(insumo.quantidadeAtual)}
                        </strong>{' '}
                        {insumo.unidadeMedida}
                      </p>
                    </div>
                    <div>
                      <p className="sc-caption">Mínimo</p>
                      <p>{formatarQuantidade(insumo.estoqueMinimo)}</p>
                    </div>
                  </div>
                  <Meter
                    label={`Estoque em relação ao mínimo de ${insumo.nome}`}
                    value={percentualMinimo}
                    tone={estoqueBaixo ? 'warning' : 'success'}
                  />
                  <div className="sc-actions">
                    <ButtonLink
                      href={`/admin/estoque/${insumo.id}`}
                      variant="secondary"
                    >
                      Ver detalhes / editar
                    </ButtonLink>
                    <Button
                      variant="danger"
                      onClick={() => handleInativar(insumo.id)}
                    >
                      Inativar
                    </Button>
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}
      {confirmationDialog}
    </div>
  )
}
