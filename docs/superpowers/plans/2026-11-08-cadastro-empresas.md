# Cadastro de empresas

Escopo aprovado na conversa: cadastro por administrador, nome obrigatório, UUID interno e slug único gerado do nome. Criar empresa, associação do criador e histórico em uma transação. Nova empresa vazia; demais acessos explícitos. Sem alteração de schema ou dados reais.

Abordagem: reutilizar banco, API e componentes existentes. Não criar cadastro público nem copiar dados operacionais.

- [x] Testar serviço com PGlite descartável: autorização, validação, duplicidade, rollback, isolamento e histórico.
- [x] Implementar serviço e POST /api/gestao/empresas, rejeitando métodos e caminhos inválidos.
- [x] Adicionar formulário, atualizar contexto e permitir selecionar empresa criada.
- [x] Permitir associar usuários já gerenciáveis de outras empresas autorizadas sem ampliar permissões sobre contas.
- [x] Testar fluxo no navegador, executar testes, lint e build.

Decisão: trabalhar na branch codex/cadastro-empresas no checkout atual, sem criar outro worktree. A autorização existente cobre a implementação proposta; não haverá nova rodada de aprovação do mesmo escopo.

Verificação: serviço inicialmente falhou por implementação ausente; após implementação, passou. npm test: 43/43. Playwright empresas-cadastro: 2/2, incluindo API, persistência, acesso explícito, duplicidade e viewport de 360 px; captura móvel inspecionada. Lint e build aprovados com avisos já existentes em Brand, ConciliacaoBancaria e Vales. Revisão independente sem achados acionáveis. Testes usam somente PGlite sintético; nenhum dado remoto alterado. Ajustes de testes: seletor aparece no menu móvel e lateral; checkboxes aguardam confirmação do servidor antes de atualizar.
