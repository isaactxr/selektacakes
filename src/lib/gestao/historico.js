function tipoCliente(cliente) {
  const nome = String(cliente.nome || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
  const formma = /\bformma\b/.test(nome)
  const viana = /\bviana peixoto\b|\bbolos?\s+vian[an]+\b/.test(nome)
  return {
    tipo_pessoa:
      formma ||
      viana ||
      String(cliente.cpf || '').replace(/\D/g, '').length === 14
        ? 'PJ'
        : 'PF',
    grupo_empresarial:
      formma && viana
        ? null
        : formma
          ? 'Formma'
          : viana
            ? 'Viana Peixoto'
            : null,
  }
}
function ehTransporte(custo) {
  const texto = [custo.fornecedor, custo.categoria, custo.descricao]
    .filter(Boolean)
    .join(' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
  return /\b(?:uber(?:\s*(?:flash|moto|envios))?|99(?:pop|taxi|moto|entrega)?|taxi|fretes?|transportes?|motoboy|entregador|corridas?)\b/.test(
    texto,
  )
}
const normalizar = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
function tipoConta(custo) {
  const texto = normalizar(custo.fornecedor || custo.descricao)
  if (/simples/.test(texto))
    return /parcela|\b\d+\s*\/\s*\d+/.test(texto)
      ? 'simples-parcelamento'
      : /consult/.test(texto)
        ? 'simples-consultoria'
        : 'simples'
  if (/\bfgts\b/.test(texto)) return 'fgts'
  if (/\binss\b/.test(texto)) return 'inss'
  if (/contador|contabilidade/.test(texto)) return 'contador'
  if (/energia/.test(texto)) return 'energia'
  if (/cagece/.test(texto)) return 'cagece'
  if (/\bagua\b/.test(texto)) return 'agua'
  if (/\bbox\b/.test(texto)) return 'box'
  return null
}
const nomes = {
  simples: 'Simples Selekta',
  'simples-consultoria': 'Simples Consultoria',
  'simples-parcelamento': 'Parcelamento do Simples',
  fgts: 'FGTS',
  inss: 'INSS',
  contador: 'Contador',
  energia: 'Energia',
  cagece: 'Cagece',
  agua: 'Água',
  box: 'Box',
}
function contasMensais(custos, mes) {
  const [ano, numeroMes] = mes.split('-').map(Number)
  const inicio = new Date(Date.UTC(ano, numeroMes - 7, 1))
    .toISOString()
    .slice(0, 10)
  const fim = `${mes}-${new Date(Date.UTC(ano, numeroMes, 0)).getUTCDate()}`
  const rows = custos
    .filter((c) => c.data >= inicio && c.data <= fim && c.valor > 0)
    .sort((a, b) => a.data.localeCompare(b.data))
  const grupos = new Map()
  for (const row of rows) {
    const id = tipoConta(row)
    if (!id) continue
    if (!grupos.has(id)) grupos.set(id, [])
    grupos.get(id).push(row)
  }
  const contas = []
  for (const [id, list] of grupos) {
    const historico = list.filter((r) => r.data.slice(0, 7) < mes)
    const meses = new Set(historico.map((r) => r.data.slice(0, 7)))
    const atuais = list.filter((r) => r.data.startsWith(mes))
    // Recorrência demonstrada em pelo menos dois meses anteriores.
    if (meses.size < 2) continue
    const ultimo = historico.at(-1)
    const ultimaCompetencia = ultimo.data.slice(0, 7)
    contas.push({
      id,
      nome: nomes[id],
      grupo: ['energia', 'agua', 'cagece', 'box'].includes(id)
        ? 'Contas de consumo e espaço'
        : 'Impostos e encargos',
      registrado: atuais.length > 0,
      meses_historico: meses.size,
      ultima_data: ultimo.data,
      ultima_competencia: ultimaCompetencia,
      ultimo_valor:
        Math.round(
          historico
            .filter((r) => r.data.startsWith(ultimaCompetencia))
            .reduce((s, r) => s + r.valor, 0) * 100,
        ) / 100,
      total_mes:
        Math.round(atuais.reduce((s, r) => s + r.valor, 0) * 100) / 100,
    })
  }
  contas.sort(
    (a, b) =>
      Number(a.registrado) - Number(b.registrado) ||
      a.nome.localeCompare(b.nome, 'pt-BR'),
  )
  return {
    mes,
    inicio_historico: inicio,
    criterio: 'Presença em pelo menos dois dos seis meses anteriores',
    pendentes: contas.filter((c) => !c.registrado).length,
    contas,
  }
}
function rankingProdutos(rows, limite) {
  const grupos = new Map()
  for (const r of rows) {
    const docinho = r.categoria === 'Docinhos' || /^docinho/i.test(r.nome)
    const chave = docinho ? 'docinhos' : `produto-${r.id}`
    if (!grupos.has(chave))
      grupos.set(chave, {
        nome: docinho ? 'Docinhos' : r.nome,
        categoria: r.categoria,
        quantidade: 0,
        vendas: new Set(),
        detalhes: docinho ? { Normais: 0, Decorados: 0, Gourmets: 0 } : {},
      })
    const g = grupos.get(chave)
    g.quantidade += r.quantidade
    g.vendas.add(r.venda_id)
    if (docinho) {
      const tipo = /tradicional|normal/i.test(r.nome)
        ? 'Normais'
        : /decorado/i.test(r.nome)
          ? 'Decorados'
          : /gourmet/i.test(r.nome)
            ? 'Gourmets'
            : 'Tipo não informado'
      g.detalhes[tipo] = (g.detalhes[tipo] || 0) + r.quantidade
    }
  }
  const resultado = [...grupos.values()]
    .map((g) => ({
      nome: g.nome,
      label: g.nome,
      categoria: g.categoria,
      quantidade: g.quantidade,
      total: g.quantidade,
      pedidos: g.vendas.size,
      detalhes: Object.entries(g.detalhes).map(([label, quantidade]) => ({
        label,
        quantidade,
      })),
    }))
    .sort(
      (a, b) =>
        b.quantidade - a.quantidade ||
        b.pedidos - a.pedidos ||
        a.nome.localeCompare(b.nome),
    )
  return limite ? resultado.slice(0, limite) : resultado
}
function resumoVales(vales, parcelas) {
  const round = (n) => Math.round(n * 100) / 100
  return vales.map((v) => {
    const detalhes = parcelas.filter((p) => p.vale_id === v.id)
    const soma = (status) =>
      round(
        detalhes
          .filter((p) => !status || p.status === status)
          .reduce((s, p) => s + p.valor, 0),
      )
    const programado = soma()
    const pago = soma('PAGO')
    const aberto = soma('EM ABERTO')
    const naoIdentificado = soma('NÃO IDENTIFICADO')
    const semProgramacao = round(Math.max(0, v.valor_total - programado))
    const parcelasPagas = detalhes.filter((p) => p.status === 'PAGO')
    const parcelasRestantes = detalhes.filter((p) => p.status !== 'PAGO')
    const totalParcelas = Math.max(Number(v.parcelas) || 0, detalhes.length)
    const semSituacao = Math.max(0, totalParcelas - detalhes.length)
    const quitado =
      detalhes.length > 0 &&
      parcelasRestantes.length === 0 &&
      semSituacao === 0 &&
      semProgramacao === 0 &&
      programado === v.valor_total
    return {
      ...v,
      detalhes_parcelas: detalhes,
      total_pago: pago,
      total_aberto: aberto,
      quantidade_parcelas: totalParcelas,
      parcelas_pagas: parcelasPagas.length,
      parcelas_restantes: detalhes.length
        ? parcelasRestantes.length + semSituacao
        : null,
      parcelas_sem_situacao:
        semSituacao +
        detalhes.filter((p) => p.status === 'NÃO IDENTIFICADO').length,
      quitado,
      ultima_competencia_paga: parcelasPagas.at(-1)?.competencia || null,
      total_nao_identificado: naoIdentificado,
      sem_programacao: semProgramacao,
      excesso_programado: round(Math.max(0, programado - v.valor_total)),
      situacao: !detalhes.length
        ? 'Sem situação informada'
        : aberto > 0
          ? 'Em aberto'
          : quitado
            ? 'Pago'
            : 'A conferir',
    }
  })
}
function nomeEnvelope(nome) {
  const lower = String(nome || '')
    .trim()
    .toLowerCase()
  if (lower === 'caixa') return 'Caixa'
  if (lower === 'naldo') return 'Naldo'
  if (lower === 'maria' || lower === 'maria clara') return 'Maria Clara'
  if (lower === 'rayanne' || lower === 'rayane') return 'Rayane'
  if (lower === 'karine' || lower === 'ana karine') return 'Ana Karine'
  if (lower === 'amor' || lower === 'alvaro almeida') return 'Alvaro Almeida'
  if (lower === 'reserva' || lower === 'reserva selekta')
    return 'RESERVA SELEKTA'
  if (lower === 'reserva energia solar') return 'Reserva Energia Solar'
  return String(nome || '').trim()
}

function agruparCustos(todosCustosDoPeriodo) {
  const gruposCustos = [
    {
      id: 'diarias',
      label: 'Diárias de diaristas',
      pagina: 'diarias',
      total: 0,
    },
    { id: 'transporte', label: 'Transporte', pagina: 'transporte', total: 0 },
    {
      id: 'impostos',
      label: 'Impostos e encargos',
      pagina: 'custos',
      total: 0,
    },
    {
      id: 'utilidades',
      label: 'Contas de consumo e espaço',
      pagina: 'custos',
      total: 0,
    },
    { id: 'terceirizados', label: 'Terceirizados', pagina: 'custos', total: 0 },
    {
      id: 'demais',
      label: 'Insumos e demais custos',
      pagina: 'custos',
      total: 0,
    },
  ]
  const transporteDetalhes = new Map()
  for (const custo of todosCustosDoPeriodo) {
    const f = String(custo.fornecedor || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
    const grupo =
      custo.categoria === 'Diarista'
        ? 'diarias'
        : ehTransporte(custo)
          ? 'transporte'
          : /simples|fgts|inss|contador/.test(f)
            ? 'impostos'
            : /energia|cagece|agua|box/.test(f)
              ? 'utilidades'
              : /sildene|bell|biscuit|dani flor|topo|fatima/.test(f)
                ? 'terceirizados'
                : 'demais'
    const centavos = Math.round(Number(custo.valor || 0) * 100)
    gruposCustos.find((g) => g.id === grupo).total += centavos
    if (grupo === 'transporte') {
      const nome = /uber/.test(f)
        ? 'Uber'
        : custo.fornecedor || 'Outros transportes'
      transporteDetalhes.set(
        nome,
        (transporteDetalhes.get(nome) || 0) + centavos,
      )
    }
  }
  gruposCustos.forEach((g) => {
    g.total /= 100
  })

  return {
    gruposCustos,
    transporteDetalhes: [...transporteDetalhes].map(([label, v]) => ({
      label,
      total: v / 100,
    })),
  }
}
module.exports = {
  agruparCustos,
  nomeEnvelope,
  rankingProdutos,
  tipoCliente,
  ehTransporte,
  contasMensais,
  resumoVales,
}
