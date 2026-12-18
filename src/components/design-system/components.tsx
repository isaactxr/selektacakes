'use client'

import {
  forwardRef,
  useId,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
  type HTMLAttributes,
  type Ref,
  type ChangeEvent,
} from 'react'
import {
  Check,
  CheckCircle2,
  ChevronDown,
  CalendarDays,
  CircleAlert,
  Inbox,
  LoaderCircle,
  UploadCloud,
  X,
} from 'lucide-react'
import './components.css'
import { formatDate } from '@/lib/formatters'
import Link, { type LinkProps } from 'next/link'
import type { AnchorHTMLAttributes } from 'react'

export type Tone =
  'neutral' | 'info' | 'brand' | 'success' | 'warning' | 'danger'
export type PreviewState = 'hover' | 'focus'
export const Button = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
    loading?: boolean
    previewState?: PreviewState
  }
>(function Button(
  {
    variant = 'primary',
    loading,
    previewState,
    children,
    className = '',
    disabled,
    type = 'button',
    ...props
  },
  ref,
) {
  return (
    <button
      {...props}
      type={type}
      ref={ref}
      className={`sc-button sc-button--${variant} ${className}`}
      data-preview={previewState}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
    >
      {loading && (
        <LoaderCircle className="sc-spin" size={16} aria-hidden="true" />
      )}
      {children}
    </button>
  )
})
export function ButtonLink({
  variant = 'primary',
  className = '',
  children,
  ...props
}: LinkProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof LinkProps> & {
    variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  }) {
  return (
    <Link {...props} className={`sc-button sc-button--${variant} ${className}`}>
      {children}
    </Link>
  )
}
/** Keyboard navigation follows the visible order of the tabs. */
export function Tabs({items,value,onChange,label='Seções'}: {
  items:{value:string;label:string}[];value:string;onChange:(value:string)=>void;label?:string
}) {
  const buttons=useRef<(HTMLButtonElement|null)[]>([])
  return <div className="sc-tabs" role="tablist" aria-label={label}>
    {items.map((item,index)=><Button key={item.value} ref={el=>{buttons.current[index]=el}} role="tab" aria-selected={value===item.value} tabIndex={value===item.value?0:-1} variant={value===item.value?'primary':'secondary'} onClick={()=>onChange(item.value)} onKeyDown={event=>{
      const next=event.key==='ArrowRight'?(index+1)%items.length:event.key==='ArrowLeft'?(index-1+items.length)%items.length:event.key==='Home'?0:event.key==='End'?items.length-1:null
      if(next!==null){event.preventDefault();onChange(items[next].value);buttons.current[next]?.focus()}
    }}>{item.label}</Button>)}
  </div>
}

export function PageHeader({
  title,
  subtitle,
  actions,
  eyebrow,
}: {
  title: string
  subtitle?: string
  actions?: ReactNode
  eyebrow?: string
}) {
  return (
    <header className="sc-page-header">
      <div>
        {eyebrow && <p className="sc-eyebrow">{eyebrow}</p>}
        <h1 className="sc-page-title">{title}</h1>
        {subtitle && <p className="sc-description">{subtitle}</p>}
      </div>
      {actions && <div className="sc-actions">{actions}</div>}
    </header>
  )
}
export function Card({
  children,
  className = '',
  ...props
}: HTMLAttributes<HTMLElement>) {
  return (
    <section {...props} className={`sc-card ${className}`}>
      {children}
    </section>
  )
}
export function Accordion({ title, summary, expanded, onToggle, children }: {
  title: ReactNode
  summary?: ReactNode
  expanded: boolean
  onToggle: () => void
  children: ReactNode
}) {
  const id = useId()
  return <div className="sc-accordion">
    <Button variant="ghost" className="sc-accordion-trigger" aria-expanded={expanded} aria-controls={id} onClick={onToggle}>
      <span className="sc-accordion-title"><ChevronDown size={18} aria-hidden="true" className={expanded ? 'sc-chevron--open' : ''} /><span>{title}</span></span>
      <span className="sc-accordion-summary sc-numeric">{summary}</span>
    </Button>
    <div id={id} hidden={!expanded} className="sc-accordion-content">{children}</div>
  </div>
}
export function StatCard({
  label,
  value,
  detail,
  tone = 'neutral',
  icon,
  wideMobile = false,
}: {
  label: string
  value: string
  detail?: string
  tone?: Tone
  icon?: ReactNode
  wideMobile?: boolean
}) {
  return (
    <Card
      className={`sc-stat sc-tone--${
        tone === 'warning' &&
        !(
          Number(
            value
              .replace('−', '-')
              .replace(/[^\d,-]/g, '')
              .replace(',', '.'),
          ) > 0
        )
          ? 'neutral'
          : tone
      } ${wideMobile || label.length > 28 || value.length > 13 ? 'sc-stat--wide-mobile' : ''}`}
    >
      <div className="sc-row sc-between">
        <p className="sc-caption">{label}</p>
        <span aria-hidden="true">{icon}</span>
      </div>
      <p className="sc-stat-value">{value}</p>
      {detail && <p className="sc-caption">{detail}</p>}
    </Card>
  )
}
export function Badge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode
  tone?: Tone
}) {
  return <span className={`sc-badge sc-tone--${tone}`}>{children}</span>
}
export function Meter({
  value,
  label,
  tone = 'success',
}: {
  value: number
  label: string
  tone?: 'success' | 'warning' | 'danger'
}) {
  return (
    <div
      className="sc-meter"
      role="meter"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className="sc-meter-fill"
        style={
          {
            width: `${value}%`,
            '--meter-color': `rgb(var(--sc-${tone === 'danger' ? 'error' : tone}))`,
          } as React.CSSProperties
        }
      />
    </div>
  )
}

type FieldProps = {
  label: string
  error?: string
  hint?: string
  previewState?: PreviewState
  inputRef?: Ref<HTMLInputElement>
} & (
  | ({ as?: 'input' } & InputHTMLAttributes<HTMLInputElement>)
  | ({ as: 'select' } & SelectHTMLAttributes<HTMLSelectElement>)
  | ({ as: 'textarea' } & TextareaHTMLAttributes<HTMLTextAreaElement>)
)
export function Field(props: FieldProps) {
  const generated = useId()
  const [validation, setValidation] = useState('')
  useEffect(() => { setValidation('') }, [props.value])
  if (props.as !== 'select' && props.as !== 'textarea' && props.type === 'date')
    return <DateField {...props} />
  const {
    label,
    error,
    hint,
    previewState,
    inputRef,
    as = 'input',
    id = generated,
    className = '',
    ...rest
  } = props
  const shownError = error || validation
  const describedBy =
    [
      props['aria-describedby'],
      shownError ? `${id}-error` : hint ? `${id}-hint` : '',
    ]
      .filter(Boolean)
      .join(' ') || undefined
  const shared = {
    id,
    className: `sc-control ${className}`,
    'aria-invalid': shownError ? (true as const) : undefined,
    'aria-describedby': describedBy,
    'data-preview': previewState,
    'aria-label': props['aria-label'] || label,
    onInvalid: (event: React.FormEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      const control = event.currentTarget
      if (control.validity.valueMissing) control.setCustomValidity(`Informe ${label.toLocaleLowerCase('pt-BR')}.`)
      setValidation(control.validationMessage)
    },
  }
  return (
    <div className="sc-field" onInput={event => { const control=event.target as HTMLInputElement; if(validation) { control.setCustomValidity(''); setValidation('') } }}>
      <label className="sc-label" htmlFor={id}>
        {label}{rest.required && <span aria-hidden="true" className="sc-required"> *</span>}
      </label>
      {as === 'select' ? (
        <select
          {...(rest as SelectHTMLAttributes<HTMLSelectElement>)}
          {...shared}
          onInvalid={event => { rest.onInvalid?.(event as never); shared.onInvalid(event) }}
        />
      ) : as === 'textarea' ? (
        <textarea
          {...(rest as TextareaHTMLAttributes<HTMLTextAreaElement>)}
          {...shared}
          onInvalid={event => { rest.onInvalid?.(event as never); shared.onInvalid(event) }}
        />
      ) : (
        <input
          ref={inputRef}
          {...(rest as InputHTMLAttributes<HTMLInputElement>)}
          {...shared}
          onInvalid={event => { rest.onInvalid?.(event as never); shared.onInvalid(event) }}
        />
      )}
      {shownError ? (
        <p id={`${id}-error`} className="sc-field-error">
          <CircleAlert size={14} aria-hidden="true" />
          {shownError}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="sc-caption">
            {hint}
          </p>
        )
      )}
    </div>
  )
}
/** A text control avoids locale/OS-dependent AM/PM while emitting the existing HH:mm payload. */
export function TimeField(props: InputHTMLAttributes<HTMLInputElement> & {label:string;error?:string;hint?:string}) {
 return <Field {...props} type="text" inputMode="numeric" placeholder="HH:mm" pattern="([01][0-9]|2[0-3]):[0-5][0-9]" maxLength={5} onInvalid={event=>{event.currentTarget.setCustomValidity('Informe um horário válido em 24h (HH:mm).');props.onInvalid?.(event)}} onChange={event=>{event.currentTarget.setCustomValidity('');props.onChange?.(event)}} />
}

function dateInputISO(text: string) {
  const match = text.match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
  const iso = match ? `${match[3]}-${match[2]}-${match[1]}` : text
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null
  const date = new Date(`${iso}T12:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === iso ? iso : null
}
function dateInputDisplay(value: InputHTMLAttributes<HTMLInputElement>['value']) {
  return value ? formatDate(value) : ''
}
/** A Portuguese text entry keeps dates explicit while retaining the native picker. */
export function DateField({ value, onChange, onBlur, inputRef, ...props }: {
  label: string
  error?: string
  hint?: string
  inputRef?: Ref<HTMLInputElement>
} & InputHTMLAttributes<HTMLInputElement>) {
  const picker = useRef<HTMLInputElement>(null)
  const visible = useRef<HTMLInputElement | null>(null)
  const [draft, setDraft] = useState(() => dateInputDisplay(value))
  useEffect(() => { setDraft(dateInputDisplay(value)); visible.current?.setCustomValidity('') }, [value])
  function publish(event: ChangeEvent<HTMLInputElement>, text: string) {
    const next = text ? dateInputISO(text) : ''
    event.target.setCustomValidity(next === null ? 'Informe uma data válida em dd/mm/aaaa.' : '')
    if (next !== null) onChange?.({ ...event, target: { ...event.target, value: next }, currentTarget: { ...event.currentTarget, value: next } } as ChangeEvent<HTMLInputElement>)
  }
  return <div className="sc-date-field" onBlur={event => {
    // The text entry, trigger and native picker form one control for blur saves.
    if (!event.currentTarget.contains(event.relatedTarget as Node | null) && visible.current) {
      onBlur?.({ ...event, target: visible.current, currentTarget: visible.current } as unknown as React.FocusEvent<HTMLInputElement>)
    }
  }}>
    <Field {...props} inputRef={(node) => {
      visible.current = node
      if (typeof inputRef === 'function') inputRef(node)
      else if (inputRef) (inputRef as { current: HTMLInputElement | null }).current = node
    }} type="text" inputMode="numeric" placeholder="dd/mm/aaaa" value={draft} maxLength={10}
      onChange={(event) => { setDraft(event.target.value); publish(event, event.target.value) }}
      onBlur={() => { const next = dateInputISO(draft); if (next) setDraft(dateInputDisplay(next)) }} />
    <input className="sc-native-date" type="date" tabIndex={-1} aria-hidden="true" ref={picker} value={String(value || '')} onChange={(event) => { visible.current?.setCustomValidity(''); setDraft(dateInputDisplay(event.target.value)); onChange?.(event); visible.current?.focus() }} />
    <Button variant="ghost" className="sc-date-trigger" aria-label={`Abrir calendário: ${props.label}`} disabled={props.disabled} onClick={() => { try { picker.current?.showPicker() } catch { visible.current?.focus() } }}><CalendarDays size={18} aria-hidden="true" /></Button>
  </div>
}
function displayCurrency(next: InputHTMLAttributes<HTMLInputElement>["value"]) {
  return next === "" || next === undefined || next === null ? "" : Number(next).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
function currencyValidation(value: string, min?: string | number, max?: string | number) {
  if (!value) return ''
  if (!/^-?\d+(\.\d{0,2})?$/.test(value) || !Number.isFinite(Number(value)))
    return 'Informe um valor válido com até duas casas decimais.'
  if (min !== undefined && Number(value) < Number(min))
    return `O valor mínimo é R$ ${displayCurrency(min)}.`
  if (max !== undefined && Number(value) > Number(max))
    return `O valor máximo é R$ ${displayCurrency(max)}.`
  return ''
}

/** Emits the same decimal numeric string used by existing form payloads. */
export function CurrencyField({ value, onChange, onBlur, onFocus, inputRef, ...props }: {
  label: string
  error?: string
  hint?: string
  inputRef?: Ref<HTMLInputElement>
} & InputHTMLAttributes<HTMLInputElement>) {
  const [draft, setDraft] = useState(() => displayCurrency(value))
  const focused = useRef(false)
  const visible = useRef<HTMLInputElement | null>(null)
  useEffect(() => { if (!focused.current) { setDraft(displayCurrency(value)); visible.current?.setCustomValidity(currencyValidation(String(value ?? ''), props.min, props.max)) } }, [value, props.min, props.max])
  return <div className="sc-currency-field">
    <span className="sc-currency-prefix" aria-hidden="true">R$</span>
    <Field {...props} inputRef={(node) => { visible.current = node; if (typeof inputRef === 'function') inputRef(node); else if (inputRef) (inputRef as {current: HTMLInputElement | null}).current = node }} type="text" inputMode="decimal" placeholder={props.placeholder || '0,00'} value={draft}
      onFocus={(event) => { focused.current = true; onFocus?.(event) }}
      onBlur={(event) => { focused.current = false; if (event.currentTarget.validity.valid) setDraft(displayCurrency(value)); onBlur?.(event) }}
      onChange={(event) => {
        const text = event.target.value.replace(/[^\d,.-]/g, '')
        setDraft(text)
        const numeric = text.includes(',') ? text.replace(/\./g, '').replace(',', '.') : text
        event.target.setCustomValidity(currencyValidation(numeric, props.min, props.max))
        onChange?.({ ...event, target: { ...event.target, value: numeric }, currentTarget: { ...event.currentTarget, value: numeric } } as ChangeEvent<HTMLInputElement>)
      }} />
  </div>
}
/** Explicit Portuguese months avoid the browser/OS language of native month inputs. */
export function MonthField({
  label,
  value,
  onChange,
  disabled,
  required,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  required?: boolean
}) {
  const id = useId()
  const [year, month] = value.split('-')
  const [draftYear, setDraftYear] = useState(year || '')
  useEffect(() => setDraftYear(year || ''), [year])
  function normalizedYear() {
    return /^\d+$/.test(draftYear) && Number(draftYear) > 0
      ? draftYear.replace(/^0+(?=\d)/, '').padStart(4, '0')
      : null
  }
  function commitYear() {
    const next = normalizedYear()
    if (next) {
      setDraftYear(next)
      if (next !== year) onChange(`${next}-${month || '01'}`)
    } else setDraftYear(year || '')
  }
  const months = [
    'Janeiro',
    'Fevereiro',
    'Março',
    'Abril',
    'Maio',
    'Junho',
    'Julho',
    'Agosto',
    'Setembro',
    'Outubro',
    'Novembro',
    'Dezembro',
  ]
  return (
    <div className="sc-field" role="group" aria-labelledby={id}>
      <span className="sc-label" id={id}>
        {label}
      </span>
      <div className="sc-month-fields">
        <select
          className="sc-control"
          aria-label={`${label}: mês`}
          required={required}
          disabled={disabled}
          value={month || ''}
          onChange={(e) =>
            onChange(
              `${normalizedYear() || year || new Date().getFullYear()}-${e.target.value}`,
            )
          }
        >
          {!month && <option value="">Selecione</option>}
          {months.map((name, index) => (
            <option key={name} value={String(index + 1).padStart(2, '0')}>
              {name}
            </option>
          ))}
        </select>
        <input
          className="sc-control"
          aria-label={`${label}: ano`}
          required={required}
          placeholder="Ano"
          type="number"
          inputMode="numeric"
          min="1"
          step="1"
          disabled={disabled}
          value={draftYear}
          onChange={(e) => setDraftYear(e.target.value)}
          onBlur={commitYear}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              commitYear()
            }
          }}
        />
      </div>
    </div>
  )
}
export function Checkbox({
  label,
  hideLabel = false,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string; hideLabel?: boolean }) {
  const id = useId()
  return (
    <label className="sc-check-label" htmlFor={props.id || id}>
      <input
        {...props}
        id={props.id || id}
        type="checkbox"
        className="sc-checkbox"
      />
      <Check size={13} className="sc-check-icon" aria-hidden="true" />
      <span className={hideLabel ? "sc-sr-only" : undefined}>{label}</span>
    </label>
  )
}
export function Switch({
  label,
  checked,
  onChange,
  disabled,
}: {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
}) {
  return (
    <label className="sc-check-label">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="sc-switch"
      >
        <span />
      </button>
      <span>{label}</span>
    </label>
  )
}
export function FileUpload({
  label,
  accept,
  multiple,
  disabled,
  error,
  onFiles,
  onChange,
  id: suppliedId,
}: {
  label: string
  accept?: string
  multiple?: boolean
  disabled?: boolean
  error?: string
  onFiles?: (files: File[]) => void
  onChange?: (event: ChangeEvent<HTMLInputElement>) => void
  id?: string
}) {
  const generatedId = useId()
  const id = suppliedId || generatedId
  const input = useRef<HTMLInputElement>(null)
  const [files, setFiles] = useState<File[]>([])
  const [dragging, setDragging] = useState(false)
  function receive(list: FileList | null) {
    if (!list || disabled) return
    const next = Array.from(list).slice(0, multiple ? undefined : 1)
    setFiles(next)
    onFiles?.(next)
  }
  return (
    <div className="sc-field">
      <span className="sc-label" id={`${id}-label`}>
        {label}
      </span>
      <label
        htmlFor={id}
        className="sc-upload"
        data-dragging={dragging}
        data-disabled={disabled}
        onDragOver={(e) => {
          e.preventDefault()
          if (!disabled) setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          if (input.current && !disabled) {
            const transfer = new DataTransfer()
            Array.from(e.dataTransfer.files)
              .slice(0, multiple ? undefined : 1)
              .forEach((file) => transfer.items.add(file))
            input.current.files = transfer.files
            input.current.dispatchEvent(new Event('change', { bubbles: true }))
          }
        }}
      >
        <input
          ref={input}
          id={id}
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={disabled}
          aria-labelledby={`${id}-label`}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : `${id}-hint`}
          onChange={(e) => {
            receive(e.target.files)
            onChange?.(e)
          }}
        />
        <UploadCloud size={28} aria-hidden="true" />
        <strong>Arraste ou clique para enviar</strong>
        <span id={`${id}-hint`} className="sc-caption">
          {files.length
            ? files.map((f) => f.name).join(', ')
            : 'Selecione um arquivo no seu dispositivo.'}
        </span>
      </label>
      {error && (
        <p className="sc-field-error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  )
}
export function DataTable({
  caption,
  columns,
  rows,
  footer,
  mobileSummary,
}: {
  caption: string
  columns: { key: string; label: string; numeric?: boolean }[]
  rows: Record<string, ReactNode>[]
  footer?: Record<string, ReactNode>
  mobileSummary?: {
    titleKey: string
    subtitleKey?: string
    valueKey: string
    detailKey?: string
    badgeKey?: string
    badgeKeys?: string[]
    actionsKey?: string
    hiddenKeys?: string[]
  }
}) {
  if (!mobileSummary) {
    const title = columns.find((c) => !c.numeric) || columns[0]
    const value = columns.find((c) => c.numeric)
    const other = columns.filter((c) => c.key !== title?.key && c.key !== value?.key && c.key !== 'acoes')
    if (title && value) mobileSummary = { titleKey: title.key, valueKey: value.key, subtitleKey: other[0]?.key, detailKey: other[1]?.key, actionsKey: 'acoes' }
  }
  return (
    <div
      className="sc-table-wrap"
      tabIndex={0}
      role="region"
      aria-label={caption}
    >
      <table className={`sc-table ${mobileSummary ? 'sc-table--summary' : ''}`}>
        <caption className="sc-sr-only">{caption}</caption>
        <thead>
          <tr>
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                className={c.numeric ? 'sc-numeric' : ''}
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {columns.map((c) => (
                <td
                  key={c.key}
                  data-label={c.label}
                  data-mobile-hidden={mobileSummary?.hiddenKeys?.includes(c.key) || undefined}
                  data-mobile-part={
                    mobileSummary &&
                    (c.key === mobileSummary.titleKey
                      ? 'title'
                      : c.key === mobileSummary.subtitleKey
                        ? 'subtitle'
                        : c.key === mobileSummary.valueKey
                          ? 'value'
                          : c.key === mobileSummary.detailKey
                            ? 'detail'
                            : (c.key === mobileSummary.badgeKey || mobileSummary.badgeKeys?.includes(c.key))
                              ? 'badge'
                              : c.key === mobileSummary.actionsKey
                                ? 'actions'
                            : undefined)
                  }
                  className={c.numeric ? 'sc-numeric' : ''}
                >
                  {row[c.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {footer && (
          <tfoot>
            <tr>
              {columns.map((c) => (
                <td
                  key={c.key}
                  data-label={c.label}
                  data-empty={footer[c.key] === '' || footer[c.key] === undefined || footer[c.key] === null || undefined}
                  data-mobile-part={
                    mobileSummary &&
                    (c.key === mobileSummary.titleKey
                      ? 'title'
                      : c.key === mobileSummary.subtitleKey
                        ? 'subtitle'
                        : c.key === mobileSummary.valueKey
                          ? 'value'
                          : c.key === mobileSummary.detailKey
                            ? 'detail'
                            : undefined)
                  }
                  className={c.numeric ? 'sc-numeric' : ''}
                >
                  <strong>{columns.filter((column) => column.numeric && footer[column.key] !== undefined).length > 1 && c.numeric && <span className="sc-footer-label">{c.label}: </span>}{footer[c.key]}</strong>
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  )
}
export function EmptyState({
  title,
  description,
  action,
  icon = <Inbox size={28} />,
}: {
  title: string
  description: string
  action?: ReactNode
  icon?: ReactNode
}) {
  return (
    <div className="sc-empty">
      <span className="sc-empty-icon" aria-hidden="true">
        {icon}
      </span>
      <h3 className="sc-section-title">{title}</h3>
      <p className="sc-description">{description}</p>
      {action}
    </div>
  )
}
export function Callout({
  children,
  tone = 'neutral',
}: {
  children: ReactNode
  tone?: Tone
}) {
  return (
    <div className={`sc-callout sc-tone--${tone}`}>
      <CircleAlert size={19} aria-hidden="true" />
      <div>{children}</div>
    </div>
  )
}
export function Toast({
  children,
  tone = 'success',
  onClose,
}: {
  children: ReactNode
  tone?: Tone
  onClose: () => void
}) {
  return (
    <div
      className={`sc-toast sc-tone--${tone}`}
      role={tone === 'danger' ? 'alert' : 'status'}
    >
      <CheckCircle2 size={20} aria-hidden="true" />
      <span>{children}</span>
      <Button variant="ghost" aria-label="Fechar notificação" onClick={onClose}>
        <X size={18} />
      </Button>
    </div>
  )
}
export function Skeleton({
  label = 'Carregando conteúdo',
}: {
  label?: string
}) {
  return (
    <div className="sc-skeleton-group" role="status" aria-label={label}>
      <span className="sc-sr-only">{label}</span>
      <div className="sc-skeleton" />
      <div className="sc-skeleton" />
      <div className="sc-skeleton" />
    </div>
  )
}

/** Native dialog supplies Escape, inert background and focus restoration; Tab wraps locally. */
export function Modal({
  title,
  children,
  trigger,
  drawer = false,
  open,
  onClose,
  footer,
  wide = false,
  panel = false,
  responsiveFullScreen = false,
  preventClose = false,
  closeLabel,
  className = '',
}: {
  title: string
  children: ReactNode
  trigger?: ReactNode
  drawer?: boolean
  open?: boolean
  onClose?: () => void
  footer?: ReactNode
  wide?: boolean
  panel?: boolean
  responsiveFullScreen?: boolean
  preventClose?: boolean
  closeLabel?: string
  className?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    if (open === undefined || !ref.current) return
    if (open && !ref.current.open) ref.current.showModal()
    else if (!open && ref.current.open) ref.current.close()
  }, [open])
  useEffect(() => {
    if (!drawer) return
    const desktop = window.matchMedia('(min-width: 1024px)')
    const release = () => {
      if (desktop.matches && ref.current?.open) ref.current.close()
    }
    desktop.addEventListener('change', release)
    return () => desktop.removeEventListener('change', release)
  }, [drawer])
  return (
    <>
      {trigger && (
        <Button
          variant="secondary"
          className={drawer ? 'sc-drawer-trigger' : ''}
          onClick={() => ref.current?.showModal()}
        >
          {trigger}
        </Button>
      )}
      <dialog
        className={`sc-root sc-dialog ${drawer ? 'sc-dialog--drawer' : ''} ${wide ? 'sc-dialog--wide' : ''} ${panel ? 'sc-dialog--panel' : ''} ${responsiveFullScreen ? 'sc-dialog--responsive-full' : ''} ${className}`}
        ref={ref}
        onClose={onClose}
        onCancel={(e) => { if (preventClose) e.preventDefault() }}
        aria-labelledby={id}
        onKeyDown={(e) => {
          if (e.key !== 'Tab') return
          const targets = Array.from(
            e.currentTarget.querySelectorAll<HTMLElement>(
              'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
            ),
          ).filter((el) => el.getClientRects().length)
          const first = targets[0],
            last = targets[targets.length - 1]
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault()
            last?.focus()
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault()
            first?.focus()
          }
        }}
        onClick={(e) => {
          if (!preventClose && e.target === e.currentTarget) ref.current?.close()
        }}
      >
        <div className="sc-dialog-inner">
          <div className="sc-row sc-between">
            <h2 className="sc-section-title" id={id}>
              {title}
            </h2>
            <Button
              variant="ghost"
              aria-label={closeLabel || "Fechar diálogo"}
              disabled={preventClose}
              autoFocus
              onClick={() => ref.current?.close()}
            >
              <X size={20} />
              {closeLabel && <span>{closeLabel}</span>}
            </Button>
          </div>
          {responsiveFullScreen ? <div className="sc-dialog-body">{children}</div> : children}
          {footer !== null && (
            <div className="sc-dialog-footer">
              {footer === undefined ? (
                <>
                  <Button
                    variant="secondary"
                    onClick={() => ref.current?.close()}
                  >
                    Fechar
                  </Button>
                </>
              ) : (
                footer
              )}
            </div>
          )}
        </div>
      </dialog>
    </>
  )
}

export function Dialog(
  props: Omit<Parameters<typeof Modal>[0], 'trigger' | 'drawer'> & {
    open: boolean
    onClose: () => void
  },
) {
  return <Modal {...props} />
}
export function useConfirmation() {
  const [message, setMessage] = useState('')
  const resolver = useRef<((value: boolean) => void) | null>(null)
  useEffect(
    () => () => {
      resolver.current?.(false)
    },
    [],
  )
  function confirm(message: string) {
    return new Promise<boolean>((resolve) => {
      resolver.current?.(false)
      resolver.current = resolve
      setMessage(message)
    })
  }
  function finish(value: boolean) {
    resolver.current?.(value)
    resolver.current = null
    setMessage('')
  }
  return {
    confirm,
    dialog: (
      <Dialog
        title="Confirmar ação"
        open={!!message}
        onClose={() => finish(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => finish(false)}>
              Cancelar
            </Button>
            <Button variant="danger" onClick={() => finish(true)}>
              Confirmar
            </Button>
          </>
        }
      >
        <p>{message}</p>
      </Dialog>
    ),
  }
}
