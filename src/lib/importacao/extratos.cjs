const bancosConhecidos = [
  { nome: 'Mercado Pago', termos: ['mercado pago', 'mercadopago'] },
  { nome: 'Cora', termos: ['cora scfi', 'cora'] },
  { nome: 'Nubank', termos: ['nubank', 'nu pagamentos', 'nu pag'] },
  { nome: 'Itaú', termos: ['itau', 'itau unibanco'] },
  { nome: 'Banco do Brasil', termos: ['banco do brasil', 'bb s.a', 'bb sa'] },
  { nome: 'Bradesco', termos: ['bradesco'] },
  { nome: 'Caixa', termos: ['caixa economica', 'caixa'] },
  { nome: 'Inter', termos: ['banco inter', 'inter s.a', 'inter sa'] },
  { nome: 'Santander', termos: ['santander'] },
  { nome: 'Sicoob', termos: ['sicoob'] },
  { nome: 'Sicredi', termos: ['sicredi'] },
  { nome: 'Stone', termos: ['stone'] },
  { nome: 'C6 Bank', termos: ['c6 bank', 'banco c6'] },
];

function normalizarTexto(texto) {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function normalizarBusca(texto) {
  return normalizarTexto(texto).replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function dataISO(data) {
  const texto = String(data || '').trim();
  const br = texto.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (br) return `${br[3]}-${br[2]}-${br[1]}`;
  const brHifen = texto.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (brHifen) return `${brHifen[3]}-${brHifen[2]}-${brHifen[1]}`;
  const iso = texto.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  return '';
}

function parseValor(valor) {
  const bruto = String(valor || '').trim();
  if (!bruto) return 0;
  const negativo = bruto.includes('-') || /^\(.*\)$/.test(bruto);
  const limpo = bruto.replace(/[^\d,.-]/g, '').replace(/^\((.*)\)$/, '$1');
  const ultimoPonto = limpo.lastIndexOf('.');
  const ultimaVirgula = limpo.lastIndexOf(',');
  const separadorDecimal = Math.max(ultimoPonto, ultimaVirgula);
  if (separadorDecimal < 0) return negativo ? -Number(limpo.replace(/[^\d]/g, '') || 0) : Number(limpo.replace(/[^\d]/g, '') || 0);
  const inteiro = limpo.slice(0, separadorDecimal).replace(/[^\d]/g, '');
  const decimal = limpo.slice(separadorDecimal + 1).replace(/[^\d]/g, '');
  const numero = Number(`${inteiro}.${decimal}`) || 0;
  return negativo ? -Math.abs(numero) : numero;
}

function parseCsvLinha(linha, separador) {
  const colunas = [];
  let atual = '';
  let dentroAspas = false;
  for (let i = 0; i < linha.length; i += 1) {
    const char = linha[i];
    if (char === '"' && linha[i + 1] === '"') {
      atual += '"';
      i += 1;
    } else if (char === '"') {
      dentroAspas = !dentroAspas;
    } else if (char === separador && !dentroAspas) {
      colunas.push(atual.trim());
      atual = '';
    } else {
      atual += char;
    }
  }
  colunas.push(atual.trim());
  return colunas.map((item) => item.replace(/^"|"$/g, '').trim());
}

function detectarSeparador(linha) {
  return [';', ',', '\t']
    .map((sep) => ({ sep, total: String(linha).split(sep).length }))
    .sort((a, b) => b.total - a.total)[0].sep;
}

function textoCabecalho(texto) {
  return String(texto || '').split(/\r?\n/).slice(0, 18).join(' ');
}

function ehContaCoraConsultoria(base) {
  return base.includes('agencia 0001') && base.includes('conta 7422629 3');
}

function ehContaCoraSelektaCakes(base) {
  return (
    base.includes('agencia 0001') &&
    base.includes('conta 4831855 7') &&
    (base.includes('cnpj 24 026 174 0001 91') || base.includes('24 026 174 0001 91'))
  );
}

function detectarBanco(texto, nomeArquivo, fallback) {
  const base = normalizarBusca(`${nomeArquivo || ''} ${textoCabecalho(texto)}`);
  const contaBancoBrasil = base.includes('agencia 2812 6') && base.includes('conta 101051 4');
  if (contaBancoBrasil) return 'Banco do Brasil';
  if (ehContaCoraConsultoria(base) || ehContaCoraSelektaCakes(base)) return 'Cora';
  const encontrado = bancosConhecidos.find((banco) => banco.termos.some((termo) => base.includes(normalizarBusca(termo))));
  return encontrado?.nome || fallback || 'Banco não identificado';
}

function termosEmpresa(empresa) {
  const nome = normalizarBusca(empresa.nome);
  const slug = normalizarBusca(empresa.slug);
  const termos = new Set([nome, slug]);
  if (nome.includes('selekta cakes')) termos.add('selekta cakes');
  if (nome.includes('selekti')) termos.add('selekti');
  if (slug.includes('selekta cakes')) termos.add('selekta cakes');
  return Array.from(termos).filter((termo) => termo.length >= 4);
}

function detectarEmpresa(texto, nomeArquivo, empresas) {
  const base = normalizarBusca(`${nomeArquivo || ''} ${textoCabecalho(texto)}`);

  if (ehContaCoraConsultoria(base)) {
    const consultoria = empresas.find((empresa) => normalizarBusca(empresa.nome).includes('consultoria'));
    if (consultoria) return consultoria;
  }
  if (ehContaCoraSelektaCakes(base)) {
    const selekta = empresas.find((empresa) => normalizarBusca(empresa.slug) === 'selekta cakes');
    if (selekta) return selekta;
  }
  return empresas.find((empresa) => termosEmpresa(empresa).some((termo) => base.includes(termo))) || null;
}

function parseCsv(texto) {
  const linhas = String(texto || '').split(/\r?\n/).map((linha) => linha.trim()).filter(Boolean);
  if (!linhas.length) return [];
  const separador = detectarSeparador(linhas[0]);
  const cabecalho = parseCsvLinha(linhas[0], separador).map(normalizarTexto);
  const idx = {
    data: cabecalho.findIndex((col) => col.includes('data')),
    tipo: cabecalho.findIndex((col) => col.includes('tipo')),
    valor: cabecalho.findIndex((col) => ['valor', 'credito', 'creditos', 'entrada', 'recebimento'].some((nome) => col.includes(nome))),
    descricao: cabecalho.findIndex((col) => ['descricao', 'historico', 'lancamento', 'memo', 'transacao'].some((nome) => col.includes(nome))),
    identificacao: cabecalho.findIndex((col) => ['identificacao', 'favorecido', 'pagador', 'nome'].some((nome) => col.includes(nome))),
  };

  return linhas.slice(1).map((linha) => {
    const colunas = parseCsvLinha(linha, separador);
    const valor = parseValor(idx.valor >= 0 ? colunas[idx.valor] : colunas[colunas.length - 1]);
    const tipo = normalizarTexto(idx.tipo >= 0 ? colunas[idx.tipo] : '');
    const descricao = [idx.descricao >= 0 ? colunas[idx.descricao] : '', idx.identificacao >= 0 ? colunas[idx.identificacao] : ''].filter(Boolean).join(' - ');
    return {
      data: idx.data >= 0 ? colunas[idx.data] : '',
      dataISO: dataISO(idx.data >= 0 ? colunas[idx.data] : ''),
      descricao: descricao || linha,
      valor: Math.abs(valor),
      direcao: tipo.includes('debito') || tipo.includes('saida')
        ? 'enviado'
        : tipo.includes('credito') || tipo.includes('entrada')
          ? 'recebido'
          : valor < 0 ? 'enviado' : 'recebido',
    };
  }).filter((item) => item.valor > 0);
}

function parsePdfTexto(texto) {
  const linhas = String(texto || '').split(/\r?\n/).map((linha) => linha.trim()).filter(Boolean);
  const transacoes = [];
  let dataAtual = '';

  for (let i = 0; i < linhas.length; i += 1) {
    const linha = linhas[i];
    const dataLinha = linha.match(/\d{2}\/\d{2}\/\d{4}|\d{2}-\d{2}-\d{4}|\d{4}-\d{2}-\d{2}/)?.[0] || '';
    if (dataLinha) dataAtual = dataLinha;

    const linhaBancoBrasil = linha.match(/^(\d{2}\/\d{2}\/\d{4})(\d{1,3}(?:\.\d{3})*,\d{2})\s*\(([+-])\)/);
    const proximaLinha = linhas[i + 1] || '';
    if (linhaBancoBrasil && normalizarBusca(proximaLinha).includes('pix')) {
      const detalhe = linhas[i + 2] || '';
      const valor = parseValor(linhaBancoBrasil[2]);
      transacoes.push({
        data: linhaBancoBrasil[1],
        dataISO: dataISO(linhaBancoBrasil[1]),
        descricao: `${proximaLinha} ${detalhe}`.trim(),
        valor: Math.abs(valor),
        direcao: linhaBancoBrasil[3] === '-' ? 'enviado' : 'recebido',
      });
      continue;
    }

    const valores = linha.match(/-?R?\$?\s?\d{1,3}(?:\.\d{3})*,\d{2}|-?\d+\.\d{2}/g) || [];
    const valoresProximaLinha = proximaLinha.match(/-?R?\$?\s?\d{1,3}(?:\.\d{3})*,\d{2}|-?\d+\.\d{2}/g) || [];
    const temValorNaProximaLinha = !valores.length && valoresProximaLinha.length && normalizarBusca(linha).includes('liberacao de dinheiro');
    const descricao = temValorNaProximaLinha ? `${linha} ${proximaLinha}` : linha;
    const valorPrincipal = linha.match(/[+-]\s*R\$\s*\d{1,3}(?:\.\d{3})*,\d{2}/)?.[0] || valores[0] || valoresProximaLinha[0];
    const valor = parseValor(valorPrincipal);
    const linhaBusca = normalizarBusca(descricao);
    const enviado = /^\s*-/.test(linha) || linhaBusca.includes('pix enviada') || linhaBusca.includes('pagto qr code pix');

    if (valor > 0) {
      transacoes.push({
      data: dataLinha || dataAtual,
      dataISO: dataISO(dataLinha || dataAtual),
      descricao,
      valor: Math.abs(valor),
      direcao: enviado || valor < 0 ? 'enviado' : 'recebido',
      });
    }
  }

  return transacoes;
}

function ehRecebimentoDeInteresse(item, banco, contexto = {}) {
  if (item.direcao !== 'recebido') return false;
  const textoBusca = normalizarBusca(item.descricao);
  const bancoBusca = normalizarBusca(banco);
  const contaBusca = normalizarBusca(contexto.texto || '');

  if (bancoBusca === 'banco do brasil') {
    return textoBusca.includes('pix recebido');
  }

  if (bancoBusca === 'cora') {
    if (ehContaCoraSelektaCakes(contaBusca)) {
      return textoBusca.includes('pagamento recebido');
    }
    if (ehContaCoraConsultoria(contaBusca)) {
      return textoBusca.includes('transf pix recebida');
    }
    return textoBusca.includes('transf pix recebida');
  }

  if (bancoBusca === 'mercado pago') {
    return textoBusca.includes('liberacao de dinheiro');
  }

  return false;
}


module.exports={parseCsv,parsePdfTexto,detectarBanco,detectarEmpresa,ehRecebimentoDeInteresse};
