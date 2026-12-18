/** Calendar dates are formatted without a timezone conversion. */
export function formatDate(value: unknown, fallbackYear?: string | number): string {
  if (!value) return '—'
  const text = String(value)
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})(?:$|T|\s)/)
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`
  const local = text.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/)
  if (local && (local[3] || fallbackYear))
    return `${local[1].padStart(2, '0')}/${local[2].padStart(2, '0')}/${local[3] || fallbackYear}`
  return '—'
}

/** Timestamps represent instants; calendar-only dates above deliberately do not. */
export function formatDateTime(value: unknown): string {
  if (!value) return '—'
  const date = new Date(String(value))
  if (Number.isNaN(date.getTime())) return '—'
  const timeZone = 'America/Sao_Paulo'
  return `${formatDate(date.toLocaleDateString('pt-BR', { timeZone }))} às ${date.toLocaleTimeString('pt-BR', { timeZone, hour: '2-digit', minute: '2-digit' })}`
}

export function formatMonth(value: unknown): string {
  const match = String(value || '').match(/^(\d{4})-(\d{2})$/)
  if (!match || Number(match[2]) < 1 || Number(match[2]) > 12)
    return 'Todo o histórico'
  return new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1)))
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count.toLocaleString('pt-BR')} ${count === 1 ? singular : plural}`
}

/** Presentation only: stored contact values are never changed. */
export function formatPhone(value: unknown): string {
  if (!value) return '—'
  const original = String(value).trim()
  let digits = original.replace(/\D/g, '')
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55')) digits = digits.slice(2)
  if (digits.length === 11) return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`
  if (digits.length === 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`
  return original || '—'
}

export function maskCpf(value: unknown): string {
  if (!value || !String(value).trim()) return '—'
  const digits = String(value).replace(/\D/g, '')
  return digits.length === 11 ? `***.***.***-${digits.slice(-2)}` : '***'
}
