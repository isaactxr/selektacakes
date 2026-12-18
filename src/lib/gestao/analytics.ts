import type { Registro } from '@/types/domain'
const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
function groups(items: Registro[], getLabel: (r: Registro) => string | null) {
  const result: Record<
    string,
    { label: string; total: number; quantidade: number }
  > = {}
  for (const row of items) {
    const label = getLabel(row)
    if (!label) continue
    result[label] ||= { label, total: 0, quantidade: 0 }
    result[label].total += Number(row.valor || 0)
    result[label].quantidade++
  }
  return Object.values(result).sort((a, b) => b.total - a.total)
}
export function analisarCustos(costs: Registro[]) {
  const tax = (r: Registro) => {
    const s = normalize(r.fornecedor || '')
    if (s.includes('simples'))
      return /parcela/.test(s) ? 'SIMPLES PARCELA' : 'SIMPLES'
    return (
      ['FGTS', 'INSS', 'CONTADOR'].find((k) => s.includes(k.toLowerCase())) ||
      null
    )
  }
  const utility = (r: Registro) => {
    const s = normalize(r.fornecedor || '')
    return /energia/.test(s)
      ? 'Energia'
      : /agua|cagece/.test(s)
        ? 'Cagece'
        : /box/.test(s)
          ? 'Box'
          : null
  }
  const outsourced = (r: Registro) => {
    const s = normalize(r.fornecedor || '')
    return /sildene/.test(s)
      ? 'Sildene'
      : /bell|biscuit/.test(s)
        ? 'Bell Biscuit'
        : /dani flor/.test(s)
          ? 'Dani Flor'
          : /topo/.test(s)
            ? 'Topo Fátima'
            : null
  }
  return {
    insumos: groups(
      costs.filter(
        (r) =>
          r.categoria !== 'Diarista' &&
          !/^debit/i.test(r.fornecedor || '') &&
          !tax(r) &&
          !utility(r) &&
          !outsourced(r),
      ),
      (r) => r.fornecedor || 'Não informado',
    ).map((x) => ({ ...x, fornecedor: x.label, grupo: 'Insumos' })),
    impostos: groups(costs, tax),
    utilidades: groups(costs, utility),
    terceirizados: groups(costs, outsourced),
    diarias: groups(
      costs.filter((r) => r.categoria === 'Diarista'),
      (r) => r.fornecedor || 'Diarista',
    ),
  }
}
export function responderConsulta(
  pergunta: string,
  custos: Registro[],
  vendas: Registro[],
  summary: Registro,
) {
  const q = normalize(pergunta)
  const fmt = (n: number) =>
    n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
  const stop = new Set(
    'quanto quantos quantas gastei gastamos gasto gastos custos custo compras compra despesas despesa foi deu mes selecionado periodo atual com de da do dos das no na em por para e o a os as'.split(
      ' ',
    ),
  )
  if (/gaste|gasto|custo|despesa|compr/.test(q)) {
    const terms = q
      .replace(/[^a-z0-9 ]/g, ' ')
      .split(/\s+/)
      .filter((s) => s.length > 2 && !stop.has(s))
    const rows = custos.filter((r) =>
      terms.every((t) =>
        normalize(
          `${r.fornecedor || ''} ${r.descricao || ''} ${r.categoria || ''}`,
        ).includes(t),
      ),
    )
    const total = rows.reduce((n, r) => n + Number(r.valor || 0), 0)
    return {
      resposta: `Despesas encontradas: ${fmt(total)} em ${rows.length} lançamento(s) no período selecionado.`,
      detalhes: rows,
      resumo: [],
    }
  }
  if (/venda|vendi|fatur/.test(q))
    return {
      resposta: `Vendas no período: ${fmt(summary.totalVendas)}.`,
      detalhes: vendas,
      resumo: [],
    }
  if (/folha|salario|funcionario/.test(q))
    return {
      resposta: `Folha no período: ${fmt(summary.totalFolha)}.`,
      detalhes: [],
      resumo: [],
    }
  if (/vale|adiantamento/.test(q))
    return {
      resposta: `Vales no período: ${fmt(summary.totalVales)}.`,
      detalhes: [],
      resumo: [],
    }
  if (/lucro|saldo|resultado/.test(q))
    return {
      resposta: `Resultado por competência: ${fmt(summary.resultado)}.`,
      detalhes: [],
      resumo: [],
    }
  return {
    resposta:
      'Posso consultar vendas, despesas por fornecedor ou categoria, folha, vales e resultado do período selecionado.',
    detalhes: [],
    resumo: [],
  }
}
