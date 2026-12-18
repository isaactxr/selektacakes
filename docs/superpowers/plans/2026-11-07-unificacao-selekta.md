# Unificação Selekta — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Entregar um Gestão Selekta único, com visual do Gestão, funções dos dois sistemas e dados compartilhados por empresa.

**Architecture:** Usar `selekta/` como aplicação Next.js e transportar as telas e regras do Gestão sem manter Express em produção. Centralizar a persistência PostgreSQL/Supabase em repositórios chamados por serviços de domínio; autenticação própria, autorização no servidor e operações atômicas. Construir e validar por etapas, preservando as fontes originais.

**Tech Stack:** Next.js, React, TypeScript strict, CSS do Gestão adaptado, PostgreSQL/Supabase, scrypt, Node test runner/tsx e Playwright para fluxos completos.

**Spec:** `docs/superpowers/specs/2026-11-07-unificacao-selekta-design.md`.

## Global Constraints

- Textos em português do Brasil; datas de negócio em `America/Sao_Paulo`.
- Priorizar o visual, os botões, as abas e a organização do Gestão Selekta.
- Preservar os perfis admin e entregador.
- Não apagar ou sobrescrever bases originais.
- Pagamento e entrega têm estados independentes.
- Não implementar consumo automático por receita sem fichas técnicas.
- Sem conexão direta com bancos, emissão fiscal ou otimização geográfica neste escopo.
- Chaves privilegiadas somente no servidor; dados financeiros e pessoais nunca em logs de teste.
- Aprovar o plano antes de implementar. Implantação e migração definitiva terão revisão do resultado e do relatório de ensaio.

## Review Focus

1. ID de outra empresa enviado manualmente: negar leitura e alteração; tarefa 2.
2. Repetição ou falha no meio de uma importação: não duplicar nem perder relações; tarefas 3 e 14.
3. Venda agregada e pedido antigo com mesmo número: preservar separadamente e não duplicar receita; tarefas 3 e 5.
4. Duas baixas de estoque simultâneas e duplo clique em entrega: impedir saldo negativo e conclusão duplicada; tarefas 7 e 8.
5. Vale, salário, retirada de envelope e despesa relacionados: contabilizar cada efeito uma vez; tarefas 10 e 12.

## Estrutura e contratos comuns

Todos os caminhos de destino abaixo são relativos a `selekta/`. `../Gestão Selekta/` é fonte de consulta, não destino de alterações. Antes da execução, criar branch/worktree isolado e registrar os commits das duas fontes.

- `types/domain.ts`: `EmpresaId = string`, `MoneyCents = number` inteiro seguro, `ContextoEmpresa = { empresaId: EmpresaId; usuarioId: string; perfil: 'admin' | 'entregador' }`.
- `lib/db/client.ts`: cliente exclusivamente server-side; `lib/db/repositories/*.ts`: leituras e escritas individuais filtradas por empresa; `lib/db/index.ts`: fachada compatível durante a transição, sem acesso paralelo por fora dessa camada.
- `lib/domain/*.ts`: regras de negócio. Transações de múltiplas tabelas em funções SQL restritas ao servidor, com contexto autorizado e bloqueios necessários.
- `lib/api/context.ts`: `requireEmpresaContext(request: Request, perfis: PerfilUsuario[]): Promise<ContextoEmpresa>`; erros sem sessão 401, sem permissão 403, recurso ausente na empresa autorizada 404, conflito 409, entrada inválida 400.
- `lib/api/errors.ts`: resposta uniforme `{ error: string; code: string }`; adaptar consumidores existentes que usam `erro`.
- `components/gestao/*`: estrutura visual compartilhada; `features/<modulo>/*`: telas e formulários portados; `app/admin/*`: composição de páginas protegidas.
- `scripts/migracao/*`: extração, transformação, aplicação e reconciliação. Chave única de origem `(sistema, entidade, id_origem)` com destino mapeado.
- `tests/integration/*`: PostgreSQL de teste descartável; `tests/e2e/*`: dados sintéticos. Não executar testes contra banco real.

## Etapas e dependências

Etapas 1–3: fundação e migração ensaiável. Etapas 4–8: experiência e operação compartilhada. Etapas 9–12: financeiro, equipe e consultas. Etapas 13–14: importadores, migração final e entrega. Cada etapa termina com aplicação utilizável dentro de seu escopo e commit próprio; não ativar menu de módulo ainda indisponível.

### Tarefa 1: Inventário reproduzível e banco unificado

**Files:** criar `types/domain.ts`, `docs/migracao/inventario.md`, `lib/db/client.ts`, `tests/integration/schema.test.ts`; modificar `supabase/schema.sql`, `package.json`, `.env.example`.

**Fontes:** `types/index.ts`, `supabase/schema.sql`, `../Gestão Selekta/backend/src/db/database.js` e os dois package manifests.

**Interfaces:** produz schema para empresas, usuarios_empresas, clientes, produtos, pedidos, itens_pedido, lancamentos_venda, pagamentos, rotas/paradas, insumos, movimentos, compras, custos, funcionarios, folha, vales, parcelas_vale, diarias, reservas_envelope, retiradas_envelope, fechamentos, eventos e origens_migracao. Usar IDs textuais compatíveis; FKs compostas por empresa impedem relações cruzadas. Catálogo global antigo deve ser copiado por empresa com mapeamento explícito, sem movimentar o histórico.

- [ ] Registrar estado Git, versões, arquivos de dados e referências das marcas, sem expor conteúdo sensível. Conferir ambiente local antes de escolher atualização de dependências; não combinar migração de framework desnecessária com a união.
- [ ] Escrever e executar teste que exige FK composta, origem única, dinheiro inteiro, índices por empresa/data e bloqueio de duplicidade de número novo por empresa/mês; confirmar falha inicial.
- [ ] Criar migração pelo mecanismo suportado pelo CLI instalado, após consultar sua ajuda e documentação vigente. Usar schema separado/ambiente de ensaio; não executar DDL destrutivo na origem.
- [ ] Habilitar RLS nas tabelas expostas e restringir acesso direto aos papéis públicos. A sessão própria é validada na aplicação; não pressupor que `auth.uid()` represente esse usuário. Funções transacionais sem EXECUTE público.
- [ ] Executar `npm run test:integration -- tests/integration/schema.test.ts` no banco descartável; aprovar somente com testes passando. Commit da fundação.

### Tarefa 2: Autenticação, empresas e autorização

**Files:** modificar `lib/auth/index.ts`, `lib/usuarios/index.ts`, `app/api/usuarios/**`, `middleware.ts`; criar `lib/api/context.ts`, `lib/api/errors.ts`, `lib/db/repositories/empresas.ts`, `app/api/empresas/route.ts`, `tests/integration/autorizacao.test.ts`.

**Interfaces:** produz `requireEmpresaContext` e `listarEmpresasPermitidas(usuarioId: string): Promise<Empresa[]>`. Associação `usuarios_empresas` governa acesso; papel admin não implica acesso irrestrito a todas as empresas. Administradores existentes recebem acesso às empresas migradas conforme inventário; usuários operacionais antigos recebem Selekta Cakes inicialmente.

- [ ] Testar sessão ausente=401, entregador no financeiro=403, usuário sem associação=403 e ID de outra empresa=404; comprovar falha inicial.
- [ ] Preservar scrypt, sessões HttpOnly, invalidação e regras de último admin; validar Origin em escritas com cookie e aplicar limitação de tentativas no login. Empresa recebida do cliente nunca basta para autorizar.
- [ ] Aplicar contexto a todas as APIs novas e existentes, inclusive usuário, histórico e importação; tokens e hashes nunca retornam ao cliente.
- [ ] Rodar testes de autorização e `npm run test` preservando os testes de usuários existentes. Commit.

### Tarefa 3: Migração repetível e relatório de conferência

**Files:** criar `scripts/migracao/{extrair,transformar,aplicar,reconciliar,cli}.ts`, `tests/integration/migracao.test.ts`, `docs/migracao/mapeamento.md`.

**Interfaces:** `extrairFontes(config: FontesConfig): Promise<Snapshot>`; `transformar(snapshot: Snapshot): LoteMigracao`; `aplicar(lote: LoteMigracao, options: { dryRun: boolean }): Promise<RelatorioMigracao>`; `reconciliar(snapshot: Snapshot): Promise<RelatorioConferencia>`. Definir tipos em `scripts/migracao/types.ts`. CLI `npm run migracao -- --dry-run --manifest <arquivo>`; relatório sem nomes, telefones ou salários individuais.

- [ ] Criar fixtures de venda agregada, pedido sem valor, clientes sem telefone, números repetidos entre sistemas, linhas vazias semanais e rota com snapshot; testar preservação, classificação e importação repetida sem duplicar.
- [ ] Extrair SQLite por backup consistente em modo somente leitura; JSON por cópia congelada; Supabase por exportação paginada consistente. Detectar a fonte operacional efetiva, sem somar JSON e Supabase como se fossem dados distintos.
- [ ] Mapear empresa 1 para Selekta Cakes; preservar demais empresas e todos os números originais em campos de origem. Não deduplicar cliente sem telefone nem fundir pedidos por nome/número. Coincidências viram pendência de revisão.
- [ ] Importar valores agregados como `lancamentos_venda` sem pedido. Pedido comercial do Gestão gera pedido e receita vinculada única; pedido operacional sem valor não gera receita. Preservar placeholders como rascunhos sem efeito financeiro. Não transformar ausência de informação em zero pago.
- [ ] Aplicar lotes com checkpoint, transação e origem única; comparar contagens, somas por empresa/mês, vínculos e órfãos. Rodar teste de interrupção e retomada. Commit.

### Tarefa 4: Estrutura visual do Gestão

**Files:** criar `components/gestao/{AppShell,Sidebar,EmpresaProvider,PageHeader}.tsx`, `features/brand/Brand.tsx`, `app/admin/empresas/page.tsx`; modificar `app/admin/layout.tsx`, `app/globals.css`, `components/InternalNav.tsx`, `app/sistema/page.tsx`; copiar assets utilizados para `public/assets/`.

**Fontes:** `../Gestão Selekta/frontend/src/{App.jsx,styles.css,Brand.jsx,EmpresaContext.jsx}` e assets efetivamente referenciados.

**Interfaces:** `useEmpresa(): { empresaId: string; empresas: Empresa[]; selecionarEmpresa(id: string): void }`. Toda chave de cache inclui empresa; seleção limpa resultados antigos e descarta respostas atrasadas. Troca proibida para empresa não autorizada.

- [ ] Portar marca, menu lateral, agrupamentos, cards, formulários e tabelas para o padrão aprovado, usando Link/rotas Next em vez de React Router. Preservar landing pública e acessibilidade.
- [ ] Registrar capturas da referência antes de alterar; comparar desktop e larguras 360/768/1440 px. Não criar teste unitário que apenas repita CSS.
- [ ] Verificar teclado, foco, menu móvel e troca de empresa com resposta antiga atrasada; incluir este último caso em `tests/e2e/empresas.spec.ts`.
- [ ] Executar lint/build e verificação visual. Commit.

### Tarefa 5: Pedido comercial único, clientes e produtos

**Files:** criar `lib/domain/pedidos.ts`, `lib/db/repositories/{pedidos,clientes,produtos}.ts`, `features/comercial/*`, `app/api/{clientes,produtos}/**`, `app/admin/{clientes,produtos}/page.tsx`, `tests/integration/pedidos.test.ts`; modificar `app/api/pedidos/**`, `app/admin/page.tsx`, `app/admin/pedidos/[id]/page.tsx`, `components/PedidoForm.tsx`.

**Interfaces:** `criarPedido(ctx: ContextoEmpresa, input: CriarPedidoInput): Promise<PedidoDetalhe>`; `atualizarPedido(ctx, id, input): Promise<PedidoDetalhe>`. Definir input com clienteId opcional, nomeCliente, itens, valorCentavos opcional em rascunho, dataVenda, entrega opcional `{ data, horario, endereco }`, observações e tema. Produtos têm preço de referência; itens preservam preço praticado no pedido.

- [ ] Testar cadastro sem telefone sem reutilizar outro cliente, receita única vinculada, cliente de outra empresa rejeitado e dois cadastros simultâneos com números distintos.
- [ ] Usar numeração mensal por empresa para novos pedidos, reservada atomicamente; números legados só como referência. Manter data comercial e data de entrega independentes, sem preencher data histórica desconhecida com hoje.
- [ ] Portar abas, filtros, edição semanal e detalhes comerciais do Gestão; distinguir rascunhos, pedidos e lançamentos agregados. Não somar pedido e lançamento vinculado duas vezes.
- [ ] Testar impedir exclusão financeira de mês fechado e preservar snapshot histórico; usar cancelamento/inativação com motivo em vez de remoção de relações históricas.
- [ ] Rodar testes, lint/build. Commit.

### Tarefa 6: Pagamentos separados da entrega

**Files:** criar `lib/domain/pagamentos.ts`, `lib/db/repositories/pagamentos.ts`, `app/api/pedidos/[id]/pagamentos/route.ts`, `features/comercial/Pagamentos.tsx`, `tests/integration/pagamentos.test.ts`.

**Interfaces:** `registrarPagamento(ctx, pedidoId, input: { valorCentavos: number; forma: string; data: string; chaveIdempotencia: string }): Promise<Pagamento>`; `estornarPagamento(ctx, pagamentoId, motivo: string): Promise<void>`. Saldo e estado `nao_informado | pendente | parcial | pago` derivados; sem evidência histórica de recebimento, usar nao_informado.

- [ ] Testar pedido de R$ 100 com pagamentos R$ 40 e R$ 60: parcial e pago; repetir a chave não duplica; estorno auditado reabre saldo; entrega permanece inalterada.
- [ ] Implementar valores positivos, dinheiro em centavos e limite de recebimento ao saldo, sem sobrepagamento implícito. Confirmar pagamento em competência fechada não modifica a receita fechada; respeitar controles do período da movimentação.
- [ ] Integrar formulário e histórico no pedido; executar testes e build. Commit.

### Tarefa 7: Entregas e rotas

**Files:** modificar `app/api/rota/**`, `app/api/rotas/route.ts`, `app/rota/page.tsx`, `app/admin/rotas/**`, `lib/route-generator/index.ts`, `lib/storage/index.ts`; criar `lib/domain/rotas.ts`, `lib/db/repositories/rotas.ts`, `tests/integration/rotas.test.ts`.

**Interfaces:** `gerarRotaEmpresa(ctx, pedidoIds: string[], entregadorNome?: string): Promise<Rota>`; `concluirParada(ctx, rotaId: string, paradaId: string): Promise<Rota>`. Manter uma rota ativa por empresa na primeira versão; nova geração com rota incompleta exige ação explícita e motivo de substituição, preservando paradas não entregues.

- [ ] Testar somente pedidos válidos da empresa, ordem horário/endereço, dupla confirmação idempotente e transição atômica de parada/pedido/evento. Não gerar rota para rascunho sem data/endereço.
- [ ] Preservar início, término, histórico, Maps e Waze. Não inferir entregue de pagamento nem pago de entrega. Entregador vê somente dados necessários da empresa autorizada.
- [ ] Cache local indexado por usuário/empresa/rota, invalidado ao sair ou trocar empresa. A tela só confirma entrega após sucesso do servidor; sem implementação de fila offline nesta etapa.
- [ ] Validar no celular recarga, rota substituída e rede interrompida, e executar teste de concorrência. Commit.

### Tarefa 8: Estoque e compras vinculadas

**Files:** modificar `app/admin/estoque/**`, `app/api/insumos/**`, `components/{InsumoForm,MovimentacaoEstoqueForm}.tsx`; criar `lib/domain/{estoque,compras}.ts`, `lib/db/repositories/estoque.ts`, `app/api/compras/route.ts`, `tests/integration/estoque.test.ts`.

**Interfaces:** `movimentarEstoque(ctx, input: MovimentoInput): Promise<MovimentoEstoque>`; `registrarCompra(ctx, input: { data: string; fornecedor?: string; valorCentavos: number; itens: ItemCompra[]; chaveIdempotencia: string }): Promise<Compra>`. Quantidades armazenadas como numeric, unidade fixa do insumo, sem conversão automática entre kg/g.

- [ ] Testar duas saídas simultâneas de 4 com saldo 5: somente uma passa, saldo 1; falha em qualquer item de compra reverte custo e movimentos; repetição não duplica.
- [ ] Portar cadastro, consumo manual/câmera/leitor, fornecedor, lote, validade, inativação e alerta de mínimo para o visual do Gestão. Quantidade existente só muda por movimento.
- [ ] Implementar compra opcionalmente vinculada a custo; bloquear em período financeiro fechado. Saída de estoque não gera outra despesa se a compra já foi reconhecida.
- [ ] Rodar testes de banco e conferir leitor/câmera no ambiente suportado, documentando indisponibilidade física se houver. Commit.

### Tarefa 9: Custos e fechamento mensal

**Files:** criar `lib/domain/{custos,fechamentos}.ts`, `lib/db/repositories/financeiro.ts`, `features/financeiro/{Custos,Fechamentos}.tsx`, `app/admin/{custos,fechamentos}/page.tsx`, `app/api/{custos,fechamentos}/**`, `tests/integration/fechamentos.test.ts`.

**Fontes:** `../Gestão Selekta/backend/src/routes/{custos,crudFactory,fechamentos}.js` e `frontend/src/pages/Custos.jsx`.

**Interfaces:** `fecharCompetencia(ctx, tipo: 'vendas' | 'custos', competencia: string): Promise<Fechamento>`; `salvarCusto(ctx, input: CustoInput): Promise<Custo>`. Primeiro fechamento é imutável; nenhuma reabertura automática.

- [ ] Testar inserção, edição, exclusão, mudança de data entre meses e importação em mês fechado; todos os caminhos financeiros devem aplicar a mesma guarda, inclusive compra.
- [ ] Fechar e gravar snapshot de totais atomicamente; fechamento concorrente com lançamento tem resultado consistente. Alterar endereço/entrega de pedido não altera os valores fechados.
- [ ] Portar filtros, categorias, fornecedores, sugestões e agrupamentos existentes; conferir com fixtures do legado. Rodar testes e build. Commit.

### Tarefa 10: Funcionários, folha, vales, diárias e envelopes

**Files:** criar `lib/domain/{equipe,folha,vales,envelopes}.ts`, `lib/db/repositories/equipe.ts`, `features/equipe/*`, `app/admin/{funcionarios,folha,vales,diarias,envelopes}/page.tsx`, `app/api/{funcionarios,folha,vales,diarias,envelopes}/**`, `tests/integration/equipe.test.ts`.

**Fontes:** páginas e rotas homônimas do Gestão, incluindo `caixa.js` e `envelope.js`.

**Interfaces:** `calcularFolha(input: ComponentesFolha): MoneyCents`; `gerarParcelasVale(valorCentavos: number, parcelas: number, competenciaInicial: string): ParcelaVale[]`; `registrarRetirada(ctx, input: RetiradaInput): Promise<Retirada>`. Tipos em `types/domain.ts`; folha única por funcionário/competência, origem do desconto preservada.

- [ ] Testar soma dos componentes, desconto do vale e arredondamento das parcelas (R$ 100 / 3 = 33,34 + 33,33 + 33,33). Parcela descontada não é novamente abatida como outra despesa.
- [ ] Preservar salário base, insalubridade, produtividade, datas, Pix, status e cálculo atual do total. Não substituir regras do contador por estimativas silenciosas; importações estimadas são prévias editáveis.
- [ ] Portar diárias, reservas semanais e retiradas; reserva é alocação, retirada é movimento de caixa e pagamento de folha baixa obrigação vinculada. Retirada sem vínculo fica identificada para classificação.
- [ ] Testar retirada parcial, repetição, funcionário inativo com histórico e funcionário de outra empresa; executar testes e build. Commit.

### Tarefa 11: Conciliação por arquivos

**Files:** criar `lib/importacao/extratos.ts`, `features/financeiro/Conciliacao.tsx`, `app/api/conciliacao/parse-extratos/route.ts`, `app/admin/conciliacao/page.tsx`, `tests/integration/extratos.test.ts`.

**Interfaces:** `parseExtratos(ctx, arquivos: ArquivoImportacao[]): Promise<PreviaExtrato[]>`. Implementar em runtime Node; limite proposto de 10 arquivos e 10 MB por arquivo, apenas PDF/CSV. Tipos retornam banco, empresa sugerida, recebimentos e avisos; sem persistência automática de pagamento.

- [ ] Criar fixtures sintéticas para bancos já reconhecidos, PDF sem texto, CSV com aspas/valor brasileiro, arquivo repetido e empresa divergente. Comprovar falhas antes do porte.
- [ ] Preservar regras específicas de recebimentos e cálculo para contador, inclusive percentual já usado pela consultoria, com indicação explícita na tela. Empresa detectada serve como sugestão; nunca autoriza acesso a dados externos ao contexto.
- [ ] Portar conferência e recursos de impressão/exportação presentes no código; arquivo lido não gera receita novamente. Não armazenar extrato bruto por padrão.
- [ ] Rodar testes, lint/build e conferir visual da saída. Commit.

### Tarefa 12: Dashboard, CRM, assistente e histórico

**Files:** criar `lib/domain/indicadores.ts`, `lib/domain/assistente.ts`, `features/{dashboard,crm,historico}/*`, `app/admin/{dashboard,historico}/page.tsx`, `app/api/{dashboard,crm,assistente,historico}/**`, `tests/integration/indicadores.test.ts`.

**Interfaces:** `obterIndicadores(ctx, periodo: { de: string; ate: string }): Promise<Indicadores>`; `consultarAssistente(ctx, pergunta: string, periodo): Promise<RespostaConsulta>`. Indicadores retornam separadamente receita por competência, despesas, resultado operacional, recebimentos, desembolsos, fluxo líquido e pendências de classificação.

- [ ] Testar venda R$ 100 recebida em outro mês, vale vinculado, retirada salarial e custo de compra: cada visão considera a data e o efeito corretos uma única vez. Estoque consumido e reserva de envelope não geram desembolso extra.
- [ ] Folha reconhecida por competência; desembolso reconhecido por pagamento identificado. Diária só entra separadamente se não estiver vinculada a custo/folha já reconhecidos. Comparativos legados permanecem consultáveis com fórmula original e aviso de diferença, sem alterar o histórico para forçar totais iguais.
- [ ] Portar gráficos, filtros, rankings, CRM e consultas por texto do Gestão sem acrescentar LLM. Registrar ator, empresa, entidade, horário e motivo nas ações de estado; não registrar senha ou token.
- [ ] Conferir totais de fixtures manualmente, testar separação de empresas e executar testes/build. Commit.

### Tarefa 13: Importadores antigos e documentação operacional

**Files:** criar `lib/importacao/{planilhas,folha,banco-horas,lista-semana}.ts`, `app/api/importacoes/**`, `features/importacao/*`, `tests/integration/importadores.test.ts`; modificar `AGENTS.md`, `.env.example`; criar `README.md`.

**Fontes:** `../Gestão Selekta/backend/scripts/*.js` e parsers de `routes/{vendas,folha}.js`.

**Interfaces:** `preverImportacao(ctx, tipo: TipoImportacao, arquivo: ArquivoImportacao): Promise<PreviaImportacao>`; `confirmarImportacao(ctx, previaId: string, correcoes: Correcao[]): Promise<ResultadoImportacao>`. Guardar prévia ligada a usuário/empresa com validade de 24 h; hash/origem detectam repetição. Prévia não escreve lançamentos finais.

- [ ] Testar datas estimadas, aliases ambíguos, nomes duplicados, semana vazia, mesmo arquivo duas vezes, prévia de outra empresa e aplicação em mês fechado.
- [ ] Preservar leitura de Excel, PDF da contabilidade, banco de horas e lista semanal. Correspondências incertas exigem escolha antes de confirmar. Padronizar tipos monetários e validações do domínio em vez de gravar direto no banco.
- [ ] Documentar desenvolvimento, configuração segura, backup, restore e limitações. JSON deixa de ser fonte operacional após corte, permanecendo como fonte de migração preservada.
- [ ] Rodar fixtures sintéticas e conferir comparação com resultados antigos. Commit.

### Tarefa 14: Ensaio completo, conferência e preparação da entrega

**Files:** criar `tests/e2e/{pedido-entrega,compra-equipe,permissoes}.spec.ts`, `docs/migracao/{checklist-corte,relatorio-ensaio}.md`; modificar relatório de mapeamento e documentação conforme descobertas.

**Interfaces:** relatório de ensaio informa origem, destino, contagens, somas por empresa/mês, exclusões justificadas, pendências, checkpoints e resultado do restore. Não publicar dados pessoais no relatório.

- [ ] Executar migração em ambiente de ensaio; comparar cada tabela e relação, dinheiro e estoque. Reimportar o mesmo snapshot e comprovar zero duplicações. Resolver ou listar explicitamente cada divergência.
- [ ] Rodar fluxo completo no navegador: login → empresa → pedido → pagamento parcial/final → rota → entrega; compra → estoque/custo; vale → folha → retirada; fechar mês → tentativa bloqueada. Conferir desktop/celular contra referência Gestão.
- [ ] Rodar `npm run test`, `npm run test:integration`, `npm run test:e2e`, `npm run lint`, `npm run build`; registrar resultados reais. Revisar autorização de todas as rotas e acesso direto ao banco.
- [ ] Ensaiar restauração em destino separado e documentar retorno à versão anterior. Para corte real: combinar janela sem gravações, backup final, delta/importação final, reconciliação e ativação única; nunca deixar dois sistemas gravando sem sincronização definida.
- [ ] Entregar aplicação revisável, capturas, relatório e pendências. Só depois da revisão realizar implantação e corte reais; preservar origens e backups. Commit final.

## Revisão do plano e escolhas para aprovação

Cobertura conferida: visual (4), acesso/empresas (1–2), dados (3/14), comercial (5–6), operação (7–8), financeiro/equipe (9–10), conciliação (11), indicadores/CRM/assistente/histórico (12), importadores (13). Não há implementação nesta entrega documental.

Escolhas propostas: numeração mensal por empresa somente para novos pedidos; catálogo por empresa; pagamento desconhecido explicitamente sinalizado; uma rota ativa por empresa inicialmente; compras com vínculo opcional de estoque; distinção entre resultado por competência e fluxo de caixa; preservação de comparativos legados. Nenhuma escolha exige inferir ou apagar dados históricos.

Recomendo execução na própria conversa, por etapas, com revisão concentrada em autorização, transações e migração. Alternativa: agentes separados por etapa e revisão, com mais contexto e custo. A escolha do método e a aprovação do plano antecedem implementação.
