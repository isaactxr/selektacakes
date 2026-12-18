const XLSX = require('xlsx');
const PRODUTOS_PEDIDO = [
  { nome: 'Pirulito', padrao: /piru(?:lito)?s?/i },
  { nome: 'Brownie', padrao: /brow(?:nie)?s?/i },
  { nome: 'Cupcake', padrao: /cupcakes?/i },
  { nome: 'Oreo', padrao: /oreos?/i },
  { nome: 'Mini trufa', padrao: /(?:mini )?trufas?/i },
  { nome: 'Docinho decorado', padrao: /docinhos?(?: decor(?:ados?)?)?/i },
  { nome: 'Popcake', padrao: /popcakes?/i },
  { nome: 'Picolé', padrao: /picol[eé]s?/i },
  { nome: 'Donut', padrao: /donuts?/i },
  { nome: 'Cone', padrao: /cones?/i },
  { nome: 'Cubo', padrao: /cubos?/i },
  { nome: 'Retângulo', padrao: /ret[âa]ngulos?/i },
  { nome: 'Meia esfera', padrao: /meia[s ]esferas?/i },
  { nome: 'Barra lapidada', padrao: /barras? lapidadas?/i },
  { nome: 'Baby', padrao: /bab(?:y|ies)/i },
  { nome: 'Cilindro', padrao: /cilindros?/i },
];

function extrairItensPedido(texto) {
  if (!texto) return [];
  return PRODUTOS_PEDIDO.flatMap((produto) => {
    const match = String(texto).match(new RegExp(`(\\d+)\\s*${produto.padrao.source}`, 'i'));
    return match ? [{ nome: produto.nome, quantidade: Number(match[1]) }] : [];
  });
}

function normalizarTexto(texto) {
  return String(texto || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function parseValor(valor) {
  if (typeof valor === 'number') return valor;
  const bruto = String(valor || '').trim();
  if (!bruto) return 0;
  const limpo = bruto.replace(/[^\d,.-]/g, '');
  const ultimoPonto = limpo.lastIndexOf('.');
  const ultimaVirgula = limpo.lastIndexOf(',');
  const separadorDecimal = Math.max(ultimoPonto, ultimaVirgula);
  if (separadorDecimal < 0) return Number(limpo.replace(/[^\d-]/g, '')) || 0;
  const inteiro = limpo.slice(0, separadorDecimal).replace(/[^\d-]/g, '');
  const decimal = limpo.slice(separadorDecimal + 1).replace(/[^\d]/g, '');
  return Number(`${inteiro}.${decimal}`) || 0;
}

function diasNoMes(anoMes) {
  const [ano, mes] = String(anoMes).split('-').map(Number);
  return new Date(ano, mes, 0).getDate();
}

function detectarSeparador(linha) {
  return [';', ',', '\t'].map((sep) => ({ sep, total: String(linha).split(sep).length }))
    .sort((a, b) => b.total - a.total)[0].sep;
}

function indicePorNomes(headers, nomes) {
  return headers.findIndex((header) => nomes.some((nome) => header.includes(nome)));
}

function padronizarPedidoCorporativo(pedido) {
  const texto = normalizarTexto([pedido.cliente, pedido.tema, pedido.bolo, pedido.doces].filter(Boolean).join(' '));
  const temViana = texto.includes('bolo viana') || texto.includes('viana peixoto');
  const temFormma = texto.includes('baby formma') || texto.includes('baby forma') || /\bformma\b/.test(texto);

  if (!temViana && !temFormma) return pedido;

  const clienteOriginal = pedido.cliente;
  const temaOriginal = pedido.tema;
  const cliente = temViana && temFormma
    ? 'Viana Peixoto Advogados Associados / Formma'
    : temViana
      ? 'Viana Peixoto Advogados Associados'
      : 'Formma';

  return {
    ...pedido,
    cliente,
    tema: [temaOriginal, clienteOriginal !== cliente ? clienteOriginal : null].filter(Boolean).join(' - '),
  };
}

function montarPedidoDeObjeto(row, fallback = {}) {
  const pedido = {
    numero_pedido: row.numero_pedido || row.pedido || fallback.numero_pedido || null,
    data: row.data || fallback.data || null,
    cliente: row.cliente || row.nome || row.nome_cliente || row.nome_completo || '',
    cpf: row.cpf || row.documento || '',
    telefone: row.telefone || row.whatsapp || row.celular || '',
    tema: row.tema || '',
    bolo: row.bolo || row.tipo_bolo || row.descricao_bolo || '',
    pessoas: row.pessoas || row.qtd_pessoas || row.quantidade_pessoas || '',
    doces: row.doces || row.itens || row.mimos || '',
    valor: Math.abs(parseValor(row.valor || row.total || row.preco || row.valor_total)),
  };
  pedido.descricao = [pedido.bolo, pedido.pessoas ? `${pedido.pessoas} pessoas` : null, pedido.doces].filter(Boolean).join(' | ');
  return padronizarPedidoCorporativo(pedido);
}

function normalizarCpf(cpf) {
  const digitos = String(cpf || '').replace(/\D/g, '');
  return digitos.length === 11 ? digitos : '';
}

function valorCelula(cell) {
  if (!cell) return '';
  if (cell.w !== undefined) return cell.w;
  return cell.v ?? '';
}

function celulaVermelha(cell) {
  const color = cell?.s?.font?.color;
  const rgb = String(color?.rgb || '').toUpperCase();
  return rgb.endsWith('FF0000') || rgb.endsWith('C00000') || color?.indexed === 10;
}

function pareceValorMonetario(valor) {
  if (typeof valor === 'number') return valor > 0;
  return /R?\$?\s?\d{1,3}(?:\.\d{3})*,\d{2}|R?\$?\s?\d+\.\d{2}/.test(String(valor || ''));
}

function parsePlanilhaListaComCores(sheet) {
  const range = XLSX.utils.decode_range(sheet['!ref'] || 'A1:A1');
  const linhas = [];

  for (let r = range.s.r; r <= range.e.r; r += 1) {
    const cells = [];
    for (let c = range.s.c; c <= range.e.c; c += 1) {
      const cell = sheet[XLSX.utils.encode_cell({ r, c })];
      if (!cell) continue;
      const value = valorCelula(cell);
      if (value === null || value === undefined || value === '') continue;
      cells.push({ value, red: celulaVermelha(cell), col: c });
    }
    if (cells.length) linhas.push({ row: r, cells });
  }

  const pedidos = [];
  let inicioPedido = 0;

  for (let i = 0; i < linhas.length; i += 1) {
    const valorCell = linhas[i].cells.find((cell) => cell.red && pareceValorMonetario(cell.value));
    if (!valorCell) continue;

    const bloco = linhas.slice(inicioPedido, i + 1);
    inicioPedido = i + 1;
    const textos = bloco.flatMap((linha) => linha.cells
      .filter((cell) => cell !== valorCell)
      .map((cell) => String(cell.value || '').trim())
      .filter(Boolean));
    const textoBloco = textos.join(' ');
    const telefone = textoBloco.match(/(?:\+?55\s*)?(?:\(?\d{2}\)?\s*)?\d{4,5}[-\s]?\d{4}/)?.[0] || '';
    const cpf = textoBloco.match(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/)?.[0] || '';
    const primeiraLinha = bloco[0]?.cells.map((cell) => String(cell.value || '').trim()).filter(Boolean).join(' ') || '';
    const linhaSemTelefone = primeiraLinha.replace(telefone, '').replace(String(valorCell.value), '').trim();
    const partes = linhaSemTelefone.split(/\s{2,}|\s+-\s+|\t+/).map((item) => item.trim()).filter(Boolean);
    const produtos = textos
      .slice(1)
      .filter((texto) => texto !== telefone && !pareceValorMonetario(texto))
      .join(' | ');

    pedidos.push(montarPedidoDeObjeto({
      cliente: partes[0] || linhaSemTelefone || textos[0] || '',
      cpf,
      telefone,
      tema: partes[1] || '',
      doces: produtos,
      valor: valorCell.value,
    }));
  }

  return pedidos.filter((pedido) => pedido.valor > 0);
}

function parseTabelaLinhas(linhas) {
  const primeiraLinhaDados = linhas.findIndex((linha) => Array.isArray(linha) && linha.some(Boolean));
  if (primeiraLinhaDados < 0) return [];

  const headerIndex = linhas.findIndex((linha) => {
    const texto = normalizarTexto((linha || []).join(' '));
    return texto.includes('cliente') || texto.includes('telefone') || texto.includes('whatsapp') || texto.includes('tema');
  });

  if (headerIndex >= 0) {
    const headers = linhas[headerIndex].map((item) => normalizarTexto(item).replace(/\s+/g, '_'));
    const idx = {
      numero_pedido: indicePorNomes(headers, ['pedido', 'numero']),
      data: indicePorNomes(headers, ['data', 'entrega']),
      cliente: indicePorNomes(headers, ['cliente', 'nome']),
      cpf: indicePorNomes(headers, ['cpf', 'documento']),
      telefone: indicePorNomes(headers, ['telefone', 'whatsapp', 'celular']),
      tema: indicePorNomes(headers, ['tema']),
      bolo: indicePorNomes(headers, ['bolo']),
      pessoas: indicePorNomes(headers, ['pessoas']),
      doces: indicePorNomes(headers, ['doces', 'itens', 'mimos']),
      valor: indicePorNomes(headers, ['valor', 'total', 'preco']),
    };

    return linhas.slice(headerIndex + 1).map((linha) => montarPedidoDeObjeto({
      numero_pedido: idx.numero_pedido >= 0 ? linha[idx.numero_pedido] : null,
      data: idx.data >= 0 ? linha[idx.data] : null,
      cliente: idx.cliente >= 0 ? linha[idx.cliente] : '',
      cpf: idx.cpf >= 0 ? linha[idx.cpf] : '',
      telefone: idx.telefone >= 0 ? linha[idx.telefone] : '',
      tema: idx.tema >= 0 ? linha[idx.tema] : '',
      bolo: idx.bolo >= 0 ? linha[idx.bolo] : '',
      pessoas: idx.pessoas >= 0 ? linha[idx.pessoas] : '',
      doces: idx.doces >= 0 ? linha[idx.doces] : '',
      valor: idx.valor >= 0 ? linha[idx.valor] : 0,
    })).filter((pedido) => pedido.cliente || pedido.telefone || pedido.tema || pedido.valor);
  }

  return linhas.slice(primeiraLinhaDados).map((linha) => montarPedidoDeObjeto({
    numero_pedido: linha[0],
    cliente: linha[1],
    cpf: linha[2],
    telefone: linha[3],
    tema: linha[4],
    bolo: linha[5],
    pessoas: linha[6],
    doces: linha[7],
    valor: linha[8],
  })).filter((pedido) => pedido.cliente || pedido.telefone || pedido.tema || pedido.valor);
}

function parseTextoLista(texto) {
  const linhas = String(texto || '').split(/\r?\n/).map((linha) => linha.trim()).filter(Boolean);
  if (!linhas.length) return [];
  if (linhas[0].includes(';') || linhas[0].includes(',') || linhas[0].includes('\t')) {
    const sep = detectarSeparador(linhas[0]);
    return parseTabelaLinhas(linhas.map((linha) => linha.split(sep).map((col) => col.trim())));
  }

  const reValor = /R?\$?\s?-?\d{1,3}(?:\.\d{3})*,\d{2}|R?\$?\s?-?\d+\.\d{2}/;
  const ehDivisor = (linha) => /^_+$/.test(linha) || /^\d{2}\/\d{2}$/.test(linha) || /^\d+[a-z]?\s+semana/i.test(normalizarTexto(linha));

  function fecharBloco(linhasPedido, valorMatch) {
    const limpas = linhasPedido
      .map((linha) => linha.replace(/^_+/, '').trim())
      .filter((linha) => linha && !ehDivisor(linha));
    if (!limpas.length || !valorMatch) return null;

    const cabecalho = limpas.find((linha) => linha.includes(valorMatch[0])) || limpas[0];
    const textoCompleto = limpas.join(' ');
    const telefone = textoCompleto.match(/(?:\+?55\s*)?(?:\(?\d{2}\)?\s*)?\d{4,5}[-\s]?\d{4}/)?.[0] || '';
    const cpf = textoCompleto.match(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/)?.[0] || '';
    const cabecalhoSemValor = cabecalho.replace(valorMatch[0], '').replace(/\s+-\s*$/, '').trim();
    const cabecalhoSemDia = cabecalhoSemValor.replace(/^(?:seg|ter|qua|qui|sex|sab|dom|\d+a)\s*-\s*/i, '').trim();
    const partes = cabecalhoSemDia.split(/\s+-\s+/).map((item) => item.trim()).filter(Boolean);
    const indiceTelefone = telefone ? partes.findIndex((parte) => parte.includes(telefone)) : -1;
    const cliente = indiceTelefone > 0 ? partes.slice(0, indiceTelefone).join(' - ') : partes[0] || '';
    const temaPartes = indiceTelefone >= 0 ? partes.slice(indiceTelefone + 1) : partes.slice(1);
    const produtos = limpas
      .filter((linha) => linha !== cabecalho)
      .join(' | ');

    return montarPedidoDeObjeto({
      cliente,
      cpf,
      telefone,
      tema: temaPartes.join(' - '),
      doces: produtos,
      valor: valorMatch[0],
    });
  }

  const linhasPedidos = linhas.filter((linha) => !ehDivisor(linha));
  const indicesComValor = linhasPedidos
    .map((linha, index) => ({ index, valorMatch: linha.match(reValor) }))
    .filter((item) => item.valorMatch);

  const pedidos = indicesComValor.map((item, posicao) => {
    const proximo = indicesComValor[posicao + 1]?.index ?? linhasPedidos.length;
    return fecharBloco(linhasPedidos.slice(item.index, proximo), item.valorMatch);
  }).filter(Boolean);

  return pedidos.filter((pedido) => pedido.valor > 0);
}


module.exports={parseTextoLista,parsePlanilhaListaComCores,parseTabelaLinhas,extrairItensPedido};

