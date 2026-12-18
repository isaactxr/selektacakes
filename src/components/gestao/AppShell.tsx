'use client'
import { EmpresaProvider, useEmpresa } from '@/features/gestao/EmpresaContext'
import type { Empresa } from '@/types/domain'
import LogoutButton from '@/app/sistema/LogoutButton'
import {
  AppShell as VisualShell,
  designNavigation,
} from '@/components/design-system/AppShell'
import {
  Field,
  PageHeader,
  Callout,
} from '@/components/design-system/components'

function Shell({
  children,
  nome,
}: {
  children: React.ReactNode
  nome: string
}) {
  const { empresas, empresaId, setEmpresaId } = useEmpresa()
  return (
    <VisualShell
      userName={nome}
      items={designNavigation}
      showDesignSystem={process.env.NODE_ENV === 'development'}
      companyPicker={
        <Field
          as="select"
          label="Empresa"
          value={empresaId}
          onChange={(e) => setEmpresaId(e.target.value)}
        >
          {empresas.map((e) => (
            <option value={e.id} key={e.id}>
              {e.nome}
            </option>
          ))}
        </Field>
      }
      footer={<LogoutButton designSystem />}
    >
      {empresas.length ? (
        children
      ) : (
        <>
          <PageHeader title="Acesso à empresa pendente" />
          <Callout>
            Solicite ao administrador a associação da sua conta a uma empresa.
          </Callout>
        </>
      )}
    </VisualShell>
  )
}
export default function AppShell({
  children,
  empresas,
  nome,
}: {
  children: React.ReactNode
  empresas: Empresa[]
  nome: string
}) {
  return (
    <EmpresaProvider empresas={empresas}>
      <Shell nome={nome}>{children}</Shell>
    </EmpresaProvider>
  )
}
