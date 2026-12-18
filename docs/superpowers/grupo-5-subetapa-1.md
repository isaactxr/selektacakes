# Grupo 5 — Fase B, subetapa 1

Escopo: somente Pedidos/lista/cadastro/itens. Aprovação do Grupo4/FaseA e plano em3 subetapas recebida na conversa; esta entrega deve parar antes da subetapa2. Commit anterior mantido: e1c9d61. Sem push/deploy ou commit novo.

## Implementação

- /admin usa PageHeader, filtros De/Até, busca e situação, Card/DataTable compacto/Badge/Checkbox, botões e EmptyState do design system. Formulário com labels acima, DateField, CurrencyField, itens ativos e resumo no rodapé; uma coluna no celular, duas no desktop, alvos44px. Carregamento e erro padronizados.
- Filtros executados em memória sobre GET /pedidos já carregado. Nenhuma API/parâmetro de filtro novo; a busca conserva cliente/número e a seleção de rota conserva o comportamento existente mesmo ao filtrar. Total exibido soma somente os pedidos filtrados, sem persistência.
- Cadastro conserva os12 campos, payload { ...form, itens }, cancelamento preserva formulário/itens e retorno de foco ao botão; sucesso limpa rascunho. Falha mantém os dados para repetição. Itens mantêm quantidade/preço de referência e aplicação **explícita** por “Usar total dos produtos”; adicionar/remover/alterar item não sobrescreve o valor manual.
- Datas mostradas dd/mm/aaaa; valores monetários/tabulares/alinhados; contagens com pluralize. Badges de pedido e, quando fornecido na resposta, pagamento. Sem informação de pagamento na listagem, mostrar “Consultar no detalhe”, sem inferir quitação; detalhe/pagamentos fica para subetapa2.
- AppShell remove wrapper legado somente do caminho exato /admin. Vendas recebe wrapper .gestao local preservando dependências existentes; detalhe /admin/pedidos/[id] continua legado. Vendas/PedidoDetalhe/servidor/APIs/rotas/cálculos/schema intactos.
- Removidos somente os seletores sem consumidores `.gestao .tabs` e `.gestao .tabs button:not(.active)` (11 linhas). Form-grid, toolbar, tabelas, badges e demais globais ainda usados em detalhe/Vendas/Administração foram conservados. Bloco @media print e seletores cupom intactos. CSS novo limitado a .sc-order*.

## Caracterização dos riscos atuais (sem correções)

Os testes foram executados antes da migração sobre o código anterior e repetidos depois. Não transformam comportamento defeituoso em regra desejada: registram o estado conhecido até autorização de correção.

| Caso | Resultado observado |
|---|---|
| Desfazer semana | POST gera rascunho; DELETE /vendas/semana retorna404; GET posterior ainda contém o rascunho. Não foi criado tratamento novo. |
| Limpar data de entrega | PUT dataEntrega:'' retorna200, mas GET mantém a data anterior. Não foi modificado o merge no servidor. |
| Rota sem horário | Pedido pendente com endereço/data e sem horário continua selecionável; servidor rejeita gerar rota com400. Não foi adicionada exigência de horário ao checkbox. |
| Troca de empresa | Hipótese da FaseA foi refutada: EmpresaProvider já envolve filhos em div key=empresaId, remonta e limpa rascunho/seleção. Resposta atrasada da empresa anterior não aparece na nova tela. Testes confirmam o mecanismo existente; não houve correção no provider nem novos guards. |

Testes específicos em tests/e2e/grupo5-subetapa1.spec.ts; banco PGlite sintético .superpowers/grupo5-subetapa1-pg com DATABASE_URL vazio. As escritas necessárias à caracterização de serviço são somente nesse banco de teste; cadastros para capturas são interceptados, sem gravar no banco real.

## Capturas

[Galeria](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-5/subetapa-1/index.html>) · [Manifesto](<C:/Users/Isaac/Downloads/Selekta Cakes/selekta-cakes/.superpowers/grupo-5/subetapa-1/manifest.json>)

8 arquivos: pedidos vazio/com dados ×375/1440 ×lista/formulário aberto. Formulário com dados inclui item de catálogo, quantidade2, total aplicado R$291, telefone/endereço/entrega fictícios. Manifesto verifica existência, bytes e largura dos8 PNG. Locale pt-BR/fuso America/Sao_Paulo. Auditoria automática WCAG2/2.1A/AA, sem overflow na página e botões≥44px nas8 combinações. Inspeção visual complementa a auditoria. Formulário usa rodapé em fluxo para não encobrir campos/itens.

## Verificação

- npm test:41/41 passaram.
- Lint sem erros;5 avisos preexistentes (Brand2, Conciliação2, Vales1).
- Oito testes específicos passaram: filtros sem requisição, caracterização de serviço/empresa, rascunho/total/payload/falha/repetição, seleção limpa na empresa, validação e remoção sem mudar total, capturas e manifesto.
- Revisão independente estática: nenhum P1/P2 concreto.
- Playwright: execução completa com63 aprovados,1 falha no teste de gravação pendente de Clientes e1 baseline opt-in ignorada. A falha ocorreu antes do envio, ao abrir o diálogo sem aguardar o carregamento inicial. Acrescentada espera pelo EmptyState somente no teste; reteste dirigido1/1 aprovado. Assim64 cenários distintos foram verificados, sem falhas pendentes. Os8 testes novos de Pedidos passaram na execução específica e na completa.
- Build de produção Next.js15.5.29 aprovado, incluindo lint/tipos. Verificação tsc separada aprovada após restaurar includes originais de tsconfig (Next adiciona diretórios temporários de build/teste).

## Pendências das próximas subetapas

2: detalhe/pagamentos e Vendas/semanas/importação, somente após OK desta entrega.
3: isolar cupom, corrigir página extra e fundo creme com @page/regras de impressão **sem definir tamanho de papel em mm**, manter conteúdo/medidas/fontes/layout e comparar os mesmos3 PNG/PDF da linha de base. Relatar cada diferença e testar caminho real do botão. Papel físico segue adiado. Não executar novamente o teste opt-in que sobrescreve a baseline; resultados novos devem ficar em outro diretório.

Nenhuma correção dos riscos caracterizados está aprovada nesta entrega. APIs e dados reais permanecem intactos.

A sincronização do teste anterior está em tests/e2e/grupo4-visual.spec.ts:190; nenhuma alteração em CRM.jsx. Renders finais do formulário conferidos sem sobreposição; baseline6 arquivos com hashes preservados; bloco @media print comparado com HEAD e idêntico após normalização de quebras de linha.

Entrega encerrada na subetapa1, aguardando OK antes da subetapa2. Nenhuma ação de publicação ou alteração no banco real.

## Ajustes aprovados após revisão (08/11/2026)

- De/Até movidos para o card de filtros e rotulados Data da venda (De)/(Até). Tabs DS com teclado e duas abas lado a lado também em375px. Novo pedido abaixo do título móvel; Executar rota nas ações do cabeçalho.
- Barra Gerar rota somente com seleção>0; rótulo do checkbox só para leitores de tela. Falta de horário continua sendo recusada no servidor; mensagem explica o preenchimento e a preservação da seleção.
- Valor cobrado e Soma dos produtos (referência) claramente distintos; aplicação explícita sem sobrescrita automática. Campos obrigatórios marcados e mensagens DS. Regressão cobre limpar a mensagem de valor obrigatório quando a soma é aplicada programaticamente.
- Formulário em diálogo, seções Cliente/Pedido/Entrega/Produtos; tela cheia com rodapé fixo no celular e rascunho preservado ao cancelar. TimeField textual24h mantém HH:mm; controle nativo anterior mostrava AM/PM no Chromium.
- Badges Situação/Pagamento na mesma linha móvel, Abrir em largura total, rascunho com pagamento “—”, conteúdo de pedido/venda e A programar sem quebras desnecessárias no desktop.
- Clientes: novos testes375/1440 mantêm GET/crm inicial pendente, abrem/preenchem cadastro antes da resposta e verificam campos e foco após a carga, envio do mesmo payload e ausência de erros. Passaram sem editar CRM.jsx. Não se reproduziu perda de dados; o teste anterior aguardava o estado carregado para sincronizar sua finalidade de gravação pendente.
- Revisão independente encontrou erro visual de validação obsoleta após valor programático; corrigido com teste RED/GREEN. As regras financeiras e APIs permanecem intactas.
- Suíte ampla:68passaram, baseline opt-in ignorada; um caso ainda procurava o rótulo antigo Valor(R$). Seletor atualizado, reteste do fluxo completo aprovado. Repetição isolada dos13testes de ajustes/capturas/Clientes e build serão registrados a seguir. Um reteste de capturas foi interrompido pelo encerramento do servidor da suíte ampla; repetido em execução isolada.

Fronteira de commit: nenhum código da subetapa2 foi iniciado antes da validação e commit desta subetapa1. Sem push/deploy. Riscos404/dataEntrega/rota sem horário permanecem caracterizados, sem correção.

Validação dos ajustes:13/13 testes dirigidos aprovados (Clientes375/1440, UX, regressões e8capturas);41/41 unitários/integração; fluxo real de pedido/pagamento/entrega1/1 aprovado; lint sem erros e5avisos conhecidos. As8capturas foram atualizadas e seus arquivos/larguras conferidos no manifesto.

Build de produção dos ajustes aprovado (Next15.5.29), com lint e tipos. Commit local autorizado a seguir, antes de iniciar sub2.
