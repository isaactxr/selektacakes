# Landing Publica e Login Interno Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transformar `/` em landing publica e proteger as areas operacionais com login interno usando a tabela `usuarios` e perfis `admin`/`entregador`.

**Architecture:** A landing publica fica em `app/page.tsx`, o menu operacional atual vai para `/sistema`, e a autenticacao propria usa cookies `HttpOnly` com sessoes persistidas por `lib/db/index.ts`. A autorizacao combina middleware para redirecionamento rapido, layouts server-side para paginas e validacao obrigatoria nos route handlers.

**Tech Stack:** Next.js 14 App Router, React 18, TypeScript strict, Tailwind CSS, Supabase server-side com fallback JSON local, Node `crypto.scrypt`.

## Global Constraints

- UI em portugues do Brasil.
- Tabela de usuarios deve se chamar `usuarios`.
- Perfis aceitos: `admin` e `entregador`.
- Senhas nunca devem ser armazenadas em texto puro.
- Cliente nunca deve receber `senhaHash`, `tokenHash`, `SUPABASE_SERVICE_ROLE_KEY` ou segredo interno.
- Persistencia deve passar por `lib/db/index.ts`.
- Supabase e fallback JSON devem ser equivalentes.
- Como o projeto usa Next.js 14.2.3, usar `middleware.ts`, nao `proxy.ts`.
- APIs protegidas devem validar sessao e perfil server-side, mesmo com middleware.
- Rodar `npm run lint` e `npm run build` ao final.

---

## File Structure

- Modify: `C:/Users/Isaac/Downloads/selekta/types/index.ts`
  - Add `PerfilUsuario`, `Usuario`, `SessaoUsuario`, and public auth response types.
- Modify: `C:/Users/Isaac/Downloads/selekta/lib/db/index.ts`
  - Add Supabase/JSON persistence for `usuarios` and `sessoes`.
- Create: `C:/Users/Isaac/Downloads/selekta/lib/auth/index.ts`
  - Hash passwords, create sessions, validate cookies, enforce profiles.
- Modify: `C:/Users/Isaac/Downloads/selekta/supabase/schema.sql`
  - Add `usuarios`, `sessoes`, indexes, and RLS.
- Create: `C:/Users/Isaac/Downloads/selekta/app/api/auth/login/route.ts`
  - Login endpoint.
- Create: `C:/Users/Isaac/Downloads/selekta/app/api/auth/logout/route.ts`
  - Logout endpoint.
- Create: `C:/Users/Isaac/Downloads/selekta/app/api/auth/me/route.ts`
  - Current-user endpoint.
- Create: `C:/Users/Isaac/Downloads/selekta/middleware.ts`
  - Redirect private page requests without session cookie.
- Create: `C:/Users/Isaac/Downloads/selekta/app/login/page.tsx`
  - Login screen.
- Create: `C:/Users/Isaac/Downloads/selekta/app/sistema/page.tsx`
  - Authenticated operational menu, based on current `app/page.tsx`.
- Modify: `C:/Users/Isaac/Downloads/selekta/app/page.tsx`
  - Replace with the user's ready landing page.
- Create: `C:/Users/Isaac/Downloads/selekta/app/admin/layout.tsx`
  - Require admin profile for all `/admin/**` pages.
- Create: `C:/Users/Isaac/Downloads/selekta/app/rota/layout.tsx`
  - Require admin or entregador profile for `/rota`.
- Modify: `C:/Users/Isaac/Downloads/selekta/app/admin/page.tsx`
  - Change back links to `/sistema`.
- Modify: `C:/Users/Isaac/Downloads/selekta/app/rota/page.tsx`
  - Change back links to `/sistema`.
- Modify: `C:/Users/Isaac/Downloads/selekta/app/api/**/route.ts`
  - Add API authorization checks.
- Create: `C:/Users/Isaac/Downloads/selekta/scripts/criar-usuario.ts`
  - Local first-user/admin creation script.
- Modify: `C:/Users/Isaac/Downloads/selekta/package.json`
  - Add `criar-usuario` script.
- Modify: `C:/Users/Isaac/Downloads/selekta/AGENTS.md`
  - Document auth model and route protection rules.

---

### Task 1: Add Auth Types and Persistence

**Files:**
- Modify: `C:/Users/Isaac/Downloads/selekta/types/index.ts`
- Modify: `C:/Users/Isaac/Downloads/selekta/lib/db/index.ts`
- Modify: `C:/Users/Isaac/Downloads/selekta/supabase/schema.sql`

**Interfaces:**
- Produces: `PerfilUsuario`, `Usuario`, `SessaoUsuario`, `UsuarioPublico`
- Produces DB functions:
  - `lerUsuarios(opcoes?: { incluirInativos?: boolean }): Promise<Usuario[]>`
  - `salvarUsuarios(usuarios: Usuario[]): Promise<void>`
  - `buscarUsuarioPorUsuario(usuario: string): Promise<Usuario | null>`
  - `lerSessoes(): Promise<SessaoUsuario[]>`
  - `salvarSessoes(sessoes: SessaoUsuario[]): Promise<void>`
  - `removerSessoesExpiradas(): Promise<void>`

- [ ] **Step 1: Add shared auth types**

Add to `types/index.ts` after the inventory status/type declarations:

```ts
export type PerfilUsuario = 'admin' | 'entregador'

export interface Usuario {
  id: string
  nome: string
  usuario: string
  senhaHash: string
  perfil: PerfilUsuario
  ativo: boolean
  criadoEm: string
  atualizadoEm: string
}

export interface UsuarioPublico {
  id: string
  nome: string
  usuario: string
  perfil: PerfilUsuario
}

export interface SessaoUsuario {
  id: string
  usuarioId: string
  tokenHash: string
  criadoEm: string
  expiraEm: string
}
```

- [ ] **Step 2: Add DB row types and file constants**

In `lib/db/index.ts`, update the import:

```ts
import type {
  Pedido,
  Rota,
  EventoHistorico,
  Insumo,
  MovimentoEstoque,
  Usuario,
  SessaoUsuario,
} from '@/types'
```

Add constants beside the other JSON files:

```ts
const USUARIOS_FILE = path.join(DATA_DIR, 'usuarios.json')
const SESSOES_FILE = path.join(DATA_DIR, 'sessoes.json')
```

Add row types:

```ts
type UsuarioRow = {
  id: string
  nome: string
  usuario: string
  senha_hash: string
  perfil: Usuario['perfil']
  ativo: boolean
  criado_em: string
  atualizado_em: string
}

type SessaoRow = {
  id: string
  usuario_id: string
  token_hash: string
  criado_em: string
  expira_em: string
}
```

- [ ] **Step 3: Add DB converters**

Add near the other converter helpers:

```ts
function usuarioToRow(usuario: Usuario): UsuarioRow {
  return {
    id: usuario.id,
    nome: usuario.nome,
    usuario: usuario.usuario,
    senha_hash: usuario.senhaHash,
    perfil: usuario.perfil,
    ativo: usuario.ativo,
    criado_em: usuario.criadoEm,
    atualizado_em: usuario.atualizadoEm,
  }
}

function rowToUsuario(row: UsuarioRow): Usuario {
  return {
    id: row.id,
    nome: row.nome,
    usuario: row.usuario,
    senhaHash: row.senha_hash,
    perfil: row.perfil,
    ativo: row.ativo,
    criadoEm: row.criado_em,
    atualizadoEm: row.atualizado_em,
  }
}

function sessaoToRow(sessao: SessaoUsuario): SessaoRow {
  return {
    id: sessao.id,
    usuario_id: sessao.usuarioId,
    token_hash: sessao.tokenHash,
    criado_em: sessao.criadoEm,
    expira_em: sessao.expiraEm,
  }
}

function rowToSessao(row: SessaoRow): SessaoUsuario {
  return {
    id: row.id,
    usuarioId: row.usuario_id,
    tokenHash: row.token_hash,
    criadoEm: row.criado_em,
    expiraEm: row.expira_em,
  }
}
```

- [ ] **Step 4: Add DB functions**

Add after the event helpers or before the inventory section:

```ts
export async function lerUsuarios(opcoes?: { incluirInativos?: boolean }): Promise<Usuario[]> {
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdmin()
    const base = supabase.from('usuarios').select('*').order('nome', { ascending: true })
    const { data, error } = opcoes?.incluirInativos ? await base : await base.eq('ativo', true)

    if (error) throw error
    return (data as UsuarioRow[]).map(rowToUsuario)
  }

  ensureDataDir()
  if (!fs.existsSync(USUARIOS_FILE)) return []
  try {
    const raw = fs.readFileSync(USUARIOS_FILE, 'utf-8')
    const todos = JSON.parse(raw) as Usuario[]
    if (opcoes?.incluirInativos) return todos
    return todos.filter((usuario) => usuario.ativo)
  } catch {
    return []
  }
}

export async function salvarUsuarios(usuarios: Usuario[]): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdmin()
    const { error: deleteError } = await supabase.from('usuarios').delete().not('id', 'is', null)
    if (deleteError) throw deleteError

    if (usuarios.length > 0) {
      const { error: insertError } = await supabase.from('usuarios').insert(usuarios.map(usuarioToRow))
      if (insertError) throw insertError
    }
    return
  }

  ensureDataDir()
  fs.writeFileSync(USUARIOS_FILE, JSON.stringify(usuarios, null, 2), 'utf-8')
}

export async function buscarUsuarioPorUsuario(usuario: string): Promise<Usuario | null> {
  const alvo = usuario.trim().toLowerCase()

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdmin()
    const { data, error } = await supabase
      .from('usuarios')
      .select('*')
      .eq('usuario', alvo)
      .eq('ativo', true)
      .maybeSingle()

    if (error) throw error
    return data ? rowToUsuario(data as UsuarioRow) : null
  }

  const usuarios = await lerUsuarios()
  return usuarios.find((item) => item.usuario.toLowerCase() === alvo) ?? null
}

export async function lerSessoes(): Promise<SessaoUsuario[]> {
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdmin()
    const { data, error } = await supabase.from('sessoes').select('*').order('criado_em', { ascending: false })
    if (error) throw error
    return (data as SessaoRow[]).map(rowToSessao)
  }

  ensureDataDir()
  if (!fs.existsSync(SESSOES_FILE)) return []
  try {
    const raw = fs.readFileSync(SESSOES_FILE, 'utf-8')
    return JSON.parse(raw) as SessaoUsuario[]
  } catch {
    return []
  }
}

export async function salvarSessoes(sessoes: SessaoUsuario[]): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdmin()
    const { error: deleteError } = await supabase.from('sessoes').delete().not('id', 'is', null)
    if (deleteError) throw deleteError

    if (sessoes.length > 0) {
      const { error: insertError } = await supabase.from('sessoes').insert(sessoes.map(sessaoToRow))
      if (insertError) throw insertError
    }
    return
  }

  ensureDataDir()
  fs.writeFileSync(SESSOES_FILE, JSON.stringify(sessoes, null, 2), 'utf-8')
}

export async function removerSessoesExpiradas(): Promise<void> {
  const agora = new Date().toISOString()
  const sessoes = await lerSessoes()
  const ativas = sessoes.filter((sessao) => sessao.expiraEm > agora)
  if (ativas.length !== sessoes.length) await salvarSessoes(ativas)
}
```

- [ ] **Step 5: Add Supabase schema**

Append to `supabase/schema.sql`:

```sql
create table if not exists public.usuarios (
  id text primary key,
  nome text not null,
  usuario text not null unique,
  senha_hash text not null,
  perfil text not null check (perfil in ('admin', 'entregador')),
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table if not exists public.sessoes (
  id text primary key,
  usuario_id text not null references public.usuarios(id) on delete cascade,
  token_hash text not null unique,
  criado_em timestamptz not null default now(),
  expira_em timestamptz not null
);

create index if not exists usuarios_usuario_idx on public.usuarios (usuario);
create index if not exists usuarios_ativo_idx on public.usuarios (ativo);
create index if not exists sessoes_token_hash_idx on public.sessoes (token_hash);
create index if not exists sessoes_usuario_id_idx on public.sessoes (usuario_id);
create index if not exists sessoes_expira_em_idx on public.sessoes (expira_em);

alter table public.usuarios enable row level security;
alter table public.sessoes enable row level security;
```

- [ ] **Step 6: Run type check via build**

Run: `npm run build`

Expected: build may fail because auth helpers/routes are not yet implemented if later tasks are not done. If this task is implemented alone, run `npm run lint` instead and expect no new lint errors from touched files.

- [ ] **Step 7: Commit**

```bash
git add types/index.ts lib/db/index.ts supabase/schema.sql
git commit -m "feat: add auth persistence models"
```

---

### Task 2: Create Auth Helpers

**Files:**
- Create: `C:/Users/Isaac/Downloads/selekta/lib/auth/index.ts`

**Interfaces:**
- Consumes DB functions from Task 1.
- Produces:
  - `SESSION_COOKIE_NAME`
  - `hashSenha(senha: string): Promise<string>`
  - `verificarSenha(senha: string, senhaHash: string): Promise<boolean>`
  - `criarSessao(usuarioId: string): Promise<string>`
  - `encerrarSessaoPorToken(token: string): Promise<void>`
  - `obterUsuarioPorToken(token?: string): Promise<UsuarioPublico | null>`
  - `requireApiUser(perfis?: PerfilUsuario[]): Promise<UsuarioPublico | NextResponse>`
  - `requirePageUser(perfis?: PerfilUsuario[]): Promise<UsuarioPublico>`

- [ ] **Step 1: Create password and token primitives**

Create `lib/auth/index.ts`:

```ts
import crypto from 'crypto'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { NextResponse } from 'next/server'
import type { PerfilUsuario, SessaoUsuario, Usuario, UsuarioPublico } from '@/types'
import {
  buscarUsuarioPorUsuario,
  lerSessoes,
  lerUsuarios,
  removerSessoesExpiradas,
  salvarSessoes,
} from '@/lib/db'

export const SESSION_COOKIE_NAME = 'selekta_session'
const SESSION_DAYS = 7
const SCRYPT_KEYLEN = 64

function usuarioPublico(usuario: Usuario): UsuarioPublico {
  return {
    id: usuario.id,
    nome: usuario.nome,
    usuario: usuario.usuario,
    perfil: usuario.perfil,
  }
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex')
}

export function gerarTokenSessao(): string {
  return crypto.randomBytes(32).toString('base64url')
}

export async function hashSenha(senha: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(senha, salt, SCRYPT_KEYLEN, (error, key) => {
      if (error) reject(error)
      else resolve(key as Buffer)
    })
  })
  return `scrypt:${salt}:${derived.toString('hex')}`
}

export async function verificarSenha(senha: string, senhaHash: string): Promise<boolean> {
  const [algoritmo, salt, hash] = senhaHash.split(':')
  if (algoritmo !== 'scrypt' || !salt || !hash) return false

  const derived = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(senha, salt, SCRYPT_KEYLEN, (error, key) => {
      if (error) reject(error)
      else resolve(key as Buffer)
    })
  })

  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), derived)
}
```

- [ ] **Step 2: Add session helpers**

Append:

```ts
export async function autenticarUsuario(usuario: string, senha: string): Promise<UsuarioPublico | null> {
  const encontrado = await buscarUsuarioPorUsuario(usuario)
  if (!encontrado || !encontrado.ativo) return null

  const senhaOk = await verificarSenha(senha, encontrado.senhaHash)
  if (!senhaOk) return null

  return usuarioPublico(encontrado)
}

export async function criarSessao(usuarioId: string): Promise<string> {
  await removerSessoesExpiradas()

  const agora = new Date()
  const expira = new Date(agora)
  expira.setDate(expira.getDate() + SESSION_DAYS)

  const token = gerarTokenSessao()
  const sessao: SessaoUsuario = {
    id: crypto.randomUUID(),
    usuarioId,
    tokenHash: hashToken(token),
    criadoEm: agora.toISOString(),
    expiraEm: expira.toISOString(),
  }

  const sessoes = await lerSessoes()
  sessoes.unshift(sessao)
  await salvarSessoes(sessoes)
  return token
}

export async function encerrarSessaoPorToken(token: string): Promise<void> {
  const tokenHash = hashToken(token)
  const sessoes = await lerSessoes()
  await salvarSessoes(sessoes.filter((sessao) => sessao.tokenHash !== tokenHash))
}

export async function obterUsuarioPorToken(token?: string): Promise<UsuarioPublico | null> {
  if (!token) return null

  await removerSessoesExpiradas()
  const tokenHash = hashToken(token)
  const sessoes = await lerSessoes()
  const sessao = sessoes.find((item) => item.tokenHash === tokenHash)
  if (!sessao || sessao.expiraEm <= new Date().toISOString()) return null

  const usuarios = await lerUsuarios()
  const usuario = usuarios.find((item) => item.id === sessao.usuarioId && item.ativo)
  return usuario ? usuarioPublico(usuario) : null
}
```

- [ ] **Step 3: Add cookie and authorization helpers**

Append:

```ts
function perfilPermitido(usuario: UsuarioPublico, perfis?: PerfilUsuario[]): boolean {
  if (!perfis || perfis.length === 0) return true
  return perfis.includes(usuario.perfil)
}

export function getSessionCookieOptions(expiraEm?: Date) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiraEm,
  }
}

export async function getCurrentUser(): Promise<UsuarioPublico | null> {
  const token = cookies().get(SESSION_COOKIE_NAME)?.value
  return obterUsuarioPorToken(token)
}

export async function requirePageUser(perfis?: PerfilUsuario[]): Promise<UsuarioPublico> {
  const usuario = await getCurrentUser()
  if (!usuario) redirect('/login')
  if (!perfilPermitido(usuario, perfis)) redirect('/sistema')
  return usuario
}

export async function requireApiUser(perfis?: PerfilUsuario[]): Promise<UsuarioPublico | NextResponse> {
  const usuario = await getCurrentUser()
  if (!usuario) {
    return NextResponse.json({ erro: 'Nao autenticado.' }, { status: 401 })
  }
  if (!perfilPermitido(usuario, perfis)) {
    return NextResponse.json({ erro: 'Acesso nao permitido.' }, { status: 403 })
  }
  return usuario
}
```

- [ ] **Step 4: Commit**

```bash
git add lib/auth/index.ts
git commit -m "feat: add internal auth helpers"
```

---

### Task 3: Add Auth API Routes

**Files:**
- Create: `C:/Users/Isaac/Downloads/selekta/app/api/auth/login/route.ts`
- Create: `C:/Users/Isaac/Downloads/selekta/app/api/auth/logout/route.ts`
- Create: `C:/Users/Isaac/Downloads/selekta/app/api/auth/me/route.ts`

**Interfaces:**
- Consumes auth helpers from Task 2.
- Produces login/logout/me endpoints for the UI.

- [ ] **Step 1: Create login route**

Create `app/api/auth/login/route.ts`:

```ts
import { NextRequest, NextResponse } from 'next/server'
import {
  SESSION_COOKIE_NAME,
  autenticarUsuario,
  criarSessao,
  getSessionCookieOptions,
} from '@/lib/auth'

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null)
  const usuario = typeof body?.usuario === 'string' ? body.usuario.trim().toLowerCase() : ''
  const senha = typeof body?.senha === 'string' ? body.senha : ''

  if (!usuario || !senha) {
    return NextResponse.json({ erro: 'Informe usuario e senha.' }, { status: 400 })
  }

  const autenticado = await autenticarUsuario(usuario, senha)
  if (!autenticado) {
    return NextResponse.json({ erro: 'Usuario ou senha invalidos.' }, { status: 401 })
  }

  const token = await criarSessao(autenticado.id)
  const expiraEm = new Date()
  expiraEm.setDate(expiraEm.getDate() + 7)

  const res = NextResponse.json({ usuario: autenticado })
  res.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions(expiraEm))
  return res
}
```

- [ ] **Step 2: Create logout route**

Create `app/api/auth/logout/route.ts`:

```ts
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { SESSION_COOKIE_NAME, encerrarSessaoPorToken, getSessionCookieOptions } from '@/lib/auth'

export async function POST() {
  const token = cookies().get(SESSION_COOKIE_NAME)?.value
  if (token) await encerrarSessaoPorToken(token)

  const res = NextResponse.json({ ok: true })
  res.cookies.set(SESSION_COOKIE_NAME, '', {
    ...getSessionCookieOptions(new Date(0)),
    maxAge: 0,
  })
  return res
}
```

- [ ] **Step 3: Create me route**

Create `app/api/auth/me/route.ts`:

```ts
import { NextResponse } from 'next/server'
import { requireApiUser } from '@/lib/auth'

export async function GET() {
  const usuario = await requireApiUser()
  if (usuario instanceof NextResponse) return usuario
  return NextResponse.json({ usuario })
}
```

- [ ] **Step 4: Commit**

```bash
git add app/api/auth/login/route.ts app/api/auth/logout/route.ts app/api/auth/me/route.ts
git commit -m "feat: add auth api routes"
```

---

### Task 4: Add Login, Landing, and Protected Page Shells

**Files:**
- Create: `C:/Users/Isaac/Downloads/selekta/middleware.ts`
- Create: `C:/Users/Isaac/Downloads/selekta/app/login/page.tsx`
- Create: `C:/Users/Isaac/Downloads/selekta/app/sistema/page.tsx`
- Modify: `C:/Users/Isaac/Downloads/selekta/app/page.tsx`
- Create: `C:/Users/Isaac/Downloads/selekta/app/admin/layout.tsx`
- Create: `C:/Users/Isaac/Downloads/selekta/app/rota/layout.tsx`
- Modify: `C:/Users/Isaac/Downloads/selekta/app/admin/page.tsx`
- Modify: `C:/Users/Isaac/Downloads/selekta/app/rota/page.tsx`

**Interfaces:**
- Consumes `requirePageUser()` and `SESSION_COOKIE_NAME`.
- Produces protected route shells and public login flow.

- [ ] **Step 1: Add middleware for private pages**

Create `middleware.ts`:

```ts
import { NextRequest, NextResponse } from 'next/server'
import { SESSION_COOKIE_NAME } from '@/lib/auth'

const PRIVATE_PREFIXES = ['/sistema', '/admin', '/rota']

export function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname
  const isPrivate = PRIVATE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))

  if (!isPrivate) return NextResponse.next()

  const hasSessionCookie = Boolean(request.cookies.get(SESSION_COOKIE_NAME)?.value)
  if (hasSessionCookie) return NextResponse.next()

  const loginUrl = new URL('/login', request.url)
  loginUrl.searchParams.set('proxima', pathname)
  return NextResponse.redirect(loginUrl)
}

export const config = {
  matcher: ['/sistema/:path*', '/admin/:path*', '/rota/:path*'],
}
```

- [ ] **Step 2: Create admin and route layouts**

Create `app/admin/layout.tsx`:

```tsx
import { requirePageUser } from '@/lib/auth'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requirePageUser(['admin'])
  return children
}
```

Create `app/rota/layout.tsx`:

```tsx
import { requirePageUser } from '@/lib/auth'

export default async function RotaLayout({ children }: { children: React.ReactNode }) {
  await requirePageUser(['admin', 'entregador'])
  return children
}
```

- [ ] **Step 3: Move current home menu to `/sistema`**

Copy the current content of `app/page.tsx` into `app/sistema/page.tsx` and add:

```tsx
import { requirePageUser } from '@/lib/auth'
```

Make the page async:

```tsx
export default async function SistemaPage() {
  const usuario = await requirePageUser()
  const ano = new Date().getFullYear()

  return (
    <main className="flex flex-col items-center justify-center min-h-screen px-6 py-12">
      {/* Keep the existing operational menu here. */}
      <p className="mt-4 text-xs text-gray-500">Logado como {usuario.nome}</p>
      <form action="/api/auth/logout" method="post" className="mt-4">
        <button className="btn-secondary" type="submit">Sair</button>
      </form>
      <p className="mt-12 text-xs text-gray-400">Selekta Cakes © {ano}</p>
    </main>
  )
}
```

When integrating, keep the existing cards and change the footer from inline `new Date()` in JSX to the `ano` variable.

- [ ] **Step 4: Replace `/` with landing**

Replace `app/page.tsx` with the ready landing page supplied by the user. The landing must include a link to `/login`:

```tsx
import Link from 'next/link'

export default function Home() {
  return (
    <main className="min-h-screen bg-brand-50 px-6 py-12">
      {/* Insert landing page pronta aqui. */}
      <Link href="/login" className="btn-primary inline-flex w-auto px-6">
        Entrar no sistema
      </Link>
    </main>
  )
}
```

- [ ] **Step 5: Create login page**

Create `app/login/page.tsx` as a client component:

```tsx
'use client'

import { FormEvent, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'

export default function LoginPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [usuario, setUsuario] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErro('')
    setCarregando(true)

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usuario, senha }),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => null)
        throw new Error(data?.erro ?? 'Nao foi possivel entrar.')
      }

      router.replace(searchParams.get('proxima') || '/sistema')
      router.refresh()
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Nao foi possivel entrar.')
    } finally {
      setCarregando(false)
    }
  }

  return (
    <main className="min-h-screen bg-brand-50 px-4 py-10 flex items-center justify-center">
      <form onSubmit={handleSubmit} className="card w-full max-w-sm">
        <h1 className="text-2xl font-bold text-gray-800">Entrar</h1>
        <p className="text-sm text-gray-500 mt-1">Acesse o sistema Selekta Cakes.</p>

        {erro && <div className="mt-4 rounded-xl bg-red-100 p-3 text-sm font-medium text-red-600">{erro}</div>}

        <div className="mt-5">
          <label className="label">Usuario</label>
          <input className="input" value={usuario} onChange={(e) => setUsuario(e.target.value)} autoComplete="username" />
        </div>

        <div className="mt-4">
          <label className="label">Senha</label>
          <input className="input" type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" />
        </div>

        <button className="btn-primary mt-6" type="submit" disabled={carregando}>
          {carregando ? 'Entrando...' : 'Entrar'}
        </button>
      </form>
    </main>
  )
}
```

- [ ] **Step 6: Update links back to the internal menu**

In `app/admin/page.tsx`, change:

```tsx
<Link href="/" className="text-brand-400 text-2xl">←</Link>
```

to:

```tsx
<Link href="/sistema" className="text-brand-400 text-2xl">←</Link>
```

In `app/rota/page.tsx`, make the same replacement.

- [ ] **Step 7: Commit**

```bash
git add middleware.ts app/login/page.tsx app/sistema/page.tsx app/page.tsx app/admin/layout.tsx app/rota/layout.tsx app/admin/page.tsx app/rota/page.tsx
git commit -m "feat: add login-protected page shells"
```

---

### Task 5: Protect Existing API Routes

**Files:**
- Modify each existing `app/api/**/route.ts` except `app/api/auth/**`.

**Interfaces:**
- Consumes `requireApiUser(perfis?: PerfilUsuario[])`.
- Produces `401` for unauthenticated requests and `403` for wrong profile.

- [ ] **Step 1: Add admin guard to pedido APIs**

In:

- `app/api/pedidos/route.ts`
- `app/api/pedidos/[id]/route.ts`

Import:

```ts
import { NextResponse } from 'next/server'
import { requireApiUser } from '@/lib/auth'
```

At the start of every exported handler, add:

```ts
const usuario = await requireApiUser(['admin'])
if (usuario instanceof NextResponse) return usuario
```

- [ ] **Step 2: Add admin guard to inventory and history APIs**

In:

- `app/api/insumos/route.ts`
- `app/api/insumos/[id]/route.ts`
- `app/api/insumos/[id]/movimentacoes/route.ts`
- `app/api/historico/route.ts`
- `app/api/rotas/route.ts`

Add the same `admin` guard from Step 1 at the start of each exported handler.

- [ ] **Step 3: Add mixed route guard to route execution APIs**

In `app/api/rota/route.ts`:

```ts
export async function GET() {
  const usuario = await requireApiUser(['admin', 'entregador'])
  if (usuario instanceof NextResponse) return usuario

  // existing GET body
}

export async function POST(req: NextRequest) {
  const usuario = await requireApiUser(['admin'])
  if (usuario instanceof NextResponse) return usuario

  // existing POST body
}
```

In:

- `app/api/rota/[id]/iniciar/route.ts`
- `app/api/rota/[id]/concluir-parada/route.ts`

Add:

```ts
const usuario = await requireApiUser(['admin', 'entregador'])
if (usuario instanceof NextResponse) return usuario
```

- [ ] **Step 4: Use logged user name where appropriate**

In `app/api/insumos/[id]/movimentacoes/route.ts`, if the handler currently accepts or defaults `usuarioResponsavel`, prefer the authenticated name:

```ts
usuarioResponsavel: usuario.nome,
```

Keep existing request parsing for other fields.

- [ ] **Step 5: Commit**

```bash
git add app/api
git commit -m "feat: protect operational api routes"
```

---

### Task 6: Add First-User Script and Docs

**Files:**
- Create: `C:/Users/Isaac/Downloads/selekta/scripts/criar-usuario.ts`
- Modify: `C:/Users/Isaac/Downloads/selekta/package.json`
- Modify: `C:/Users/Isaac/Downloads/selekta/package-lock.json`
- Modify: `C:/Users/Isaac/Downloads/selekta/AGENTS.md`

**Interfaces:**
- Consumes `hashSenha()` and `salvarUsuarios()`.
- Produces CLI command `npm run criar-usuario -- --nome "..." --usuario "..." --senha "..." --perfil admin`.

- [ ] **Step 1: Add script**

Create `scripts/criar-usuario.ts`:

```ts
import crypto from 'crypto'
import { lerUsuarios, salvarUsuarios } from '../lib/db'
import { hashSenha } from '../lib/auth'
import type { PerfilUsuario, Usuario } from '../types'

function getArg(nome: string): string | undefined {
  const prefixo = `--${nome}=`
  const inline = process.argv.find((arg) => arg.startsWith(prefixo))
  if (inline) return inline.slice(prefixo.length)

  const index = process.argv.indexOf(`--${nome}`)
  return index >= 0 ? process.argv[index + 1] : undefined
}

async function main() {
  const nome = getArg('nome')
  const usuario = getArg('usuario')?.trim().toLowerCase()
  const senha = getArg('senha')
  const perfil = getArg('perfil') as PerfilUsuario | undefined

  if (!nome || !usuario || !senha || !perfil) {
    throw new Error('Uso: npm run criar-usuario -- --nome "Administrador" --usuario admin --senha "senha-forte" --perfil admin')
  }

  if (!['admin', 'entregador'].includes(perfil)) {
    throw new Error('Perfil deve ser admin ou entregador.')
  }

  const usuarios = await lerUsuarios({ incluirInativos: true })
  if (usuarios.some((item) => item.usuario.toLowerCase() === usuario)) {
    throw new Error('Ja existe um usuario com esse login.')
  }

  const agora = new Date().toISOString()
  const novoUsuario: Usuario = {
    id: crypto.randomUUID(),
    nome,
    usuario,
    senhaHash: await hashSenha(senha),
    perfil,
    ativo: true,
    criadoEm: agora,
    atualizadoEm: agora,
  }

  usuarios.push(novoUsuario)
  await salvarUsuarios(usuarios)
  console.log(`Usuario ${usuario} criado com perfil ${perfil}.`)
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
```

- [ ] **Step 2: Add script runner dependency**

Run:

```bash
npm install --save-dev tsx
```

Expected: `package.json` and `package-lock.json` include `tsx` as a dev dependency.

- [ ] **Step 3: Add npm script**

In `package.json`, add:

```json
"criar-usuario": "tsx scripts/criar-usuario.ts"
```

- [ ] **Step 4: Document auth in AGENTS.md**

Add a section:

```md
## Autenticacao e Perfis

- A landing publica fica em `/`.
- O menu operacional autenticado fica em `/sistema`.
- Usuarios internos ficam em `usuarios`, com perfis `admin` e `entregador`.
- Sessoes ficam em `sessoes` e sao gravadas em cookie `HttpOnly`.
- `admin` acessa administracao, estoque, historico, rotas e execucao de rota.
- `entregador` acessa `/rota` e as APIs de execucao de rota.
- Novas APIs operacionais devem chamar `requireApiUser` com perfis explicitos.
- Novas paginas internas devem validar sessao em layout ou server component.
```

- [ ] **Step 5: Commit**

```bash
git add scripts/criar-usuario.ts package.json package-lock.json AGENTS.md
git commit -m "chore: document and script internal users"
```

---

### Task 7: Verification

**Files:**
- No planned source edits.

**Interfaces:**
- Consumes complete implementation from Tasks 1-6.
- Produces verified working auth flow.

- [ ] **Step 1: Create local admin**

Run:

```bash
npm run criar-usuario -- --nome "Administrador" --usuario admin --senha "senha-forte" --perfil admin
```

Expected:

```text
Usuario admin criado com perfil admin.
```

- [ ] **Step 2: Create local delivery user**

Run:

```bash
npm run criar-usuario -- --nome "Entregador" --usuario entregador --senha "senha-forte" --perfil entregador
```

Expected:

```text
Usuario entregador criado com perfil entregador.
```

- [ ] **Step 3: Run lint**

Run:

```bash
npm run lint
```

Expected: lint completes without errors.

- [ ] **Step 4: Run production build**

Run:

```bash
npm run build
```

Expected: build completes without TypeScript or Next.js errors.

- [ ] **Step 5: Manual browser checks**

Run:

```bash
npm run dev
```

Expected:

- `http://localhost:3000/` shows the landing.
- `http://localhost:3000/admin` redirects to `/login?proxima=/admin` without a cookie.
- Admin login reaches `/sistema`.
- Admin can open `/admin` and `/rota`.
- Entregador can open `/rota`.
- Entregador attempting `/admin` returns to `/sistema`.
- Logout removes access.

- [ ] **Step 6: API checks**

Without cookie, call:

```bash
curl -i http://localhost:3000/api/pedidos
```

Expected: `401`.

With an entregador session cookie, call:

```bash
curl -i http://localhost:3000/api/pedidos
```

Expected: `403`.

With an admin session cookie, call:

```bash
curl -i http://localhost:3000/api/pedidos
```

Expected: `200`.

- [ ] **Step 7: Final commit**

If verification caused fixes, commit them:

```bash
git add .
git commit -m "fix: verify internal login flow"
```

If no fixes were needed, do not create an empty commit.

---

## Self-Review

- Spec coverage: landing, `/sistema`, login, `usuarios`, profiles, API protection, Supabase schema, JSON fallback, first-user script, AGENTS update, lint and build are covered.
- Placeholder scan: no marker words or unspecified implementation sections remain.
- Type consistency: `PerfilUsuario`, `Usuario`, `SessaoUsuario`, and `UsuarioPublico` are defined in Task 1 and consumed consistently in later tasks.
- Version fit: plan uses `middleware.ts` because the repo is on Next.js 14.
- Security fit: middleware is only a redirect convenience; layouts and APIs perform server-side validation.
