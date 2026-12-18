# Grupo 5 — Subetapa 2: detalhe, pagamentos, vendas e semanas

## Fronteira de aprovação e commit

Os ajustes da subetapa 1 foram verificados e receberam o commit local `0a5dcf8` — `feat(ui): padroniza pedidos e cadastro responsivo da subetapa 1`, na branch atual `codex/design-system-etapa-1`. Nenhuma alteração da subetapa 2 entrou nesse commit. Sem push ou deploy.

As oito capturas da subetapa 1 estão em `.superpowers/grupo-5/subetapa-1`, com manifesto e galeria. O teste de Clientes abre o cadastro antes da resposta inicial de CRM, preenche, libera a resposta e confere dados/foco/envio em 375px e 1440px. Passou sem alterar CRM.jsx; não foi demonstrada perda de digitação.

## Implementação

- Detalhe com PageHeader, resumo Valor/Recebido/Saldo, KPIs responsivos, formulário DateField/CurrencyField/TimeField, badges de entrega/pagamento e histórico compacto de pagamentos. Estorno abre confirmação com motivo obrigatório e protege o diálogo enquanto a requisição está pendente.
- Vendas com competência, total mensal, painel dos cinco maiores pedidos, semanas em Accordion padrão com contagem/faixa/total, campos de data e valor visualmente editáveis e rodapé totalizador. Inclusão rápida, geração/acréscimo/desfazimento de semanas e fechamento mantêm seus contratos.
- Importação XLSX/XLS/CSV/TXT/PDF usa upload, progresso e diálogo de prévia, com Gerar/Cancelar. No celular a prévia ocupa a tela, rola internamente e mantém o rodapé acessível. O estado vazio da aba é único e as ações de cadastro/importação continuam disponíveis.
- Rótulo proposto e aplicado: **Conferir custos da semana**. Apoio: “Verifica os custos preenchidos desta semana; o fechamento do mês é feito separadamente.” Apenas a apresentação mudou; a função continua conferindo a quantidade/total de custos e exibindo a resposta original.
- Removida a regra legada `.gestao .payment-line`, sem consumidores após migrar o detalhe. `.form-grid`, `.toolbar` e seletores globais ainda usados por Administração, Rotas e cupom foram preservados. O wrapper `.gestao` de Vendas envolve somente o cupom.

## Contratos e regressões

Pagamento preserva os campos valor/forma/data/chave, a chave UUID gerada a cada tentativa e o tratamento do servidor. Testes com API real em PGlite sintético cobrem parcial, pago, excesso rejeitado, repetição idempotente da mesma chave, estorno sem motivo recusado e estorno motivado atualizando saldo. Testes de interface conferem os valores canônicos enviados pelos campos localizados, rascunhos preservados após erro e confirmação/cancelamento/estorno pendente.

Edição de venda continua enviando PUT a cada saída do campo, inclusive valor inalterado e vazio convertido em zero. Datas seguem ISO no payload e dd/mm/aaaa na apresentação. Uma regressão introduzida pelo calendário separado do DateField foi reproduzida antes da correção: o clique salvava a data antiga. Texto, botão e seletor nativo agora constituem um único controle para o blur; a data selecionada é enviada ao sair do conjunto. O botão mantém o foco acessível ao abrir o calendário; escolher uma data devolve o foco ao campo visível. Nenhuma regra ou API mudou.

Teste de fechamento cria competência sintética, fecha o mês e confirma que alterações de data e valor recebem 409 e não mudam os dados financeiros. Importação verifica multipart/empresa/arquivo, prévia, cancelar e aplicar com o mesmo payload, incluindo a chave de prévia acrescentada pela camada api.js existente. Exclusão exige confirmação.

## Cupom e impressão

As funções descricaoCupom/DescricaoCupom/abrirPreviaCupom/imprimirCupom, o JSX do cupom e todos os blocos @media print foram comparados literalmente, normalizando somente CRLF/LF, com o commit anterior `0a5dcf8`. Brand.jsx também foi comparado. O guard automatizado registra o resultado em `.superpowers/grupo-5/subetapa-2/verificacao-cupom.json`.

Os três PNGs e três PDFs de `.superpowers/grupo-5/baseline-impressao` devem manter os seis SHA-256 do manifesto original. O fluxo Cupom → prévia → Imprimir/PDF é exercitado para os três pedidos fictícios, verificando a chamada de window.print. Os PDFs não são regenerados nesta subetapa; comparação visual e ajustes da página extra/fundo ficam para a subetapa 3, após OK.

Papel físico permanece **pendente, por decisão do usuário**. Nenhum tamanho de papel em milímetros foi definido.

## Capturas

`.superpowers/grupo-5/subetapa-2/index.html` reúne 16 PNGs em locale pt-BR e timezone America/Sao_Paulo, todos com dados fictícios interceptados, sem gravar dados operacionais no banco real:

- Detalhe: sem pagamento, parcial, pago e com estorno, cada um em 375px e 1440px; os formulários pertinentes permanecem abertos na própria tela.
- Vendas: vazio, com dados, semana expandida e importação com prévia, cada um em 375px e 1440px; cadastro rápido visível e prévia aberta no diálogo.

O manifesto confere quantidade, existência, tamanho não vazio e largura de cada PNG. As capturas também verificam ausência de scroll horizontal da página, toque mínimo de 44px nos botões DS e auditoria axe WCAG A/AA.

## Riscos herdados mantidos

- Desfazer semana continua chamando DELETE /vendas/semana, cujo 404 já foi caracterizado. A ação permanece visível nas semanas abertas; não foi corrigida.
- Limpar data de entrega continua enviando string vazia e o servidor conserva o comportamento previamente caracterizado. O campo está presente no detalhe migrado; não foi corrigido.
- Selecionar pedido sem horário e receber recusa ao gerar rota continua como na subetapa 1; não foi corrigido.
- A caracterização de troca de empresa permanece nos testes existentes; não há alteração de autorização/contrato nesta entrega.

## Validação final

- `npm test`: 41/41 aprovados, sem falhas.
- `npm run lint`: sem erros; cinco avisos preexistentes (Brand: 2; Conciliação: 2; Vales: 1).
- `npx playwright test --reporter=line`: 94 aprovados, 1 ignorado intencionalmente, sem falhas, em 3,4 minutos. O teste ignorado é a geração opt-in da linha de base, para evitar sobrescrever os originais. A suíte inclui os novos contratos, as 16 capturas/manifesto, os seis hashes/blocos de impressão, os oito screenshots da subetapa 1, abertura precoce de Clientes e caracterização dos riscos herdados.
- Capturas revisadas visualmente em mobile/desktop; correções de largura do histórico financeiro e compactação da tabela mantêm scroll contido, sem scroll horizontal da página. Prévia de importação com rodapé acessível.
- Revisão estática independente: apontou calendário salvando data anterior e foco em controle invisível durante a correção; ambos resolvidos e cobertos pelo teste do calendário. Revisão final sem novos achados.
- `npm run build`: aprovado, Next.js 15.5.29, incluindo compilação, lint e tipos; artefato em `.next-build-design-system`. Somente os cinco avisos preexistentes. O include temporário adicionado pelo Next ao tsconfig foi restaurado à configuração versionada após o build.
- `npx tsc --noEmit`: aprovado novamente após restaurar o tsconfig versionado.

Nenhuma mudança de regras de negócio, cálculos, APIs, rotas, schema ou banco real. Nenhum arquivo em src/lib, src/app/api ou supabase foi alterado nesta subetapa.

Parar nesta subetapa 2 e aguardar OK antes da subetapa 3.

## Revisão aprovada em 08/11/2026 — investigação somente leitura de Desfazer semana

Não existe handler específico `DELETE /vendas/semana` no servidor atual. Em `src/lib/gestao/http.ts`, o caminho é dividido em resource/key/action; portanto essa chamada produz resource=vendas e key=semana. Há tratamento especial de `POST` com key=semana e de consulta key=semanas, mas não de DELETE da semana. O fluxo de alteração/exclusão passa a procurar uma venda com ID literal `semana`; ao não encontrá-la, tenta um pedido rascunho com esse mesmo ID, retornando 404. Os parâmetros mes/semana não são usados por esse caminho como uma operação de exclusão em grupo.

A origem mais antiga encontrada por `git log --all -S '/vendas/semana?mes=' --` é o commit `6df867508bb515b4bdbf5d8186afd126a20423a1` (07/11/2026, 13:52:07 -0300), “feat: deliver unified Gestão interface, workflows and local verification tools”. Naquele commit a função já existia em `features/gestao/pages/Vendas.jsx` com confirmação e chamada DELETE; `lib/gestao/http.ts` já tinha somente o POST especial e a exclusão por ID. O commit `45377d0` depois transportou esses arquivos para src/; não introduziu a chamada.

Causa provável, por inferência a partir desse histórico: a interface de desfazer uma semana foi transportada para o sistema unificado sem implementar a operação correspondente no adaptador do servidor. O histórico disponível não documenta uma justificativa deliberada para essa ausência. Não se trata de regressão do design system. Nenhum código de servidor foi alterado. A UI deve apenas manter a confirmação e mostrar falha contextual, incluindo a mensagem recebida, sem executar outra operação como alternativa.

O botão “Importar lista” e o upload acionavam o mesmo input `#lista-nova-semana`, sem outra função. A revisão mantém somente a área de upload e sua validação existente de semana alvo.

## Ajustes visuais finais aprovados

Prévia de importação ampliada para até1280px no desktop, com tabela compacta e coluna Valor inteiramente visível; em1024px ou menos, cartões. Pagamentos compactos em375px (forma/data à esquerda; valor/badge à direita), Estornar danger44px em linha própria, estornados em cinza/riscados e motivo retornado pela API visível. Tabela desktop com mais espaço para o motivo e scroll contido quando necessário.

Campos editáveis das semanas têm rótulos acessíveis completos, visualmente ocultos no desktop e curtos/únicos no celular; telefone usa formatPhone e exclusão é menos destacada que Cupom. Cards com espaçamento consistente. Formulário renomeado para Registro rápido de venda; placeholders de cliente/pessoas/telefone padronizados. Executar rota aparece apenas na aba Pedidos, e a aba Vendas explica que Novo pedido abre o cadastro completo de pedido e entrega. Vazio em card padrão, sem Maiores vendas quando não existem vendas; Fechar mês em rodapé separado, mantendo confirmação e payload.

Detalhe com badges capitalizados, rótulo Valor sem duplicarR$, mensagem Pedido quitado, subtítulo do histórico sans16px e KPIs mais baixos. A falha de desfazer semana agora contextualiza a operação e preserva a mensagem do servidor; confirmação e chamada original intactas.

Validação desta revisão: cinco cenários novos vistos falhar antes da implementação e passar depois;36/36 contratos/capturas dirigidos aprovados. Suíte completa Playwright99 aprovados e1baseline opt-in ignorada, sem falhas; npm test41/41; lint sem erros e cinco avisos preexistentes.17capturas sub2 (inclui prévia1024) e8sub1 atualizadas, manifestos/larguras conferidos e revisão visual feita. Revisão estática independente sem novos P1/P2. Build de produção aprovado (Next15.5.29, compilação/lint/tipos), com tsconfig restaurado à configuração versionada. Não há mudanças no servidor nem no cupom nesta fronteira.
