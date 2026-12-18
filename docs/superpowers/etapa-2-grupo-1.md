# Etapa 2 — primeira entrega

## Escopo concluído

- Design system: ícones distintos; badges Ativo verde, Inativo cinza, Admin vinho suave, alertas âmbar e Vencido vermelho; KPIs neutros brancos; callouts informativos creme; overlay com escurecimento 45% e blur de 2px; link da biblioteca só em layout admin ou desenvolvimento.
- Layout base: sidebar/gaveta únicas em todas as rotas admin; mesmo conteúdo até 1280px e padding. EmpresaProvider, seleção autorizada, cookies e logout preservados.
- Dashboard: PageHeader, filtros Field, busca destacada,8 StatCards, callout histórico discreto,5 gráficos com altura de 440px, legendas operáveis por teclado/toque, EmptyState e DataTable incluindo totais e consulta da ajuda. Nenhuma fórmula alterada.
- Estoque: PageHeader sem InternalHeader/Menu avulso, indicadores, filtros em uma coluna mobile, badges semânticos, cards e cadastro com Dialog/Field, confirmações e feedback padronizados. InsumoForm mantém validações/payloads.
- Usuários: PageHeader, indicadores, filtros, cards, criação/edição/senha, badges e estados vazios. Autoproteções e chamadas às APIs preservadas.
- CSS legado: layout antigo removido; estilos restantes limitados a .gestao nas telas não migradas. Exceções de impressão preservadas por dependência dos relatórios. Mais detalhes em design-system-css-etapa-2.md.

## Capturas Playwright

Dados fictícios em tests/e2e/fixtures/etapa2.ts, interceptados com route.fulfill apenas no navegador. Nenhuma fixture de screenshot foi gravada em banco. Autenticação e testes E2E usam a base sintética separada .superpowers/etapa2-e2e-pg, com DATABASE_URL vazio.

| Tela | Desktop 1440px | Mobile 375px |
|---|---|---|
| Dashboard | [Vazio](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/etapa-2/dashboard-vazio-1440.png>) · [Com dados](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/etapa-2/dashboard-com-dados-1440.png>) | [Vazio](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/etapa-2/dashboard-vazio-375.png>) · [Com dados](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/etapa-2/dashboard-com-dados-375.png>) |
| Estoque | [Vazio](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/etapa-2/estoque-vazio-1440.png>) · [Com dados](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/etapa-2/estoque-com-dados-1440.png>) | [Vazio](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/etapa-2/estoque-vazio-375.png>) · [Com dados](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/etapa-2/estoque-com-dados-375.png>) |
| Usuários | [Vazio](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/etapa-2/usuarios-vazio-1440.png>) · [Com dados](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/etapa-2/usuarios-com-dados-1440.png>) | [Vazio](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/etapa-2/usuarios-vazio-375.png>) · [Com dados](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/etapa-2/usuarios-com-dados-375.png>) |

Há 12 capturas completas e 12 prévias em .superpowers/etapa-2. Abra index.html nessa pasta para ver a galeria.

## Validação

- npm test:37/37 aprovados.
- npm run test:e2e:19/19 aprovados (10 fluxos existentes,3 da biblioteca e6 da entrega).
- Lint aprovado: somente 5 avisos já existentes em Brand.jsx, ConciliacaoBancaria.jsx e Vales.jsx.
- Auditoria axe WCAG 2/2.1 A/AA: nenhuma violação detectada nas 12 combinações de tela/estado/largura; teste de overflow passou em todas. A auditoria automática não substitui uma certificação completa de acessibilidade.
- Contratos de formulário verificados com requests interceptados: cadastro de insumo; criação, edição e senha de usuário; períodos e consulta do Dashboard. Bloqueios de autoexclusão/autodesativação e retorno de foco ao fechar o cadastro também testados.
- Revisão independente sem pendências materiais após corrigir retorno de foco no cadastro de insumo.
- Build de produção aprovado (compilação, tipos e geração das páginas), com DATABASE_URL vazio e saída isolada .next-build-design-system.

## Limite de entrega

Demais telas continuam no visual legado dentro do novo AppShell. Envelopes, Conciliação e módulos seguintes não foram migrados. Aguardar OK do usuário antes do próximo grupo de 2 a 3 telas. Nenhum commit, push ou deploy realizado.
