# Guia operacional do Selekta Cakes

## Arquitetura

- Next.js 15.5.29, React 18, TypeScript strict e CSS/Tailwind.
- A identidade pública é Selekta Cakes. A aparência e a navegação mantêm a estrutura aprovada. Páginas transportadas ficam em src/features/gestao/pages; não reescreva o desenho sem necessidade.
- Uma base PostgreSQL, schema privado gestao, atende todos os módulos e a autenticação. DATABASE_URL é obrigatória em produção. Desenvolvimento local usa PGlite em data/selekta-cakes-pg.
- supabase/schema.sql e as migrações correspondentes definem o schema atual.
- src/lib/gestao/database.ts fornece conexão/transação, repository.ts concentra acesso às tabelas, service.ts contém regras, http.ts adapta APIs. src/app/api/gestao/[...path] é o endpoint comum; APIs operacionais antigas delegam para ele.
- src/lib/db/index.ts é a fachada da autenticação; nenhum JSON local participa da persistência operacional.

## Regras obrigatórias

- Todas as leituras e alterações operacionais exigem contexto autenticado de empresa, validado no servidor. Não confie no seletor, cookie ou parâmetro empresa_id como autorização.
- Perfis admin/entregador e associações usuarios_empresas são independentes. Admin gerencia o sistema; entregador executa rotas somente nas empresas autorizadas.
- Segredos, hashes de senha e tokens nunca são retornados ao navegador ou registrados em logs.
- Preserve scrypt, cookies HttpOnly, invalidação de sessões, proteção de último admin e bloqueio de autoexclusão/desativação.
- Senhas e usuários de teste nunca são contas padrão da aplicação.
- Dinheiro persistido em centavos inteiros; quantidades de estoque com três casas decimais. Datas de negócio em America/Sao_Paulo.
- Pagamento e entrega não alteram o estado um do outro. Registro de venda vinculado a pedido não pode ser somado duas vezes.
- Operações de compra, estoque, rota, pagamentos e fechamento exigem transações. Não regrave coleções inteiras.
- Estoque existente só muda por movimentação. Bloqueie negativos, preserve inativos e a configuração de leitura por código.
- Fechamento protege alterações financeiras; alterar endereço de entrega sem mudar valores continua possível.
- Reservas de envelope não geram despesa. Retirada salarial deve ter vínculo com a folha quando identificado; não duplicar folha, vale, retirada e diária vinculados nos indicadores.
- Não inferir pagamentos, clientes, datas ou vínculos ausentes durante migração. Ajustes negativos históricos de envelopes são válidos e preservados.
- Não apagar bases originais, backups ou dados reais. A migração usa origens únicas, relatório e ensaio; corte real depende de revisão do resultado.

## Navegação

/admin/dashboard; /admin (Pedidos e vendas); /admin/clientes; /admin/produtos; /admin/rotas; /rota; /admin/estoque; /admin/compras; /admin/custos; /admin/conciliacao; /admin/fechamentos; módulos de equipe e Administração.
A landing pública em / permanece; /sistema redireciona conforme o perfil. Menus móveis e tabelas devem funcionar em 360 px.

## Trabalho e verificação

- Comandos e requisitos estão no README.md. Node 22.13+ é necessário para a extração SQLite nativa; validado com Node 24.
- npm test; npm run lint; npm run build. Para fluxos completos, preparar banco sintético e rodar npm run test:e2e.
- Testes de banco usam PGlite descartável. Não confundir serialização local com prova de concorrência de múltiplas conexões em PostgreSQL remoto.
- Não execute dois processos sobre o mesmo banco PGlite persistente. Pare o servidor antes de backup/migração local; use destinos separados para testes.
- Recursos novos exigem testes de comportamento de negócio e de autorização; alterações visuais pequenas não exigem testes que espelhem CSS.
- Use -LiteralPath para arquivos com [id] no PowerShell. Use rg para pesquisas. Preserve português nas telas.
- Planos, decisões e relatórios ficam em docs/superpowers e docs/migracao. Artefatos de teste e dados ficam fora do Git.

## Instalação limpa autorizada em 07/11/2026

O usuário determinou o reset total do projeto psfklprdqqxxhpshnmga. Não importar dados nem usuários antigos. O banco novo contém somente a configuração Selekta Cakes e recebe seu primeiro admin por provisionamento manual; não há página ou API pública de primeiro acesso nem contas padrão no código. Testes não devem herdar DATABASE_URL remoto. Arquivos em docs/arquivo documentam ensaios anteriores, não o estado vigente.
