# Grupo 5 — Subetapa 3: cupom e impressão

## Commit e sequência

Os ajustes visuais da subetapa 2 receberam o commit local **2566693**, `feat(ui): migra detalhe, pagamentos e vendas com prévia responsiva`, na branch atual. Antes do commit: lint sem erros/cinco avisos conhecidos; npm test41/41; Playwright99 aprovados/1baseline opt-in ignorada; build e tsc aprovados;17capturas sub2 e8sub1 atualizadas. Sem push ou deploy.

A baseline técnica adicional A4 foi gerada **depois desse commit e antes de qualquer alteração de implementação da subetapa 3**, em `.superpowers/grupo-5/baseline-impressao-a4`. O manifesto registra sourceCommit2566693, hashes dos fontes, os mesmos3fixtures e horário congelado07/11/2026 15:30:00 America/Sao_Paulo. A baseline Letter original em baseline-impressao não foi sobrescrita; o teste opt-in original permaneceu ignorado.

## Causa demonstrada antes da correção

O diagnóstico foi mostrado ao usuário antes de editar a impressão. Em A4, a página conservava3005,47px de altura, embora o cupom tivesse apenas444,8125 /560,75 /573,9375px. A regra global `body * { visibility:hidden; }` escondia a UI sem remover seus boxes do fluxo de paginação. O cupom absoluto no topo não encurtava os cards/formulários/semanas invisíveis abaixo. Resultado: os PDFs Letter originais tinham2páginas, a segunda sem texto; os A4 adicionais do código atual tinham3páginas, duas sem texto.

O `body` tinha fundo computado rgb(247,243,238), inclusive em print: a classe bg-brand-50 tinha prioridade sobre o seletor simples `body { background:#fff; }`. O shell também conservava fundo creme e min-height de uma tela. A ausência de @page não era, isoladamente, a causa das páginas extras; a geometria dos boxes invisíveis era a causa principal. Os renders anteriores mostram o creme inclusive nas páginas sem conteúdo.

Antes da implementação, os testes novos falharam: cupom com3páginas e contador com2, em vez de uma. Os diagnósticos computados estão no manifesto A4; renders de antes/depois ficam na galeria de comparação.

## Implementação

- `src/features/gestao/Coupon.jsx` extrai o cupom. money, descricaoCupom, DescricaoCupom e imprimirCupom permanecem literais; abrirPreviaCupom continua literal em Vendas. O DOM interno/textos/logo permanecem iguais. Só o marcador/classe próprios de impressão e o callback de fechar foram adicionados/adaptados. Não há componentes ou classes visuais do design system dentro do cupom.
- `coupon-print.css` contém o escopo visual próprio sc-print-coupon, preservando Arial, tamanhos, line-height1.6 e largura máxima720px em print. As classes legadas continuam presentes; nenhum CSS de cupom foi apagado enquanto logo/tabela ainda dependem dele. O raio original também permanece.
- `print-scope.css` usa marcadores data-print-document=coupon/accounting. Somente com um documento presente, a UI externa sai do fluxo por display:none e os boxes ancestrais usam display:contents, mantendo a herança. O documento imprime no fluxo normal, sem sombra/borda externa, e html/body têm fundo branco e altura automática. @page define apenas margem0, **sem size e sem medidas de papel em mm**.
- A regra global body*visibilityhidden foi removida. A Conciliação recebeu apenas o marcador no card do relatório; cálculo, montagem do resumo, percentuais, botões e chamada de impressão não mudaram. Se ambos os marcadores existirem, somente o cupom é selecionado; há teste injetando um relatório inativo para provar que não vaza para o PDF.
- A saída de print restaura a tela normalmente. Os fluxos Cupom→prévia→Imprimir/PDF dos3pedidos e Envio para o Contador foram exercitados; cada PDF contém apenas o respectivo documento.

## Comparação: o que mudou nos arquivos

Diretório novo: `.superpowers/grupo-5/subetapa-3/impressao`. Há6PDFs e6PNGs dos cupons, Letter/A4, mais PDF e render do relatório do contador. `comparacao.json` registra métricas completas e os12SHA-256 preservados (6arquivos Letter originais +6A4 adicionais). Nenhuma baseline foi editada.

Todos os6PDFs atuais têm **uma página**, extração de texto idêntica à respectiva baseline, mesma sequência de caracteres e mesmas fontes. A Conciliação também imprime em uma página com o total fictícioR$1.500,00, sem formulário, KPIs ou cupom.

| Pedido fictício | Formato | Páginas antes→depois | Pixels diferentes na primeira página, comparação bruta a96dpi | Pixels diferentes no conteúdo do PNG do cupom |
|---|---|---:|---:|---:|
| Simples | Letter | 2→1 | 575.017 | 0 |
| Vários itens/desconto | Letter | 2→1 | 500.210 | 0 |
| Textos longos | Letter | 2→1 | 502.489 | 0 |
| Simples | A4 | 3→1 | 573.310 | 0 |
| Vários itens/desconto | A4 | 3→1 | 489.790 | 0 |
| Textos longos | A4 | 3→1 | 480.430 | 0 |

Os PNGs do elemento têm a mesma largura720px e alturas445/561/574px. Em cada um mudaram apenas145pixels nos cantos transparentes/arredondados, que revelavam o fundo creme e agora revelam branco; fora desses cantos a diferença é zero. Em A4, a geometria computada de todos os57/62/61nós, fontes, textos e posições é idêntica à baseline adicional, e a primeira página do PDF tem zero pixels diferentes no conteúdo, excluído o fundo/cantos.

**Ressalva material do Letter:** o PDF original tinha uma matriz de encaixe3,1123655, contra3,125 nos PDFs atuais. Isso corresponde a um encaixe legado de99,595696% que passou para100% ao remover o overflow/boxes invisíveis da impressão. Portanto a primeira página Letter **não é literalmente idêntica em escala física**: o cupom renderizado fica cerca de0,406% maior. Não foi aplicado zoom, transform, nova fonte ou novo tamanho ao cupom na aplicação; suas medidas CSS e os PNGs permanecem iguais. Não se introduziu uma escala artificial para esconder essa diferença do comparativo.

O comparativo mantém tanto os renders brutos quanto um diagnóstico com apenas a matriz global de encaixe igualada, em arquivos separados dentro de comparacao/. Mesmo nesse diagnóstico raster restam5702/5935/5961pixels nas comparações Letter; não são apresentados como igualdade pixel a pixel. A comparação vetorial por caractere, incluindo x0/x1/top/bottom/tamanho, coincide depois de considerar o encaixe, com diferença máxima de1,85×10⁻¹³pontos, e as fontes são as mesmas. Os PNGs e a geometria A4 fornecem a checagem independente de conteúdo/medidas/layout sem a diferença de enquadramento Letter.

As páginas finais sem texto foram removidas; o creme externo e dos cantos foi substituído por branco. Conteúdo de observações longas não foi acrescentado ao cupom: ele continua exibindo exatamente os campos que a versão legada já imprimia.

## Artefatos e reprodução

- Galeria: `.superpowers/grupo-5/subetapa-3/index.html`, com antes/depois, PDFs e métricas.
- Manifesto: `.superpowers/grupo-5/subetapa-3/manifest.json`; capturas adicionais do cupom na tela em375px e1440px.
- Capturas revisadas da sub2: `.superpowers/grupo-5/subetapa-2/index.html` (17, incluindo prévia1024).
- Capturas sub1 atualizadas: `.superpowers/grupo-5/subetapa-1/index.html` (8).
- Captura repetível: `node --import tsx scripts/capture-coupon-print.mts current`, com servidor sintético3107. O modo baseline-a4 recusa sobrescrever um manifesto existente.
- Comparação: Python com pypdf/pdfplumber/Pillow e Poppler, `scripts/compare-coupon-pdfs.py`. O script não escreve nas baselines; valida arquivos/páginas/texto/hashes/geometria e registra a diferença bruta de pixels. Os diagnósticos de normalização não alteram os PDFs entregues.

## Validação e limites

Os2testes novos de isolamento passaram após falhar antes da correção. Os12testes dirigidos de impressão/capturas/manifesto e preservação de funções/DOM passaram. Na primeira suíte ampla,100testes passaram,1falhou no harness de injeção de CSS e1baseline foi ignorada: o teste injetava styles.css cru e o novo @import relativo tentava carregar uma URL inexistente no navegador, fora do bundler. O harness foi atualizado para injetar também a dependência local print-scope.css; não foi uma falha de tela ou API. Repetição dirigida dos3testes do design system aprovada. **Suíte completa final:101aprovados,1baseline opt-in ignorada, zero falhas, em3,7minutos.**

Lint sem erros/cinco avisos preexistentes; npm test41/41. Revisão independente sem novos P1/P2; destacou a necessidade de manter explícita a ressalva da escala Letter. Script de comparação:6cenários aprovados/12hashes de baseline preservados. Manifestos de17capturas sub2,8sub1 e artefatos sub3 conferidos. Build de produção aprovado (Next15.5.29), incluindo compilação/lint/tipos. Servidor de teste3107 encerrado; tsconfig restaurado à configuração versionada após o build, seguido de tsc --noEmit aprovado. Nenhuma publicação.

Riscos herdados permanecem: desfazer semana404, limpar data de entrega retendo a antiga, rota sem horário recusada pelo servidor, PUT no blur mesmo sem mudança e valor vazio convertido em zero. Os testes de caracterização continuam; nenhum desses comportamentos foi corrigido. A investigação do404 e sua origem6df8675 estão no relatório sub2. Não foram alterados regras, payloads, APIs, rotas, cálculos, schema ou banco real.

**Papel físico (A4,80mm,58mm) segue pendente por decisão do usuário.** Os formatos usados aqui são comparações técnicas, não configuração da impressora. Parar na subetapa3 e aguardar OK; sem push/deploy e sem commit adicional da sub3 nesta entrega.
