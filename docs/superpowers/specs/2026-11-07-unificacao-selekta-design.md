# União Selekta e Gestão Selekta — direção aprovada

## Aprovação e objetivo

Em 07/11/2026, o usuário aprovou a proposta de reunir os dois projetos em uma aplicação, priorizando o visual, os botões, as abas e a organização do Gestão Selekta. A aprovação autoriza elaborar o plano; a implementação ainda será apresentada para aprovação.

O resultado deve conectar cadastro comercial, financeiro, estoque e entregas, aproveitando as funcionalidades existentes. O nome de trabalho é Gestão Selekta; conservar os elementos de marca já presentes, sem criar uma identidade nova.

## Arquitetura escolhida

Uma aplicação Next.js com React e TypeScript, tomando `selekta/` como base técnica e `Gestão Selekta/frontend/` como referência visual e funcional. PostgreSQL/Supabase será a fonte compartilhada de dados. Aproveitar autenticação própria com scrypt e sessões HttpOnly do Selekta; não substituir por Supabase Auth nesta união.

Alternativa considerada: conservar Vite/Express e transportar os módulos operacionais. Preservaria mais diretamente a estrutura do Gestão, mas exigiria transportar também a autenticação e manter uma aplicação separada da API. A direção apresentada e aprovada foi consolidar em Next.js, preservando a aparência do Gestão.

## Experiência e navegação

- Visão geral: Dashboard.
- Comercial: Pedidos e vendas, Clientes, Produtos e preços.
- Operação: Entregas e rotas, Estoque.
- Financeiro: Custos, Conciliação bancária, Fechamentos.
- Equipe: Funcionários, Folha, Envelopes, Vales, Diárias.
- Administração: Usuários e permissões, Histórico, Empresas.

Menu lateral, grupos, seletor de empresa, tabelas, filtros e botões seguem o Gestão. Adaptar os módulos do Selekta a esse padrão. Manter a landing pública e uma execução de entregas simples no celular. Preservar os recursos atuais de leitura de código de barras.

## Dados e regras

Um pedido compartilhado reúne cliente, itens, dados comerciais, valor, pagamento e entrega. Pagamento e entrega têm estados independentes. Vendas históricas agregadas continuam financeiras, sem entregas ou clientes fictícios.

Cada registro de negócio pertence a uma empresa; acesso validado no servidor. Preservar os perfis admin e entregador, restringindo entregadores à execução autorizada. Gravações individuais e transações substituem a regravação de coleções inteiras.

Compras podem vincular despesa e entrada de estoque na mesma operação. Saídas manuais e por leitura permanecem. Não implementar consumo automático por receita sem fichas técnicas.

Preservar custos, CRM, catálogo, folha, vales, diárias, envelopes, importadores, assistente de consultas e fechamentos. A conciliação continua baseada em arquivos enviados, com conferência humana; não implica conexão bancária. O assistente continua baseado nas regras existentes, sem contratação de serviço de IA.

Rotas continuam ordenadas por horário e endereço. Melhorias de menor trajeto, trânsito e várias rotas simultâneas por entregador ficam fora do primeiro escopo.

## Migração e continuidade

Preservar SQLite, JSON, Supabase existente, identificadores de origem, números antigos, relações e valores. Importação repetível com chave de origem, relatório de duplicidades e reconciliação. Não unir pedidos somente por nome ou número. Não apagar ou sobrescrever bases originais.

Preparar cópia consistente, ensaio, comparação de totais, troca controlada e possibilidade de retorno. Históricos com dados insuficientes devem ser sinalizados para revisão, sem inventar pagamentos, datas de entrega ou vínculos.

## Decisões técnicas propostas para o plano

Estas decisões detalham a direção aprovada e serão revisadas junto ao plano: manter numeração mensal por empresa para novos pedidos; conservar números históricos separados; representar dinheiro em centavos nas interfaces; quantidades com precisão decimal no banco; separar resultado por competência de fluxo de caixa; manter o modo JSON apenas durante a transição, sem ampliar a duplicidade de persistência.

## Critérios de conclusão

Um administrador autorizado seleciona uma empresa, cadastra um pedido uma vez, registra pagamento e programa entrega; o entregador conclui a parada sem alterar o financeiro. Compras vinculadas atualizam custo e estoque atomicamente. Módulos de equipe e financeiros preservam seus recursos, fechamentos bloqueiam alterações financeiras e indicadores não duplicam lançamentos relacionados. Migração é reconciliada e o visual segue o Gestão no desktop e no celular.

## Limites

Sem emissão fiscal, integração direta com bancos, cálculo tributário novo, otimização geográfica, fichas técnicas ou nova identidade visual. Implantação pública e migração definitiva dos dados reais são passos posteriores à validação do sistema unificado.
