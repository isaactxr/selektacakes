# Migração visual final — relatório de revisão

Commit local da subetapa 3 aprovada: **a1dc5e8** (`fix(print): isola cupom e relatório contábil preservando a linha de base`). Sem push/deploy. A migração final permanece sem commit para revisão.

## Inventário antes da implementação

Foram identificadas 27 rotas de página: 22 administrativas e 5 externas ao prefixo admin.

| Rotas administrativas | Situação inicial / entrega |
| --- | --- |
| `/admin`, `/admin/pedidos/[id]` | Pedidos, Vendas/semanas, detalhe/pagamentos já migrados; prévia de importação passou a usar formatPhone |
| `/admin/dashboard`, `/admin/clientes`, `/admin/produtos` | Já migradas; auditadas novamente |
| `/admin/estoque` | Já migrada; auditada novamente |
| `/admin/estoque/[id]`, `/admin/estoque/consumir` | Sobras identificadas e incluídas nesta rodada |
| `/admin/rotas`, `/admin/rotas/[id]` | Migradas nesta rodada |
| `/admin/compras`, `/admin/fechamentos` | Migradas nesta rodada |
| `/admin/custos`, `/admin/conciliacao`, `/admin/envelopes` | Já migradas; auditadas novamente |
| `/admin/funcionarios`, `/admin/folha`, `/admin/vales`, `/admin/diarias`, `/admin/usuarios` | Já migradas; auditadas novamente |
| `/admin/historico`, `/admin/empresas` | Migradas nesta rodada |

Fora de admin: `/` exibe a landing pública (`/selekta-cakes-landing.html`); `/login` é pública; `/sistema` redireciona após autenticação; `/rota` é a execução autenticada do entregador; `/design-system` é demonstração protegida. A landing conserva o desenho de marketing, separado dos componentes operacionais; seus links sociais e a região de tabela receberam correções ARIA/foco sem mudança visual. Não existe página pública de primeiro acesso.

## O que mudou

- Rotas, detalhe e execução: PageHeader, cards, badges semânticos, progresso, EmptyState único por estado, ações de 44px, endereços e nomes completos, sem truncamento. Maps/Waze e conclusão de parada preservados. Não havia botão, componente ou CSS de impressão de rota nos consumidores originais pesquisados.
- Estoque/detalhe: informações, indicadores e movimentos padronizados; edição em Dialog; confirmação DS para inativar. Registro de consumo mantém câmera, leitor USB, busca manual, origem e quantidade decimal. O badge de disponibilidade usa primeiro render estável entre SSR/cliente, evitando descartar a interface durante hidratação; handlers do leitor não foram alterados.
- Compras: DateField, CurrencyField, labels/validação e campos padronizados. FormData mantém `data`, `valor` decimal, fornecedor, descrição, chave UUID e itens com quantidade numérica. A tela original não tinha listagem de compras: não foi inventada uma API/lista; “com dados” mostra formulário fictício e insumos disponíveis.
- Fechamentos: competência nas ações, formulário/aviso, confirmação e tabela compacta. Endpoint e bloqueio financeiro permanecem existentes.
- Empresas: cards e tabela de acesso, busca local, perfis e checkbox DS; remoção de associação pede confirmação. Sem inferir perfil ou mudar autorização.
- Histórico: filtro local de apresentação e tabela responsiva. Login: identidade, PageHeader, campos, loading e mensagem acessíveis; POST/redirect/sessão preservados.
- Timestamps usam `formatDateTime`, que distingue instantes de datas de calendário e mantém data/hora em America/Sao_Paulo. Teste inclui a virada UTC: `2026-11-09T01:00:00Z` → `08/11/2026 às 22:00`. Nenhuma alteração a valores persistidos ou cálculos.

## Limpeza comprovada e varredura

`scripts/audit-legacy-css.mjs` analisa className por AST, consulta a revisão aprovada e grava `.superpowers/migracao-final/css-consumers.json`. Removeu 26 regras sem consumidor e quatro módulos órfãos: PedidoList, PedidoForm, InternalHeader, InternalNav. A busca no código restante não encontrou imports desses módulos. Foram removidos `.btn-*`, `.input`, `.label`, `.route-company` globais antigos e os seletores correspondentes de formulário, toolbar, badge e cabeçalho legados. Os seletores genéricos de card, tabela, botões e logo que ainda compõem o cupom foram mantidos.

`scripts/audit-final-presentation.mjs` gera inventário e verificações em `route-audit.json` e `print-preservation.json`. Não restam rótulos monetários `(R$)`, referências ao InternalHeader nem os hexadecimais magenta pesquisados nos componentes vivos. Datas ISO em estado, APIs e pickers escondidos são contratos, não texto exibido. A prévia da importação de vendas agora formata telefone. Clientes continua mascarando CPF na lista e formatando telefone; formulários preservam o dado editável.

Exceções explícitas: Dashboard/Admin são os nomes aprovados; o botão Menu remanescente é a gaveta do AppShell DS, não o cabeçalho antigo. Nomes de marcas e formatos de arquivo permanecem. O cupom mantém seus textos/telefone/plurais originais por contrato de impressão. Chave Pix não possui tipo discriminado (pode ser CPF, telefone, e-mail ou aleatória): não se inferiu um tipo nem se alterou o dado.

## Impressão e riscos preservados

Coupon.jsx, Brand.jsx, coupon-print.css e print-scope.css foram comparados integralmente com a1dc5e8. Todos os blocos @media print de styles.css e components.css também foram comparados literalmente. Permanecem idênticos. A nova rodada regenera os mesmos seis cupons Letter/A4 e compara páginas, texto, geometria, pixels e os 12 hashes imutáveis das baselines. Os formatos são ensaio técnico: papel físico segue pendente; nenhum tamanho em milímetros foi definido.

A ressalva aprovada da subetapa 3 continua válida: a base Letter tinha ajuste de impressão de 99,595696%, enquanto a versão aprovada usa 100% (~0,406% maior); isso não foi escondido com zoom artificial. Esta rodada deve permanecer igual à versão aprovada e repetir as mesmas métricas.

Bugs caracterizados continuam: desfazer semana retorna 404; limpar data de entrega retém o valor antigo; rota sem horário é recusada; edição no blur envia PUT mesmo sem mudança e valor vazio vira zero. Encontram-se em Pedidos/Vendas, preservados e cobertos pelos testes existentes. Nenhuma correção desses comportamentos foi feita.

## Verificação e artefatos

A galeria central está em `.superpowers/migracao-final/index.html`, acompanhada por manifesto com rota, estado, dimensões e SHA256. Capturas pt-BR de 375/1440 incluem vazio, dados fictícios, cadastro/edição abertos, histórico, pagamentos, semana expandida e prévia de importação (também1024). Rotas de detalhe vazias mostram “não encontrado”; páginas estáticas não têm estado de banco; /sistema tem fluxo de redirecionamento testado.

A auditoria automática usa axe WCAG2 A/AA e2.1 A/AA, verificação de overflow do documento e altura dos botões DS. Não substitui ensaio manual com leitor de tela e equipamento físico de câmera/impressora. Testes e capturas usam interceptação de navegador e PGlite sintético; sem acesso/escrita no banco real.

Resultados finais:

| Verificação | Resultado |
| --- | --- |
| npm test | 42/42 aprovados |
| npm run lint | Aprovado, zero erros e5avisos preexistentes (Brand2, Conciliação2, Vales1) |
| npm run build | Aprovado, compilação/checagem de tipos e30páginas geradas |
| Playwright completo | 118 aprovados, zero falhas,1baseline opt-in ignorada,119casos,10,7min |
| Axe/overflow | Sem violações WCAG A/AA e sem overflow do documento nas telas/estados auditados em375/1440; ações DS com44px |
| Galeria/manifesto | 135capturas conferidas com dimensões/SHA256;27rotas cobertas, uma é redirecionamento |
| Impressão | 6comparações aprovadas;12hashes de baseline preservados; PDFs com uma página e texto idêntico à baseline; geometria e conteúdo A4 preservados |
| Preservação de fonte impressa | 4arquivos completos e todos os blocos @media print idênticos a a1dc5e8 |
| Revisão independente | P2 de apresentação UTC/data corrigido com teste de virada; nenhum outro P1/P2 encontrado |

A primeira execução ampla teve115aprovados,1skip e1falha de seletor no teste de Clientes: a confirmação de cadastro e o carregamento da lista coexistiam como role=status. O teste agora seleciona a mensagem específica; mantém verificações de rascunho, CPF/telefone digitados, payload e sucesso durante o carregamento inicial. Nenhuma alteração no CRM foi necessária. A execução completa final acima passou em375e1440.

Provas reproduzíveis: scripts/audit-legacy-css.mjs, scripts/audit-final-presentation.mjs e scripts/build-visual-gallery.mjs. A busca literal adicional está em .superpowers/migracao-final/rg-consumers.txt. Os testes novos são migracao-final*.spec.ts. Não há diff em src/lib/gestao, src/lib/auth, src/app/api ou supabase em relação ao commit aprovado. tsconfig gerado pelos comandos Next foi restaurado à configuração versionada.

As decisões tomadas nesta rodada foram incluir as duas sobras de estoque, preservar a landing de marketing e conservar as exceções de impressão/Pix descritas acima. O custo de uma decisão visual diferente é readequação da apresentação; não houve migração de dados nem alteração de contratos.

**Entrega encerrada para revisão. Aguardar OK e prompt de release. Sem commit desta rodada final, push ou deploy.**
