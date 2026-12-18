# Etapa 2 — grupo 2

## Ajustes concluídos

- Tabelas do design system exibem todas as colunas no celular em linhas empilhadas, sem esconder valores em scroll. Vendas por Semana mostra semana/período à esquerda, total em destaque à direita e quantidade abaixo. Desktop mantém tabela.
- KPIs de Dashboard, Estoque, Usuários e Conciliação: duas colunas compactas em 375px, valor de 22px, padding de 12px; rótulos/valores longos podem ocupar duas colunas. Alertas só ficam âmbar quando positivos.
- Usuários: ações 2×2 no celular. Cards de usuários/insumos alinhados ao topo com rodapé no fim.
- Dashboard: todos os KPIs têm ícones, dica dos gráficos aparece uma vez, cartões mais baixos e conteúdo centralizado. Busca de estoque: Buscar insumo.
- Sidebar: nav com rolagem própria, logo/empresa e logout fixos. Testada em 1366×768. Biblioteca no fim e apenas no layout autenticado de admin.
- MonthField: nomes dos meses em português independentes de locale/OS; testado também com browser en-US. Ano conserva o rascunho enquanto se digita e confirma em blur/Enter.

## Telas migradas

- Envelopes: PageHeader com mês/semana/ações; Caixa sinalizado; lista com valores tabulares à direita e cabeçalho vinho; Sem envelope explícito; parceria/reserva como seções; grid, retiradas e vínculos com folha preservados.
- Conciliação: barra de filtros com upload arraste/clique; cinco KPIs; quatro seções de tabela com estados vazios próprios; expansão por banco, remoção e relatório para impressão preservados.
- Custos: mês, análises de fornecedores e tributos, semanas recolhíveis, cadastro com foco, remoção e fechamento com bloqueio. Fluxos e fórmulas mantidos.

## Capturas obrigatórias completas

| Tela | Desktop 1440px | Mobile 375px |
|---|---|---|
| Dashboard | [Vazio](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-2/dashboard-vazio-1440.png>) · [Com dados](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-2/dashboard-com-dados-1440.png>) | [Vazio](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-2/dashboard-vazio-375.png>) · [Com dados](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-2/dashboard-com-dados-375.png>) |
| Envelopes | [Vazio](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-2/envelopes-vazio-1440.png>) · [Com dados](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-2/envelopes-com-dados-1440.png>) | [Vazio](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-2/envelopes-vazio-375.png>) · [Com dados](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-2/envelopes-com-dados-375.png>) |
| Conciliação bancária | [Vazio](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-2/conciliacao-vazio-1440.png>) · [Com dados](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-2/conciliacao-com-dados-1440.png>) | [Vazio](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-2/conciliacao-vazio-375.png>) · [Com dados](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-2/conciliacao-com-dados-375.png>) |
| Custos | [Vazio](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-2/custos-vazio-1440.png>) · [Com dados](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-2/custos-com-dados-1440.png>) | [Vazio](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-2/custos-vazio-375.png>) · [Com dados](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-2/custos-com-dados-375.png>) |

O manifesto em .superpowers/grupo-2/manifest.json enumera as 16 imagens obrigatórias. Há 16 prévias adicionais, uma captura da sidebar em 1366×768 e capturas extras dos ajustes de Estoque/Usuários. A galeria index.html está na mesma pasta.

Os dados são fictícios, interceptados no navegador para screenshots e testes de contrato, sem gravação no banco real. Testes operacionais existentes usam uma base sintética separada.

## Verificação

- npm test: 37/37 passaram.
- Lint aprovado com cinco avisos preexistentes: dois em Brand.jsx, dois em Conciliação (deps de useMemo), um em Vales.
- Auditoria automática WCAG 2/2.1 A/AA e ausência de overflow: passou nas 16 combinações de tela/estado/largura. Auditoria complementada por inspeção visual e testes de teclado; não é certificação completa de acessibilidade.
- Manifesto de capturas completo; alvos de toque mínimos de 44px conferidos.
- Contratos testados por interceptação: upload/drop e cálculo do relatório (incluindo 30% da consultoria Cora); geração de envelopes sem pagamentos; reservas históricas negativas; retirada vinculada à folha; cadastro de custo, foco e fechamento confirmado.
- Revisão independente: sem pendências após ajuste da edição de ano.
- Suíte completa Playwright: 30/30 passaram, incluindo as 16 capturas obrigatórias.
- Build de produção: aprovado (Next.js 15.5.29), com lint e verificação de tipos concluídos.

## CSS e limite

Remoções de CSS estão em limpeza-css-grupo-2.md. Regras legadas ainda necessárias por Pedidos, Clientes, Produtos e módulos de equipe continuam restritas a .gestao. Regras de impressão body/body * continuam necessárias ao cupom antigo; relatório novo tem sc-print-report.

Nenhuma alteração em regras, cálculos, rotas, APIs, schema ou banco real. Alterações deixadas na branch codex/design-system-etapa-1, sem commit/push/deploy. Próximo grupo depende de OK do usuário.
