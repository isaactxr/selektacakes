'use client'
import { useEffect, useState } from 'react'
import { api } from './api'
import { useEmpresa } from './EmpresaContext'
import { Card, Button } from '@/components/design-system/components'
const dinheiro = (v) =>
  Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export default function Historico({
  tipo,
  mes = '',
  periodo,
  cliente,
  versao,
  abrir,
}) {
  const { empresaId } = useEmpresa()
  const url =
    '/historico/' +
    tipo +
    (cliente ? '/' + encodeURIComponent(cliente) : '') +
    '?' +
    new URLSearchParams({ mes, ...periodo })
  const [estado, set] = useState({})
  const chave = empresaId + url
  useEffect(() => {
    let ativo = true
    api
      .get(url)
      .then((d) => {
        if (ativo) set({ chave, d })
      })
      .catch((e) => {
        if (ativo) set({ chave, erro: e.message })
      })
    return () => {
      ativo = false
    }
  }, [chave, url, versao])
  const { d, erro } = estado
  if (estado.chave !== chave) return <p role="status">Consultando histórico…</p>
  if (erro) return <p role="alert">{erro}</p>
  if (tipo === 'bancos') {
    if (!d.envio && !d.extrato) return null
    return (
      <Card>
        <Button variant="secondary" onClick={() => abrir(d)}>
          Abrir conciliação e relatório salvos · {mes}
        </Button>
      </Card>
    )
  }
  if (tipo === 'cliente')
    return (
      <details>
        <summary>
          Análise · {d.tipo_pessoa} · {d.grupo_empresarial || d.membros[0]}
        </summary>
        <p>{d.membros.join(' · ')}</p>
        <p>
          {d.pedidos.length} pedidos ·{' '}
          {dinheiro(d.pedidos.reduce((n, p) => n + p.valor, 0))}
        </p>
        {d.pedidos.map((p) => (
          <p key={p.id}>
            {p.data} · {p.tema} · {dinheiro(p.valor)} ·{' '}
            {p.itens.map((i) => i.quantidade + ' × ' + i.nome).join(', ')}
          </p>
        ))}
        <h3>
          {d.documentos.length} registros documentais fora do total financeiro
        </h3>
        {d.documentos.map((p) => (
          <p key={p.id}>
            {p.data} · {p.tema || p.descricao} · {p.bolo} · {p.doces} ·{' '}
            {p.pessoas} ·{' '}
            {p.valor != null ? dinheiro(p.valor) : 'Valor não informado'} ·{' '}
            {p.motivo}
          </p>
        ))}
      </details>
    )
  if (tipo === 'vales')
    return d.length ? (
      <Card>
        <details>
          <summary>Parcelas e situação dos vales · {d.length}</summary>
          {d.map((v) => (
            <details key={v.id}>
              <summary>
                {v.nome} · {v.data} · {dinheiro(v.valor)} · {v.situacao}
              </summary>
              <p>
                Pago {dinheiro(v.total_pago)} · Em aberto{' '}
                {dinheiro(v.total_aberto)} · Sem programação{' '}
                {dinheiro(v.sem_programacao)} · Excesso{' '}
                {dinheiro(v.excesso_programado)} · Sem situação{' '}
                {v.parcelas_sem_situacao}
              </p>
              {v.detalhes_parcelas.map((p) => (
                <p key={p.id}>
                  {p.competencia} · {dinheiro(p.valor)} ·{' '}
                  {p.status || 'Não identificado'}
                </p>
              ))}
            </details>
          ))}
        </details>
      </Card>
    ) : null
  return (
    <Card className="sc-stack">
      {d.gruposCustos && (
        <details>
          <summary>Custos por grupo</summary>
          {d.gruposCustos.map((g) => (
            <p key={g.id}>
              {g.label} · {dinheiro(g.total)}
            </p>
          ))}
        </details>
      )}
      {d.mensais && (
        <details open={d.mensais.pendentes > 0}>
          <summary>Contas mensais · {d.mensais.pendentes} pendentes</summary>
          <p className="sc-caption">{d.mensais.criterio}</p>
          {d.mensais.contas.map((c) => (
            <p key={c.id}>
              {c.nome} ·{' '}
              {c.registrado
                ? 'Registrado ' + dinheiro(c.total_mes)
                : 'Pendente'}{' '}
              · Último registro em {c.ultima_competencia} de{' '}
              {dinheiro(c.ultimo_valor)}
            </p>
          ))}
        </details>
      )}
      <details>
        <summary>
          Transporte · {d.transporte.length} lançamentos ·{' '}
          {dinheiro(d.transporte.reduce((n, c) => n + c.valor, 0))}
        </summary>
        {d.transporteDetalhes?.map((t) => (
          <strong key={t.label}>
            {t.label} · {dinheiro(t.total)}
          </strong>
        ))}
        {d.transporte.map((c) => (
          <p key={c.id}>
            {c.data} · {c.fornecedor} · {c.descricao} · {dinheiro(c.valor)}
          </p>
        ))}
      </details>
      {d.ranking?.length > 0 && (
        <details>
          <summary>Produtos mais vendidos no período</summary>
          {d.ranking.map((p) => (
            <p key={p.nome}>
              {p.nome} · {p.quantidade} unidades em {p.pedidos} pedidos{' '}
              {p.detalhes.map((t) => ' · ' + t.label + ' ' + t.quantidade)}
            </p>
          ))}
        </details>
      )}
    </Card>
  )
}
