# Selekta Cakes

Este é o workspace oficial da Selekta Cakes. A operação usa a publicação da branch `master` na Vercel e o banco PostgreSQL do Supabase. O antigo Gestão Selekta fica como referência histórica. Evite novos lançamentos na base SQLite ou na cópia local, pois elas não sincronizam com a produção.

Aplicação para uma confeitaria: landing page pública em `/` e sistema autenticado em `/sistema`, com pedidos, clientes, produtos, pagamentos, entregas, estoque, compras, custos, equipe, folha e conciliação.

## Estrutura

- `src/app`: páginas, layouts e APIs do Next.js.
- `src/components`: componentes compartilhados e navegação.
- `src/features/gestao`: telas e apresentação dos módulos administrativos.
- `src/lib`: autenticação, regras de negócio, persistência e importadores.
- `src/types`: contratos TypeScript.
- `public`: landing page, imagens e assets públicos.
- `supabase/schema.sql`: estrutura para instalações novas; `supabase/migrations`: histórico versionado.
- `config/certs`: certificado público de autoridade para TLS.
- `scripts`: ferramentas de configuração e manutenção.
- `tests`: testes com dados sintéticos.

## Executar

Requer Node 22.13+ (validado com Node 24).

```powershell
npm ci
Copy-Item .env.example .env.local
npm run dev -- --port 3110
```

Configure `DATABASE_URL` somente no servidor. O arquivo `.env.local` é ignorado pelo Git e deve ser configurado separadamente na hospedagem.

Sem `DATABASE_URL`, apenas em desenvolvimento, o sistema cria um banco PGlite novo em `data/selekta-cakes-pg`. Produção exige PostgreSQL.

## Administração de usuários

O administrador inicial é provisionado manualmente no banco. Não há página pública nem API de primeiro acesso. Usuários adicionais são gerenciados em `/admin/usuarios` por um administrador autenticado.

Para novas instalações, use o comando de criação de usuário em um terminal privado. Não versione senhas, hashes, dados de produção ou backups.

## Segurança e publicação

As credenciais de produção devem permanecer nas variáveis privadas da hospedagem. Não publique arquivos `.env`, dumps, backups, relatórios operacionais ou dados reais.

O backend autentica por sessões próprias e verifica empresa e perfil em cada operação. O schema privado usa RLS e não deve ser acessível pelos papéis de navegador. Use apenas uma base sintética separada nos testes de navegador.

## Verificação

```powershell
npm test
npm run lint
npm run build
```

Para publicar, configure as variáveis privadas na hospedagem, execute o build e inicie com `npm start`.
