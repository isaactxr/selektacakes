'use client'
import { createContext, useContext, useState } from 'react'
import { setEmpresaAtual } from './api'
import type { Empresa } from '@/types/domain'
const Context = createContext<{
  empresas: Empresa[]
  empresaId: string
  setEmpresaId: (id: string) => void
  adicionarEmpresa: (empresa: Empresa) => void
} | null>(null)
export function EmpresaProvider({
  empresas: empresasIniciais,
  children,
}: {
  empresas: Empresa[]
  children: React.ReactNode
}) {
  const [empresas, setEmpresas] = useState(empresasIniciais)
  const [empresaId, setId] = useState(String(empresas[0]?.id || ''))
  setEmpresaAtual(empresaId)
  function setEmpresaId(value: string) {
    if (empresas.some((x) => String(x.id) === String(value))) {
      document.cookie = `gestao_empresa=${encodeURIComponent(value)}; Path=/; SameSite=Lax`
      localStorage.removeItem('selekta_estado_rota')
      setId(String(value))
    }
  }
  return (
    <Context.Provider value={{ empresas, empresaId, setEmpresaId, adicionarEmpresa: empresa => setEmpresas(current => current.some(x => x.id === empresa.id) ? current : [...current, empresa]) }}>
      <div key={empresaId}>{children}</div>
    </Context.Provider>
  )
}
export function useEmpresa() {
  const ctx = useContext(Context)
  if (!ctx) throw new Error('Empresa indisponível.')
  return ctx
}
