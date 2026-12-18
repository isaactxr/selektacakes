import { requirePageUser } from '@/lib/auth'
import AppShell from '@/components/gestao/AppShell'
import { getDatabase } from '@/lib/gestao/database'
import type { Empresa } from '@/types/domain'
import '@/features/gestao/styles.css'
import {cookies} from 'next/headers'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user=await requirePageUser(['admin'])
  const db=await getDatabase()
  const empresas=(await db.query<Empresa>('SELECT e.* FROM gestao.empresas e JOIN gestao.usuarios_empresas u ON u.empresa_id=e.id WHERE u.usuario_id=$1 ORDER BY e.id',[user.id])).rows
  const preferred=(await cookies()).get('gestao_empresa')?.value
  empresas.sort((a,b)=>Number(b.id===preferred)-Number(a.id===preferred))
  return <AppShell empresas={empresas} nome={user.nome}>{children}</AppShell>
}

