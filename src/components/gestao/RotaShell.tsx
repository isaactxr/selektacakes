'use client'
import { useState } from 'react'
import { Card, EmptyState, Field } from '@/components/design-system/components'
import './RotaShell.css'
import type { Empresa } from '@/types/domain'
import { configurarEscopoRota, limparEstadoRota } from '@/lib/storage'
export default function RotaShell({
  children,
  empresas,
  initial,
  userId,
}: {
  children: React.ReactNode
  empresas: Empresa[]
  initial: string
  userId: string
}) {
  const [company, setCompany] = useState(initial)
  configurarEscopoRota(userId, company)
  return (
    <div className="sc-root sc-delivery-shell">
      <div className="sc-delivery-content sc-stack">
        <Card>
          <Field as="select" label="Empresa"
            value={company}
            onChange={(e) => {
              limparEstadoRota()
              document.cookie = `gestao_empresa=${e.target.value}; Path=/; SameSite=Lax`
              setCompany(e.target.value)
            }}
          >
            {empresas.map((x) => (
              <option value={x.id} key={x.id}>
                {x.nome}
              </option>
            ))}
          </Field>
        </Card>
        {empresas.length ? (
        <main key={company}>{children}</main>
        ) : (
        <Card><EmptyState title="Nenhuma empresa autorizada" description="Solicite acesso ao administrador para consultar as entregas." /></Card>
        )}
      </div>
    </div>
  )
}
