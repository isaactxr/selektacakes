import { requirePageUser } from '@/lib/auth'
import {getDatabase} from '@/lib/gestao/database'
import RotaShell from '@/components/gestao/RotaShell'
import {cookies} from 'next/headers'
import type {Empresa} from '@/types/domain'

export default async function RotaLayout({ children }: { children: React.ReactNode }) {
  const user=await requirePageUser(['admin', 'entregador'])
  const db=await getDatabase()
  const empresas=(await db.query<Empresa>('SELECT e.* FROM gestao.empresas e JOIN gestao.usuarios_empresas u ON u.empresa_id=e.id WHERE u.usuario_id=$1 ORDER BY e.id',[user.id])).rows
  const selected=(await cookies()).get('gestao_empresa')?.value
  return <RotaShell userId={user.id} empresas={empresas} initial={empresas.find(x=>x.id===selected)?.id||empresas[0]?.id||''}>{children}</RotaShell>
}

