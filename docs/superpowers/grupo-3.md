# Etapa 2 — Grupo 3: Equipe e ajustes

## Escopo entregue

Funcionários, Folha, Vales e Diárias migrados para componentes do design system. Ajustes compartilhados aplicados também em Dashboard, Envelopes, Custos, Conciliação, Estoque e Usuários. Rotas, APIs, regras de negócio, cálculos e vínculos operacionais preservados.

- DataTable: caption apenas para leitores de tela; linhas compactas no celular, datas/fornecedor à esquerda e valor à direita; categoria e ação discreta; todos os campos adicionais permanecem visíveis. Rodapés sem células vazias no mobile e valores com fonte tabular.
- Accordion: chevron, título, resumo e aria-expanded únicos para Custos, bancos da Conciliação e análise da Folha.
- KPIs: até cinco colunas no desktop, duas no celular, último ímpar largo; cards comuns brancos, divisórias e padding de 16px no celular.
- Conciliação: card Importar extratos separado da barra fina Mês/Buscar. Banco opcional mantém entrada livre e sugestões para preservar bancos fora da lista; combobox sem seta nativa e ajuda explícita. Um EmptyState quando não há arquivos.
- Custos: seletor de mês no PageHeader; linhas de duas áreas, datas brasileiras, categorias/botões compactos; vazio único com foco no formulário; Total do mês e Fechar mês juntos; formulário com placeholders e prefixo R$.
- Helpers únicos formatDate, formatMonth e pluralize; nenhum deslocamento de data de negócio por timezone. DateField permite digitação em dd/mm/aaaa e calendário nativo, mantendo payload ISO. CurrencyField exibe R$ e vírgula decimal, mantendo payload numérico original.
- Filtros de mês nas ações: Funcionários por mês de admissão; Vales por data do vale; Folha por competência e Diárias por mês. As opções de todo o histórico continuam padrão nas telas de equipe.
- Funcionários: cadastro, edição, status, ranking e totais preservados. Folha: formulários, análise, importações e aplicação de horas/PDF preservados; tabela de consulta expõe os valores e status já retornados pela API.
- Vales e Diárias: formulários, rankings, exclusões confirmadas e totais; prestadores continuam em Custos, diárias de funcionários no endpoint original. Nenhuma mudança em integrações com envelopes.

## Capturas obrigatórias

[Galeria de capturas](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-3/index.html>) · [Manifesto](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-3/manifest.json>)

| Tela | Desktop 1440px | Mobile 375px |
|---|---|---|
| Dashboard | [Vazio](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-3/dashboard-vazio-1440.png>) · [Com dados](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-3/dashboard-com-dados-1440.png>) | [Vazio](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-3/dashboard-vazio-375.png>) · [Com dados](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-3/dashboard-com-dados-375.png>) |
| Envelopes | [Vazio](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-3/envelopes-vazio-1440.png>) · [Com dados](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-3/envelopes-com-dados-1440.png>) | [Vazio](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-3/envelopes-vazio-375.png>) · [Com dados](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-3/envelopes-com-dados-375.png>) |
| Funcionários | [Vazio](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-3/funcionarios-vazio-1440.png>) · [Com dados](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-3/funcionarios-com-dados-1440.png>) | [Vazio](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-3/funcionarios-vazio-375.png>) · [Com dados](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-3/funcionarios-com-dados-375.png>) |
| Folha | [Vazio](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-3/folha-vazio-1440.png>) · [Com dados](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-3/folha-com-dados-1440.png>) | [Vazio](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-3/folha-vazio-375.png>) · [Com dados](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-3/folha-com-dados-375.png>) |
| Vales | [Vazio](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-3/vales-vazio-1440.png>) · [Com dados](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-3/vales-com-dados-1440.png>) | [Vazio](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-3/vales-vazio-375.png>) · [Com dados](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-3/vales-com-dados-375.png>) |
| Diárias | [Vazio](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-3/diarias-vazio-1440.png>) · [Com dados](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-3/diarias-com-dados-1440.png>) | [Vazio](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-3/diarias-vazio-375.png>) · [Com dados](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-3/diarias-com-dados-375.png>) |

São 24 capturas obrigatórias, com locale pt-BR. Há 8 extras de Custos e Conciliação e prévias de viewport para cada imagem. Imagens completas na pasta .superpowers/grupo-3.

Dados fictícios interceptados no navegador (route.fulfill), sem gravação no banco real. Autenticação e testes operacionais usam base PGlite sintética separada .superpowers/grupo3-e2e-pg, com DATABASE_URL vazio. Nenhum segredo ou usuário real nas fixtures.

## Verificação

- npm test: 39/39 passaram, incluindo os dois testes de formatação.
- Lint: sem erros, cinco avisos preexistentes (Brand: 2, Conciliação: 2, Vales: 1).
- Testes específicos: moeda brasileira mantém valores numéricos; datas mantêm ISO nos payloads; confirmações cancelam/aplicam corretamente; calendário corrige validade; competência requerida; edição de salário/status; filtros somente de apresentação; importação e aplicação de horas e PDF sem misturar prestadores.
- Revisão independente identificou confirmações ausentes e duas validações; corrigidas e cobertas por testes de regressão.
- Suíte completa Playwright: 45/45 passaram.
- Verificações complementares de envelopes, manifesto e alternância entre formulários: 5/5 passaram após os últimos ajustes.
- Auditoria automática WCAG 2/2.1 A/AA, ausência de overflow e toque mínimo de 44px: aprovada nas 32 combinações de tela/estado/largura, complementada por inspeção visual.
- Build de produção: aprovado (Next.js 15.5.29), incluindo lint e verificação de tipos.

## CSS e estado da entrega

Removidos seletores sem consumidores .gestao .cards, .gestao .card .value e .gestao .legacy-nav. Restante do CSS legado fica restrito aos módulos ainda não migrados; Tabela ainda usa inline-form, Vendas usa actions e cupom, e Pedidos/Administração usam tabelas/formulários/badges. Nenhuma dependência ativa removida. Magenta antigo já foi substituído por tokens centrais nas etapas anteriores; classes globais de compatibilidade continuam enquanto houver consumidores.

Sem commit, push ou deploy nesta entrega. Commit local aguarda OK do usuário após revisão; próximo grupo também depende de OK.
