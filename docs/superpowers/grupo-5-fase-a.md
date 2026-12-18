# Grupo 5 — Fase A: análise e linha de base

Estado: Fase A concluída, somente análise e linha de base. Fase B não iniciada. Grupo 4 aprovado registrado antes desta análise no commit local e1c9d61, branch codex/design-system-etapa-1, sem push/deploy.

## Tela e vínculos

`src/app/admin/page.tsx` carrega `src/features/gestao/Pedidos.tsx`. Há duas abas:

- **Pedidos e entregas:** busca local por nome/número; tabela com seleção, número, cliente, venda, valor, entrega, situação e Abrir. Seleção gera rota por POST /rota e navega para /admin/rotas; atalho /rota executa entregas. Atualmente não há filtros de período/status/pagamento.
- **Vendas e semanas:** mês, painel top 5 (mês/todo histórico), semanas recolhíveis com contagem/faixa de números/total; edição de data e valor no blur, cupom e exclusão; totais e fechamento do mês. Cria pedidos rápidos (data, cliente, telefone, tema, bolo, pessoas, doces e valor), gera/acrescenta/desfaz semanas; importa XLSX/XLS/CSV/TXT/PDF com prévia, progresso, Gerar/Cancelar. Fechar semana apenas valida quantidade de custos e exibe alerta; não confundir com fechamento financeiro do mês.

Cadastro completo (`Pedidos.tsx:16,56,120`): nome, telefone, venda, valor, tema, bolo, pessoas, doces, endereço, data/hora de entrega, observações e itens. Nome/data/valor obrigatórios, valor não negativo. Cancelar oculta e mantém o rascunho local. O detalhe `/admin/pedidos/[id]` edita nome/data/valor/endereço/entrega/horário/observações e registra/estorna pagamentos; telefone/tema/bolo/doces/pessoas/itens não são editados nesse detalhe hoje.

| Vínculo/gatilho | Comportamento a preservar |
|---|---|
| Clientes | `service.ts:66`: aceita ID validado por empresa; sem ID reutiliza primeiro telefone normalizado igual ou cria cliente. Pedido conserva cliente_id e nome histórico. UI envia nome/telefone, sem inventar seletor. |
| Produtos | `ItensPedido.tsx:14`: soma referência quantidade × preço atual. Alterar itens não muda o valor manual; somente “Usar total dos produtos” copia a soma. Quantidade inteira ≥1, apenas ativos. `service.ts:129` grava ID e preço histórico; parser de doces pode gerar itens quando não há itens explícitos. |
| Total da venda | `service.ts:95,125,391`: valor informado é independente da soma de itens; vira centavos e lançamento único vinculado. Alteração sincroniza lançamento; catálogo não recalcula históricos. Competência fechada bloqueia alteração financeira. |
| Pagamentos | `PedidoDetalhe.tsx:41,119`; `service.ts:155,183`: recebido soma não estornados, saldo = valor − recebido. Situações não informado/pendente/parcial/pago. POST tem chave idempotente, rejeita excesso e rascunho/cancelado; valor não pode ser reduzido abaixo do recebido. Estorno exige motivo. |
| Desconto, sinal e entrada | Não há campo nem cálculo dedicado nos componentes/serviços examinados. Total negociado pode ser informado manualmente. Sinal é recebimento parcial pelo fluxo normal, sem regra nova. |
| Entrega | `service.ts:678,791`: rota valida endereço/data/horário e situação, ordena data/hora/endereço, muda para em_rota e depois entregue. Pagamento e entrega são independentes. Cancelamento preserva histórico e trata lançamento conforme serviço atual. |
| Envelopes | Sem gatilho direto de reserva/retirada ao criar/pagar pedido neste fluxo. Reserva/retirada continuam separadas no módulo Envelopes (`http.ts:447`). |

APIs mantidas: GET/POST /pedidos, PUT /pedidos/:id, GET /pedidos/:id, POST /pedidos/:id/pagamentos, DELETE /pagamentos/:id?motivo=..., GET /produtos, POST /rota; Vendas usa /vendas, /vendas/semanas, /vendas/fechamento, /vendas/fechar-mes, /vendas/pedido, /vendas/semana, PUT/DELETE /vendas/:id e parse/aplicar-lista-semana. Autorização por empresa/admin permanece no servidor.

## Cupom e impressão atuais

**Entrada real:** `/admin` → “Vendas e semanas” → expandir semana → botão **Cupom** da linha (`Vendas.jsx:459`) → `abrirPreviaCupom` (`:410`) grava venda + data/hora de emissão e rola à prévia → **Imprimir / PDF** (`:514`) chama `imprimirCupom` (`:422`) → `window.print()` após 50ms. Fechar apenas desmonta prévia. Pedidos/lista e PedidoDetalhe não possuem outro botão de cupom.

**Conteúdo:** `Vendas.jsx:482–605`, elemento `.card.print-report.cupom-report`; `DescricaoCupom` e `descricaoCupom` (`:339–407`), logo `SelektaCakeLogo` (`Brand.jsx:21`), imagem `/assets/selekta-cake-logo.webp` e fallback. Cabeçalho empresa/CNPJ/local/telefone; aviso não fiscal; número/emissão; tabela com uma linha e quantidade 1; tema/lista de descrições; total/forma; consumidor/telefone e agradecimento. O cupom não consulta itens separados: expande abreviações, divide bolo/doces por +/|/·, inclui pessoas e elimina duplicações; usa descricao apenas sem doces.

**Limitações registradas, sem alteração:** não mostra observacoes, desconto separado, preços/quantidades de itens estruturados, recebido/saldo ou data de entrega. Os três cenários mantêm campos completos nas fixtures, mas o cupom conserva o que já exibia. Desconto fictício no caso 2 é diferença entre subtotal de referência R$290 e valor manual final R$265, sem adicionar campo financeiro à aplicação. Caso 3 contém observação longa não impressa e nome/tema/descrições longos para conferir quebras atuais.

**Seletores em `features/gestao/styles.css:132–317`:** `.cupom-company-data`/span; `.cupom-report`; `.cupom-header` e variantes de logo, img, fallback, marca e subtítulo; `.cupom-report .cupom-company-data`/strong/span; `.cupom-separator`; `.cupom-title`/strong/span; `.cupom-meta`; `.cupom-items`, th/td e nth-child(1/3/4); `.cupom-description`, strong/ol/li; `.cupom-total`/strong; `.cupom-consumer`/strong; `.cupom-footer`. Dependem também de `.gestao`, `.card`, tabela/th/td e `.selekta-cake-*` legados, Tailwind preflight e fonte Arial/Helvetica/sans-serif. As regras de tabela em max-width:800px também se aplicam no print conforme largura do papel.

**Regras `@media print` (`styles.css:319–352`):** body branco; `.gestao .no-print` e descendentes display:none!important; **body * visibility:hidden**; `.gestao .print-report` e todos os descendentes visibility:visible; relatório absoluto left/top0, largura100%, sem borda/sombra/margem/padding; `.cupom-report` max-width720px. Na tela max-width360px (`:144`). Não existe @page ou tamanho em mm. 720px corresponde a um limite aproximado de190,5mm CSS, não determina papel físico.

**Regras DS (`components.css:982–998,1292–1304`):** escondem sidebar/barra móvel/atalho, zeram margem lateral/padding; `.sc-print-report` e descendentes tornam-se visíveis, relatório absoluto/top/left0/largura100%, sem borda/sombra. Outra impressão é Conciliação → **Envio para o Contador**, `ConciliacaoBancaria.jsx:158,227,338`, com window.print após150ms e relatório sc-print-report. Não imprime cupom, mas compartilha efeitos globais body*. Não há outros window.print/@page no src.

**Papel:** código insuficiente para decidir A4/térmica80/58mm. Pergunta enviada; usuário respondeu “Vamos deixar para depois”. Papel físico adiado. A linha de base usa o padrão técnico Chromium Letter (612×792pt), sem opção de formato/tamanho em page.pdf e sem alteração da aplicação. Isso não define o papel da impressora; ao defini-lo, repetir as mesmas fixtures antes da Fase B se necessário.

## Protocolo de linha de base (antes da Fase B)

- Destino: `.superpowers/grupo-5/baseline-impressao`.
- Fonte intacta em relação ao commit e1c9d61; arquivo `tests/e2e/fixtures/grupo5-print.ts` fixa três pedidos/vendas, itens de referência e desconto demonstrativo. Dados interceptados no navegador, bloqueio de todas as mutações operacionais. Login em PGlite sintético `.superpowers/grupo5-baseline-pg`, DATABASE_URL vazio.
- `tests/e2e/grupo5-baseline.spec.ts` abre a aba, expande semana, usa Cupom e Imprimir/PDF reais; substitui apenas window.print por contador para provar o acionamento sem abrir diálogo nativo. Depois emulateMedia(print), PNG do cupom e page.pdf; não reescreve DOM/CSS.
- Locale pt-BR, fuso America/Sao_Paulo, emissão fixa 07/11/2026 15:30, fontes/imagem carregadas, dimensões e versão Chromium registradas. PDF usa o padrão técnico do navegador, conforme decisão de adiar o papel físico, com margens0/sem cabeçalhos/rodapés/printBackground; PNG usa viewport na largura CSS do mesmo papel. Fixtures/manifesto guardam hashes dos arquivos e fontes para comparação idêntica na Fase B.
- A prova do contador valida o caminho do botão até window.print; não é prova de impressora física ou diálogo nativo. A Fase B deverá repetir também o fluxo real de impressão.

## Plano proposto para Fase B (aguarda OK)

Recomendo três subetapas dentro do Grupo5, mantendo a entrega única e revisão antes de avançar para outro grupo:

1. **Pedidos/lista/cadastro/itens:** PageHeader com período/status/busca, Tabs/Field/Button/Card/Badge/DataTable compacto/EmptyState único; DateField/CurrencyField e labels. Manter soma apenas referencial e botão explícito de aplicação. Rodapé móvel com total e ação, 44px. Testar vazio, busca, seleção/rotas, total manual vs catálogo, falhas e troca de empresa.
2. **Detalhe/pagamentos e Vendas/semanas/importação:** migrar formulários, totais, status, datas/contagens, tabelas, acordeões e confirmação destrutiva para DS. Preservar dados/payloads e todos os fluxos de parse/prévia/aplicação, fechamento e estorno. Não acrescentar desconto ou regra de sinal. Novo estado vazio único por aba sem esconder ações de cadastro/importação.
3. **Isolamento da impressão + regressão:** extrair cupom para componente próprio e CSS específico de impressão, mantendo DOM, textos, logo, medidas, fontes e regras visuais iguais à linha de base. Não inserir DS dentro do cupom. Isolar escopo do print com mecanismo do sc-print-report e revisar a remoção de body/body* apenas com testes cupom+Conciliação; não apagar o legado do cupom ao limpar estilos das telas. Comparar mesmos3PNG/PDF, explicar/corrigir cada diferença e testar acionamento pelo botão. Capturas pt-BR vazio/dados/form/cupom375/1440, manifesto, lint/build/testes e parar.

**Intocados:** rotas/APIs/servidor/schema/cálculos, IDs/vínculos/preços históricos, sequência mensal, idempotência, pagamento separado de entrega, guards de mês fechado, conteúdo e layout impresso. CSS legado só será removido quando não houver consumidores; cupons não dependem das novas classes visuais.

**Riscos herdados a testar, sem corrigir nesta FaseA:** seleção de rota permite pedido sem horário (servidor rejeita); respostas antigas/seleções na troca de empresa não são descartadas em Pedidos/Vendas; detalhe depende só de ID; limpar data de entrega pode recuperar valor antigo pelo merge. Desfazer semana merece teste de contrato específico porque o frontend envia DELETE /vendas/semana e não há tratamento dedicado evidente no handler. Qualquer correção funcional exige evidência e escopo explícito; não introduzir regras durante migração visual.

## Verificação já concluída no Grupo 4

Commit e1c9d61, após lint sem erros/5avisos legados; build de produção e tsc aprovados; npm test41/41; Playwright55/55 +1regressão de cliente (56 distintos); 18capturas/manifesta conferidos. Nenhuma mudança de aplicação feita na Fase A. Teste de baseline Playwright1/1 e tsc aprovados. Mutações operacionais interceptadas: zero.


## Artefatos conferidos

[Galeria e arquivos](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-5/baseline-impressao/index.html>) · [Manifesto](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-5/baseline-impressao/manifest.json>) · [Conferência de hashes/PDFs](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-5/baseline-impressao/verificacao.json>)

- 01-simples.pdf/png: pedido901, R$145,50; PNG720×445.
- 02-itens-desconto.pdf/png: pedido902, itens de referência R$290, desconto negociado demonstrativo R$25, valor manual final R$265; PNG720×561. O cupom já mostra apenas o total final.
- 03-textos-longos.pdf/png: pedido903, R$420, nome/tema/descrições e observação longos; PNG720×574. A observação permanece na fixture, sem aparecer no cupom legado.
- Os seis arquivos obrigatórios têm tamanho e SHA256 conferidos; manifesto registra versão Chromium, fontes, viewport816×1056, emissão fixa, commit, papel técnico e hashes dos arquivos de origem. fixtures.json conserva os três registros completos para a FaseB.
- Cada PDF contém2páginas: cupom completo na primeira e segunda página sem conteúdo, com fundo creme herdado. Confirmado por extração de texto e renderização Poppler, incluindo inspeção visual. PNGs em media print mostram o cupom recortado; renders das páginas reais do PDF ficam em verificacao-pdf. Não foi corrigida a página extra nem o fundo nesta fase.
- Caminho do botão até window.print verificado nos3casos; page.pdf/emulateMedia(print) usados depois. Impressora física/diálogo nativo não testados nesta fase.
- Fase A deixou somente relatório, fixtures e teste novos sem commit. Commit do Grupo4 permanece e1c9d61. Aguardando OK antes de qualquer migração da FaseB.

O teste de captura é opt-in por E2E_PRINT_PAPER para que regressões comuns não sobrescrevam a linha de base. A FaseB deverá produzir resultados em outro diretório e compará-los com estes arquivos.
