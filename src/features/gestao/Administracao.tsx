'use client'
import { useEffect, useState } from 'react'
import { api } from './api'
import { useEmpresa } from './EmpresaContext'
import type { Registro } from '@/types/domain'
import { Badge, Button, ButtonLink, Callout, Card, Checkbox, CurrencyField, DataTable, DateField, Dialog, EmptyState, Field, MonthField, PageHeader, useConfirmation } from '@/components/design-system/components'
import { formatDateTime, formatMonth, pluralize } from '@/lib/formatters'
const mes = () => new Date().toISOString().slice(0, 7)
const money = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export function Fechamentos() {
  const [items, setItems] = useState<Registro[]>([]), [comp, setComp] = useState(mes), [tipo, setTipo] = useState('vendas'), [error, setError] = useState('')
  const { confirm, dialog } = useConfirmation()
  const load = () => api.get('/fechamentos').then(setItems).catch((e: Error) => setError(e.message))
  useEffect(() => { load() }, [])
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!(await confirm('Fechar este mês? Os lançamentos financeiros ficarão bloqueados.'))) return
    try { await api.post(`/${tipo}/fechar-mes`, { mes: comp }); load() } catch (e) { setError((e as Error).message) }
  }
  return <div className="sc-stack">
    <PageHeader title="Fechamentos mensais" subtitle="Consolide o mês após conferir os lançamentos." actions={<MonthField label="Competência" value={comp} onChange={setComp} required />} />
    {error && <div role="alert"><Callout tone="danger">{error}</Callout></div>}
    <Callout>O fechamento bloqueia alterações financeiras. A entrega dos pedidos continua disponível.</Callout>
    <Card><form className="sc-stack" onSubmit={submit}><h2 className="sc-section-title">Conferir e fechar</h2><div className="sc-filter-grid"><Field as="select" label="Área" value={tipo} onChange={e => setTipo(e.target.value)}><option value="vendas">Vendas</option><option value="custos">Custos</option></Field></div><div className="sc-actions"><Button type="submit">Fechar mês</Button></div></form></Card>
    <Card className="sc-stack"><h2 className="sc-section-title">Meses fechados</h2>{items.length ? <><p className="sc-caption">{pluralize(items.length, 'fechamento')}</p><DataTable caption="Meses fechados" columns={[{ key:'mes',label:'Competência' },{key:'area',label:'Área'},{key:'total',label:'Total',numeric:true},{key:'data',label:'Fechado em'}]} rows={items.map(x=>({mes:formatMonth(x.competencia),area:<Badge>{x.tipo === 'vendas' ? 'Vendas' : x.tipo === 'custos' ? 'Custos' : x.tipo}</Badge>,total:money(Number(x.total_centavos)/100),data:formatDateTime(x.fechado_em)}))} /></> : <EmptyState title="Seu histórico de fechamentos começa aqui" description="Confira os lançamentos e escolha a área para consolidar o primeiro mês." action={<Button variant="secondary" onClick={()=>document.querySelector<HTMLSelectElement>('[aria-label="Área"]')?.focus()}>Preparar fechamento</Button>} />}</Card>{dialog}
  </div>
}
export function Compras() {
  const [items, setItems] = useState<Registro[]>([]), [error, setError] = useState(''), [ok, setOk] = useState(''), [busy, setBusy] = useState(false)
  const [data, setData] = useState(()=>new Date().toISOString().slice(0,10)), [valor, setValor] = useState('')
  useEffect(() => { api.get('/insumos').then(setItems).catch((e: Error) => setError(e.message)) }, [])
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setBusy(true); setError(''); setOk('')
    try {
      await api.post('/compras', { data:f.get('data'),valor:f.get('valor'),fornecedor:f.get('fornecedor'),descricao:f.get('descricao'),chave:crypto.randomUUID(),itens:f.get('insumo') ? [{insumoId:f.get('insumo'),quantidade:Number(f.get('quantidade'))}] : [] })
      setOk('Compra registrada. Custo e estoque foram atualizados juntos.')
    } catch(e) { setError((e as Error).message) } finally { setBusy(false) }
  }
  return <div className="sc-stack"><PageHeader title="Compras" subtitle="Registre a despesa e, quando houver insumo selecionado, a entrada no estoque." />
    {error && <div role="alert"><Callout tone="danger">{error}</Callout></div>}{ok && <div role="status"><Callout tone="success">{ok}</Callout></div>}
    <Card><form className="sc-stack" onSubmit={submit}><h2 className="sc-section-title">Registrar compra</h2><div className="sc-form-grid">
      <div><DateField label="Data" value={data} onChange={e=>setData(e.target.value)} required /><input type="hidden" name="data" value={data} /></div>
      <Field label="Fornecedor" name="fornecedor" placeholder="Ex.: Casa do Chocolate" required />
      <Field label="Descrição" name="descricao" placeholder="O que você comprou?" />
      <div><CurrencyField label="Valor total" value={valor} onChange={e=>setValor(e.target.value)} min="0.01" required /><input type="hidden" name="valor" value={valor} /></div>
      <Field as="select" label="Insumo" name="insumo"><option value="">Sem entrada de estoque</option>{items.filter(x=>x.ativo).map(x=><option key={x.id} value={x.id}>{x.nome} ({x.unidadeMedida})</option>)}</Field>
      <Field label="Quantidade na unidade do insumo" name="quantidade" type="number" min="0.001" step="0.001" defaultValue="1" />
    </div><div className="sc-actions"><Button type="submit" loading={busy}>{busy?'Registrando…':'Registrar compra'}</Button></div></form></Card>
    {!items.length && <Card><EmptyState title="Compras com ou sem entrada de estoque" description="Você já pode registrar uma despesa. Cadastre um insumo para acompanhar também sua quantidade." action={<ButtonLink href="/admin/estoque?novo=1" variant="secondary">Cadastrar insumo</ButtonLink>} /></Card>}
  </div>
}
export function Empresas() {
  const { empresas, empresaId, setEmpresaId, adicionarEmpresa } = useEmpresa()
  const [novo, setNovo] = useState(false), [nome, setNome] = useState(''), [salvando, setSalvando] = useState(false), [erroCadastro, setErroCadastro] = useState(''), [sucesso, setSucesso] = useState('')
  const [users, setUsers] = useState<Registro[]>([]), [members, setMembers] = useState<string[]>([]), [error, setError] = useState(''), [busca,setBusca] = useState('')
  const { confirm, dialog } = useConfirmation()
  const load = () => api.get('/acessos').then(setMembers).catch((e: Error) => setError(e.message))
  useEffect(()=>{api.get('/acessos/usuarios').then(setUsers).catch((e: Error)=>setError(e.message));load()},[empresaId])
  async function cadastrar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (salvando) return
    setSalvando(true); setErroCadastro('')
    try {
      const empresa = await api.post('/empresas', { nome })
      adicionarEmpresa(empresa)
      setNovo(false); setNome(''); setSucesso(`Empresa ${empresa.nome} cadastrada. Selecione-a para começar a usar.`)
    } catch(e) { setErroCadastro((e as Error).message) } finally { setSalvando(false) }
  }
  async function toggle(userId:string,permitido:boolean) {
    if (!permitido && !(await confirm('Remover o acesso deste usuário à empresa selecionada?'))) return
    try { await api.post('/acessos',{usuarioId:userId,permitido});load() } catch(e) {setError((e as Error).message)}
  }
  const filtered=users.filter(x=>`${x.nome} ${x.usuario} ${x.perfil}`.toLocaleLowerCase('pt-BR').includes(busca.toLocaleLowerCase('pt-BR')))
  return <div className="sc-stack"><PageHeader title="Empresas e acessos" subtitle="Cadastre empresas e gerencie os acessos. Os perfis permanecem definidos no cadastro de usuários." actions={<Button onClick={()=>{setErroCadastro('');setNovo(true)}}>Nova empresa</Button>} />
    {error && <div role="alert"><Callout tone="danger">{error}</Callout></div>}
    {sucesso && <div role="status"><Callout tone="success">{sucesso}</Callout></div>}
    <Dialog title="Nova empresa" open={novo} onClose={()=>{if(!salvando){setNovo(false);setNome('')}}} preventClose={salvando}>
      <form className="sc-stack" onSubmit={cadastrar}>
        <p>A empresa começa com seus próprios cadastros e lançamentos. Você receberá acesso automaticamente e poderá permitir o acesso de outros usuários.</p>
        {erroCadastro && <div role="alert"><Callout tone="danger">{erroCadastro}</Callout></div>}
        <Field label="Nome da empresa" value={nome} onChange={e=>setNome(e.target.value)} maxLength={120} required autoFocus disabled={salvando} />
        <div className="sc-actions"><Button variant="secondary" disabled={salvando} onClick={()=>{setNovo(false);setNome('')}}>Cancelar</Button><Button type="submit" loading={salvando}>{salvando?'Cadastrando…':'Cadastrar empresa'}</Button></div>
      </form>
    </Dialog>
    <div className="sc-grid">{empresas.map(x=><Card key={x.id} className="sc-stack"><h2 className="sc-section-title">{x.nome}</h2><p className="sc-caption">{x.slug}</p><Badge tone={String(x.id)===String(empresaId)?'brand':'neutral'}>{String(x.id)===String(empresaId)?'Empresa selecionada':'Empresa autorizada'}</Badge>{x.id!==empresaId && <Button variant="secondary" onClick={()=>setEmpresaId(x.id)}>Selecionar {x.nome}</Button>}</Card>)}</div>
    <Card className="sc-stack"><h2 className="sc-section-title">Acesso à empresa atual</h2><Field label="Buscar usuário" type="search" placeholder="Nome, usuário ou perfil" value={busca} onChange={e=>setBusca(e.target.value)} />
      {filtered.length ? <><p className="sc-caption">{pluralize(filtered.length,'usuário')} · marque para permitir acesso</p><DataTable caption="Acessos à empresa" columns={[{key:'nome',label:'Nome'},{key:'perfil',label:'Perfil'},{key:'acesso',label:'Acesso'}]} rows={filtered.map(x=>({nome:x.nome,perfil:<Badge tone={x.perfil==='admin'?'brand':'neutral'}>{x.perfil==='admin'?'Admin':'Entregador'}</Badge>,acesso:<Checkbox label={`Permitir acesso: ${x.nome}`} checked={members.includes(x.id)} onChange={e=>toggle(x.id,e.target.checked)} />}))} /></> : <EmptyState title={users.length?'Nenhum usuário encontrado':'Vamos organizar os acessos?'} description={users.length?'Ajuste a busca para encontrar a pessoa.':'Cadastre usuários para associar suas contas à empresa.'} action={users.length?<Button variant="secondary" onClick={()=>setBusca('')}>Limpar busca</Button>:<ButtonLink href="/admin/usuarios">Cadastrar usuário</ButtonLink>} />}
    </Card>{dialog}
  </div>
}
