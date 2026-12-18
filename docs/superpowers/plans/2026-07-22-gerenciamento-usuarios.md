# Gerenciamento de Usuarios Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an admin-only user management area for listing, creating, editing, activating/deactivating, deleting, and resetting passwords for internal users.

**Architecture:** Keep user business rules in a focused pure module under `lib/usuarios`, expose mutations through `app/api/usuarios/**`, and render the admin UI at `/admin/usuarios` with the same client-fetch pattern used by orders and stock. Persistence remains centralized in `lib/db/index.ts` so Supabase and JSON fallback stay equivalent.

**Tech Stack:** Next.js 14 App Router, React 18, TypeScript strict, Tailwind CSS, Node `crypto.scrypt`, built-in Node test runner for pure helper tests.

## Global Constraints

- Interface text must stay in Portuguese.
- Profiles are exactly `admin` and `entregador`.
- Passwords must have at least 8 characters.
- APIs for user management must call `requireApiUser(['admin'])`.
- Never return `senhaHash` or `tokenHash` to the client.
- Deactivation, deletion, and password reset must invalidate affected sessions.
- Do not allow self-deactivation or self-deletion.
- Do not allow any action that leaves the system without at least one active admin.
- Data access must go through `lib/db/index.ts`; do not access Supabase or JSON directly from API routes.
- Run `npm run lint` and `npm run build` before completion.

---

### Task 1: Pure User Management Rules

**Files:**
- Create: `lib/usuarios/index.ts`
- Create: `lib/usuarios/index.test.ts`
- Modify: `package.json`

**Interfaces:**
- Produces: `SENHA_MINIMA_CARACTERES: 8`
- Produces: `type UsuarioAdministrativo = Omit<Usuario, 'senhaHash'>`
- Produces: `class UsuarioValidationError extends Error { status: number }`
- Produces: `normalizarLoginUsuario(usuario: string): string`
- Produces: `usuarioSemSenha(usuario: Usuario): UsuarioAdministrativo`
- Produces: `usuariosSemSenha(usuarios: Usuario[]): UsuarioAdministrativo[]`
- Produces: `validarPerfilUsuario(perfil: unknown): PerfilUsuario`
- Produces: `assertLoginDisponivel(usuarios: Usuario[], login: string, ignorarId?: string): void`
- Produces: `assertNaoEhAutoAcao(usuarioAlvoId: string, usuarioAtualId: string, acao: 'excluir' | 'desativar'): void`
- Produces: `assertMantemAdminAtivo(usuariosDepois: Usuario[]): void`
- Produces: `assertSenhaValida(senha: string): void`
- Consumes: `Usuario` and `PerfilUsuario` from `types/index.ts`

- [x] **Step 1: Write the failing tests**

Create `lib/usuarios/index.test.ts` with tests for normalization, profile validation, duplicate login, self-action blocking, last active admin blocking, allowed admin removal when another admin remains, password minimum, and sensitive field stripping.

- [x] **Step 2: Add a test script**

Modify `package.json` with:

```json
"test": "node --test --require tsx"
```

- [x] **Step 3: Run tests to verify they fail**

Run: `npm test`

Expected: tests fail because `lib/usuarios/index.ts` does not exist yet.

- [x] **Step 4: Implement minimal pure helpers**

Create `lib/usuarios/index.ts` exporting the interfaces and functions listed above. `UsuarioValidationError.status` must be `400`, `409`, or another route-ready status passed to the constructor.

- [x] **Step 5: Run tests to verify they pass**

Run: `npm test`

Expected: all user helper tests pass.

---

### Task 2: Session Removal by User

**Files:**
- Modify: `lib/db/index.ts`

**Interfaces:**
- Produces: `removerSessoesPorUsuarioId(usuarioId: string): Promise<void>`
- Consumes: `lerSessoes`, `salvarSessoes`, `getSupabaseAdmin`, `isSupabaseConfigured`

- [x] **Step 1: Add the persistence helper**

Add `removerSessoesPorUsuarioId` near the existing session helpers:

```ts
export async function removerSessoesPorUsuarioId(usuarioId: string): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdmin()
    const { error } = await supabase.from('sessoes').delete().eq('usuario_id', usuarioId)
    if (error) throw error
    return
  }

  await enfileirarEscritaSessaoJson(() => {
    ensureDataDir()
    if (!fs.existsSync(SESSOES_FILE)) return
    const sessoesAtuais = JSON.parse(fs.readFileSync(SESSOES_FILE, 'utf-8')) as SessaoUsuario[]
    const sessoesMantidas = sessoesAtuais.filter((sessao) => sessao.usuarioId !== usuarioId)
    fs.writeFileSync(SESSOES_FILE, JSON.stringify(sessoesMantidas, null, 2), 'utf-8')
  })
}
```

- [x] **Step 2: Run tests**

Run: `npm test`

Expected: pure helper tests still pass.

---

### Task 3: User Management APIs

**Files:**
- Create: `app/api/usuarios/route.ts`
- Create: `app/api/usuarios/[id]/route.ts`
- Create: `app/api/usuarios/[id]/status/route.ts`
- Create: `app/api/usuarios/[id]/senha/route.ts`

**Interfaces:**
- Consumes: helpers from `lib/usuarios/index.ts`
- Consumes: `hashSenha` from `lib/auth/index.ts`
- Consumes: `lerUsuarios`, `salvarUsuarios`, `removerSessoesPorUsuarioId` from `lib/db/index.ts`
- Produces: JSON responses with `UsuarioAdministrativo` only

- [x] **Step 1: Implement shared route behavior**

Each route must:

```ts
const usuarioAtual = await requireApiUser(['admin'])
if (usuarioAtual instanceof NextResponse) return usuarioAtual
```

For validation failures caught as `UsuarioValidationError`, return:

```ts
return NextResponse.json({ erro: error.message }, { status: error.status })
```

- [x] **Step 2: Implement `GET /api/usuarios` and `POST /api/usuarios`**

`GET` returns all users including inactive users, stripped of `senhaHash`.

`POST` validates `nome`, `usuario`, `perfil`, `ativo`, `senha`, and `confirmacaoSenha`; hashes the password; creates a `Usuario` with `crypto.randomUUID()` and ISO timestamps; persists with `salvarUsuarios`.

- [x] **Step 3: Implement `GET`, `PUT`, and `DELETE /api/usuarios/[id]`**

`GET` returns one administrative public user.

`PUT` updates name, login, and profile while preserving last active admin.

`DELETE` blocks self-delete, validates last active admin, removes the user, calls `removerSessoesPorUsuarioId`, then persists.

- [x] **Step 4: Implement status and password routes**

`PATCH /status` accepts `{ ativo: boolean }`, blocks self-deactivation, validates last active admin, persists, and removes sessions when deactivating.

`PATCH /senha` accepts `{ senha, confirmacaoSenha }`, validates minimum and confirmation, hashes, persists, and removes sessions for that user.

- [x] **Step 5: Run tests**

Run: `npm test`

Expected: pure helper tests still pass.

---

### Task 4: Admin Users UI and Navigation

**Files:**
- Create: `app/admin/usuarios/page.tsx`
- Modify: `app/sistema/page.tsx`
- Modify: `app/admin/page.tsx`

**Interfaces:**
- Consumes: `/api/usuarios` endpoints
- Consumes: `UsuarioAdministrativo` shape from `lib/usuarios/index.ts`

- [x] **Step 1: Create the users page**

Create a client page with:

- state for `usuarios`, `loading`, `feedback`, search, profile filter, status filter;
- create form;
- edit form per selected user;
- password reset form per selected user;
- actions for activate/deactivate/delete;
- totals for all users, admins, entregadores, active, inactive.

- [x] **Step 2: Wire API calls**

Use `fetch` against:

- `GET /api/usuarios`
- `POST /api/usuarios`
- `PUT /api/usuarios/${id}`
- `PATCH /api/usuarios/${id}/status`
- `PATCH /api/usuarios/${id}/senha`
- `DELETE /api/usuarios/${id}`

Display `erro` or `error` from the API when present.

- [x] **Step 3: Add navigation links**

In `/sistema`, show the "Usuarios" card only when `usuario.perfil === 'admin'`.

In `/admin`, add a compact link to `/admin/usuarios` beside the other administrative links.

- [x] **Step 4: Run lint**

Run: `npm run lint`

Expected: lint passes or only reports pre-existing warnings that are documented.

---

### Task 5: Project Guidance and Verification

**Files:**
- Modify: `AGENTS.md`
- Optionally Modify: `specs.md`

**Interfaces:**
- Consumes: final behavior from Tasks 1-4

- [x] **Step 1: Update `AGENTS.md`**

Add the user management rules:

- users are managed at `/admin/usuarios`;
- user APIs require `admin`;
- deactivation/deletion/password reset invalidate sessions;
- system must keep at least one active admin;
- self-deactivation and self-deletion are blocked.

- [x] **Step 2: Run full verification**

Run:

```bash
npm test
npm run lint
npm run build
```

Expected: all commands pass.

- [x] **Step 3: Review final git diff**

Run:

```bash
git status --short
git diff --stat
```

Expected: only intentional files are changed.
