# Navegacao Interna Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Padronizar a navegacao das telas internas autenticadas sem alterar a landing page publica `/`.

**Architecture:** Criar componentes reutilizaveis para cabecalho e navegacao de modulos em `components/`, depois substituir os cabecalhos repetidos nas telas internas. As paginas de modulo apontam para `/sistema`; paginas filhas apontam para seu modulo pai.

**Tech Stack:** Next.js 14 App Router, React 18, TypeScript strict, Tailwind CSS, componentes client-side existentes.

## Global Constraints

- A landing publica em `/` nao faz parte desta mudanca.
- O menu inicial interno e sempre `/sistema`.
- A area de pedidos e identificada como `Pedidos`, nao como destino generico de administracao.
- Paginas de modulo voltam ao menu interno.
- Paginas filhas voltam ao modulo pai.
- Nao sera adicionada nova dependencia visual nesta mudanca.
- O projeto nao possui biblioteca de icones instalada; por isso, a primeira implementacao deve usar texto curto e estilos Tailwind existentes.
- Textos da UI devem permanecer em portugues do Brasil.
- Rodar `npm run lint` antes de finalizar.

---

## File Structure

- Create `components/InternalHeader.tsx`: cabecalho compartilhado com botao de retorno/menu, titulo, subtitulo, acao opcional e area opcional de navegacao.
- Create `components/InternalNav.tsx`: navegacao horizontal rolavel entre modulos administrativos, com destaque para rota ativa via `usePathname`.
- Modify `app/admin/page.tsx`: trocar cabecalho manual por `InternalHeader`, renomear tela para `Pedidos`, remover links soltos do topo.
- Modify `app/admin/estoque/page.tsx`: usar `InternalHeader`, voltar para `/sistema`, manter acoes principais no corpo.
- Modify `app/admin/historico/page.tsx`: usar `InternalHeader`, manter `Exportar CSV` como acao.
- Modify `app/admin/rotas/page.tsx`: usar `InternalHeader`.
- Modify `app/admin/usuarios/page.tsx`: usar `InternalHeader`.
- Modify `app/admin/estoque/consumir/page.tsx`: usar `InternalHeader` de pagina filha, voltar para `/admin/estoque`.
- Modify `app/admin/estoque/[id]/page.tsx`: usar `InternalHeader` de pagina filha, voltar para `/admin/estoque`.
- Modify `app/admin/rotas/[id]/page.tsx`: usar `InternalHeader` de pagina filha, voltar para `/admin/rotas`.
- Modify `app/admin/pedidos/[id]/page.tsx`: usar `InternalHeader` de pagina filha, voltar para `/admin`.
- Modify `app/rota/page.tsx`: alinhar rotulos de retorno para `/sistema` nas telas que possuem link.

---

### Task 1: Shared Internal Navigation Components

**Files:**
- Create: `components/InternalHeader.tsx`
- Create: `components/InternalNav.tsx`

**Interfaces:**
- Produces:
  - `InternalHeader(props: InternalHeaderProps): JSX.Element`
  - `InternalNav(): JSX.Element`
  - `InternalHeaderProps = { title: string; subtitle?: string; backHref?: string; backLabel?: string; action?: React.ReactNode; children?: React.ReactNode }`
- Consumes: `next/link`, `next/navigation`, React `ReactNode`.

- [ ] **Step 1: Create `InternalHeader`**

Use `apply_patch` to add `components/InternalHeader.tsx`:

```tsx
import Link from 'next/link'
import type { ReactNode } from 'react'

type InternalHeaderProps = {
  title: string
  subtitle?: string
  backHref?: string
  backLabel?: string
  action?: ReactNode
  children?: ReactNode
}

export default function InternalHeader({
  title,
  subtitle,
  backHref = '/sistema',
  backLabel = 'Menu',
  action,
  children,
}: InternalHeaderProps) {
  return (
    <header className="sticky top-0 z-10 border-b border-gray-100 bg-white">
      <div className="px-4 py-4">
        <div className="mx-auto flex max-w-6xl items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <Link
              href={backHref}
              className="mt-0.5 inline-flex h-9 shrink-0 items-center rounded-xl border border-brand-100 bg-brand-50 px-3 text-sm font-semibold text-brand-700 transition-colors hover:bg-brand-100"
            >
              {backLabel}
            </Link>
            <div className="min-w-0">
              <h1 className="truncate font-bold leading-tight text-gray-800">{title}</h1>
              {subtitle && <p className="mt-0.5 text-xs text-gray-400">{subtitle}</p>}
            </div>
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
        {children && <div className="mx-auto mt-3 max-w-6xl">{children}</div>}
      </div>
    </header>
  )
}
```

- [ ] **Step 2: Create `InternalNav`**

Use `apply_patch` to add `components/InternalNav.tsx`:

```tsx
'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const NAV_ITEMS = [
  { href: '/admin', label: 'Pedidos', match: (path: string) => path === '/admin' || path.startsWith('/admin/pedidos') },
  { href: '/admin/estoque', label: 'Estoque', match: (path: string) => path.startsWith('/admin/estoque') },
  { href: '/admin/rotas', label: 'Rotas', match: (path: string) => path.startsWith('/admin/rotas') },
  { href: '/admin/historico', label: 'Historico', match: (path: string) => path.startsWith('/admin/historico') },
  { href: '/admin/usuarios', label: 'Usuarios', match: (path: string) => path.startsWith('/admin/usuarios') },
]

export default function InternalNav() {
  const pathname = usePathname()

  return (
    <nav aria-label="Navegacao interna" className="-mx-1 overflow-x-auto pb-1">
      <div className="flex min-w-max gap-2 px-1">
        {NAV_ITEMS.map((item) => {
          const active = item.match(pathname)
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={`rounded-xl border px-3 py-2 text-sm font-semibold transition-colors ${
                active
                  ? 'border-brand-300 bg-brand-100 text-brand-800'
                  : 'border-gray-200 bg-white text-gray-600 hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700'
              }`}
            >
              {item.label}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
```

- [ ] **Step 3: Verify TypeScript imports**

Run: `npm run lint`

Expected: either PASS, or existing unrelated lint output. There should be no errors mentioning `InternalHeader.tsx` or `InternalNav.tsx`.

- [ ] **Step 4: Commit**

Run:

```bash
git add components/InternalHeader.tsx components/InternalNav.tsx
git commit -m "feat: add internal navigation components"
```

Expected: commit succeeds with only the two new component files.

---

### Task 2: Apply Shared Header to Module Pages

**Files:**
- Modify: `app/admin/page.tsx`
- Modify: `app/admin/estoque/page.tsx`
- Modify: `app/admin/historico/page.tsx`
- Modify: `app/admin/rotas/page.tsx`
- Modify: `app/admin/usuarios/page.tsx`

**Interfaces:**
- Consumes:
  - `InternalHeader` from `@/components/InternalHeader`
  - `InternalNav` from `@/components/InternalNav`
- Produces: module pages whose primary return target is `/sistema` and whose module navigation is consistent.

- [ ] **Step 1: Update imports on module pages**

For each module page listed above, add imports as needed:

```tsx
import InternalHeader from '@/components/InternalHeader'
import InternalNav from '@/components/InternalNav'
```

Keep existing `Link` imports only where the page still renders links in the main content or action area.

- [ ] **Step 2: Replace `app/admin/page.tsx` header and top links**

Replace the current `<header ...>` block with:

```tsx
<InternalHeader title="Pedidos" subtitle="Cadastro, acompanhamento e geracao de rotas">
  <InternalNav />
</InternalHeader>
```

Remove the `div` immediately inside `<main>` that contains links to `Historico de operacoes`, `Controle de insumos`, `Consumo rapido` and `Usuarios`.

Keep the existing action buttons for creating pedido and generating rota unchanged.

- [ ] **Step 3: Replace `app/admin/estoque/page.tsx` header**

Replace the current `<header ...>` block with:

```tsx
<InternalHeader title="Estoque" subtitle="Cadastro, estoque, validade e movimentacoes">
  <InternalNav />
</InternalHeader>
```

Keep the action row in `<main>` with `+ Novo insumo` and `Registrar uso de insumo`. Remove the standalone `Ver historico` link from the right side of that row because `Historico` is now in `InternalNav`.

- [ ] **Step 4: Replace `app/admin/historico/page.tsx` header**

Replace the current `<header ...>` block with:

```tsx
<InternalHeader
  title="Historico"
  subtitle={`${total} evento${total !== 1 ? 's' : ''} encontrado${total !== 1 ? 's' : ''}`}
  action={
    <button
      onClick={exportarCSV}
      className="rounded-lg bg-green-100 px-3 py-1.5 text-xs font-semibold text-green-700 transition-colors hover:bg-green-200"
    >
      Exportar CSV
    </button>
  }
>
  <InternalNav />
</InternalHeader>
```

- [ ] **Step 5: Replace `app/admin/rotas/page.tsx` header**

Replace the current `<header ...>` block with:

```tsx
<InternalHeader
  title="Rotas"
  subtitle={`${rotas.length} rota${rotas.length !== 1 ? 's' : ''}`}
>
  <InternalNav />
</InternalHeader>
```

- [ ] **Step 6: Replace `app/admin/usuarios/page.tsx` header**

Replace the current `<header ...>` block with:

```tsx
<InternalHeader title="Usuarios" subtitle="Acessos internos da Selekta Cakes">
  <InternalNav />
</InternalHeader>
```

Remove the old `Menu` link from the right side of that header because `InternalHeader` now owns the menu return.

- [ ] **Step 7: Verify module pages**

Run: `npm run lint`

Expected: PASS, or only unrelated pre-existing issues. No unused `Link` imports should remain in pages that no longer render direct links.

- [ ] **Step 8: Commit**

Run:

```bash
git add app/admin/page.tsx app/admin/estoque/page.tsx app/admin/historico/page.tsx app/admin/rotas/page.tsx app/admin/usuarios/page.tsx
git commit -m "feat: standardize admin module navigation"
```

Expected: commit succeeds with only module page changes.

---

### Task 3: Apply Shared Header to Child Pages

**Files:**
- Modify: `app/admin/estoque/consumir/page.tsx`
- Modify: `app/admin/estoque/[id]/page.tsx`
- Modify: `app/admin/rotas/[id]/page.tsx`
- Modify: `app/admin/pedidos/[id]/page.tsx`

**Interfaces:**
- Consumes:
  - `InternalHeader` from `@/components/InternalHeader`
  - optional `action` prop on `InternalHeader`
- Produces: child pages whose return target is their parent module.

- [ ] **Step 1: Update imports on child pages**

Add:

```tsx
import InternalHeader from '@/components/InternalHeader'
```

Keep `Link` imports where the page still renders links in empty states or content cards.

- [ ] **Step 2: Replace `app/admin/estoque/consumir/page.tsx` header**

Replace the current `<header ...>` block with:

```tsx
<InternalHeader
  title="Registrar uso de insumo"
  subtitle="Leitura por camera, webcam, leitor USB ou entrada manual"
  backHref="/admin/estoque"
  backLabel="Estoque"
/>
```

- [ ] **Step 3: Replace `app/admin/estoque/[id]/page.tsx` header**

Replace the current `<header ...>` block with:

```tsx
<InternalHeader
  title={insumo.nome}
  subtitle={insumo.categoria}
  backHref="/admin/estoque"
  backLabel="Estoque"
  action={
    <button onClick={handleInativar} className="text-xs font-medium text-red-500">
      Inativar
    </button>
  }
/>
```

In the not-found state, change the link label from `Voltar ao estoque` only if needed to keep it exactly:

```tsx
Voltar ao estoque
```

- [ ] **Step 4: Replace `app/admin/rotas/[id]/page.tsx` header**

Replace the current `<header ...>` block with:

```tsx
<InternalHeader
  title="Detalhes da Rota"
  subtitle={`${entregues}/${rota.paradas.length} entregas concluidas`}
  backHref="/admin/rotas"
  backLabel="Rotas"
/>
```

- [ ] **Step 5: Replace `app/admin/pedidos/[id]/page.tsx` header**

Replace the current `<header ...>` block with:

```tsx
<InternalHeader
  title={`Pedido #${pedido.numeroPedido}`}
  subtitle={pedido.nomeCliente}
  backHref="/admin"
  backLabel="Pedidos"
/>
```

In the not-found state, change the link label from `Voltar ao admin` to:

```tsx
Voltar aos pedidos
```

- [ ] **Step 6: Verify child pages**

Run: `npm run lint`

Expected: PASS, or only unrelated pre-existing issues. No child page should import `InternalNav`.

- [ ] **Step 7: Commit**

Run:

```bash
git add app/admin/estoque/consumir/page.tsx app/admin/estoque/[id]/page.tsx app/admin/rotas/[id]/page.tsx app/admin/pedidos/[id]/page.tsx
git commit -m "feat: standardize child page navigation"
```

Expected: commit succeeds with only child page changes.

---

### Task 4: Align Route Execution Return Labels and Final Verification

**Files:**
- Modify: `app/rota/page.tsx`
- Verify: `app/page.tsx`

**Interfaces:**
- Consumes: existing route execution UI.
- Produces: route execution screens whose empty, completed and active-header return controls point to `/sistema`, without changing the public landing page.

- [ ] **Step 1: Align empty route link**

In `app/rota/page.tsx`, find the empty route state link:

```tsx
<Link href="/admin" className="btn-primary max-w-xs">
  Ir para Administração
</Link>
```

Replace it with:

```tsx
<Link href="/sistema" className="btn-primary max-w-xs">
  Voltar ao menu
</Link>
```

- [ ] **Step 2: Align completed route link**

In `app/rota/page.tsx`, find the completed route state link:

```tsx
<Link href="/admin" className="btn-primary max-w-xs">
  Voltar ao painel
</Link>
```

Replace it with:

```tsx
<Link href="/sistema" className="btn-primary max-w-xs">
  Voltar ao menu
</Link>
```

- [ ] **Step 3: Keep active route header pointing to menu**

Confirm the active route header still contains a `Link` with `href="/sistema"`:

```tsx
<Link href="/sistema" className="text-brand-400 text-2xl">
  {'<-'}
</Link>
```

Do not replace the active route execution header with `InternalHeader`; the route screen is task-focused and should remain visually simple.

- [ ] **Step 4: Confirm landing page untouched**

Run:

```bash
git diff -- app/page.tsx
```

Expected: no output.

- [ ] **Step 5: Run final validation**

Run:

```bash
npm run lint
```

Expected: PASS.

Run:

```bash
npm run build
```

Expected: production build succeeds.

- [ ] **Step 6: Optional visual smoke check**

Start the dev server:

```bash
npm run dev
```

Open these routes after login and verify return targets and layout:

- `/admin`: `Menu` returns to `/sistema`, active nav is `Pedidos`.
- `/admin/estoque`: `Menu` returns to `/sistema`, active nav is `Estoque`.
- `/admin/estoque/consumir`: `Estoque` returns to `/admin/estoque`.
- `/admin/rotas`: `Menu` returns to `/sistema`, active nav is `Rotas`.
- `/admin/rotas/[id]`: `Rotas` returns to `/admin/rotas`.
- `/admin/historico`: `Menu` returns to `/sistema`, active nav is `Historico`.
- `/admin/usuarios`: `Menu` returns to `/sistema`, active nav is `Usuarios`.
- `/rota`: visible return controls point to `/sistema`.

- [ ] **Step 7: Commit**

Run:

```bash
git add app/rota/page.tsx
git commit -m "feat: align route screen navigation"
```

Expected: commit succeeds with only `app/rota/page.tsx`.
