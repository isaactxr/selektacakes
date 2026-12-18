/** @type {import('next').NextConfig} */
const nextConfig = {
  // Isola artefatos de revisão/testes do servidor local já aberto.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  outputFileTracingRoot: __dirname,
  outputFileTracingIncludes: { '/*': ['./config/certs/supabase-ca.crt'] },
  serverExternalPackages: ['pg', '@electric-sql/pglite', 'pdf-parse', 'xlsx'],
}

module.exports = nextConfig
