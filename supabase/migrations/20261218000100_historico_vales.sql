ALTER TABLE gestao.parcelas_vale ADD COLUMN IF NOT EXISTS payload jsonb NOT NULL DEFAULT '{}';
