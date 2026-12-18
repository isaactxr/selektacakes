# Limpeza do CSS — grupo 2

Envelopes, Conciliação e Custos saíram do contêiner .gestao. Removidas as regras sem consumidores do logo/relatório antigo:

- `.gestao .brand-logo`
- `.gestao .brand-logo img`
- `.gestao .brand-logo-compact img`
- `.gestao .contador-report`
- `.gestao .contador-report *`
- `.gestao .contador-report`
- `.gestao .contador-report h3`
- `.gestao .contador-report table`

As regras de tabelas, formulários, cards e impressão body/body * permanecem necessárias nos outros módulos, incluindo o cupom de Pedidos. O novo relatório sc-print-report tem regra de impressão própria. Nenhuma regra antiga ainda usada foi removida.
