'use client'

import { FormEvent, Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { getSafePostLoginPath } from '@/lib/auth/redirect'
import { Button, Card, Field, PageHeader, Callout } from '@/components/design-system/components'

function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [usuario, setUsuario] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErro('')
    setCarregando(true)

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usuario, senha }),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => null)
        throw new Error(data?.erro ?? 'Não foi possível entrar.')
      }

      const proxima = searchParams.get('proxima')
      router.replace(getSafePostLoginPath(proxima))
      router.refresh()
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Não foi possível entrar.')
    } finally {
      setCarregando(false)
    }
  }

  return (
    <main className="sc-root sc-login">
      <Card className="sc-login-card">
      <form className="sc-stack" onSubmit={handleSubmit}>
        <p className="sc-section-title">Selekta Cakes</p>
        <PageHeader title="Entrar" subtitle="Bem-vindo de volta. Acesse o seu sistema." />
        {erro && <div role="alert"><Callout tone="danger">{erro}</Callout></div>}
        <Field label="Usuário" autoComplete="username" id="usuario" onChange={(event) => setUsuario(event.target.value)} required value={usuario} />
        <Field label="Senha" autoComplete="current-password" id="senha" onChange={(event) => setSenha(event.target.value)} required type="password" value={senha} />
        <Button loading={carregando} type="submit">{carregando ? 'Entrando…' : 'Entrar'}</Button>
      </form>
      </Card>
    </main>
  )
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  )
}
