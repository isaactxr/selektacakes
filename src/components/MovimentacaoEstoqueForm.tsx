'use client'

import { useState } from 'react'
import { Button, DateField, Field, TimeField, Toast } from '@/components/design-system/components'
import { TIPOS_MOVIMENTO_ESTOQUE } from '@/types'
import type { MovimentoEstoque } from '@/types'

interface Props {
  onSalvar: (dados: Omit<MovimentoEstoque, 'id' | 'insumoId' | 'quantidadeAnterior' | 'quantidadePosterior'> & {
    dataHora: string
  }) => Promise<void> | void
  textoBotao?: string
  origemPadrao?: MovimentoEstoque['origem']
}

function agoraLocal(): string {
  const data = new Date()
  const ano = data.getFullYear()
  const mes = String(data.getMonth() + 1).padStart(2, '0')
  const dia = String(data.getDate()).padStart(2, '0')
  const hora = String(data.getHours()).padStart(2, '0')
  const minuto = String(data.getMinutes()).padStart(2, '0')
  return `${ano}-${mes}-${dia}T${hora}:${minuto}`
}

export default function MovimentacaoEstoqueForm({ onSalvar, textoBotao, origemPadrao = 'manual' }: Props) {
  const [tipo, setTipo] = useState<MovimentoEstoque['tipo']>('entrada')
  const [quantidade, setQuantidade] = useState('')
  const [motivo, setMotivo] = useState('')
  const [observacao, setObservacao] = useState('')
  const [dataHora, setDataHora] = useState(agoraLocal())
  const [usuarioResponsavel, setUsuarioResponsavel] = useState('')
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setErro('')

    const qtd = Number(quantidade)
    if (!Number.isFinite(qtd) || qtd <= 0) {
      setErro('Informe uma quantidade válida.')
      return
    }

    if (!motivo.trim() || !usuarioResponsavel.trim()) {
      setErro('Preencha o motivo e o usuário responsável.')
      return
    }

    setLoading(true)
    try {
      await onSalvar({
        tipo,
        quantidade: qtd,
        motivo: motivo.trim(),
        origem: origemPadrao,
        observacao: observacao.trim() || undefined,
        dataHora: new Date(dataHora).toISOString(),
        usuarioResponsavel: usuarioResponsavel.trim(),
      })

      setTipo('entrada')
      setQuantidade('')
      setMotivo('')
      setObservacao('')
      setDataHora(agoraLocal())
      setUsuarioResponsavel('')
    } catch {
      setErro('Erro ao registrar movimentação.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="sc-stack">
      <div className="sc-filter-grid">
        <Field as="select" label="Tipo" value={tipo} onChange={(e) => setTipo(e.target.value as MovimentoEstoque['tipo'])}>
          {TIPOS_MOVIMENTO_ESTOQUE.map((item) => <option key={item} value={item}>{item === 'entrada' ? 'Entrada' : 'Saída'}</option>)}
        </Field>
        <Field label="Quantidade" type="number" step="0.001" min="0" value={quantidade} onChange={(e) => setQuantidade(e.target.value)} placeholder="0" />
        <DateField label="Data" value={dataHora.split('T')[0]} onChange={(e) => setDataHora(`${e.target.value}T${dataHora.split('T')[1] || '00:00'}`)} />
        <TimeField label="Horário" value={dataHora.split('T')[1] || ''} onChange={(e) => setDataHora(`${dataHora.split('T')[0]}T${e.target.value}`)} />
        <Field label="Usuário responsável" value={usuarioResponsavel} onChange={(e) => setUsuarioResponsavel(e.target.value)} placeholder="Nome do responsável" />
      </div>
      <Field label="Motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ex: Compra do fornecedor / consumo produção" />
      <Field as="textarea" label="Observação" rows={3} value={observacao} onChange={(e) => setObservacao(e.target.value)} placeholder="Detalhes adicionais" />
      {erro && <Toast tone="danger" onClose={() => setErro('')}>{erro}</Toast>}
      <div className="sc-actions"><Button type="submit" loading={loading}>{loading ? 'Registrando...' : textoBotao ?? 'Registrar movimentação'}</Button></div>
    </form>
  )
}
