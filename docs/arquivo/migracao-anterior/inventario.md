# Inventário inicial

Fontes: Selekta 2b3fd78; Gestão 45d3a24. Desenvolvimento: Node 24.22.1; Next 14/React 18 na origem.
Selekta usa JSON/Supabase; Gestão usa SQLite com WAL. Não copiar apenas o arquivo DB enquanto houver gravação: usar backup SQLite consistente.
Não foi acessado banco Supabase remoto. As origens e os dados locais originais permanecem intocados.
Schema de união privado: gestao. Desenvolvimento local usa PostgreSQL embarcado PGlite; produção exige DATABASE_URL.
Dados operacionais locais não são versionados. Execução isolada não reutiliza sessões reais.
