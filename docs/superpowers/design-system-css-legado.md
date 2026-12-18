# Auditoria do CSS legado — Etapa 1

Origem: src/features/gestao/styles.css. Nenhuma regra de tag foi removida. Os aliases de paleta saíram do :root legado e agora apontam para os tokens centrais.

| Linha | Seletores globais ou iniciados por tag | Contexto |
|---|---|---|
| 1 | `:root` | base |
| 7 | `*` | base |
| 11 | `body` | base |
| 137 | `h2` | base |
| 165 | `table` | base |
| 174 | `th, td` | base |
| 182 | `th` | base |
| 186 | `form.inline-form` | base |
| 198 | `form.inline-form label` | base |
| 206 | `input, select` | base |
| 214 | `button` | base |
| 224 | `button:hover` | base |
| 228 | `button.secondary` | base |
| 486 | `body` | @media print |
| 495 | `body *` | @media print |

## Outros seletores compartilhados

Também existem regras de tags restritas a classes: .sidebar nav a e variantes, .company-picker select, .card .label/.value, .actions button, .cupom-items th/td, .cupom-description ol/li, .contador-report h3/table, .gestao table/h1/h2, .gestao .form-grid label, .gestao .toolbar input, .gestao .tabs button, .route-company select e regras de impressão com seletores universais sob .no-print, .contador-report e .print-report.

Classes genéricas compartilhadas incluem .layout, .sidebar, .brand, .content, .cards, .card e .error-msg. Elas continuam atendendo as telas atuais.

## Isolamento

Componentes novos usam .sc-root e classes .sc-*, sem .gestao, .card, .input ou .label genéricas. Seletores de elementos possuem classe e contexto explícitos. A demonstração fica fora do layout /admin para não aninhar duas sidebars, mas usa o mesmo requirePageUser(['admin']). O teste injeta todo o CSS legado depois do CSS novo para verificar a ordem mais desfavorável.

## Migração futura

A Etapa 2 deve migrar cada tela e remover regras antigas apenas após verificar todas as referências, inclusive impressão e entregador. Não substituir as regras de impressão nesta etapa. A primitiva AppShell nova não assume contexto de empresa, autorização ou logout: recebe esses elementos por props. O AppShell operacional permanece intacto até a Etapa 2.
