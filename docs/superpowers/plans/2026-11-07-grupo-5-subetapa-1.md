# Grupo 5 Fase B — subetapa 1

Escopo aprovado: lista/cadastro/itens de Pedidos, filtros somente no cliente, preservar rascunho e cálculos. Parar após lint/build/testes/capturas para OK. Não iniciar detalhe/pagamentos/Vendas (2) nem impressão (3).

- [x] Caracterizar riscos atuais antes de editar: desfazer semana, empresa/resposta atrasada/rascunho/seleção, data entrega limpa, seleção sem horário.
- [x] Teste RED: filtros período/status/busca sem nova chamada API; comportamento de total explícito/rascunho/payloads.
- [x] Migrar Pedidos e ItensPedido para DS; manter Vendas no wrapper legado local e impressão inalterada.
- [x] Capturas pt-BR 375/1440 vazio/dados, cadastro aberto nas duas situações, itens preenchidos; manifesto/inspeção visual/overflow/acessibilidade.
- [x] Revisão independente final, npm test, lint, suíte Playwright e build/tipos. Relatório e parar.

Decisões: manter riscos caracterizados sem correção, inclusive respostas atrasadas e seleção sem horário; não alterar dados/servidor. Não fazer commit adicional, push/deploy nesta subetapa. Baseline da impressão é imutável; não executar captura opt-in novamente. Papel físico adiado; na subetapa 3 corrigir página extra/fundo sem escolher tamanho em mm, mantendo conteúdo/medidas/fontes/layout do cupom e relatando diferenças.

Ruling: a hipótese de troca de empresa da FaseA foi refutada pelos testes e leitura do provider com key=empresaId; preservar o mecanismo atual sem adicionar correções. Capturas de formulário usam rodapé em fluxo para não encobrir campos. Uma falha de sincronização em teste de Clientes foi corrigida somente no teste e aprovada no reteste.
