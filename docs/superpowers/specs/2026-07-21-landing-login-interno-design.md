# Landing Publica e Login Interno - Design

## Contexto

O app Selekta Cakes usa Next.js 14 com App Router, TypeScript strict, Tailwind CSS e persistencia hibrida em `lib/db/index.ts`: Supabase quando `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` existem, JSON local em `data/` no desenvolvimento.

Hoje a rota `/` funciona como menu operacional com links para administracao, estoque e execucao de rota. A nova experiencia deve transformar `/` em uma landing page publica ja pronta pelo usuario e exigir login para acessar as areas operacionais.

## Objetivos

- Usar `/` como landing page publica.
- Mover o menu operacional atual para `/sistema`.
- Criar login interno simples com usuarios e senhas armazenados no banco.
- Criar perfis `admin` e `entregador`.
- Proteger paginas internas e APIs server-side.
- Manter Supabase e fallback JSON equivalentes.

## Fora de Escopo

- Cadastro publico de usuarios.
- Recuperacao de senha por email.
- Supabase Auth.
- Painel completo de administracao de usuarios.
- Auditoria detalhada de login/logout no historico operacional.

## Modelo de Dados

Adicionar `Usuario` em `types/index.ts`:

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
```

Adicionar `SessaoUsuario`:

```ts
export interface SessaoUsuario {
  id: string
  usuarioId: string
  tokenHash: string
  criadoEm: string
  expiraEm: string
}
```

No Supabase, as tabelas serao `public.usuarios` e `public.sessoes`.

No fallback local, os arquivos serao:

- `data/usuarios.json`
- `data/sessoes.json`

## Schema Supabase

Adicionar ao `supabase/schema.sql`:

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

RLS fica habilitado como defesa em profundidade. O app continua acessando essas tabelas apenas pelo servidor com `SUPABASE_SERVICE_ROLE_KEY`, nunca pelo cliente.

## Autenticacao

Criar helper em `lib/auth/index.ts` com responsabilidades:

- gerar hash de senha com `crypto.scrypt`;
- comparar senha informada com hash salvo;
- gerar token aleatorio de sessao;
- salvar somente hash do token em `sessoes`;
- ler cookie `selekta_session`;
- validar sessao e expiracao;
- aplicar autorizacao por perfil.

O cookie de sessao deve ser:

- `HttpOnly`;
- `SameSite=Lax`;
- `Secure` em producao;
- `Path=/`;
- expiracao de 7 dias.

## Rotas de Auth

Criar:

- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`

`POST /api/auth/login` recebe `{ usuario, senha }`, valida credenciais, cria sessao e grava cookie. Em caso de falha, retorna `401` com mensagem generica.

`POST /api/auth/logout` remove a sessao atual quando encontrada e limpa o cookie.

`GET /api/auth/me` retorna os dados publicos do usuario logado: `id`, `nome`, `usuario`, `perfil`.

## Rotas e Perfis

Rotas publicas:

- `/`
- `/login`
- `/api/auth/login`

Rotas autenticadas para qualquer perfil:

- `/sistema`
- `/api/auth/logout`
- `/api/auth/me`

Rotas de `admin`:

- `/admin`
- `/admin/**`
- `/api/pedidos/**`
- `/api/rotas/**`
- `/api/insumos/**`
- `/api/historico`
- `POST /api/rota`

Rotas de `entregador`:

- `/rota`
- `GET /api/rota`
- `PATCH /api/rota/[id]/iniciar`
- `PATCH /api/rota/[id]/concluir-parada`

O perfil `admin` tambem pode acessar `/rota` e as APIs de execucao de rota.

## Navegacao

- A landing pronta entra em `app/page.tsx`.
- O conteudo atual de `app/page.tsx` vira `app/sistema/page.tsx`.
- Links de retorno em paginas internas deixam de apontar para `/` e passam a apontar para `/sistema`.
- A landing deve ter um link ou botao para `/login`.
- A area interna deve ter opcao de sair, acionando `/api/auth/logout`.

## Criacao do Primeiro Usuario

Nao havera cadastro publico. Criar script local `scripts/criar-usuario.ts`, executado por `npm run criar-usuario`, recebendo:

```bash
npm run criar-usuario -- --nome "Administrador" --usuario "admin" --senha "senha-forte" --perfil admin
```

O script usa as mesmas funcoes de `lib/db/index.ts` e `lib/auth/index.ts`, preservando equivalencia entre Supabase e JSON local.

## Erros e Segurança

- Login falho retorna mensagem generica para nao revelar se o usuario existe.
- Usuarios inativos nao conseguem autenticar.
- Sessoes expiradas sao recusadas.
- APIs protegidas retornam `401` sem sessao e `403` sem permissao.
- O cliente nunca recebe `senhaHash`, `tokenHash`, `SUPABASE_SERVICE_ROLE_KEY` ou segredo interno.
- Middleware redireciona paginas privadas, mas as APIs tambem validam sessao para nao depender apenas do middleware.

## Verificacao

- Rodar `npm run lint`.
- Rodar `npm run build`, pois a mudanca toca APIs, tipos, schema e autenticacao.
- Testar manualmente:
  - landing abre em `/`;
  - `/admin` sem login redireciona para `/login`;
  - login admin acessa `/sistema`, `/admin` e `/rota`;
  - login entregador acessa `/rota`;
  - login entregador recebe bloqueio ao tentar `/admin`;
  - logout remove acesso;
  - chamadas diretas a APIs protegidas sem cookie retornam `401`;
  - chamadas diretas com perfil sem permissao retornam `403`.

## Impacto em AGENTS.md

Atualizar `AGENTS.md` para registrar:

- `usuarios` e `sessoes` como novos modelos;
- `/` como landing publica;
- `/sistema` como menu operacional autenticado;
- regras de perfil `admin` e `entregador`;
- obrigacao de proteger novas APIs pela camada de auth.
