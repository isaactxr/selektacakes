# Design system Selekta — Etapa 1

**Goal:** criar e demonstrar a base visual aprovada sem migrar módulos operacionais.
**Architecture:** tokens CSS centrais, adaptador Tailwind, componentes prefixados sc e demonstração autenticada fora do layout legado. Preservar autenticação, rotas existentes, APIs e regras de negócio.
**Tech Stack:** Next.js, React, TypeScript, next/font/local e Lucide.
**Spec:** pedido e desenho aprovados na conversa em 07/11/2026; sem novo documento de design por determinação do usuário.

## Restrições e decisões
- Manter seletores legados; documentar os globais. Sem migração operacional nesta etapa.
- next/font/local com arquivos WOFF2 empacotados via Fontsource; sem chamadas a CDN no build ou navegador.
- Conectar brand, tipografia, raios e sombras Tailwind aos tokens.
- Demo /design-system usa requirePageUser(['admin']); sem dados reais e sem APIs novas.
- Branch codex/design-system-etapa-1 no checkout compartilhado; sem commits, publicação ou worktree adicional.

## Tarefas
- [x] Centralizar tokens, adaptar Tailwind, carregar fontes e listar CSS global legado.
- [x] Criar base reutilizável: AppShell visual (sem contexto de negócio), navegação agrupada, PageHeader, Button, Field, Checkbox, Switch, FileUpload, Card, StatCard, Table, Badge, EmptyState, Modal, Toast, Skeleton, Callout.
- [x] Implementar demonstração com estados explícitos e interações reais de upload, modal, feedback e gaveta.
- [x] Verificar autenticação, teclado, foco, upload e ausência de overflow em 375/1440 via Playwright; capturar screenshots.
- [x] Executar npm test, npm run lint, npm run build; revisar diff, registrar resultados e parar antes da Etapa 2.

## Review focus
- Modal/gaveta: Escape, foco inicial, Tab contido e restauração de foco.
- CSS legado: importação eventual em navegação cliente não deve alterar componentes sc.
- Tabelas largas: scroll contido, sem overflow de página.
- Estados de formulário: associação label/erro, disabled e loading reais.
- Autenticação: visitante redirecionado; entregador sem acesso à demonstração.

## Execução
Ruling: manter checkout atual em branch específica para que o usuário revise os arquivos no projeto aberto. Nenhuma tela operacional será migrada. Testes visuais/de interação cobrem os novos comportamentos; não criar testes que apenas espelham CSS.
