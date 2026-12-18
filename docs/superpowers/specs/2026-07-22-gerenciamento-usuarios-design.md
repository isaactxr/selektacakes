# Gerenciamento de Usuarios - Design

## Contexto

O app Selekta Cakes ja possui autenticacao interna com perfis `admin` e `entregador`, sessoes em cookie `HttpOnly` e persistencia hibrida em `lib/db/index.ts`: Supabase quando configurado e JSON local em desenvolvimento.

Hoje existe somente o script local `npm run criar-usuario` para criar usuarios. O administrador precisa de uma tela propria para manter usuarios no dia a dia, sem depender de terminal.

## Objetivos

- Criar um menu de gerenciamento de usuarios acessivel apenas por `admin`.
- Permitir listar, buscar, criar, editar, desativar, reativar, excluir e redefinir senha de usuarios.
- Manter controle de perfil com as opcoes atuais: `admin` e `entregador`.
- Proteger regras criticas para nao deixar o sistema sem administrador ativo.
- Invalidar sessoes afetadas quando uma acao de usuario exigir novo login.
- Nunca expor `senhaHash` ou `tokenHash` ao cliente.
- Manter Supabase e fallback JSON equivalentes.

## Fora de Escopo

- Cadastro publico de usuarios.
- Recuperacao de senha por email ou WhatsApp.
- Convites por email.
- Perfis alem de `admin` e `entregador`.
- Auditoria detalhada de login/logout ou historico especifico de alteracoes de usuarios.
- Uso de Supabase Auth; o app continua usando a autenticacao propria existente.

## Navegacao

- Adicionar card/link "Usuarios" no menu operacional `/sistema`, visivel para administradores.
- Adicionar link administrativo para `/admin/usuarios` nas telas internas de administracao onde fizer sentido.
- Criar pagina `/admin/usuarios`, protegida pelo `app/admin/layout.tsx`, que ja exige perfil `admin`.

## Pagina de Usuarios

A pagina `/admin/usuarios` deve ser mobile first e seguir o visual atual com `card`, `input`, `btn-primary`, `btn-secondary` e `btn-danger`.

A tela deve conter:

- cabecalho com retorno para `/sistema` ou `/admin`;
- resumo com totais de usuarios, admins, entregadores, ativos e inativos;
- busca por nome ou usuario;
- filtro por perfil;
- filtro por status;
- lista com nome, usuario, perfil, status, data de criacao/atualizacao e acoes;
- estado vazio quando nenhum usuario existir ou nenhum filtro retornar resultado;
- feedback claro para sucesso e erro;
- confirmacoes antes de exclusao e desativacao.

## Operacoes

### Criar usuario

Campos:

- nome;
- usuario/login;
- perfil;
- status inicial ativo/inativo;
- senha inicial;
- confirmacao da senha.

Validacoes:

- nome obrigatorio;
- usuario obrigatorio, normalizado para minusculas;
- perfil deve ser `admin` ou `entregador`;
- senha obrigatoria com pelo menos 8 caracteres;
- confirmacao deve bater com a senha;
- usuario/login nao pode duplicar outro usuario.

### Editar usuario

Campos editaveis:

- nome;
- usuario/login;
- perfil.

Alterar perfil de um administrador para entregador so deve ser permitido se ainda restar pelo menos um `admin` ativo depois da alteracao.

### Desativar e reativar

- Desativar marca `ativo: false` e atualiza `atualizadoEm`.
- Reativar marca `ativo: true` e atualiza `atualizadoEm`.
- Desativar um admin so deve ser permitido se ainda restar pelo menos um `admin` ativo.
- Desativar o usuario logado deve ser bloqueado para evitar auto-bloqueio acidental.
- Ao desativar, remover sessoes do usuario afetado.

### Excluir usuario

- Excluir remove o usuario da colecao/tabela.
- Excluir o usuario logado deve ser bloqueado.
- Excluir um admin so deve ser permitido se ainda restar pelo menos um `admin` ativo.
- Ao excluir, remover sessoes do usuario afetado. No Supabase, o `on delete cascade` em `sessoes.usuario_id` tambem cobre esse caso; o fallback JSON deve manter equivalencia.

### Redefinir senha

- Administrador pode redefinir senha de qualquer usuario.
- Exigir nova senha e confirmacao.
- A nova senha deve ter pelo menos 8 caracteres.
- Gerar novo hash via `hashSenha`.
- Atualizar `atualizadoEm`.
- Remover sessoes do usuario afetado para exigir novo login com a senha nova.
- Se o administrador redefinir a propria senha, a sessao atual tambem deve cair e ele precisara fazer login novamente.

## APIs

Criar rotas protegidas por `requireApiUser(['admin'])`:

- `GET /api/usuarios`: lista usuarios sem `senhaHash`.
- `POST /api/usuarios`: cria usuario.
- `GET /api/usuarios/[id]`: retorna usuario publico administrativo sem `senhaHash`.
- `PUT /api/usuarios/[id]`: edita nome, usuario/login e perfil.
- `PATCH /api/usuarios/[id]/status`: ativa ou desativa.
- `PATCH /api/usuarios/[id]/senha`: redefine senha.
- `DELETE /api/usuarios/[id]`: exclui usuario.

As respostas de erro devem usar mensagens consistentes em portugues e status adequados:

- `400` para entrada invalida;
- `401` sem sessao;
- `403` sem perfil admin;
- `404` quando usuario nao existe;
- `409` para duplicidade de usuario/login ou violacao de ultimo admin ativo.

## Camada de Dominio

Criar helpers puros para concentrar regras de negocio e facilitar testes:

- normalizar usuario/login;
- validar payload de criacao;
- validar payload de edicao;
- conferir duplicidade de usuario/login;
- conferir se uma acao preserva pelo menos um admin ativo;
- remover campos sensiveis antes de responder a API.

As rotas API devem chamar esses helpers e persistir somente por `lib/db/index.ts`.

## Persistencia

A estrutura atual de `Usuario` ja atende ao painel:

```ts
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

Nao ha necessidade de alterar o schema Supabase para esta primeira versao. A tabela `usuarios` ja tem:

- `id`;
- `nome`;
- `usuario`;
- `senha_hash`;
- `perfil`;
- `ativo`;
- `criado_em`;
- `atualizado_em`.

Se forem criados helpers especificos para remover sessoes por usuario, eles devem manter a equivalencia entre Supabase e JSON local.

## Seguranca

- Todas as APIs de usuarios exigem `admin`.
- O cliente nunca recebe `senhaHash`, `tokenHash` ou chaves de ambiente.
- O painel bloqueia exclusao/desativacao do usuario logado, mas a API tambem valida essa regra.
- O painel bloqueia qualquer acao que deixe zero admins ativos, mas a API tambem valida essa regra.
- Redefinicao de senha, desativacao e exclusao invalidam sessoes afetadas.
- Login duplicado deve ser verificado de forma case-insensitive pela normalizacao para minusculas.

## Testes

Adicionar testes focados nos helpers puros de usuarios:

- normaliza login com espacos e letras maiusculas;
- rejeita perfil invalido;
- rejeita login duplicado;
- bloqueia exclusao do usuario logado;
- bloqueia desativacao do usuario logado;
- bloqueia remocao do ultimo admin ativo;
- permite remocao de admin quando outro admin ativo permanece;
- remove dados sensiveis no usuario retornado para a API.

Como o projeto ainda nao possui suite automatizada configurada, sera necessario adicionar um runner leve de testes ou, se isso ficar maior que o escopo, documentar a impossibilidade e validar com `npm run lint` e `npm run build`.

## Verificacao

- Rodar `npm run lint`.
- Rodar `npm run build`, pois a mudanca toca APIs, tipos de contrato e autenticação.
- Testar manualmente:
  - admin acessa `/admin/usuarios`;
  - entregador nao acessa `/admin/usuarios`;
  - admin cria usuario `entregador`;
  - admin cria outro `admin`;
  - login duplicado falha;
  - admin edita nome/login/perfil;
  - admin desativa e reativa usuario;
  - admin redefine senha e a sessao afetada cai;
  - admin exclui usuario;
  - tentativa de excluir/desativar a si mesmo falha;
  - tentativa de remover o ultimo admin ativo falha.

## Impacto em AGENTS.md

Atualizar `AGENTS.md` para registrar o painel de gerenciamento de usuarios e as regras operacionais:

- usuarios devem ser gerenciados por `/admin/usuarios`;
- a API de usuarios deve exigir perfil `admin`;
- exclusao/desativacao/redefinicao de senha deve invalidar sessoes afetadas;
- nao permitir que o sistema fique sem admin ativo;
- nao permitir auto-exclusao ou auto-desativacao pelo painel/API.
