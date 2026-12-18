import type { Registro } from '@/types/domain'
const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
export function parseTextoFolha(
  texto: string,
  funcionarios: Registro[],
  tipo: 'horas' | 'folha',
) {
  const itens: Registro[] = []
  const blocks =
    tipo === 'folha'
      ? texto.split(/(?=\n\d{6}[A-Z])/)
      : texto.split(/PÁGINA \d+ DE \d+|\n(?=[A-Za-zÀ-ÿ])/)
  for (const block of blocks.filter((x) => x.trim())) {
    const base = norm(block)
    const candidatos = funcionarios.filter(
      (f) =>
        base.includes(norm(f.nome_completo || f.nome)) ||
        new RegExp(`\\b${norm(f.nome).split(' ')[0]}\\b`).test(base),
    )
    const match = block.match(/(-?\d{1,3}):(\d{2})/g)
    const horas = match?.length ? match.at(-1)!.split(':').map(Number) : null
    const money = block.match(
      /(\d{1,3}(?:\.\d{3})*,\d{2})\s*L[ií]quido a receber/i,
    )
    const simple = block.match(/\b\d+(?:[.,]\d+)?\b/g)?.at(-1)
    if (tipo === 'folha' && !money) continue
    if (tipo === 'horas' && !horas && !simple) continue
    const f = candidatos.length === 1 ? candidatos[0] : null
    const amount =
      tipo === 'folha'
        ? Number(money![1].replace(/\./g, '').replace(',', '.'))
        : horas
          ? Math.max(0, horas[0] + horas[1] / 60) *
            (Number(f?.salario_base || 0) > 0
              ? (Number(f!.salario_base) / 220) * 1.5
              : 16.25)
          : Number(simple?.replace(',', '.'))
    itens.push({
      funcionario_id: f?.id || null,
      nome: f?.nome || block.trim().split('\n')[0].slice(0, 100),
      cadastrado: !!f,
      candidatos: candidatos.map((x) => ({ id: x.id, nome: x.nome })),
      [tipo === 'folha' ? 'salario_liquido' : 'hora_extra']:
        Math.round(amount * 100) / 100,
      horas: horas ? horas[0] + horas[1] / 60 : null,
      estimado: tipo === 'horas',
      linha_original: block.slice(0, 300),
    })
  }
  return {
    itens,
    funcionarios: itens.filter((x) => x.funcionario_id),
    outros: itens.filter((x) => !x.funcionario_id),
    diaristas: itens.filter((x) => !x.funcionario_id),
    competencia:
      texto
        .match(/\b(0[1-9]|1[0-2])\/(20\d{2})\b/)
        ?.slice(1)
        .reverse()
        .join('-') || null,
  }
}
