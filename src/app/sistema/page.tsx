import {redirect} from 'next/navigation'
import {requirePageUser} from '@/lib/auth'
export default async function Sistema(){const user=await requirePageUser();redirect(user.perfil==='admin'?'/admin/dashboard':'/rota')}
