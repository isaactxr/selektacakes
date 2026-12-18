'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Button } from '@/components/design-system/components'

export default function LogoutButton(_props: {
  designSystem?: boolean
}) {
  const router = useRouter()
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(false)

  async function sair() {
    setErro('')
    setCarregando(true)
    try {
      const resposta = await fetch('/api/auth/logout', { method: 'POST' })
      if (!resposta.ok) throw new Error('Nao foi possivel encerrar a sessao.')
      localStorage.removeItem('selekta_estado_rota')
      document.cookie = 'gestao_empresa=; Path=/; Max-Age=0'
      router.replace('/login')
      router.refresh()
    } catch (error) {
      setErro(
        error instanceof Error
          ? error.message
          : 'Nao foi possivel encerrar a sessao.',
      )
    } finally {
      setCarregando(false)
    }
  }

  return (
    <div className="mt-4">
        <Button variant="secondary" loading={carregando} onClick={sair}>
          {carregando ? 'Saindo...' : 'Sair'}
        </Button>
      {erro && (
        <p className="mt-2 text-sm font-medium text-red-600" role="alert">
          {erro}
        </p>
      )}
    </div>
  )
}
