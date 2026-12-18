-- Destructive reset explicitly requested for psfklprdqqxxhpshnmga.
-- Removes legacy application data and accounts. Never imports historical records.
SET LOCAL lock_timeout = '10s';
SET LOCAL statement_timeout = '60s';
DROP TABLE IF EXISTS public.sessoes, public.usuarios, public.movimentacoes_estoque, public.insumos, public.eventos_historico, public.rotas, public.pedidos CASCADE;
DROP SCHEMA IF EXISTS gestao CASCADE;
DELETE FROM auth.sessions;
DELETE FROM auth.users;
-- Isolated unified domain. Run using a restricted server database connection.
CREATE SCHEMA IF NOT EXISTS gestao;
CREATE TABLE IF NOT EXISTS gestao.empresas (id text PRIMARY KEY, nome text NOT NULL, slug text UNIQUE NOT NULL);
INSERT INTO gestao.empresas VALUES ('1','Selekta Cakes','selekta-cakes') ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS gestao.usuarios (id text PRIMARY KEY, usuario text UNIQUE NOT NULL, ativo boolean NOT NULL, perfil text NOT NULL CHECK(perfil IN ('admin','entregador')), payload jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS gestao.sessoes (id text PRIMARY KEY, usuario_id text NOT NULL REFERENCES gestao.usuarios ON DELETE CASCADE, token_hash text UNIQUE NOT NULL, expira_em timestamptz NOT NULL, payload jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS gestao.login_tentativas (chave text PRIMARY KEY, quantidade integer NOT NULL DEFAULT 0, janela timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS gestao.usuarios_empresas (usuario_id text NOT NULL, empresa_id text NOT NULL REFERENCES gestao.empresas, PRIMARY KEY(usuario_id,empresa_id));
CREATE TABLE IF NOT EXISTS gestao.clientes (id text PRIMARY KEY, empresa_id text NOT NULL REFERENCES gestao.empresas, nome text NOT NULL, telefone text, cpf text, tema_mais_recente text, payload jsonb NOT NULL DEFAULT '{}', UNIQUE(empresa_id,id));
CREATE UNIQUE INDEX IF NOT EXISTS clientes_telefone ON gestao.clientes(empresa_id,telefone) WHERE telefone IS NOT NULL AND telefone <> '';
CREATE TABLE IF NOT EXISTS gestao.produtos (id text PRIMARY KEY, empresa_id text NOT NULL REFERENCES gestao.empresas, nome text NOT NULL, categoria text NOT NULL DEFAULT 'Outros', preco_centavos numeric NOT NULL DEFAULT 0 CHECK(preco_centavos>=0 AND preco_centavos=trunc(preco_centavos)), ativo boolean NOT NULL DEFAULT true, payload jsonb NOT NULL DEFAULT '{}', UNIQUE(empresa_id,id));
CREATE TABLE IF NOT EXISTS gestao.sequencias (empresa_id text REFERENCES gestao.empresas, competencia text, valor integer NOT NULL DEFAULT 0, PRIMARY KEY(empresa_id,competencia));
CREATE TABLE IF NOT EXISTS gestao.pedidos (id text PRIMARY KEY, empresa_id text NOT NULL REFERENCES gestao.empresas, cliente_id text, nome_cliente text NOT NULL, data date, numero_pedido integer, numero_original text, competencia text GENERATED ALWAYS AS ((extract(year from data)::int::text || '-' || lpad(extract(month from data)::int::text,2,'0'))) STORED, valor_centavos numeric CHECK(valor_centavos>=0 AND valor_centavos=trunc(valor_centavos)), endereco text, data_entrega date, horario_entrega text, status text NOT NULL DEFAULT 'pendente' CHECK(status IN ('pendente','em_rota','entregue','cancelado','rascunho')), pagamento_informado boolean NOT NULL DEFAULT false, deletado_em timestamptz, criado_em timestamptz NOT NULL DEFAULT now(), payload jsonb NOT NULL DEFAULT '{}', UNIQUE(empresa_id,id), UNIQUE(empresa_id,competencia,numero_pedido), FOREIGN KEY(empresa_id,cliente_id) REFERENCES gestao.clientes(empresa_id,id));
CREATE TABLE IF NOT EXISTS gestao.itens_pedido (id text PRIMARY KEY, empresa_id text NOT NULL, pedido_id text NOT NULL, produto_id text, quantidade numeric NOT NULL CHECK(quantidade>0), preco_centavos numeric NOT NULL CHECK(preco_centavos>=0 AND preco_centavos=trunc(preco_centavos)), payload jsonb NOT NULL DEFAULT '{}', FOREIGN KEY(empresa_id,pedido_id) REFERENCES gestao.pedidos(empresa_id,id), FOREIGN KEY(empresa_id,produto_id) REFERENCES gestao.produtos(empresa_id,id));
CREATE TABLE IF NOT EXISTS gestao.lancamentos_venda (id text PRIMARY KEY, empresa_id text NOT NULL REFERENCES gestao.empresas, pedido_id text, data date NOT NULL, valor_centavos numeric NOT NULL CHECK(valor_centavos>=0 AND valor_centavos=trunc(valor_centavos)), payload jsonb NOT NULL DEFAULT '{}', UNIQUE(empresa_id,pedido_id), FOREIGN KEY(empresa_id,pedido_id) REFERENCES gestao.pedidos(empresa_id,id));
CREATE TABLE IF NOT EXISTS gestao.pagamentos (id text PRIMARY KEY, empresa_id text NOT NULL, pedido_id text NOT NULL, valor_centavos numeric NOT NULL CHECK(valor_centavos>0 AND valor_centavos=trunc(valor_centavos)), data date NOT NULL, forma text NOT NULL DEFAULT 'Pix', chave text NOT NULL, estornado_em timestamptz, motivo text, UNIQUE(empresa_id,chave), FOREIGN KEY(empresa_id,pedido_id) REFERENCES gestao.pedidos(empresa_id,id));
CREATE TABLE IF NOT EXISTS gestao.rotas (id text PRIMARY KEY, empresa_id text NOT NULL REFERENCES gestao.empresas, concluida boolean NOT NULL DEFAULT false, criada_em timestamptz NOT NULL DEFAULT now(), payload jsonb NOT NULL DEFAULT '{}', UNIQUE(empresa_id,id));
CREATE UNIQUE INDEX IF NOT EXISTS rota_ativa_empresa ON gestao.rotas(empresa_id) WHERE NOT concluida;
CREATE TABLE IF NOT EXISTS gestao.paradas (id text PRIMARY KEY, empresa_id text NOT NULL, rota_id text NOT NULL, pedido_id text NOT NULL, ordem integer NOT NULL, entregue boolean NOT NULL DEFAULT false, payload jsonb NOT NULL DEFAULT '{}', FOREIGN KEY(empresa_id,rota_id) REFERENCES gestao.rotas(empresa_id,id), FOREIGN KEY(empresa_id,pedido_id) REFERENCES gestao.pedidos(empresa_id,id), UNIQUE(rota_id,ordem));
CREATE TABLE IF NOT EXISTS gestao.insumos (id text PRIMARY KEY, empresa_id text NOT NULL REFERENCES gestao.empresas, nome text NOT NULL, quantidade numeric(18,3) NOT NULL DEFAULT 0 CHECK(quantidade>=0), ativo boolean NOT NULL DEFAULT true, payload jsonb NOT NULL DEFAULT '{}', UNIQUE(empresa_id,id));
CREATE TABLE IF NOT EXISTS gestao.compras (id text PRIMARY KEY, empresa_id text NOT NULL REFERENCES gestao.empresas, data date NOT NULL, valor_centavos numeric NOT NULL CHECK(valor_centavos>=0 AND valor_centavos=trunc(valor_centavos)), chave text NOT NULL, payload jsonb NOT NULL DEFAULT '{}', UNIQUE(empresa_id,id), UNIQUE(empresa_id,chave));
CREATE TABLE IF NOT EXISTS gestao.movimentos (id text PRIMARY KEY, empresa_id text NOT NULL, insumo_id text NOT NULL, compra_id text, tipo text NOT NULL CHECK(tipo IN ('entrada','saida')), quantidade numeric(18,3) NOT NULL CHECK(quantidade>0), anterior numeric(18,3) NOT NULL, posterior numeric(18,3) NOT NULL CHECK(posterior>=0), criado_em timestamptz NOT NULL DEFAULT now(), payload jsonb NOT NULL DEFAULT '{}', FOREIGN KEY(empresa_id,insumo_id) REFERENCES gestao.insumos(empresa_id,id), FOREIGN KEY(empresa_id,compra_id) REFERENCES gestao.compras(empresa_id,id));
CREATE TABLE IF NOT EXISTS gestao.custos (id text PRIMARY KEY, empresa_id text NOT NULL REFERENCES gestao.empresas, compra_id text, data date NOT NULL, valor_centavos numeric NOT NULL CHECK(valor_centavos>=0 AND valor_centavos=trunc(valor_centavos)), payload jsonb NOT NULL DEFAULT '{}', FOREIGN KEY(empresa_id,compra_id) REFERENCES gestao.compras(empresa_id,id), UNIQUE(empresa_id,id), UNIQUE(empresa_id,compra_id));
CREATE TABLE IF NOT EXISTS gestao.funcionarios (id text PRIMARY KEY, empresa_id text NOT NULL REFERENCES gestao.empresas, nome text NOT NULL, ativo boolean NOT NULL DEFAULT true, payload jsonb NOT NULL DEFAULT '{}', UNIQUE(empresa_id,id));
CREATE TABLE IF NOT EXISTS gestao.folha (id text PRIMARY KEY, empresa_id text NOT NULL, funcionario_id text NOT NULL, competencia text NOT NULL, valor_centavos numeric NOT NULL CHECK(valor_centavos>=0 AND valor_centavos=trunc(valor_centavos)), status text NOT NULL DEFAULT 'PENDENTE', payload jsonb NOT NULL DEFAULT '{}', UNIQUE(empresa_id,funcionario_id,competencia), UNIQUE(empresa_id,id), FOREIGN KEY(empresa_id,funcionario_id) REFERENCES gestao.funcionarios(empresa_id,id));
CREATE TABLE IF NOT EXISTS gestao.vales (id text PRIMARY KEY, empresa_id text NOT NULL, funcionario_id text NOT NULL, data date NOT NULL, valor_centavos numeric NOT NULL CHECK(valor_centavos>0 AND valor_centavos=trunc(valor_centavos)), parcelas integer NOT NULL DEFAULT 1 CHECK(parcelas>0), payload jsonb NOT NULL DEFAULT '{}', UNIQUE(empresa_id,id), FOREIGN KEY(empresa_id,funcionario_id) REFERENCES gestao.funcionarios(empresa_id,id));
CREATE TABLE IF NOT EXISTS gestao.parcelas_vale (id text PRIMARY KEY, empresa_id text NOT NULL, vale_id text NOT NULL, competencia text NOT NULL, valor_centavos numeric NOT NULL CHECK(valor_centavos>0 AND valor_centavos=trunc(valor_centavos)), folha_id text, FOREIGN KEY(empresa_id,vale_id) REFERENCES gestao.vales(empresa_id,id), FOREIGN KEY(empresa_id,folha_id) REFERENCES gestao.folha(empresa_id,id));
CREATE TABLE IF NOT EXISTS gestao.diarias (id text PRIMARY KEY, empresa_id text NOT NULL, funcionario_id text, custo_id text, folha_id text, data date NOT NULL, valor_centavos numeric NOT NULL CHECK(valor_centavos>=0 AND valor_centavos=trunc(valor_centavos)), payload jsonb NOT NULL DEFAULT '{}', FOREIGN KEY(empresa_id,funcionario_id) REFERENCES gestao.funcionarios(empresa_id,id), FOREIGN KEY(empresa_id,custo_id) REFERENCES gestao.custos(empresa_id,id), FOREIGN KEY(empresa_id,folha_id) REFERENCES gestao.folha(empresa_id,id));
CREATE TABLE IF NOT EXISTS gestao.reservas_envelope (id text PRIMARY KEY, empresa_id text NOT NULL REFERENCES gestao.empresas, data date NOT NULL, valor_centavos numeric NOT NULL CHECK(valor_centavos=trunc(valor_centavos)), payload jsonb NOT NULL DEFAULT '{}');
CREATE TABLE IF NOT EXISTS gestao.retiradas_envelope (id text PRIMARY KEY, empresa_id text NOT NULL, funcionario_id text NOT NULL, folha_id text, data date NOT NULL, valor_centavos numeric NOT NULL CHECK(valor_centavos>0 AND valor_centavos=trunc(valor_centavos)), payload jsonb NOT NULL DEFAULT '{}', FOREIGN KEY(empresa_id,funcionario_id) REFERENCES gestao.funcionarios(empresa_id,id), FOREIGN KEY(empresa_id,folha_id) REFERENCES gestao.folha(empresa_id,id));
CREATE TABLE IF NOT EXISTS gestao.fechamentos (empresa_id text NOT NULL REFERENCES gestao.empresas, tipo text NOT NULL CHECK(tipo IN ('vendas','custos')), competencia text NOT NULL CHECK(competencia ~ '^\d{4}-\d{2}$'), total_centavos numeric NOT NULL, fechado_em timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(empresa_id,tipo,competencia));
CREATE TABLE IF NOT EXISTS gestao.eventos (id text PRIMARY KEY, empresa_id text NOT NULL REFERENCES gestao.empresas, usuario_id text NOT NULL, tipo text NOT NULL, entidade_id text, criado_em timestamptz NOT NULL DEFAULT now(), payload jsonb NOT NULL DEFAULT '{}');
CREATE TABLE IF NOT EXISTS gestao.origens_migracao (sistema text NOT NULL, entidade text NOT NULL, id_origem text NOT NULL, id_destino text NOT NULL, hash text, PRIMARY KEY(sistema,entidade,id_origem));
CREATE TABLE IF NOT EXISTS gestao.previas (id text PRIMARY KEY, empresa_id text NOT NULL REFERENCES gestao.empresas, usuario_id text NOT NULL, hash text NOT NULL, tipo text NOT NULL, expira_em timestamptz NOT NULL DEFAULT now()+interval '24 hours', aplicada boolean NOT NULL DEFAULT false, payload jsonb NOT NULL, UNIQUE(empresa_id,tipo,hash));
DO $$ DECLARE r record; BEGIN
  FOR r IN SELECT tablename FROM pg_tables WHERE schemaname='gestao' LOOP
    EXECUTE format('ALTER TABLE gestao.%I ENABLE ROW LEVEL SECURITY',r.tablename);
    IF EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='gestao' AND table_name=r.tablename AND column_name='empresa_id') THEN
      EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON gestao.%I(empresa_id)',r.tablename||'_empresa',r.tablename);
    END IF;
  END LOOP;
END $$;
REVOKE ALL ON SCHEMA gestao FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA gestao FROM PUBLIC;




-- Dedicated backend login. No browser role can use this private schema.
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='selekta_cakes_app') THEN
  CREATE ROLE selekta_cakes_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;
 END IF;
END $$;
GRANT USAGE ON SCHEMA gestao TO selekta_cakes_app;
GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA gestao TO selekta_cakes_app;
DO $$ DECLARE r record; BEGIN
 FOR r IN SELECT tablename FROM pg_tables WHERE schemaname='gestao' LOOP
  IF NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='gestao' AND tablename=r.tablename AND policyname='backend_access') THEN
   EXECUTE format('CREATE POLICY backend_access ON gestao.%I TO selekta_cakes_app USING (true) WITH CHECK (true)',r.tablename);
  END IF;
 END LOOP;
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='anon') THEN
  REVOKE ALL ON SCHEMA gestao FROM anon;
  REVOKE ALL ON ALL TABLES IN SCHEMA gestao FROM anon;
 END IF;
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN
  REVOKE ALL ON SCHEMA gestao FROM authenticated;
  REVOKE ALL ON ALL TABLES IN SCHEMA gestao FROM authenticated;
 END IF;
END $$;
