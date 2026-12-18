import { NextResponse } from 'next/server'
import { requireApiUser } from '@/lib/auth'

export async function GET() {
  const usuario = await requireApiUser()
  if (usuario instanceof NextResponse) return usuario
  return NextResponse.json({ usuario })
}
