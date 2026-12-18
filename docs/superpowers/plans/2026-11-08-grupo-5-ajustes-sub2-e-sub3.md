# Grupo 5: ajustes da subetapa 2 e impressão

Sequência autorizada: ajustes visuais da sub2 → lint/build/testes/capturas → commit local na branch atual → baseline adicional A4 antes de alterar implementação da sub3 → diagnóstico publicado → extração/isolamento/correção da impressão → comparação Letter/A4 e Conciliação → lint/build/testes/relatório → parar.

## Restrições globais

Não alterar regras, payloads, APIs, rotas, cálculos, schema ou banco real. Testes somente com interceptação ou PGlite sintético, DATABASE_URL vazio. Sem push/deploy. Não definir tamanho físico de papel em mm. Não sobrescrever baseline-impressao original. Manter riscos: desfazer semana404, data de entrega vazia, rota sem horário, PUT no blur inalterado e valor vazio zero. Preservar conteúdo/DOM/medidas/fontes/layout impressos do cupom.

## 1. Ajustes sub2

- [x] Testes RED de apresentação/erro404 e adaptação da galeria para17 imagens (prévia1024), além das8sub1.
- [x] PedidoDetalhe.tsx: badges capitalizados, valor semR$, quitado, KPI baixo, subtítulo sans; pagamentos compactos/estorno danger44px/motivo e riscado.
- [x] Vendas.jsx/Pedidos.tsx: prévia larga/cartões≤1024, labels inline responsivos, formatPhone, exclusão discreta, espaçamento/placeholder/registro rápido, rota apenasPedidos, botãoNovo explicado, vazio padrão/top5oculto, fechar mês separado e confirmado. Cupom/print inalterados.
- [x] Leitura http.ts/git: ausência/presença DELETE /vendas/semana, origem e provável404; erro claro sem corrigir handler.
- [x] Lint/build/testes e17+8capturas/manifesto/revisão; commit local somente da sub2aprovada.

## 2. Baselines e diagnóstico sub3

- [x] Gerar3PDF+3PNG A4 dos mesmos fixtures/horário a partir do commit sub2, sem alterar a aplicação. Salvar em baseline-impressao-a4, com hashes.
- [x] Medir número de páginas, texto, viewport/layout computado de html/body/wrappers/cupom, fundos e regras visibility. Renderizar PDFs Letter/A4 e publicar causa antes de corrigir.
- [x] Teste RED impressão: uma página, fundo branco externo, cupom isolado e relatório do contador isolado.

## 3. Implementação e validação sub3

- [x] Extrair Coupon.jsx e coupon-print.css; preservar internals DOM e funções de descrição/print, prefixo próprio sem classes DS dentro; isolador de impressão compartilhado por identificador explícito de documento, sem interferência entre cupom e relatório.
- [x] Corrigir fluxo/paginação e fundo sem tamanho de papel; manter estilos herdados necessários explicitamente na impressão para congelar layout.
- [x] Gerar3PDF/PNG Letter e3A4 em subetapa-3/impressao, renderizar primeira página, comparar texto/páginas/pixels com baselines; conferir6hashes originais+6A4.
- [x] Fluxo realCupom/Imprimir3pedidos e Envio para o Contador; PDF do contador sórelatório. Revisão visual e independente, lint/build/testes, relatório com diferenças exatas e pendência papel. Parar após sub3.

Arquivos principais: src/features/gestao/PedidoDetalhe.tsx, Pedidos.tsx, pages/Vendas.jsx, componentes DS/styles.css; testes e2e grupo5*.spec.ts; futuro componente/CSS próprios do cupom e componente/estilo de escopo de impressão. Relatórios em docs/superpowers; artefatos ignorados em .superpowers/grupo-5.
