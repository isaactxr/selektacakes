import { requirePageUser } from '@/lib/auth'
import DesignSystemDemo from '@/components/design-system/DesignSystemDemo'

export default async function DesignSystemPage() {
  const user = await requirePageUser(['admin'])
  return <DesignSystemDemo userName={user.nome} />
}
