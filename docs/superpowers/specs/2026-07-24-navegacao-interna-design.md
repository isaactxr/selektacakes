# Navegacao interna padronizada

## Contexto

O sistema interno da Selekta Cakes tem tres pontos principais de entrada:

- `/sistema`: menu operacional autenticado.
- `/admin`: tela de pedidos, apesar de ainda usar o nome visual "Administracao".
- `/rota`: tela de execucao da rota.

As telas administrativas repetem cabecalhos proprios e cada uma decide isoladamente para onde o botao de voltar aponta. Isso cria uma hierarquia confusa: por exemplo, `/admin/estoque` volta para `/admin`, que hoje se comporta como Pedidos, em vez de voltar para o menu inicial interno em `/sistema`.

A landing publica em `/` nao faz parte desta mudanca.

## Objetivo

Tornar a navegacao do sistema interno previsivel, com uma hierarquia clara:

- O menu inicial interno e sempre `/sistema`.
- A area de pedidos e identificada como `Pedidos`, nao como destino generico de administracao.
- Paginas de modulo voltam ao menu interno.
- Paginas filhas voltam ao modulo pai.
- Acoes frequentes ficam em locais consistentes, sem links soltos e duplicados.

## Abordagem escolhida

Criar uma navegacao interna padronizada para as telas autenticadas, concentrando o padrao de cabecalho em componentes reutilizaveis.

O novo padrao deve incluir:

- Um cabecalho interno compartilhado para paginas de administracao.
- Um link claro para `Menu`, apontando para `/sistema`.
- Titulo e subtitulo especificos por tela.
- Navegacao curta entre modulos administrativos.
- Acao secundaria opcional no canto direito, quando a tela precisar.
- Uso de `Voltar` apenas em paginas filhas, como detalhe de insumo e detalhe de rota.

## Hierarquia de navegacao

Telas de modulo:

- `/admin`: Pedidos, volta para `/sistema`.
- `/admin/estoque`: Estoque, volta para `/sistema`.
- `/admin/historico`: Historico, volta para `/sistema`.
- `/admin/rotas`: Rotas, volta para `/sistema`.
- `/admin/usuarios`: Usuarios, volta para `/sistema`.
- `/rota`: Execucao de rota, volta para `/sistema`.

Telas filhas:

- `/admin/estoque/[id]`: volta para `/admin/estoque`.
- `/admin/estoque/consumir`: volta para `/admin/estoque`.
- `/admin/rotas/[id]`: volta para `/admin/rotas`.
- `/admin/pedidos/[id]`: volta para `/admin`.

## Componentes

Adicionar componentes em `components/`:

- `InternalHeader`: renderiza cabecalho compartilhado, botao de menu/voltar, titulo, subtitulo e acao opcional.
- `InternalNav`: renderiza atalhos entre modulos do sistema, com estado ativo baseado na rota atual.

Esses componentes devem ser client-side somente se precisarem de `usePathname`. Caso contrario, manter simples e declarativos.

## Mudancas por tela

- `/admin/page.tsx`: trocar titulo visual de `Administracao` para `Pedidos`; substituir links soltos por navegacao padronizada e manter acoes de pedidos no corpo da tela.
- `/admin/estoque/page.tsx`: voltar para `/sistema`; usar cabecalho compartilhado; manter botoes de `Novo insumo` e `Registrar uso de insumo` como acoes da tela.
- `/admin/historico/page.tsx`: voltar para `/sistema`; manter `Exportar CSV` como acao principal da tela.
- `/admin/rotas/page.tsx`: voltar para `/sistema`; usar cabecalho compartilhado.
- `/admin/usuarios/page.tsx`: voltar para `/sistema`; usar cabecalho compartilhado.
- `/rota/page.tsx`: manter foco de execucao, mas alinhar rotulos de retorno para o menu interno quando houver cabecalho.
- Paginas filhas de estoque, rotas e pedidos: manter retorno para o modulo pai e usar rotulo visual de volta coerente.

## Visual

O visual deve permanecer mobile-first, mas mais organizado:

- Cabecalhos compactos e consistentes.
- Navegacao de modulos em uma faixa horizontal rolavel no mobile.
- Estados ativos visiveis sem depender apenas de sublinhado.
- Menos links textuais dispersos no topo das paginas.
- Botoes principais continuam grandes para toque.

Nao sera adicionada nova dependencia visual nesta mudanca. O projeto nao possui biblioteca de icones instalada; por isso, a primeira implementacao deve usar texto curto e estilos Tailwind existentes.

## Fora de escopo

- Alterar a landing page publica `/`.
- Alterar autenticacao, permissoes ou perfis.
- Alterar persistencia, APIs ou schema Supabase.
- Criar dashboard com dados agregados no `/sistema`.
- Adicionar biblioteca de icones.

## Validacao

- Rodar `npm run lint`.
- Verificar visualmente as principais rotas internas em mobile e desktop quando viavel.
- Conferir manualmente os destinos dos links de retorno e navegacao:
  - de Estoque para Menu;
  - de Consumo rapido para Estoque;
  - de Detalhe de insumo para Estoque;
  - de Rotas para Menu;
  - de Detalhe de rota para Rotas;
  - de Pedidos para Menu.

