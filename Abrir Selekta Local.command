#!/bin/zsh
set -eu
cd "${0:A:h}"
umask 077
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
export DATABASE_URL=''
export GESTAO_LOCAL_PATH="$PWD/data/selekta-cakes-pg"
[[ -f "$GESTAO_LOCAL_PATH/PG_VERSION" ]] || { echo "Banco local ausente."; exit 1; }
if curl -s --max-time 2 -o /dev/null http://127.0.0.1:3000; then
  echo 'A porta 3000 já está em uso. Verifique se o Selekta está aberto.'
  exit 1
fi
if ! node --import tsx scripts/migracao/acesso-local.ts; then
  echo 'Não foi possível verificar o acesso local.'
  exit 1
fi
exec npm run dev -- --hostname 127.0.0.1 --port 3000
