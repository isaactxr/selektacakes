'use client'
import { useEffect, useState } from 'react'
import { api } from '@/features/gestao/api'
import type { Registro } from '@/types/domain'
import { Badge, Button, ButtonLink, Callout, Card, DataTable, EmptyState, Field, PageHeader } from '@/components/design-system/components'
import { formatDateTime, pluralize } from '@/lib/formatters'
export default function Historico() {
  const [items,setItems]=useState<Registro[]>([]),[error,setError]=useState(''),[busca,setBusca]=useState('')
  useEffect(()=>{api.get('/historico').then(setItems).catch((e:Error)=>setError(e.message))},[])
  const filtered=items.filter(x=>`${x.tipo} ${x.usuario_id}`.toLocaleLowerCase('pt-BR').includes(busca.toLocaleLowerCase('pt-BR')))
  return <div className="sc-stack"><PageHeader title="Histórico" subtitle="Ações registradas na empresa selecionada." />
    {error&&<div role="alert"><Callout tone="danger">{error}</Callout></div>}
    <Card className="sc-stack"><Field label="Buscar no histórico" type="search" placeholder="Ação ou responsável" value={busca} onChange={e=>setBusca(e.target.value)} />
      {filtered.length ? <><p className="sc-caption">{pluralize(filtered.length,'registro')}</p><DataTable caption="Ações registradas" columns={[{key:'data',label:'Data e hora'},{key:'acao',label:'Ação'},{key:'pessoa',label:'Responsável'}]} rows={filtered.sort((a,b)=>String(b.criado_em).localeCompare(String(a.criado_em))).map(x=>({data:formatDateTime(x.criado_em),acao:<Badge>{x.tipo.replaceAll('_',' ')}</Badge>,pessoa:x.usuario_id==='migracao'?'Histórico importado':x.usuario_id}))} /></> : <EmptyState title={items.length?'Nenhum registro encontrado':'A história da sua gestão começa aqui'} description={items.length?'Tente outra ação ou responsável.':'As ações da empresa aparecerão aqui conforme você usar o sistema.'} action={items.length?<Button variant="secondary" onClick={()=>setBusca('')}>Limpar busca</Button>:<ButtonLink href="/admin">Ir para pedidos</ButtonLink>} />}
    </Card></div>
}
