'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { BarcodeFormat, BrowserMultiFormatReader, type IScannerControls } from '@zxing/browser'
import { Badge, Button, ButtonLink, Card, EmptyState, Field, PageHeader, Skeleton, StatCard, Toast } from '@/components/design-system/components'
import './consumir.css'
import type { Insumo } from '@/types'

type OrigemConsumo = 'leitura_codigo_barras' | 'manual'

function formatarQuantidade(valor: number): string {
  if (Number.isInteger(valor)) return String(valor)
  return valor.toFixed(3).replace(/0+$/, '').replace(/\.$/, '')
}

function agoraIsoLocal(): string {
  return new Date().toISOString()
}

export default function ConsumirInsumosPage() {
  // Capability checks run in the browser; keep the first render identical to SSR.
  const [interfacePronta, setInterfacePronta] = useState(false)
  useEffect(() => setInterfacePronta(true), [])
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const leitorCameraRef = useRef<BrowserMultiFormatReader | null>(null)
  const controlesCameraRef = useRef<IScannerControls | null>(null)
  const leituraFinalizadaRef = useRef(false)

  const [codigo, setCodigo] = useState('')
  const [buscaManual, setBuscaManual] = useState('')
  const [resultadosManuais, setResultadosManuais] = useState<Insumo[]>([])
  const [insumo, setInsumo] = useState<Insumo | null>(null)
  const [quantidade, setQuantidade] = useState('')
  const [usuarioResponsavel, setUsuarioResponsavel] = useState('')
  const [origemConsumo, setOrigemConsumo] = useState<OrigemConsumo>('leitura_codigo_barras')
  const [scaneando, setScaneando] = useState(false)
  const [buscando, setBuscando] = useState(false)
  const [buscandoManual, setBuscandoManual] = useState(false)
  const [feedback, setFeedback] = useState<{ tipo: 'ok' | 'erro' | 'info'; msg: string } | null>(null)

  const podeAbrirCamera = useMemo(() => typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia), [])

  function mostrarFeedback(tipo: 'ok' | 'erro' | 'info', msg: string) {
    setFeedback({ tipo, msg })
    setTimeout(() => setFeedback(null), 3000)
  }

  async function pararCamera() {
    leituraFinalizadaRef.current = true
    setScaneando(false)
    controlesCameraRef.current?.stop()
    controlesCameraRef.current = null
    if (videoRef.current) {
      videoRef.current.pause()
      videoRef.current.srcObject = null
    }
  }

  function obterLeitorCamera() {
    if (!leitorCameraRef.current) {
      const formatos = [
        BarcodeFormat.EAN_13,
        BarcodeFormat.EAN_8,
        BarcodeFormat.UPC_A,
        BarcodeFormat.UPC_E,
        BarcodeFormat.CODE_128,
        BarcodeFormat.CODE_39,
      ]
      leitorCameraRef.current = new BrowserMultiFormatReader(undefined, {
        delayBetweenScanAttempts: 250,
        delayBetweenScanSuccess: 800,
      })
      leitorCameraRef.current.possibleFormats = formatos
    }

    return leitorCameraRef.current
  }

  async function buscarInsumo(codigoBusca: string) {
    const normalizado = codigoBusca.trim()
    if (!normalizado) return

    setBuscando(true)
    try {
      const res = await fetch(`/api/insumos?codigoBarras=${encodeURIComponent(normalizado)}`)
      if (!res.ok) {
        setInsumo(null)
        setQuantidade('')
        mostrarFeedback('erro', 'Código não encontrado. Localize manualmente ou cadastre o insumo.')
        return
      }

      const data = (await res.json()) as Insumo
      setInsumo(data)
      setQuantidade('')
      setOrigemConsumo('leitura_codigo_barras')
      if (data.status !== 'ativo') {
        mostrarFeedback('erro', 'Insumo encontrado, mas está inativo.')
      } else {
        mostrarFeedback('ok', `Insumo encontrado: ${data.nome}`)
      }
    } finally {
      setBuscando(false)
    }
  }

  async function buscarManual() {
    const termo = buscaManual.trim()
    if (!termo) return

    setBuscandoManual(true)
    try {
      const res = await fetch(`/api/insumos?q=${encodeURIComponent(termo)}&status=ativo`)
      const data = res.ok ? ((await res.json()) as Insumo[]) : []
      setResultadosManuais(data)
      if (data.length === 0) mostrarFeedback('erro', 'Nenhum insumo ativo encontrado para a busca manual.')
    } finally {
      setBuscandoManual(false)
    }
  }

  function selecionarManual(item: Insumo) {
    setInsumo(item)
    setCodigo(item.codigoBarras ?? '')
    setQuantidade('')
    setOrigemConsumo('manual')
    setResultadosManuais([])
    mostrarFeedback('ok', `Insumo selecionado: ${item.nome}`)
  }

  async function iniciarCamera() {
    if (!navigator.mediaDevices?.getUserMedia) {
      mostrarFeedback('erro', 'Câmera indisponível neste dispositivo.')
      return
    }

    if (!videoRef.current) {
      mostrarFeedback('erro', 'Não foi possível preparar a prévia da câmera.')
      return
    }

    try {
      leituraFinalizadaRef.current = false
      setScaneando(true)
      mostrarFeedback('info', 'Câmera ativa. Alinhe o código de barras dentro do encaixe.')

      const controles = await obterLeitorCamera().decodeFromConstraints(
        {
          audio: false,
          video: { facingMode: { ideal: 'environment' } },
        },
        videoRef.current,
        (resultado, _erro, controlesAtivos) => {
          const valor = resultado?.getText().trim()
          if (!valor || leituraFinalizadaRef.current) return

          leituraFinalizadaRef.current = true
          setCodigo(valor)
          controlesAtivos.stop()
          controlesCameraRef.current = null
          setScaneando(false)
          if (videoRef.current) {
            videoRef.current.pause()
            videoRef.current.srcObject = null
          }
          void buscarInsumo(valor)
        }
      )

      if (leituraFinalizadaRef.current) {
        controles.stop()
      } else {
        controlesCameraRef.current = controles
      }
    } catch (erro) {
      const nomeErro = erro instanceof DOMException ? erro.name : ''
      const mensagem = nomeErro === 'NotAllowedError'
        ? 'Permissão da câmera negada. Libere o acesso no navegador e tente novamente.'
        : 'Não foi possível acessar a câmera.'
      mostrarFeedback('erro', mensagem)
      await pararCamera()
    }
  }

  async function registrarConsumo() {
    if (!insumo) return

    const qtd = Number(quantidade)
    if (!Number.isFinite(qtd) || qtd <= 0) {
      mostrarFeedback('erro', 'Informe uma quantidade válida.')
      return
    }

    if (!usuarioResponsavel.trim()) {
      mostrarFeedback('erro', 'Informe o usuário responsável.')
      return
    }

    if (insumo.status !== 'ativo') {
      mostrarFeedback('erro', 'Insumo inativo não pode receber consumo.')
      return
    }

    const res = await fetch(`/api/insumos/${insumo.id}/movimentacoes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tipo: 'saida',
        quantidade: qtd,
        motivo: origemConsumo === 'leitura_codigo_barras' ? 'Uso por leitura de código de barras' : 'Uso manual de insumo',
        origem: origemConsumo,
        observacao: origemConsumo === 'leitura_codigo_barras' ? `Código lido: ${codigo || insumo.codigoBarras || ''}` : 'Selecionado manualmente na tela de uso',
        dataHora: agoraIsoLocal(),
        usuarioResponsavel: usuarioResponsavel.trim(),
      }),
    })

    if (!res.ok) {
      const erro = await res.json().catch(() => null)
      mostrarFeedback('erro', erro?.error || 'Falha ao registrar uso.')
      return
    }

    const movimento = await res.json()
    setInsumo((atual) => (atual ? { ...atual, quantidadeAtual: movimento.quantidadePosterior } : atual))
    setQuantidade('')
    setUsuarioResponsavel('')
    if (movimento.quantidadePosterior < insumo.estoqueMinimo) {
      mostrarFeedback('info', 'Uso registrado. Atenção: estoque abaixo do mínimo.')
    } else {
      mostrarFeedback('ok', 'Uso registrado com sucesso.')
    }
  }

  useEffect(() => {
    return () => {
      void pararCamera()
    }
  }, [])

  const semCamera = !podeAbrirCamera

  return (
    <div className="sc-stack sc-stock-use">
      <PageHeader title="Registrar uso de insumo" subtitle="Leitura por câmera, webcam, leitor USB ou entrada manual" eyebrow="Estoque" actions={<ButtonLink href="/admin/estoque" variant="secondary">Voltar ao estoque</ButtonLink>} />
      {feedback && <Toast tone={feedback.tipo === 'ok' ? 'success' : feedback.tipo === 'info' ? 'info' : 'danger'} onClose={() => setFeedback(null)}>{feedback.msg}</Toast>}
      <Card className="sc-stack">
        <div className="sc-row sc-between">
          <div><h2 className="sc-section-title">Leitura por câmera</h2><p className="sc-description">Use a câmera do celular ou a webcam do computador.</p></div>
          <Badge tone={!interfacePronta || semCamera ? 'neutral' : 'success'}>{!interfacePronta ? 'Verificando câmera' : semCamera ? 'Câmera indisponível' : 'Leitor disponível'}</Badge>
        </div>
        <div className="sc-stock-camera">
          <video ref={videoRef} playsInline muted aria-label="Prévia da câmera para leitura de código de barras" />
          <div className="sc-stock-camera-guide" aria-hidden="true"><div /></div>
          <p className="sc-stock-camera-caption">Alinhe o código no encaixe</p>
        </div>
        <div className="sc-actions">
          {!scaneando ? <Button onClick={() => void iniciarCamera()}>Ativar câmera</Button> : <Button variant="secondary" onClick={() => void pararCamera()}>Parar câmera</Button>}
        </div>
      </Card>
      <Card className="sc-stack">
        <h2 className="sc-section-title">Código manual ou leitor USB</h2>
        <div className="sc-stock-search">
          <Field label="Código de barras" value={codigo} onChange={(e) => setCodigo(e.target.value)} onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); void buscarInsumo(codigo) }
          }} placeholder="Digite ou escaneie o código" inputMode="numeric" />
          <Button variant="secondary" onClick={() => void buscarInsumo(codigo)}>Buscar código</Button>
        </div>
      </Card>
      <Card className="sc-stack">
        <h2 className="sc-section-title">Uso manual sem leitura</h2>
        <div className="sc-stock-search">
          <Field label="Localizar insumo" value={buscaManual} onChange={(e) => setBuscaManual(e.target.value)} onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); void buscarManual() }
          }} placeholder="Nome, código de barras ou marca" />
          <Button variant="secondary" onClick={() => void buscarManual()}>Buscar insumo</Button>
        </div>
        {buscandoManual && <p className="sc-caption" role="status">Buscando insumos...</p>}
        {resultadosManuais.length > 0 && <div className="sc-stack">{resultadosManuais.slice(0, 6).map((item) => (
          <Button key={item.id} variant="secondary" className="sc-stock-result" onClick={() => selecionarManual(item)}>
            <span><strong>{item.nome}</strong><span className="sc-caption">{item.categoria} · {formatarQuantidade(item.quantidadeAtual)} {item.unidadeMedida}</span></span>
          </Button>
        ))}</div>}
      </Card>
      {buscando ? <Skeleton label="Buscando insumo" /> : insumo ? (
        <Card className="sc-stack">
          <div className="sc-row sc-between"><div><h2 className="sc-section-title">{insumo.nome}</h2><p className="sc-description">{insumo.categoria}</p></div><Badge tone={insumo.status === 'ativo' ? 'success' : 'neutral'}>{insumo.status === 'ativo' ? 'Ativo' : 'Inativo'}</Badge></div>
          <div className="sc-kpi-grid">
            <StatCard label="Estoque atual" value={`${formatarQuantidade(insumo.quantidadeAtual)} ${insumo.unidadeMedida}`} />
            <StatCard label="Estoque mínimo" value={`${formatarQuantidade(insumo.estoqueMinimo)} ${insumo.unidadeMedida}`} />
          </div>
          <p className="sc-caption">Origem desta baixa: {origemConsumo === 'leitura_codigo_barras' ? 'Leitura de código de barras' : 'Manual'}</p>
          <div className="sc-filter-grid">
            <Field label="Quantidade a usar" type="number" step="0.001" min="0" value={quantidade} onChange={(e) => setQuantidade(e.target.value)} placeholder="Informe a quantidade" />
            <Field label="Usuário responsável" value={usuarioResponsavel} onChange={(e) => setUsuarioResponsavel(e.target.value)} placeholder="Nome de quem usou" />
          </div>
          <div className="sc-actions"><Button onClick={() => void registrarConsumo()}>Confirmar uso</Button><ButtonLink href={`/admin/estoque/${insumo.id}`} variant="secondary">Ver insumo</ButtonLink></div>
        </Card>
      ) : <EmptyState title="Nenhum insumo localizado ainda" description="Leia um código ou busque pelo nome. Se precisar, localize no estoque ou cadastre o insumo." action={<div className="sc-actions">
        <ButtonLink href={`/admin/estoque?busca=${encodeURIComponent(codigo)}`} variant="secondary">Localizar no estoque</ButtonLink>
        <ButtonLink href={`/admin/estoque?novo=1&codigoBarras=${encodeURIComponent(codigo)}`}>Cadastrar insumo</ButtonLink>
      </div>} />}
    </div>
  )
}
