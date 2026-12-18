'use client'

import { useState } from 'react'
import { Button, Field, Toast } from '@/components/design-system/components'
import { CATEGORIAS_INSUMO, UNIDADES_MEDIDA } from '@/types'
import type { Insumo } from '@/types'

interface Props {
  insumo?: Insumo
  valoresIniciais?: Partial<
    Omit<Insumo, 'id' | 'criadoEm' | 'atualizadoEm' | 'inativadoEm'>
  >
  onSalvar: (
    dados: Omit<Insumo, 'id' | 'criadoEm' | 'atualizadoEm' | 'inativadoEm'>,
  ) => Promise<void> | void
  onCancelar?: () => void
  textoBotao?: string
}

function numeroParaTexto(valor?: number): string {
  return valor !== undefined && valor !== null ? String(valor) : ''
}

export default function InsumoForm({
  insumo,
  valoresIniciais,
  onSalvar,
  onCancelar,
  textoBotao,
}: Props) {
  const base = insumo ?? valoresIniciais
  const [nome, setNome] = useState(base?.nome ?? '')
  const [codigoBarras, setCodigoBarras] = useState(base?.codigoBarras ?? '')
  const [descricao, setDescricao] = useState(base?.descricao ?? '')
  const [categoria, setCategoria] = useState<Insumo['categoria']>(
    base?.categoria ?? 'Outros',
  )
  const [marca, setMarca] = useState(base?.marca ?? '')
  const [status, setStatus] = useState<Insumo['status']>(
    base?.status ?? 'ativo',
  )
  const [unidadeMedida, setUnidadeMedida] = useState<Insumo['unidadeMedida']>(
    base?.unidadeMedida ?? 'unidade',
  )
  const [quantidadeAtual, setQuantidadeAtual] = useState(
    numeroParaTexto(base?.quantidadeAtual ?? 0),
  )
  const [estoqueMinimo, setEstoqueMinimo] = useState(
    numeroParaTexto(base?.estoqueMinimo ?? 0),
  )
  const [localArmazenamento, setLocalArmazenamento] = useState(
    base?.localArmazenamento ?? '',
  )
  const [lote, setLote] = useState(base?.lote ?? '')
  const [dataValidade, setDataValidade] = useState(base?.dataValidade ?? '')
  const [custoUnitario, setCustoUnitario] = useState(
    numeroParaTexto(base?.custoUnitario),
  )
  const [fornecedor, setFornecedor] = useState(base?.fornecedor ?? '')
  const [fornecedorPrincipal, setFornecedorPrincipal] = useState(
    base?.fornecedorPrincipal ?? '',
  )
  const [telefoneFornecedor, setTelefoneFornecedor] = useState(
    base?.telefoneFornecedor ?? '',
  )
  const [emailFornecedor, setEmailFornecedor] = useState(
    base?.emailFornecedor ?? '',
  )
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setErro('')

    if (!nome.trim()) {
      setErro('O nome do insumo é obrigatório.')
      return
    }

    const quantidade = Number(quantidadeAtual)
    const minimo = Number(estoqueMinimo)
    const custo = custoUnitario.trim() ? Number(custoUnitario) : undefined

    if (!Number.isFinite(quantidade) || quantidade < 0) {
      setErro('Quantidade atual inválida.')
      return
    }

    if (!Number.isFinite(minimo) || minimo < 0) {
      setErro('Estoque mínimo inválido.')
      return
    }

    if (custo !== undefined && (!Number.isFinite(custo) || custo < 0)) {
      setErro('Custo unitário inválido.')
      return
    }

    setLoading(true)
    try {
      await onSalvar({
        nome: nome.trim(),
        codigoBarras: codigoBarras.trim() || undefined,
        descricao: descricao.trim() || undefined,
        categoria,
        marca: marca.trim() || undefined,
        status,
        unidadeMedida,
        quantidadeAtual: quantidade,
        estoqueMinimo: minimo,
        localArmazenamento: localArmazenamento.trim() || undefined,
        lote: lote.trim() || undefined,
        dataValidade: dataValidade || undefined,
        custoUnitario: custo,
        fornecedor: fornecedor.trim() || undefined,
        fornecedorPrincipal: fornecedorPrincipal.trim() || undefined,
        telefoneFornecedor: telefoneFornecedor.trim() || undefined,
        emailFornecedor: emailFornecedor.trim() || undefined,
      })

      if (!insumo) {
        setNome('')
        setCodigoBarras('')
        setDescricao('')
        setCategoria('Outros')
        setMarca('')
        setStatus('ativo')
        setUnidadeMedida('unidade')
        setQuantidadeAtual('0')
        setEstoqueMinimo('0')
        setLocalArmazenamento('')
        setLote('')
        setDataValidade('')
        setCustoUnitario('')
        setFornecedor('')
        setFornecedorPrincipal('')
        setTelefoneFornecedor('')
        setEmailFornecedor('')
      }
    } catch {
      setErro('Erro ao salvar insumo.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="sc-stack">
      <div className="sc-filter-grid">
        <Field
          label="Nome do insumo *"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          placeholder="Ex: Chocolate meio amargo"
        />
        <Field
          label="Código de barras"
          value={codigoBarras}
          onChange={(e) => setCodigoBarras(e.target.value)}
          placeholder="EAN/UPC"
          inputMode="numeric"
        />
        <Field
          label="Marca"
          value={marca}
          onChange={(e) => setMarca(e.target.value)}
          placeholder="Ex: Sicao"
        />
        <Field
          as="select"
          label="Categoria"
          value={categoria}
          onChange={(e) => setCategoria(e.target.value as Insumo['categoria'])}
        >
          {CATEGORIAS_INSUMO.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </Field>
        <Field
          as="select"
          label="Unidade de medida"
          value={unidadeMedida}
          onChange={(e) =>
            setUnidadeMedida(e.target.value as Insumo['unidadeMedida'])
          }
        >
          {UNIDADES_MEDIDA.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </Field>
        <Field
          as="select"
          label="Status"
          value={status}
          onChange={(e) => setStatus(e.target.value as Insumo['status'])}
        >
          <option value="ativo">Ativo</option>
          <option value="inativo">Inativo</option>
        </Field>
        <Field
          label={`Quantidade atual ${insumo ? '(gerenciada por movimentações)' : '*'}`}
          type="number"
          step="0.001"
          min="0"
          value={quantidadeAtual}
          onChange={(e) => setQuantidadeAtual(e.target.value)}
          disabled={Boolean(insumo)}
          placeholder="0"
        />
        <Field
          label="Estoque mínimo *"
          type="number"
          step="0.001"
          min="0"
          value={estoqueMinimo}
          onChange={(e) => setEstoqueMinimo(e.target.value)}
          placeholder="0"
        />
        <Field
          label="Lote"
          value={lote}
          onChange={(e) => setLote(e.target.value)}
          placeholder="Ex: L2309"
        />
        <Field
          label="Validade"
          type="date"
          value={dataValidade}
          onChange={(e) => setDataValidade(e.target.value)}
        />
        <Field
          label="Custo unitário"
          type="number"
          step="0.01"
          min="0"
          value={custoUnitario}
          onChange={(e) => setCustoUnitario(e.target.value)}
          placeholder="0,00"
        />
        <Field
          label="Local de armazenamento"
          value={localArmazenamento}
          onChange={(e) => setLocalArmazenamento(e.target.value)}
          placeholder="Ex: Prateleira A2"
        />
        <Field
          label="Fornecedor"
          value={fornecedor}
          onChange={(e) => setFornecedor(e.target.value)}
          placeholder="Nome do fornecedor"
        />
        <Field
          label="Contato"
          value={fornecedorPrincipal}
          onChange={(e) => setFornecedorPrincipal(e.target.value)}
          placeholder="Contato principal"
        />
        <Field
          label="Telefone"
          value={telefoneFornecedor}
          onChange={(e) => setTelefoneFornecedor(e.target.value)}
          placeholder="(11) 99999-9999"
        />
        <Field
          label="E-mail"
          type="email"
          value={emailFornecedor}
          onChange={(e) => setEmailFornecedor(e.target.value)}
          placeholder="fornecedor@exemplo.com"
        />
      </div>
      <Field
        as="textarea"
        label="Descrição"
        rows={3}
        value={descricao}
        onChange={(e) => setDescricao(e.target.value)}
        placeholder="Detalhes adicionais do insumo"
      />
      {erro && (
        <Toast tone="danger" onClose={() => setErro('')}>
          {erro}
        </Toast>
      )}
      <div className="sc-actions">
        {onCancelar && (
          <Button type="button" variant="secondary" onClick={onCancelar}>
            Cancelar
          </Button>
        )}
        <Button type="submit" loading={loading}>
          {loading
            ? 'Salvando...'
            : (textoBotao ??
              (insumo ? 'Salvar alterações' : 'Cadastrar insumo'))}
        </Button>
      </div>
    </form>
  )
}
