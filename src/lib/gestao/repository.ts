import crypto from 'node:crypto'
import type { Sql } from './database'
import type { ContextoEmpresa, Registro } from '@/types/domain'
import { DomainError } from './access'
export const tables = [
  'itens_pedido',
  'clientes',
  'produtos',
  'pedidos',
  'lancamentos_venda',
  'pagamentos',
  'rotas',
  'paradas',
  'insumos',
  'compras',
  'movimentos',
  'custos',
  'funcionarios',
  'folha',
  'vales',
  'parcelas_vale',
  'diarias',
  'reservas_envelope',
  'retiradas_envelope',
  'eventos',
] as const
export type Table = (typeof tables)[number]
export const id = () => crypto.randomUUID()
export function cents(value: unknown): number {
  const n = Number(value)
  if (!Number.isFinite(n) || !Number.isSafeInteger(Math.round(n * 100)))
    throw new DomainError('Valor monetário inválido.')
  return Math.round((n + Number.EPSILON) * 100)
}
export function money(value: unknown): number {
  return Number(value || 0) / 100
}
export function required(value: unknown, label: string): string {
  if (typeof value !== 'string' || !value.trim())
    throw new DomainError(`Informe ${label}.`)
  return value.trim()
}
export function validDate(value: unknown): string {
  const s = required(value, 'uma data válida')
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(s) ||
    Number.isNaN(Date.parse(s)) ||
    new Date(s).toISOString().slice(0, 10) !== s
  )
    throw new DomainError('Data inválida.')
  return s
}
export async function list(
  db: Sql,
  ctx: ContextoEmpresa,
  table: Table,
): Promise<Registro[]> {
  return (
    await db.query(`SELECT * FROM gestao.${table} WHERE empresa_id=$1`, [
      ctx.empresaId,
    ])
  ).rows
}
export async function find(
  db: Sql,
  ctx: ContextoEmpresa,
  table: Table,
  key: string,
  lock = false,
): Promise<Registro> {
  const result = await db.query(
    `SELECT * FROM gestao.${table} WHERE empresa_id=$1 AND id=$2${lock ? ' FOR UPDATE' : ''}`,
    [ctx.empresaId, key],
  )
  if (!result.rows.length)
    throw new DomainError('Registro não encontrado.', 404, 'NAO_ENCONTRADO')
  return result.rows[0]
}
export async function insert(
  db: Sql,
  ctx: ContextoEmpresa,
  table: Table,
  values: Registro,
): Promise<Registro> {
  const record = { ...values, id: values.id || id(), empresa_id: ctx.empresaId }
  const keys = Object.keys(record)
  if (keys.some((k) => !/^[a-z_]+$/.test(k)))
    throw new DomainError('Campo inválido.')
  return (
    await db.query(
      `INSERT INTO gestao.${table} (${keys.join(',')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(',')}) RETURNING *`,
      keys.map((k) => record[k as keyof typeof record]),
    )
  ).rows[0]
}
export async function update(
  db: Sql,
  ctx: ContextoEmpresa,
  table: Table,
  key: string,
  values: Registro,
): Promise<Registro> {
  const keys = Object.keys(values).filter(
    (k) => !['id', 'empresa_id', 'competencia'].includes(k),
  )
  if (keys.some((k) => !/^[a-z_]+$/.test(k)))
    throw new DomainError('Campo inválido.')
  if (!keys.length) return find(db, ctx, table, key)
  const result = await db.query(
    `UPDATE gestao.${table} SET ${keys.map((k, i) => `${k}=$${i + 3}`).join(',')} WHERE empresa_id=$1 AND id=$2 RETURNING *`,
    [ctx.empresaId, key, ...keys.map((k) => values[k])],
  )
  if (!result.rows.length)
    throw new DomainError('Registro não encontrado.', 404, 'NAO_ENCONTRADO')
  return result.rows[0]
}
export async function event(
  db: Sql,
  ctx: ContextoEmpresa,
  tipo: string,
  entidadeId: string,
  payload: Registro = {},
) {
  return insert(db, ctx, 'eventos', {
    usuario_id: ctx.usuarioId,
    tipo,
    entidade_id: entidadeId,
    payload,
  })
}
// Serialize every finance mutation against closing the same company/month.
export async function financialGuard(
  db: Sql,
  ctx: ContextoEmpresa,
  tipo: 'vendas' | 'custos',
  data: string,
) {
  const comp = validDate(data).slice(0, 7)
  await db.query('SELECT id FROM gestao.empresas WHERE id=$1 FOR UPDATE', [
    ctx.empresaId,
  ])
  if (
    (
      await db.query(
        'SELECT 1 FROM gestao.fechamentos WHERE empresa_id=$1 AND tipo=$2 AND competencia=$3',
        [ctx.empresaId, tipo, comp],
      )
    ).rows.length
  )
    throw new DomainError('Este mês está fechado.', 409, 'MES_FECHADO')
}
