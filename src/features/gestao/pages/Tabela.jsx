'use client'
import { useEffect, useId, useRef, useState } from 'react'
import { api } from '../api.js'
import { useEmpresa } from '../EmpresaContext'
import {
  Badge, Button, Callout, Card, CurrencyField, DataTable, Dialog,
  EmptyState, Field, PageHeader, Skeleton, useConfirmation,
} from '@/components/design-system/components'
import { pluralize } from '@/lib/formatters'

const vazio = { nome: '', categoria: '', preco_referencia: '' }
const campos = ['nome', 'categoria', 'preco_referencia']
const money = (value) => Number(value || 0).toLocaleString('pt-BR', {
  style: 'currency', currency: 'BRL',
})

export default function Tabela() {
  const { empresaId } = useEmpresa()
  return <CatalogoProdutos key={empresaId} />
}

function CatalogoProdutos() {
  const [produtos, setProdutos] = useState([])
  const [novoProduto, setNovoProduto] = useState(vazio)
  const [edicao, setEdicao] = useState(null)
  const [criando, setCriando] = useState(false)
  const [busca, setBusca] = useState('')
  const [categoria, setCategoria] = useState('')
  const [status, setStatus] = useState('todos')
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const categoriasId = useId()
  const ativo = useRef(true)
  const leitura = useRef(0)
  const { confirm, dialog } = useConfirmation()

  async function carregar() {
    const pedido = ++leitura.current
    setCarregando(true)
    try {
      const lista = await api.get('/produtos')
      if (ativo.current && pedido === leitura.current) setProdutos(lista)
    } catch (err) {
      if (ativo.current && pedido === leitura.current) setErro(err.message)
    } finally {
      if (ativo.current && pedido === leitura.current) setCarregando(false)
    }
  }

  useEffect(() => {
    ativo.current = true
    carregar()
    return () => { ativo.current = false; leitura.current += 1 }
  }, [])

  async function salvarProduto(event) {
    event.preventDefault()
    if (salvando || !event.currentTarget.checkValidity()) return
    setErro('')
    setSalvando(true)
    try {
      await api.post('/produtos', {
        ...novoProduto,
        preco_referencia: Number(novoProduto.preco_referencia),
      })
      if (!ativo.current) return
      setNovoProduto(vazio)
      setCriando(false)
      await carregar()
    } catch (err) {
      if (ativo.current) setErro(err.message)
    } finally {
      if (ativo.current) setSalvando(false)
    }
  }

  async function salvarEdicao(event) {
    event.preventDefault()
    if (salvando || !event.currentTarget.checkValidity()) return
    setErro('')
    setSalvando(true)
    try {
      for (const campo of campos) {
        if (!ativo.current) return
        const valor = edicao.valores[campo]
        const mudou = campo === 'preco_referencia'
          ? Number(valor) !== Number(edicao.original[campo])
          : valor !== edicao.original[campo]
        if (!mudou) continue
        await api.put(`/produtos/${edicao.original.id}`, {
          [campo]: campo === 'preco_referencia' ? Number(valor) : valor,
        })
        if (!ativo.current) return
        // A retry after a partial failure sends only the remaining fields.
        setEdicao((atual) => atual && ({ ...atual, original: { ...atual.original, [campo]: valor } }))
        setProdutos((lista) => lista.map((produto) => produto.id === edicao.original.id
          ? { ...produto, [campo]: campo === 'preco_referencia' ? Number(valor) : valor }
          : produto))
      }
      if (!ativo.current) return
      setEdicao(null)
      await carregar()
    } catch (err) {
      if (ativo.current) setErro(err.message)
    } finally {
      if (ativo.current) setSalvando(false)
    }
  }

  async function alterarStatus(produto) {
    if (salvando) return
    if (produto.ativo && !await confirm(`Inativar o produto “${produto.nome}”? Ele continuará no histórico.`)) return
    if (!ativo.current) return
    setErro('')
    setSalvando(true)
    try {
      await api.put(`/produtos/${produto.id}`, { ativo: produto.ativo ? 0 : 1 })
      if (ativo.current) await carregar()
    } catch (err) {
      if (ativo.current) setErro(err.message)
    } finally {
      if (ativo.current) setSalvando(false)
    }
  }

  function abrirCriacao() { setErro(''); setNovoProduto({ ...vazio }); setCriando(true) }
  function fecharFormulario() { if (!salvando) { setCriando(false); setEdicao(null) } }
  function limparFiltros() { setBusca(''); setCategoria(''); setStatus('todos') }
  const categorias = [...new Set(produtos.map((produto) => produto.categoria).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), 'pt-BR'))
  const termo = busca.trim().toLocaleLowerCase('pt-BR')
  const filtrados = produtos.filter((produto) =>
    (!termo || `${produto.nome} ${produto.categoria}`.toLocaleLowerCase('pt-BR').includes(termo)) &&
    (!categoria || produto.categoria === categoria) &&
    (status === 'todos' || Boolean(produto.ativo) === (status === 'ativos')),
  )

  function camposProduto(valores, onChange) {
    return <>
      <Field label="Produto" placeholder="Ex.: Bolo de chocolate" required disabled={salvando} value={valores.nome} onChange={(e) => onChange({ ...valores, nome: e.target.value })} />
      <Field label="Categoria" list={categoriasId} placeholder="Ex.: Bolos" required disabled={salvando} value={valores.categoria} onChange={(e) => onChange({ ...valores, categoria: e.target.value })} />
      <datalist id={categoriasId}>{categorias.map((nome) => <option key={nome} value={nome} />)}</datalist>
      <CurrencyField label="Preço de referência" min="0" required disabled={salvando} className="sc-numeric" value={valores.preco_referencia} onChange={(e) => onChange({ ...valores, preco_referencia: e.target.value })} />
    </>
  }

  return <div className="sc-stack">
    <PageHeader title="Produtos e preços" subtitle="Gerencie o catálogo e os preços de referência dos produtos." actions={<Button disabled={salvando} onClick={abrirCriacao}>Adicionar produto</Button>} />
    {erro && !criando && !edicao && <div role="alert"><Callout tone="danger">{erro}</Callout></div>}
    <Card className="sc-stack sc-product-list">
      {!carregando && produtos.length > 0 && <div className="sc-compact-filters">
        <Field label="Buscar produto" type="search" placeholder="Nome ou categoria" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <Field label="Categoria" as="select" value={categoria} onChange={(e) => setCategoria(e.target.value)}>
          <option value="">Todas as categorias</option>
          {categorias.map((nome) => <option key={nome} value={nome}>{nome}</option>)}
        </Field>
        <Field label="Status" as="select" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="todos">Todos os status</option><option value="ativos">Ativos</option><option value="inativos">Inativos</option>
        </Field>
      </div>}
      {carregando ? <Skeleton label="Carregando produtos" /> : filtrados.length ? <>
        <p className="sc-caption">{filtrados.length} de {pluralize(produtos.length, 'produto')}</p>
        <DataTable caption="Produtos e preços de referência" columns={[
          { key: 'nome', label: 'Produto' }, { key: 'categoria', label: 'Categoria' },
          { key: 'preco', label: 'Preço de referência', numeric: true },
          { key: 'acoes', label: 'Ações' },
        ]} mobileSummary={{ titleKey: 'nome', subtitleKey: 'categoria', valueKey: 'preco', actionsKey: 'acoes' }} rows={filtrados.map((produto) => ({
          nome: <div className="sc-product-name"><strong>{produto.nome}</strong><Badge tone={produto.ativo ? 'success' : 'neutral'}>{produto.ativo ? 'Ativo' : 'Inativo'}</Badge></div>,
          categoria: produto.categoria,
          preco: money(produto.preco_referencia),
          acoes: <div className="sc-actions">
            <Button variant="secondary" disabled={salvando} aria-label={`Editar ${produto.nome}`} onClick={() => { setErro(''); setEdicao({ original: { ...produto }, valores: { nome: produto.nome, categoria: produto.categoria, preco_referencia: String(produto.preco_referencia) } }) }}>Editar</Button>
            <Button variant={produto.ativo ? 'danger' : 'secondary'} disabled={salvando} aria-label={`${produto.ativo ? 'Inativar' : 'Ativar'} ${produto.nome}`} onClick={() => alterarStatus(produto)}>{produto.ativo ? 'Inativar' : 'Ativar'}</Button>
          </div>,
        }))} />
      </> : <EmptyState title={produtos.length ? 'Nenhum produto encontrado' : erro ? 'Não foi possível carregar os produtos' : 'Nenhum produto cadastrado'} description={produtos.length ? 'Ajuste a busca ou os filtros para encontrar um produto.' : erro ? 'Tente carregar o catálogo novamente.' : 'Adicione o primeiro produto para começar seu catálogo.'} action={produtos.length
        ? <Button variant="secondary" onClick={limparFiltros}>Limpar filtros</Button>
        : erro ? <Button variant="secondary" onClick={() => { setErro(''); carregar() }}>Tentar novamente</Button>
          : <Button onClick={abrirCriacao}>Adicionar primeiro produto</Button>} />}
    </Card>
    {(criando || edicao) && <Dialog title={criando ? 'Novo produto' : 'Editar produto'} open preventClose={salvando} onClose={fecharFormulario} footer={null}>
      <p className="sc-description">{criando ? 'Informe os dados de referência do produto.' : 'Atualize os dados de referência do produto.'}</p>
      {erro && <div role="alert"><Callout tone="danger">{erro}</Callout></div>}
      <form className="sc-form-grid" onSubmit={criando ? salvarProduto : salvarEdicao}>
        {camposProduto(criando ? novoProduto : edicao.valores, criando ? setNovoProduto : (valores) => setEdicao((atual) => ({ ...atual, valores })))}
        <div className="sc-actions"><Button variant="secondary" disabled={salvando} onClick={fecharFormulario}>Cancelar</Button><Button type="submit" loading={salvando}>Salvar produto</Button></div>
      </form>
    </Dialog>}
    {dialog}
  </div>
}
