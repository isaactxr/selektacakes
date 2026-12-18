# Etapa 2 — Grupo 4

## Commit aprovado

Commit local 55ad3ff na branch codex/design-system-etapa-1: feat(ui): implanta design system e migra grupos 1 a 3 do admin. Feito antes de iniciar o Grupo4. Sem push ou deploy. O Grupo 4 aprovado, incluindo os ajustes abaixo, será registrado em commit local após a validação desta entrega.

## Análise e migração

Clientes originalmente consultava contatos, clientes recorrentes, produtos mais pedidos e histórico por cliente; não possuía formulário. APIs POST/clientes e PUT/clientes/:id já existiam e foram reutilizadas para nome, telefone e CPF. Busca aceita nome e telefone com ou sem pontuação; filtros de recorrência/contato; cards no celular e tabela no desktop; badges de relacionamento; cadastro/edição em diálogo; datas do histórico em dd/mm/aaaa, valores em R$ e informações de doces agora visíveis. Seleção e respostas atrasadas são descartadas ao mudar cliente/empresa. Estado vazio único com cadastro.

Produtos originalmente cadastrava nome/categoria/preço e editava esses campos no blur, com ativo/inativo. A migração usa PageHeader, filtros de busca/categoria/status, tabela responsiva com linha compacta e valores tabulares à direita; edição em diálogo com Salvar/Cancelar. Salvar envia somente campos alterados, em PUTs individuais como antes; falha parcial mantém os campos já concluídos para que a repetição envie os restantes. Inativação pede confirmação; ativação conserva payload 1. Cadastro conserva Number(preco_referencia) e categorias. Não há recálculo de pedidos antigos.

CurrencyField respeita min/max mesmo com entrada formatada type=text, preservando o min=0 dos preços antigos. A validação permite valores não negativos sem alterar regras financeiras. DateField e formatMonth continuam disponíveis no design system; estas telas não têm campos de data/competência operacionais a inventar. Datas existentes no histórico usam formatDate e contagens usam pluralize.

## Capturas

[Galeria](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-4/index.html>) · [Manifesto](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-4/manifest.json>)

| Tela | Desktop 1440px | Mobile 375px |
|---|---|---|
| Clientes | [Vazio](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-4/clientes-vazio-1440.png>) · [Com dados](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-4/clientes-com-dados-1440.png>) | [Vazio](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-4/clientes-vazio-375.png>) · [Com dados](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-4/clientes-com-dados-375.png>) |
| Produtos e preços | [Vazio](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-4/produtos-vazio-1440.png>) · [Com dados](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-4/produtos-com-dados-1440.png>) | [Vazio](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-4/produtos-vazio-375.png>) · [Com dados](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-4/produtos-com-dados-375.png>) |

18 capturas obrigatórias: 8 bases vazio/com dados × 375/1440px, 8 diálogos de cadastro nas mesmas combinações e 2 históricos abertos (375/1440px), locale pt-BR. Cada arquivo PNG e sua largura foram conferidos pelo manifesto. O histórico possui capturas próprias de viewport, separadas da lista principal. Há prévias de viewport para todas as capturas completas.

Dados fictícios em tests/e2e/fixtures/grupo4.ts, interceptados no navegador. Mutações de cadastro/edição nos testes são interceptadas; nenhum cadastro no banco real. Autenticação e testes operacionais usam PGlite sintético separado .superpowers/grupo4-e2e-pg com DATABASE_URL vazio.

## Verificação

- npm test: 41/41 passaram. O teste de vínculo com pedidos foi ampliado: alteração de preço/inativação do catálogo mantém preço histórico do item e total do pedido; edição do contato mantém cliente_id, nome histórico e valor do pedido.
- Lint: sem erros, cinco avisos preexistentes (Brand: 2; Conciliação: 2; Vales: 1).
- Onze testes específicos do Grupo4 passaram: preços/validação, capturas e manifesto, cadastro/edição/status, busca por nome/telefone, histórico, erro/repetição e respostas atrasadas de seleção/empresa.
- Auditoria automática WCAG 2/2.1 A/AA, ausência de overflow e alvos de toque de 44px: aprovada nas oito combinações de tela/estado/largura; complementada por inspeção visual. Não substitui avaliação completa de acessibilidade.
- Revisão independente: nenhum P1/P2 confirmado pendente.
- Suíte completa Playwright: 55/55 passaram na suíte completa; 1/1 regressão adicional de gravação de cliente passou (56 testes distintos). Incluem diálogos, proteção de dados e gravação com falha/repetição.
- Build de produção: aprovado (Next.js 15.5.29), com lint e verificação de tipos.

## CSS e próximo grupo

Removidos somente .gestao form.inline-form e .gestao form.inline-form label, sem consumidores após migrar Tabela. Os demais estilos legados ainda têm consumidores em Pedidos/Vendas, Administração e módulos pendentes. Seletores do cupom e regras de impressão conferidos contra 55ad3ff, sem alterações.

Pedidos e vendas fica sozinho no próximo grupo, após OK, preservando integralmente o CSS de impressão e testando impressão antes/depois. Nenhuma migração dessa tela foi iniciada. APIs, rotas, regras, cálculos e banco real preservados nesta entrega.

## Ajustes aprovados do Grupo 4

- Cadastro de produto abre somente pelo PageHeader/EmptyState, no mesmo diálogo da edição. Categoria inicia vazia com sugestões e entrada livre. “Mimos” era o padrão original; a remoção foi comunicada antes da alteração, sem modificar categorias já cadastradas.
- Contador “3 de 3 produtos”; lista móvel com nome/status, categoria, preço à direita e ações próprias de 44px. Catálogo vazio esconde filtros e conserva um EmptyState.
- formatPhone e maskCpf centralizados em src/lib/formatters.ts, com testes para números móveis/fixos, prefixo 55, ausência e CPF malformado. CPF completo permanece somente no formulário. Ausência de telefone aparece como “—” junto ao badge.
- Histórico em gaveta lateral no desktop e tela cheia no celular, com botão Fechar, Escape, contenção e restauração de foco. Valores e rótulos do histórico móvel alinhados à esquerda; contatos formatados.
- Dados de cliente em duas colunas no celular; ações Histórico/Editar secundárias. Ranking usa “5 unidades · 3 pedidos”. Clientes recorrentes integrados à tabela principal porque o filtro Pedidos já os seleciona; total gasto e último pedido preservados na lista.
- Modal ganhou variante de painel sem alterar a gaveta de navegação. Durante gravação de produto ou cliente, X/backdrop/Escape ficam bloqueados; falha mantém campos e permite repetição.
- Revisão e capturas incluem ausência de overflow, alvos de 44px, auditoria automática WCAG e gerenciamento do foco. Sem alterações em APIs, banco ou impressão.
