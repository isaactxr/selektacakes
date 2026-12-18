'use client'
import {
  SELEKTA_CAKE_DOCUMENT,
  SELEKTA_CAKE_NAME,
  SelektaCakeLogo,
} from './Brand.jsx'
import './coupon-print.css'

function money(v) {
  return Number(v || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })
}

export default function Coupon({ cupomVenda, onClose }) {
  function descricaoCupom(venda) {
    const limpar = (texto) =>
      String(texto || '')
        .replace(/\s+/g, ' ')
        .trim()

    const expandir = (texto) =>
      limpar(texto)
        .replace(/\bbrows\b/gi, 'brownies')
        .replace(/\bbrow\b/gi, 'brownie')
        .replace(/\bpirus\b/gi, 'pirulitos')
        .replace(/\bpiru\b/gi, 'pirulito')
        .replace(/\bpiu\b/gi, 'pirulito')
        .replace(/\boreo numer o\b/gi, 'oreo número')
        .replace(/\bhelokitty\b/gi, 'Hello Kitty')

    const listarProdutos = (texto) =>
      expandir(texto)
        .split(/\s*(?:\+|\||·)\s*/g)
        .map((item) => item.replace(/^-\s*/, '').trim())
        .filter(Boolean)

    const tema = expandir(venda.tema)
    const bolo = expandir(venda.bolo)
    const pessoas = venda.pessoas ? `${venda.pessoas} pessoas` : ''
    const itensBase = [
      ...listarProdutos(bolo),
      pessoas,
      ...listarProdutos(venda.doces),
      ...(venda.doces
        ? []
        : listarProdutos(venda.descricao).filter(
            (item) => item.toLowerCase() !== tema.toLowerCase(),
          )),
    ]
    const produtos = itensBase
      .filter(Boolean)
      .filter(
        (item, index, arr) =>
          arr.findIndex(
            (outro) => outro.toLowerCase() === item.toLowerCase(),
          ) === index,
      )

    return {
      tema,
      produtos: produtos.length ? produtos : ['Pedido Selekta Cakes'],
    }
  }

  function DescricaoCupom({ venda }) {
    const descricao = descricaoCupom(venda)
    return (
      <div className="cupom-description">
        {descricao.tema && (
          <div>
            <strong>Tema:</strong> {descricao.tema}
          </div>
        )}
        <div>
          <strong>Produtos:</strong>
          <ol>
            {descricao.produtos.map((item, index) => (
              <li key={`${item}-${index}`}>{item}</li>
            ))}
          </ol>
        </div>
      </div>
    )
  }

  function imprimirCupom() {
    setTimeout(() => window.print(), 50)
  }

  return (
        <div className="card print-report cupom-report sc-print-coupon" data-print-document="coupon">
          <div
            className="no-print"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
              marginBottom: 16,
            }}
          >
            <div>
              <strong>Pré-visualização do cupom</strong>
              <p
                style={{
                  margin: '4px 0 0',
                  color: 'var(--muted)',
                  fontSize: 13,
                }}
              >
                Confira os dados antes de imprimir ou salvar como PDF.
              </p>
            </div>
            <div
              style={{
                display: 'flex',
                gap: 8,
                flexWrap: 'wrap',
                justifyContent: 'flex-end',
              }}
            >
              <button className="primary" onClick={imprimirCupom}>
                Imprimir / PDF
              </button>
              <button className="secondary" onClick={onClose}>
                Fechar
              </button>
            </div>
          </div>

          <div className="cupom-header">
            <SelektaCakeLogo />
            <div className="cupom-company-data">
              <strong>{SELEKTA_CAKE_NAME}</strong>
              <span>{SELEKTA_CAKE_DOCUMENT}</span>
              <span>Vila União, Fortaleza - CE</span>
              <span>Telefone: (85) 9816-8935</span>
            </div>
          </div>

          <div className="cupom-separator" />

          <div className="cupom-title">
            <strong>CUPOM NÃO FISCAL</strong>
            <span>Documento sem valor fiscal</span>
          </div>

          <div className="cupom-separator" />

          <div className="cupom-meta">
            <span>
              <strong>Pedido:</strong> #
              {cupomVenda.numero_pedido || cupomVenda.id}
            </span>
            <span>
              <strong>Emissão:</strong> {cupomVenda.geradoEm}
            </span>
          </div>

          <table className="cupom-items">
            <thead>
              <tr>
                <th>Cód.</th>
                <th>Descrição</th>
                <th>Qtde.</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{cupomVenda.numero_pedido || cupomVenda.id}</td>
                <td>
                  <DescricaoCupom venda={cupomVenda} />
                </td>
                <td>1</td>
                <td>{money(cupomVenda.valor)}</td>
              </tr>
            </tbody>
          </table>

          <div className="cupom-separator" />

          <div className="cupom-total">
            <span>Valor Total R$</span>
            <strong>{money(cupomVenda.valor)}</strong>
          </div>
          <div className="cupom-total">
            <span>Forma de pagamento</span>
            <strong>{cupomVenda.forma_pagamento || 'A combinar'}</strong>
          </div>

          <div className="cupom-separator" />

          <div className="cupom-consumer">
            <strong>Consumidor</strong>
            <span>
              {cupomVenda.cliente_nome ||
                cupomVenda.cliente ||
                'Consumidor não identificado'}
            </span>
            <span>
              {cupomVenda.telefone
                ? `Telefone: ${cupomVenda.telefone}`
                : 'Telefone não informado'}
            </span>
          </div>

          <div className="cupom-separator" />

          <div className="cupom-footer">
            Obrigado pela preferência. Volte sempre.
          </div>
        </div>
  )
}
