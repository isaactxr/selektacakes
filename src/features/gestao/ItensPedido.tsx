'use client'
import { Button, Field } from '@/components/design-system/components'
import type { Registro } from '@/types/domain'
export type ItemForm = { produtoId: string; quantidade: number }
export default function ItensPedido({produtos,itens,onChange,onTotal,disabled=false}: {
 produtos:Registro[];itens:ItemForm[];onChange:(v:ItemForm[])=>void;onTotal:(v:number)=>void;disabled?:boolean
}) {
 const total=itens.reduce((n,x)=>n+x.quantidade*Number(produtos.find(p=>p.id===x.produtoId)?.preco_referencia||0),0)
 return <fieldset className="sc-stack sc-order-items">
  <legend className="sc-section-title">Produtos</legend>
  {itens.map((item,index)=><div className="sc-order-item" key={index}>
   <Field label={`Produto ${index+1}`} as="select" required disabled={disabled} value={item.produtoId} onChange={e=>onChange(itens.map((x,i)=>i===index?{...x,produtoId:e.target.value}:x))}>
    <option value="">Selecione</option>{produtos.filter(x=>x.ativo).map(p=><option key={p.id} value={p.id}>{p.nome} · {Number(p.preco_referencia).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})}</option>)}
   </Field>
   <Field label={`Quantidade ${index+1}`} type="number" min="1" step="1" required disabled={disabled} value={item.quantidade} onChange={e=>onChange(itens.map((x,i)=>i===index?{...x,quantidade:Number(e.target.value)}:x))} />
   <Button variant="secondary" disabled={disabled} onClick={()=>onChange(itens.filter((_,i)=>i!==index))}>Remover item</Button>
  </div>)}
  <div className="sc-actions"><Button variant="secondary" disabled={disabled} onClick={()=>onChange([...itens,{produtoId:'',quantidade:1}])}>+ Adicionar produto</Button>
   {itens.length>0 && <><span className="sc-numeric">Soma dos produtos (referência): {total.toLocaleString('pt-BR',{style:'currency',currency:'BRL'})}</span><Button variant="secondary" disabled={disabled} onClick={()=>onTotal(total)}>Usar total dos produtos</Button></>}
  </div>
 </fieldset>
}
