# Grupo5: ajustes da subetapa1 e subetapa2

Sequência autorizada: ajustar somente UX da sub1, reproduzir abertura precoce de Clientes, atualizar8capturas, lint/build/testes, commit local; somente depois iniciar sub2. Sem push/deploy. Parar após sub2.

## Ajustes sub1
- [x] DS Tabs acessível lado a lado; TimeField24h; Checkbox hideLabel; Dialog tela cheia responsiva, rodapé fixo.
- [x] Pedidos filtros datadavenda no card; header Novo/Executar; barra rota condicional, mensagem falta de horário sem mudar elegibilidade/servidor.
- [x] Formulário seções/obrigatórios/valorcobrado e referência explícita; cards/tabela compactos.
- [x] Testar Cliente antes do GET inicial terminar; se houver perda, corrigir somente causa demonstrada e avisar usuário. Não presumir que a espera do teste basta.
- [x] Atualizar testes/capturas8; lint/build/testes; revisão; commit local com fronteira antes da sub2.

## Sub2 após commit
- [x] Detalhe/pagamentos DS; UUIDchaveidempotente, limite/saldo/estorno motivado preservados; resumo financeiro/lista compacta.
- [x] VendasDS/acordeões/painel/top5/totais/fechamento; edição blur exata; confirmações; pedido rápido/semanas/importação prévia/progresso fluxo preservado.
- [x] “Fechar semana” => “Conferir custos da semana”; apoio proposto ao usuário no início. Só verifica custos; nenhuma regra alterada.
- [x] Cupom DOM/funções/regras CSS intactos nesta sub2; .gestao wrapper só no cupom se necessário, preservar baseline6hashes e bloco printcomparado com commit sub1.
- [x] Contratos pagamento/parcial/pago/excesso/idempotência/estorno obrigatório, blur, importação e competência fechada em banco sintético.
- [x] Capturas16: detalhe4estados×375/1440 e vendas4estados×375/1440; manifesto/inspeção; lint/build/testes/revisão; parar.

Riscos conhecidos NÃO corrigir: desfazersemana404, dataEntrega vaziaretémdata, rotasemhorário éselecionávelmasrecusada. Não mudar APIs, regras, rotas, cálculo/schema/banco real. Papel físico adiado; impressão só será corrigida/comparada na sub3 apósnovoOK.
