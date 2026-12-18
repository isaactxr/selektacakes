import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { SESSION_COOKIE_NAME, encerrarSessaoPorToken, getSessionCookieOptions } from '@/lib/auth'

export async function POST() {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value
  if (token) await encerrarSessaoPorToken(token)

  const res = NextResponse.json({ ok: true })
  res.cookies.set(SESSION_COOKIE_NAME, '', {
    ...getSessionCookieOptions(new Date(0)),
    maxAge: 0,
  })
  return res
}

