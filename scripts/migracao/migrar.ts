import type { Sql } from '../../src/lib/gestao/database'
import { cents, insert } from '../../src/lib/gestao/repository'
import type { Registro, ContextoEmpresa } from '../../src/types/domain'
import type { Table } from '../../src/lib/gestao/repository'
import crypto from 'node:crypto'
export type Snapshot = {
  gestao?: Record<string, Registro[]>
  selekta?: Record<string, Registro[]>
}
const key = (system: string, entity: string, value: unknown) =>
  `${system}:${entity}:${value}`
export async function migrarSnapshot(db: Sql, snapshot: Snapshot) {
  let importados = 0,
    ignorados = 0
  const pendencias: string[] = []
  await db.transaction(async (tx) => {
    async function apply(
      system: string,
      entity: string,
      row: Registro,
      table: Table,
      values: Registro,
      company = String(row.empresa_id || '1'),
    ) {
      const source = key(system, entity, row.id)
      const hash = crypto
        .createHash('sha256')
        .update(JSON.stringify(row))
        .digest('hex')
      const old = (
        await tx.query(
          'SELECT * FROM gestao.origens_migracao WHERE sistema=$1 AND entidade=$2 AND id_origem=$3',
          [system, entity, String(row.id)],
        )
      ).rows[0]
      if (old) {
        if (old.hash !== hash)
          pendencias.push(
            `Origem alterada: ${system}/${entity}/${row.id}; revisão necessária.`,
          )
        ignorados++
        return
      }
      const ctx: ContextoEmpresa = {
        empresaId: company,
        usuarioId: 'migracao',
        perfil: 'admin',
      }
      await insert(tx, ctx, table, {
        id: source,
        ...values,
        payload: {
          ...row,
          ...values.payload,
          origemSistema: system,
          origemEntidade: entity,
          origemId: String(row.id),
        },
      })
      await tx.query(
        'INSERT INTO gestao.origens_migracao(sistema,entidade,id_origem,id_destino,hash) VALUES($1,$2,$3,$4,$5)',
        [system, entity, String(row.id), source, hash],
      )
      importados++
    }
    const g = snapshot.gestao || {},
      s = snapshot.selekta || {}
    for (const e of g.empresas || [])
      await tx.query(
        'INSERT INTO gestao.empresas(id,nome,slug) VALUES($1,$2,$3) ON CONFLICT(id) DO NOTHING',
        [String(e.id), e.nome, e.slug],
      )
    for (const r of s.usuarios || []) {
      const userId = key('selekta', 'usuarios', r.id)
      const old = (
        await tx.query(
          "SELECT 1 FROM gestao.origens_migracao WHERE sistema='selekta' AND entidade='usuarios' AND id_origem=$1",
          [r.id],
        )
      ).rows.length
      if (old) {
        ignorados++
        continue
      }
      await tx.query(
        'INSERT INTO gestao.usuarios(id,usuario,ativo,perfil,payload) VALUES($1,$2,$3,$4,$5)',
        [
          userId,
          r.usuario.toLowerCase(),
          r.ativo,
          r.perfil,
          { ...r, id: userId },
        ],
      )
      const companies =
        r.perfil === 'admin'
          ? g.empresas?.map((x) => String(x.id)) || ['1', '2', '3']
          : ['1']
      for (const company of companies)
        await tx.query(
          'INSERT INTO gestao.usuarios_empresas VALUES($1,$2) ON CONFLICT DO NOTHING',
          [userId, company],
        )
      await tx.query(
        "INSERT INTO gestao.origens_migracao(sistema,entidade,id_origem,id_destino) VALUES('selekta','usuarios',$1,$2)",
        [r.id, userId],
      )
      importados++
    }
    for (const r of g.clientes || [])
      await apply('gestao', 'clientes', r, 'clientes', {
        nome: r.nome,
        telefone: r.telefone
          ? String(r.telefone).replace(/\D/g, '') || null
          : null,
        cpf: r.cpf || null,
      })
    for (const r of g.produtos || []) {
      for (const company of g.empresas?.map((x) => String(x.id)) || [
        '1',
        '2',
        '3',
      ])
        await apply(
          'gestao',
          `produtos_${company}`,
          r,
          'produtos',
          {
            nome: r.nome,
            categoria: r.categoria || 'Outros',
            preco_centavos: cents(r.preco_referencia || 0),
            ativo: r.ativo !== 0,
          },
          company,
        )
    }
    for (const r of g.funcionarios || [])
      await apply('gestao', 'funcionarios', r, 'funcionarios', {
        nome: r.nome,
        ativo: r.ativo !== 0,
      })
    for (const r of g.vendas || []) {
      const isOrder = !!r.cliente_id
      const source = key('gestao', 'vendas', r.id)
      if (isOrder)
        await apply('gestao', 'pedidos', r, 'pedidos', {
          cliente_id: key('gestao', 'clientes', r.cliente_id),
          nome_cliente:
            (g.clientes || []).find((x) => x.id === r.cliente_id)?.nome ||
            'Cliente histórico',
          data: r.data,
          valor_centavos: cents(r.valor || 0),
          numero_original: String(r.numero_pedido || ''),
          pagamento_informado: false,
          payload: { tema: r.tema, semana: r.semana },
        })
      await apply('gestao', 'vendas', r, 'lancamentos_venda', {
        pedido_id: isOrder ? key('gestao', 'pedidos', r.id) : null,
        data: r.data,
        valor_centavos: cents(r.valor || 0),
      })
      void source
    }
    for (const r of g.vendas || [])
      if (
        Number.isSafeInteger(Number(r.numero_pedido)) &&
        Number(r.numero_pedido) > 0
      ) {
        await tx.query(
          'INSERT INTO gestao.sequencias(empresa_id,competencia,valor) VALUES($1,$2,$3) ON CONFLICT(empresa_id,competencia) DO UPDATE SET valor=greatest(gestao.sequencias.valor,excluded.valor)',
          [
            String(r.empresa_id || 1),
            String(r.data).slice(0, 7),
            Number(r.numero_pedido),
          ],
        )
      }
    for (const r of g.itens_pedido || []) {
      const sale = (g.vendas || []).find((x) => x.id === r.venda_id)
      if (!sale?.cliente_id) {
        pendencias.push(`Item sem pedido individual: ${r.id}`)
        continue
      }
      await apply(
        'gestao',
        'itens_pedido',
        r,
        'itens_pedido',
        {
          pedido_id: key('gestao', 'pedidos', r.venda_id),
          produto_id: key(
            'gestao',
            `produtos_${sale.empresa_id || 1}`,
            r.produto_id,
          ),
          quantidade: r.quantidade,
          preco_centavos: cents(r.preco_referencia || 0),
        },
        String(sale.empresa_id || 1),
      )
    }
    for (const r of g.custos || [])
      await apply('gestao', 'custos', r, 'custos', {
        data: r.data,
        valor_centavos: cents(r.valor || 0),
      })
    for (const r of g.folha_pagamento || [])
      await apply('gestao', 'folha_pagamento', r, 'folha', {
        funcionario_id: key('gestao', 'funcionarios', r.funcionario_id),
        competencia: r.competencia,
        valor_centavos: cents(r.total_a_receber || 0),
        status: r.status || 'PENDENTE',
      })
    for (const r of g.vales || [])
      await apply('gestao', 'vales', r, 'vales', {
        funcionario_id: key('gestao', 'funcionarios', r.funcionario_id),
        data: r.data,
        valor_centavos: cents(r.valor_total),
        parcelas: r.parcelas || 1,
      })
    for (const r of g.vale_parcelas || []) {
      const vale = g.vales?.find((v) => v.id === r.vale_id)
      if (!vale) throw new Error('Parcela sem vale')
      await apply(
        'gestao',
        'vale_parcelas',
        r,
        'parcelas_vale',
        {
          vale_id: key('gestao', 'vales', r.vale_id),
          competencia: r.competencia,
          valor_centavos: cents(r.valor),
        },
        String(vale.empresa_id || 1),
      )
    }
    for (const entity of [
      'crm_pedidos_documento',
      'conciliacao_mensal',
      'envio_contador',
    ])
      for (const r of g[entity] || [])
        await apply('gestao', entity, r, 'eventos', {
          usuario_id: 'migracao',
          tipo: entity,
          entidade_id:
            entity === 'crm_pedidos_documento'
              ? key('gestao', 'clientes', r.cliente_id)
              : r.id,
        })
    for (const r of g.diarias || [])
      await apply('gestao', 'diarias', r, 'diarias', {
        funcionario_id: r.funcionario_id
          ? key('gestao', 'funcionarios', r.funcionario_id)
          : null,
        data: r.data,
        valor_centavos: cents(r.valor),
      })
    for (const r of g.caixa_semanal || [])
      await apply('gestao', 'caixa_semanal', r, 'reservas_envelope', {
        data: r.semana_inicio,
        valor_centavos: cents(r.valor),
      })
    for (const r of g.envelope_retiradas || []) {
      if (!r.funcionario_id) {
        pendencias.push(`Retirada sem funcionário: ${r.id}`)
        continue
      }
      await apply('gestao', 'envelope_retiradas', r, 'retiradas_envelope', {
        funcionario_id: key('gestao', 'funcionarios', r.funcionario_id),
        data: r.data,
        valor_centavos: cents(r.valor),
        payload: { classificacaoPendente: true },
      })
    }
    for (const r of g.fechamentos_mensais || [])
      await tx.query(
        'INSERT INTO gestao.fechamentos(empresa_id,tipo,competencia,total_centavos,fechado_em) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING',
        [
          String(r.empresa_id || 1),
          r.tipo,
          r.competencia,
          cents(r.total),
          r.fechado_em,
        ],
      )
    // Retain spreadsheet comparison totals without treating them as additional revenue.
    for (const r of g.resumo_mensal_planilha || [])
      await apply('gestao', 'resumo_mensal_planilha', r, 'eventos', {
        usuario_id: 'migracao',
        tipo: 'referencia_planilha',
        entidade_id: r.competencia,
      })
    for (const r of s.pedidos || [])
      await apply('selekta', 'pedidos', r, 'pedidos', {
        nome_cliente: r.nomeCliente,
        data: r.criadoEm
          ? new Date(r.criadoEm).toISOString().slice(0, 10)
          : null,
        numero_original: String(r.numeroPedido || ''),
        endereco: r.endereco || null,
        horario_entrega: r.horarioEntrega || null,
        status: r.status || 'pendente',
        deletado_em: r.deletadoEm || null,
        criado_em: r.criadoEm || new Date().toISOString(),
        payload: { dataEntregaDesconhecida: true },
      })
    for (const r of s.insumos || [])
      await apply('selekta', 'insumos', r, 'insumos', {
        nome: r.nome,
        quantidade: r.quantidadeAtual || 0,
        ativo: r.status !== 'inativo',
      })
    for (const r of s.movimentacoes || [])
      await apply('selekta', 'movimentacoes', r, 'movimentos', {
        insumo_id: key('selekta', 'insumos', r.insumoId),
        tipo: r.tipo,
        quantidade: r.quantidade,
        anterior: r.quantidadeAnterior,
        posterior: r.quantidadePosterior,
        criado_em: r.dataHora,
      })
    const active = (s.rotas || [])
      .filter((r) => !r.concluida)
      .sort((a, b) =>
        String(b.criadaEm).localeCompare(String(a.criadaEm)),
      )[0]?.id
    for (const r of s.rotas || []) {
      await apply('selekta', 'rotas', r, 'rotas', {
        concluida: r.concluida || r.id !== active,
        criada_em: r.criadaEm,
      })
      for (const [i, p] of (r.paradas || []).entries()) {
        const exists = (
          await tx.query('SELECT 1 FROM gestao.pedidos WHERE id=$1', [
            key('selekta', 'pedidos', p.pedidoId),
          ])
        ).rows.length
        if (!exists) {
          pendencias.push(`Snapshot de parada sem pedido: ${r.id}/${i}`)
          continue
        }
        await apply(
          'selekta',
          'paradas',
          { ...p, id: `${r.id}:${i}` },
          'paradas',
          {
            rota_id: key('selekta', 'rotas', r.id),
            pedido_id: key('selekta', 'pedidos', p.pedidoId),
            ordem: i,
            entregue: !!p.entregue,
            payload: { ...p, pedidoId: key('selekta', 'pedidos', p.pedidoId) },
          },
        )
      }
    }
    for (const r of s.eventos || [])
      await apply('selekta', 'eventos', r, 'eventos', {
        usuario_id: 'migracao',
        tipo: r.tipo,
        entidade_id: r.pedidoId ? key('selekta', 'pedidos', r.pedidoId) : null,
        criado_em: r.dataHora,
      })
  })
  return { importados, ignorados, pendencias }
}
export async function reconciliar(db: Sql) {
  const financeiro = (
    await db.query(
      'SELECT empresa_id,substring(data::text,1,7) competencia,count(*)::int quantidade,sum(valor_centavos) centavos FROM gestao.lancamentos_venda GROUP BY 1,2 ORDER BY 1,2',
    )
  ).rows
  const origens = (
    await db.query(
      'SELECT sistema,entidade,count(*)::int quantidade FROM gestao.origens_migracao GROUP BY 1,2 ORDER BY 1,2',
    )
  ).rows
  return { financeiro, origens }
}
export async function conferirSnapshot(db: Sql, snapshot: Snapshot) {
  const rules: [string, Table, string][] = [
    ['vendas', 'lancamentos_venda', 'valor'],
    ['custos', 'custos', 'valor'],
    ['folha_pagamento', 'folha', 'total_a_receber'],
    ['vales', 'vales', 'valor_total'],
    ['diarias', 'diarias', 'valor'],
    ['caixa_semanal', 'reservas_envelope', 'valor'],
  ]
  const results = []
  for (const [entity, table, value] of rules) {
    const source = snapshot.gestao?.[entity] || []
    const expected = source.reduce((n, r) => n + cents(r[value] || 0), 0)
    const rows = (
      await db.query(
        `SELECT t.* FROM gestao.${table} t JOIN gestao.origens_migracao o ON o.id_destino=t.id WHERE o.sistema='gestao' AND o.entidade=$1`,
        [entity],
      )
    ).rows
    const actual = rows.reduce((n, r) => n + Number(r.valor_centavos), 0)
    results.push({
      entidade: entity,
      registrosOrigem: source.length,
      registrosDestino: rows.length,
      centavosOrigem: expected,
      centavosDestino: actual,
      confere: expected === actual && source.length === rows.length,
    })
    const grouped: Record<string, { count: number; total: number }> = {}
    for (const row of source) {
      const period = String(
        row.competencia || row.data || row.semana_inicio,
      ).slice(0, 7)
      const k = `${row.empresa_id || 1}|${period}`
      grouped[k] ||= { count: 0, total: 0 }
      grouped[k].count++
      grouped[k].total += cents(row[value] || 0)
    }
    for (const [k, expectedGroup] of Object.entries(grouped)) {
      const [empresa, competencia] = k.split('|')
      const matches = rows.filter(
        (r) =>
          String(r.empresa_id) === empresa &&
          (r.competencia || new Date(r.data).toISOString().slice(0, 7)) ===
            competencia,
      )
      const total = matches.reduce((n, r) => n + Number(r.valor_centavos), 0)
      results.push({
        entidade: entity,
        empresa_id: empresa,
        competencia,
        registrosOrigem: expectedGroup.count,
        registrosDestino: matches.length,
        centavosOrigem: expectedGroup.total,
        centavosDestino: total,
        confere:
          matches.length === expectedGroup.count &&
          total === expectedGroup.total,
      })
    }
  }
  return results
}
