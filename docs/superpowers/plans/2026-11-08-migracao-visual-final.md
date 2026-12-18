# Migração visual final — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans. Execute sem pausas entre tarefas, conforme autorização do usuário.

**Goal:** concluir todas as telas operacionais, login e auditoria global.
**Architecture:** manter handlers, estados e contratos existentes; trocar apresentação por componentes sc. Impressão e landing de marketing preservadas.
**Tech Stack:** Next 15, React 18, design system local, Playwright/axe, PGlite sintético.
**Spec:** solicitação do usuário de 08/11/2026 neste chat.

## Global Constraints
- Sem alterações a rotas, APIs, cálculos, vínculos, schema ou banco real.
- Preservar impressão e bugs caracterizados; registrar ocorrências.
- 375px/1440px, pt-BR, ações 44px, datas e contatos formatados, confirmações destrutivas.
- Commit apenas da subetapa 3 já aprovada; restante fica para revisão, sem push/deploy.

## Review Focus
- Rota sem horário continua sujeita à validação atual do servidor.
- Leitor/câmera e quantidade decimal de insumo mantêm handlers existentes.
- Compras mantém valor decimal no FormData e chave idempotente.
- Remover acesso exige confirmação sem alterar endpoint ou proteção do servidor.
- Cupom e contador mantêm isolamento e medidas aprovadas.

### Task 1: Entregas e rotas
- [x] Migrar /admin/rotas, /admin/rotas/[id], /rota, DeliveryCard e RotaShell; manter handlers e confirmar impressão existente por busca.
- [x] Auditar estados vazios/com dados, ações, contatos e datas.

### Task 2: Sobras de estoque
- [x] Migrar /admin/estoque/[id], /admin/estoque/consumir e MovimentacaoEstoqueForm sem alterar câmera ou movimentação.
- [x] Auditar edição, registro e quantidades decimais.

### Task 3: Administração e login
- [x] Migrar Compras, Fechamentos, Empresas, Histórico e Login usando DS e confirmações.
- [x] Auditar Funcionários, Usuários e permissões, mantendo proteções atuais.

### Task 4: Limpeza e verificação global
- [x] Provar consumidores do CSS por busca, remover somente seletores/arquivos órfãos; manter impressão.
- [x] Varrer ISO/rótulos/plurais/contatos/inglês/Menu/magenta e registrar exceções de dados e impressão.
- [x] Capturar todas as telas vazio/com dados em 375/1440, auditar axe/overflow e conferir manifesto/galeria.
- [x] Executar npm test, lint, build, Playwright e revisão final; atualizar relatório e parar.
