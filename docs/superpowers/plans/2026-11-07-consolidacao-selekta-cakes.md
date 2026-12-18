# Consolidação Selekta Cakes Implementation Plan

> Execução inline conforme solicitação explícita do usuário de consolidar, publicar no GitHub e zerar o Supabase.

**Goal:** Uma aplicação Selekta Cakes, landing original em / e sistema privado, sem reutilizar dados antigos.
**Architecture:** src/app para rotas, src/components para componentes, src/features para módulos, src/lib para regras e banco; public para os assets originais; supabase para schema/migrações; scripts e tests separados. Manter schema técnico gestao evita uma reescrita sem benefício ao usuário.
**Tech Stack:** Next 15, React 18, PostgreSQL Supabase, pg, PGlite para testes.
**Spec:** Solicitação de 07/11/2026 neste chat, substitui a preservação de dados do plano anterior. Reset autorizado no projeto psfklprdqqxxhpshnmga; repositório existente isaactxr/selektacakes confirmado.

## Global Constraints
- Identidade visível Selekta Cakes, landing original preservada byte a byte.
- Nenhuma migração de dados antigos, usuários, sessões ou dados sintéticos para o destino remoto.
- Apenas configuração estrutural nova: empresa Selekta Cakes. Sem conta/senha padrão.
- Reset não remove schemas gerenciados Supabase nem extensões; elimina tabelas legadas de aplicação e dados Auth existentes.
- Credenciais ficam somente no servidor e em arquivos ignorados pelo Git.

## Review Focus
- Cadastro inicial só com segredo, banco sem usuários, bloqueio transacional e hash de senha.
- Testes nunca herdam DATABASE_URL remoto.
- Landing original e acesso privado continuam funcionando após mover para src.
- Contagens remotas zero após reset; RLS e conexão autenticada verificadas.
- Publicação fast-forward, sem perder mudanças remotas.

### Task 1: Estrutura e marca
- [x] Mover app/components/features/lib/types para src; corrigir aliases, scripts, testes e Tailwind.
- [x] Marca Selekta Cakes, logo da confeitaria, documentação e ignorar todos os dados locais.
- [x] Executar testes, lint e build; verificar hash da landing original.
### Task 2: Instalação limpa e primeiro administrador
- [x] Regressões de banco inicialmente vazio e cadastro inicial protegido (token ausente/incorreto, duplicado e concorrente).
- [x] Schema apenas empresa 1; formulário inicial com senha definida pelo usuário e sem padrão.
- [x] Migração reset explícita, testada com tabelas legadas em banco descartável.
### Task 3: Supabase e entrega
- [x] Reset psfklprdqqxxhpshnmga e aplicar schema; verificar contagens, RLS e advisors.
- [x] Configurar conexão exclusiva de servidor sem credenciais no Git.
- [x] Revisão final, commit, push fast-forward para master, pasta única selekta-cakes.
- [x] Testar entrada pública e sistema privado no endereço local; documentar primeira configuração.

## Verificação final e decisões

- 39 testes de regras/integração e 10 testes de navegador aprovados; build Next 15 aprovado. ESLint sem erros, com cinco avisos em telas transportadas (imagens e dependências de hooks).
- Revisor independente não encontrou problemas Important/Critical.
- Landing comparada com o blob Git original: conteúdo integral idêntico (diferença local apenas de terminação de linha no Windows).
- Supabase resetado via conector, zero registros de negócio e usuários, todos os objetos novos com RLS, nenhum acesso de navegador e advisors de segurança sem alertas.
- Conexão exclusiva testada com TLS e CA Supabase. Duas conexões PostgreSQL confirmaram o bloqueio transacional da configuração inicial; não foram criados registros remotos de teste.
- O código técnico mantém schema/API/pastas gestao. A marca de produto é Selekta Cakes; reescrever nomes SQL e APIs não traria benefício de interface e aumentaria o risco.
- A pasta de fontes anteriores será arquivada fora do projeto ativo; dados antigos não entram na instalação nova. Isso preserva a possibilidade de auditoria sem reutilizar informações no sistema.
- O primeiro admin não é criado pelo agente: login sugerido admin conforme resposta do usuário; senha será definida no formulário protegido, sem conta padrão.
- Credenciais e link inicial são locais/ignorados. Publicar o Git não transfere essas variáveis para uma eventual hospedagem.
