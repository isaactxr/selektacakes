'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import InsumoForm from '@/components/InsumoForm'
import { Badge, Button, ButtonLink, Card, Dialog, EmptyState, PageHeader, Skeleton, StatCard, Toast, useConfirmation } from '@/components/design-system/components'
import { formatDate, formatPhone } from '@/lib/formatters'
import MovimentacaoEstoqueForm from '@/components/MovimentacaoEstoqueForm'
import type { Insumo, MovimentoEstoque } from '@/types'

const PRAZO_VENCIMENTO_DIAS = 30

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

export default function EstoqueDetalhePage() {
  const { confirm, dialog: confirmationDialog } = useConfirmation()
  const { id } = useParams<{ id: string }>()
  const [editando, setEditando] = useState(false)
  const [insumo, setInsumo] = useState<Insumo | null>(null)
  const [movimentos, setMovimentos] = useState<MovimentoEstoque[]>([])
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [feedback, setFeedback] = useState<{ tipo: 'ok' | 'erro'; msg: string } | null>(null)

  const mostrarFeedback = (tipo: 'ok' | 'erro', msg: string) => {
    setFeedback({ tipo, msg })
    setTimeout(() => setFeedback(null), 3000)
  }

  const carregar = useCallback(async () => {
    try {
      const [resInsumo, resMovimentos] = await Promise.all([
        fetch(`/api/insumos/${id}`),
        fetch(`/api/insumos/${id}/movimentacoes`),
      ])

      if (!resInsumo.ok) {
        setNotFound(true)
        return
      }

      const dataInsumo = await resInsumo.json()
      const dataMovimentos = await resMovimentos.json()
      setInsumo(dataInsumo)
      setMovimentos(dataMovimentos ?? [])
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    carregar()
  }, [carregar])

  async function handleSalvarEdicao(dados: Omit<Insumo, 'id' | 'criadoEm' | 'atualizadoEm' | 'inativadoEm'>) {
    const res = await fetch(`/api/insumos/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dados),
    })

    if (!res.ok) throw new Error('Falha ao atualizar')

    mostrarFeedback('ok', 'Insumo atualizado!')
    await carregar()
  }

  async function handleRegistrarMovimentacao(dados: { tipo: 'entrada' | 'saida'; quantidade: number; motivo: string; observacao?: string; dataHora: string; usuarioResponsavel: string }) {
    const res = await fetch(`/api/insumos/${id}/movimentacoes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dados),
    })

    if (!res.ok) throw new Error('Falha ao registrar movimentação')

    mostrarFeedback('ok', 'Movimentação registrada!')
    await carregar()
  }

  async function handleInativar() {
    if (!(await confirm('Inativar este insumo?'))) return

    const res = await fetch(`/api/insumos/${id}`, { method: 'DELETE' })
    if (!res.ok) {
      mostrarFeedback('erro', 'Erro ao inativar insumo.')
      return
    }

    mostrarFeedback('ok', 'Insumo inativado.')
    await carregar()
  }

  if (loading) return <div className="sc-stack"><Skeleton label="Carregando insumo" /></div>
  if (notFound || !insumo) return <EmptyState title="Insumo não encontrado" description="Volte ao estoque para localizar outro insumo." action={<ButtonLink href="/admin/estoque" variant="secondary">Voltar ao estoque</ButtonLink>} />

  const diasVencimento = diasParaVencer(insumo.dataValidade)
  const estoqueBaixo = insumo.quantidadeAtual < insumo.estoqueMinimo
  const vencido = diasVencimento !== null && diasVencimento < 0
  const vencendo = diasVencimento !== null && diasVencimento <= PRAZO_VENCIMENTO_DIAS

  return (
    <div className="sc-stack">
      {confirmationDialog}
      <PageHeader title={insumo.nome} subtitle={insumo.categoria} eyebrow="Estoque" actions={<>
        <ButtonLink href="/admin/estoque" variant="secondary">Voltar ao estoque</ButtonLink>
        <Button variant="secondary" onClick={() => setEditando(true)}>Editar insumo</Button>
        <Button variant="danger" onClick={handleInativar}>Inativar</Button>
      </>} />
      {feedback && <Toast tone={feedback.tipo === 'ok' ? 'success' : 'danger'} onClose={() => setFeedback(null)}>{feedback.msg}</Toast>}
      <div className="sc-kpi-grid">
        <StatCard label="Em estoque" value={`${formatarQuantidade(insumo.quantidadeAtual)} ${insumo.unidadeMedida}`} tone={estoqueBaixo ? 'warning' : 'neutral'} />
        <StatCard label="Estoque mínimo" value={`${formatarQuantidade(insumo.estoqueMinimo)} ${insumo.unidadeMedida}`} />
        <StatCard label="Validade" value={insumo.dataValidade ? formatDate(insumo.dataValidade) : 'Sem data'} tone={vencido ? 'danger' : vencendo ? 'warning' : 'neutral'} />
        <StatCard label="Status" value={insumo.status === 'ativo' ? 'Ativo' : 'Inativo'} tone={insumo.status === 'ativo' ? 'success' : 'neutral'} />
      </div>
      <Card className="sc-stack">
        <div className="sc-row sc-between">
          <div><h2 className="sc-section-title">Informações gerais</h2><p className="sc-description">Dados cadastrais e de controle</p></div>
          <div className="sc-row">
            {estoqueBaixo && <Badge tone="warning">Estoque baixo</Badge>}
            {vencendo && <Badge tone={vencido ? 'danger' : 'warning'}>{vencido ? 'Vencido' : 'Próximo do vencimento'}</Badge>}
          </div>
        </div>
        <div className="sc-detail-grid">
          {[
            ['Código de barras', insumo.codigoBarras], ['Marca', insumo.marca], ['Categoria', insumo.categoria],
            ['Unidade', insumo.unidadeMedida], ['Local', insumo.localArmazenamento], ['Lote', insumo.lote],
            ['Fornecedor', insumo.fornecedor], ['Contato', insumo.fornecedorPrincipal], ['Telefone', formatPhone(insumo.telefoneFornecedor)],
            ['E-mail', insumo.emailFornecedor], ['Descrição', insumo.descricao],
          ].map(([label, value]) => <div key={label}><p className="sc-caption">{label}</p><p style={{overflowWrap:'anywhere'}}>{value || '—'}</p></div>)}
        </div>
      </Card>
      <Dialog title="Editar insumo" open={editando} onClose={() => setEditando(false)} wide footer={null}>
        <InsumoForm insumo={insumo} onSalvar={handleSalvarEdicao} onCancelar={() => setEditando(false)} textoBotao="Salvar alterações" />
      </Dialog>
      <Card className="sc-stack" id="registrar-movimentacao">
        <div><h2 className="sc-section-title">Registrar movimentação</h2><p className="sc-description">Entrada e saída atualizam o estoque automaticamente e ficam no histórico.</p></div>
        <MovimentacaoEstoqueForm onSalvar={handleRegistrarMovimentacao} textoBotao="Registrar movimentação" />
      </Card>
      <section className="sc-stack" aria-labelledby="historico-movimentacoes">
        <h2 className="sc-section-title" id="historico-movimentacoes">Histórico de movimentações</h2>
        {movimentos.length === 0 ? <EmptyState title="Nenhuma movimentação registrada" description="Registre uma entrada ou saída para acompanhar o histórico deste insumo." action={<a href="#registrar-movimentacao" className="sc-button sc-button--secondary">Registrar movimentação</a>} /> : movimentos.map((movimento) => (
          <Card key={movimento.id} className="sc-stack">
            <div className="sc-row sc-between">
              <div className="sc-row">
                <Badge tone={movimento.tipo === 'entrada' ? 'success' : 'danger'}>{movimento.tipo === 'entrada' ? 'Entrada' : 'Saída'}</Badge>
                <Badge>{movimento.origem === 'leitura_codigo_barras' ? 'Leitura de código de barras' : 'Movimentação manual'}</Badge>
              </div>
              <p className="sc-caption">{formatDate(new Date(movimento.dataHora).toLocaleDateString('pt-BR'))} às {new Date(movimento.dataHora).toLocaleTimeString('pt-BR', {hour:'2-digit',minute:'2-digit'})}</p>
            </div>
            <div><strong>{movimento.quantidade} {insumo.unidadeMedida}</strong><p>{movimento.motivo}</p>{movimento.observacao && <p className="sc-caption">{movimento.observacao}</p>}</div>
            <div className="sc-row sc-between"><p className="sc-caption">{movimento.usuarioResponsavel}</p><p className="sc-caption">{formatarQuantidade(movimento.quantidadeAnterior)} → {formatarQuantidade(movimento.quantidadePosterior)}</p></div>
          </Card>
        ))}
      </section>
    </div>
  )
}
