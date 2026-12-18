import { NextRequest, NextResponse } from 'next/server'
import { SESSION_COOKIE_NAME } from '@/lib/auth/session'
import {assertOrigin} from '@/lib/gestao/access'

const PRIVATE_PREFIXES = ['/sistema', '/admin', '/rota']

export function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname
  if (pathname.startsWith('/api/') && !['GET','HEAD','OPTIONS'].includes(request.method)) {
    try{assertOrigin(request)}catch{return NextResponse.json({error:'Origem não permitida.',code:'ORIGEM_INVALIDA'},{status:403})}
  }
  const isPrivate = PRIVATE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  )

  if (!isPrivate || request.cookies.get(SESSION_COOKIE_NAME)?.value) {
    return NextResponse.next()
  }

  const loginUrl = new URL('/login', request.url)
  loginUrl.searchParams.set('proxima', pathname)
  return NextResponse.redirect(loginUrl)
}

export const config = {
  matcher: ['/sistema/:path*', '/admin/:path*', '/rota/:path*', '/api/:path*'],
}
