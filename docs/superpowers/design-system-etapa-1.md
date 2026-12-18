# Biblioteca visual Selekta Cakes — Etapa 1

## Como revisar

Abra `/design-system` no servidor do projeto e entre com uma conta admin existente. Visitantes vão para `/login`; outros perfis seguem o redirecionamento já usado pelo sistema. A página usa dados fictícios, não faz consultas operacionais nem envia os arquivos selecionados.

## Arquivos e contratos

- `src/styles/design-system.css`: única definição da paleta, escala, raios, sombras e tamanhos tipográficos. Canais RGB permitem transparência nas classes Tailwind. Aliases `--bg`, `--card`, `--primary`, `--primary-dark`, `--text`, `--muted`, `--border` atendem o CSS tradicional.
- `tailwind.config.js`: brand/rose e cores semânticas, fontes sans/serif, raios card/control/pill, sombras card/focus e escala de espaçamento apontam às variáveis centrais.
- `src/app/fonts.ts`: Inter e Playfair Display via next/font/local, com arquivos WOFF2 e licenças distribuídos pelos pacotes Fontsource. Nenhuma CDN de fontes é usada no build ou no navegador.
- `src/components/design-system/components.tsx` e `components.css`: componentes React e estilos isolados por `.sc-root`/`.sc-*`. Usar dentro de AppShell ou de um elemento `.sc-root`.
- `src/components/design-system/AppShell.tsx`: layout visual responsivo com slots para seletor de empresa e rodapé. `Navigation` e `adminNavigation` preservam URLs e grupos existentes. Não implementa acesso a empresas ou autenticação: esses continuam sob responsabilidade do layout operacional.
- `src/components/design-system/DesignSystemDemo.tsx`: catálogo de estados e exemplos interativos.
- `src/app/design-system/page.tsx`: guarda administrativa no servidor antes de renderizar o catálogo.
- `tests/e2e/design-system.spec.ts`: acesso, teclado, upload local, feedback, CSS legado carregado por último, overflow e axe WCAG 2/2.1 A/AA.

## Componentes

`AppShell`, `Navigation`, `PageHeader`, `Button` (primary/secondary/ghost/danger, loading/disabled), `Field` (input/select/textarea com label/hint/error), `Checkbox`, `Switch`, `FileUpload`, `Card`, `StatCard`, `DataTable`, `Badge`, `EmptyState`, `Callout`, `Modal` (também gaveta), `Toast`, `Skeleton`.

`previewState` serve somente para mostrar hover/foco no catálogo; os mesmos estilos são usados pelas pseudoclasses reais. Inputs e botões permanecem elementos semânticos; aparência é personalizada. O `<dialog>` mantém fundo inerte, Escape e retorno de foco; Tab/Shift+Tab circulam dentro do diálogo. Alvos de toque têm pelo menos 44px. Há suporte a movimento reduzido e zoom de página.

O tom de sucesso tem texto ligeiramente mais escuro sobre o fundo suave. Alerta mantém #C9821F na paleta e usa texto escuro. Cabeçalhos de tabelas usam vinho sobre creme escuro para contraste AA.

## Limites desta entrega

Nenhuma tela operacional foi migrada. O AppShell operacional, autenticação, contexto de empresa, rotas, APIs, banco e cálculos continuam como estavam. A troca central de paleta alcança classes brand existentes e aliases do CSS tradicional; cores locais restantes serão tratadas durante a migração, sem apagar regras ainda usadas. O inventário exato está em `design-system-css-legado.md`.

Artefatos de teste e screenshots ficam em `.superpowers/` (ignorado no Git). Banco sintético: `.superpowers/design-system-e2e-pg`. Compilação e Playwright podem usar `NEXT_DIST_DIR` para não disputar `.next` com o servidor de revisão já aberto; sem a variável, o comportamento padrão do Next é preservado.

## Validação

Validado em 07/11/2026:

- `npm test`: 37/37 testes unitários e de integração passaram.
- `npm run lint`: aprovado; cinco avisos já existentes (dois sobre img em Brand.jsx, dois sobre useMemo em ConciliacaoBancaria.jsx e um sobre useMemo em Vales.jsx). Nenhum aviso nos componentes novos.
- `npm run build`: aprovado, incluindo verificação de tipos e geração da rota dinâmica /design-system. Build final com DATABASE_URL vazio e NEXT_DIST_DIR=.next-build-design-system.
- `npm run test:e2e`: 13/13 passaram, incluindo os dez fluxos existentes e os três novos testes da biblioteca. Base sintética separada, sem acesso ao banco remoto.
- axe WCAG 2/2.1 A/AA: zero violações detectadas na demonstração em 375px e 1440px e com gaveta aberta. Isso é uma auditoria automática, complementada pelos testes de teclado e inspeção das capturas, não uma certificação completa de acessibilidade.
- Sem overflow horizontal da página nas duas larguras; tabela com scroll próprio.
- Revisão independente encontrou dois problemas de gaveta (hover claro e modal invisível ao redimensionar). Ambos foram reproduzidos, corrigidos e cobertos pelo teste de regressão; nova revisão sem pendências.

Screenshots Playwright, inspecionados visualmente:

- `.superpowers/design-system-1440.png` — página completa desktop.
- `.superpowers/design-system-375.png` — página completa mobile.
- `.superpowers/design-system-1440-preview.png` e `design-system-375-preview.png` — início da página.
- `.superpowers/design-system-375-gaveta.png` — menu móvel aberto.
- `.superpowers/design-system-1440-dialogo.png` — diálogo aberto.

Nota de execução: uma tentativa de build simultânea ao servidor E2E falhou porque o Next reescreveu a lista de tipos gerados enquanto o TypeScript a lia. A execução final foi sequencial e passou; entradas temporárias dos diretórios de teste/build no tsconfig foram removidas ao encerrar. Evitar executar o build e o Playwright simultaneamente no mesmo checkout. Os diretórios de saída separados preservam os artefatos do servidor local, mas o Next ainda compartilha o tsconfig.

Alterações deixadas no checkout da branch `codex/design-system-etapa-1`, sem commit, push ou publicação. Aguardar aprovação visual antes de migrar qualquer tela operacional.
