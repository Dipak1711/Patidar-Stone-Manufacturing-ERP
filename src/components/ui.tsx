import { createPortal } from 'react-dom'
import { createContext, Dispatch, SetStateAction, useCallback, useContext, useEffect, useState, ReactNode, ButtonHTMLAttributes } from 'react'
import { AlertTriangle, CalendarDays, CheckCircle2, ChevronDown, Inbox, X, XCircle } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { GROUP_LABEL, ITEM_ICON } from '../lib/navMeta'
import { cx, makeRange, DateRange, RangeKey } from '../lib/utils'

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'success'
export function Button({ variant = 'primary', size = 'md', className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md' | 'lg' }) {
  const v: Record<Variant, string> = {
    primary: 'bg-gradient-to-b from-blue-500 to-blue-600 text-white shadow-[0_8px_18px_rgba(37,99,235,.28)] hover:from-blue-600 hover:to-blue-700',
    secondary: 'border border-slate-200 bg-white text-slate-800 shadow-[0_4px_12px_rgba(15,31,71,.07)] hover:bg-slate-50',
    danger: 'bg-red-600 text-white hover:bg-red-700',
    success: 'bg-emerald-600 text-white hover:bg-emerald-700',
    ghost: 'text-stone-600 hover:bg-stone-100',
  }
  const s = { sm: 'px-2.5 py-1.5 text-xs min-h-8', md: 'px-3 py-2.5 text-[15px] min-h-12 rounded-xl whitespace-nowrap sm:px-5', lg: 'px-3 py-3 text-[15px] min-h-12 rounded-xl whitespace-nowrap sm:px-6 sm:text-base' }[size]
  return <button type="button" {...p} className={cx('inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed', v[variant], s, className)} />
}

export function Card({ children, className, title, action }: { children: ReactNode; className?: string; title?: ReactNode; action?: ReactNode }) {
  return (
    <div className={cx('card', className)}>
      {(title || action) && (
        <div className="flex items-center justify-between gap-2 border-b border-stone-100 px-4 py-3">
          <h3 className="font-semibold text-stone-800">{title}</h3>{action}
        </div>
      )}
      {children}
    </div>
  )
}

const tones: Record<string, string> = {
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-200', red: 'bg-red-50 text-red-700 ring-red-200',
  amber: 'bg-amber-50 text-amber-800 ring-amber-200', blue: 'bg-sky-50 text-sky-700 ring-sky-200',
  gray: 'bg-stone-100 text-stone-600 ring-stone-200',
}
export function Badge({ tone = 'gray', children }: { tone?: keyof typeof tones; children: ReactNode }) {
  return <span className={cx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 whitespace-nowrap', tones[tone])}><span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />{children}</span>
}
export const StatusBadge = ({ s }: { s: string }) => <Badge tone={s === 'Paid' ? 'green' : s === 'Partly Paid' ? 'amber' : 'red'}>{s}</Badge>

export function EmptyState({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
      <div className="mb-3 rounded-full bg-stone-100 p-4 text-stone-400"><Inbox size={28} /></div>
      <p className="font-semibold text-stone-700">{title}</p>
      {hint && <p className="mt-1 max-w-sm text-sm text-stone-500">{hint}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function PageHeader({ title, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  const loc = useLocation()
  const key = '/' + loc.pathname.split('/')[1]
  const icon = ITEM_ICON[key]?.[0]
  return (
    <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-3 pt-1.5 no-print">
      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 ring-1 ring-blue-100 [&>svg]:h-6 [&>svg]:w-6">{icon ?? <ClipboardIcon />}</span>
      <div className="min-w-0 flex-1 basis-40">
        {GROUP_LABEL[key] && <p className="flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-[.22em] text-slate-500"><span className="h-[3px] w-9 rounded-full bg-blue-500" />{GROUP_LABEL[key]}</p>}
        <h1 className="text-xl font-bold leading-tight tracking-tight text-slate-800 sm:truncate sm:text-2xl">{title}</h1>
      </div>
      <div className="flex w-full flex-wrap gap-2 sm:w-auto [&>button]:flex-1 sm:[&>button]:flex-none">{actions}</div>
    </div>
  )
}
const ClipboardIcon = () => <Inbox size={22} />

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { key: T; label: string; count?: number }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="scroll-thin mb-3 flex gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden rounded-2xl border border-slate-200/70 bg-white p-1.5 shadow-[0_2px_8px_rgba(15,31,71,.06)] no-print">
      {tabs.map(t => (
        <button key={t.key} onClick={() => onChange(t.key)}
          className={cx('flex items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-sm font-bold transition', value === t.key ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900')}>
          {t.label}{t.count !== undefined && <span className={cx('rounded-full px-2 text-xs font-bold', value === t.key ? 'bg-white/25 text-white' : 'bg-blue-50 text-blue-700')}>{t.count}</span>}
        </button>
      ))}
    </div>
  )
}

type StatTone = 'amber' | 'green' | 'red' | 'blue' | 'stone' | 'violet' | 'indigo'
const STAT: Record<StatTone, { card: string; chip: string }> = {
  amber: { card: 'from-amber-100/80 via-amber-50/60 to-white border-amber-100', chip: 'text-amber-600 border-amber-200' },
  green: { card: 'from-emerald-100/80 via-emerald-50/60 to-white border-emerald-100', chip: 'text-emerald-600 border-emerald-200' },
  red: { card: 'from-rose-100/80 via-rose-50/60 to-white border-rose-100', chip: 'text-rose-600 border-rose-200' },
  blue: { card: 'from-blue-100/80 via-blue-50/60 to-white border-blue-100', chip: 'text-blue-600 border-blue-200' },
  stone: { card: 'from-slate-200/70 via-slate-100/60 to-white border-slate-200', chip: 'text-slate-600 border-slate-300' },
  violet: { card: 'from-violet-100/80 via-violet-50/60 to-white border-violet-100', chip: 'text-violet-600 border-violet-200' },
  indigo: { card: 'from-indigo-100/80 via-indigo-50/60 to-white border-indigo-100', chip: 'text-indigo-600 border-indigo-200' },
}
/** overview numbers: whole figures only (no decimals) */
const overview = (v: string) => v.replace(/(\d[\d,]*)\.(\d+)/g, (_, a, b) => Math.round(parseFloat(a.replace(/,/g, '') + '.' + b)).toLocaleString('en-IN'))

export function StatCard({ label, value, sub, icon, tone = 'amber', onClick }: { label: string; value: ReactNode; sub?: ReactNode; icon?: ReactNode; tone?: StatTone; onClick?: () => void }) {
  const t = STAT[tone] ?? STAT.amber
  return (
    <div onClick={onClick} className={cx('flex flex-col justify-between rounded-2xl border bg-gradient-to-br px-4 py-3 shadow-[0_4px_14px_rgba(15,31,71,.06)] max-lg:[&:last-child:nth-child(odd)]:col-span-2', t.card, onClick && 'cursor-pointer transition hover:-translate-y-px hover:shadow-md')}>
      <div className="flex items-center gap-3">
        {icon && <div className={cx('hidden h-11 w-11 shrink-0 sm:flex items-center justify-center rounded-xl border bg-white/80 shadow-sm backdrop-blur', t.chip)}>{icon}</div>}
        <div className="min-w-0">
          <p className="truncate text-xl font-semibold leading-tight text-slate-800 sm:text-[22px]">{typeof value === 'string' ? overview(value) : value}</p>
          <p className="text-[13px] font-medium leading-tight text-slate-500">{label}</p>
        </div>
      </div>
      {sub && <p className="mt-1.5 text-xs text-slate-500">{sub}</p>}
    </div>
  )
}

export function Modal({ open, onClose, title, children, wide, footer }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean; footer?: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h); document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', h); document.body.style.overflow = '' }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4 no-print" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className={cx('pop flex max-h-[94vh] w-full flex-col rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl', wide ? 'sm:max-w-3xl' : 'sm:max-w-xl')}>
        <div className="flex items-center justify-between border-b border-stone-200 px-5 py-3.5">
          <h2 className="text-lg font-bold text-stone-900">{title}</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100" aria-label="Close"><X size={20} /></button>
        </div>
        <div className="scroll-thin flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-stone-200 px-5 py-3">{footer}</div>}
      </div>
    </div>
  )
}

/* ---------- toast + confirm ---------- */
interface ToastItem { id: number; type: 'ok' | 'err'; text: string }
interface ConfirmOpts { title: string; message: ReactNode; confirmText?: string; danger?: boolean }
const UiCtx = createContext<{ toast: (t: string, type?: 'ok' | 'err') => void; confirm: (o: ConfirmOpts) => Promise<boolean> }>(null as any)
export const useUi = () => useContext(UiCtx)

export function UiProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [conf, setConf] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null)
  const toast = useCallback((text: string, type: 'ok' | 'err' = 'ok') => {
    const id = Date.now() + Math.random()
    setToasts(t => [...t, { id, type, text }])
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), type === 'err' ? 6000 : 3000)
  }, [])
  const confirm = useCallback((o: ConfirmOpts) => new Promise<boolean>(resolve => setConf({ ...o, resolve })), [])
  const close = (v: boolean) => { conf?.resolve(v); setConf(null) }
  return (
    <UiCtx.Provider value={{ toast, confirm }}>
      {children}
      <div className="fixed right-3 top-3 z-[70] flex w-[calc(100%-1.5rem)] max-w-sm flex-col gap-2 no-print">
        {toasts.map(t => (
          <div key={t.id} className={cx('pop flex items-start gap-2 rounded-xl px-4 py-3 text-sm font-medium text-white shadow-lg', t.type === 'ok' ? 'bg-emerald-600' : 'bg-red-600')}>
            {t.type === 'ok' ? <CheckCircle2 size={18} className="mt-0.5 shrink-0" /> : <XCircle size={18} className="mt-0.5 shrink-0" />}<span>{t.text}</span>
          </div>
        ))}
      </div>
      {conf && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4 no-print">
          <div className="pop w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
            <div className="flex gap-3">
              <div className={cx('h-fit rounded-full p-2', conf.danger ? 'bg-red-100 text-red-600' : 'bg-amber-100 text-amber-700')}><AlertTriangle size={22} /></div>
              <div><h3 className="text-lg font-bold">{conf.title}</h3><div className="mt-1 text-sm text-stone-600">{conf.message}</div></div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => close(false)}>Cancel</Button>
              <Button variant={conf.danger ? 'danger' : 'primary'} onClick={() => close(true)}>{conf.confirmText || 'Yes, continue'}</Button>
            </div>
          </div>
        </div>
      )}
    </UiCtx.Provider>
  )
}

/* ---------- date range filter ---------- */
export const RANGE_OPTS: { key: RangeKey; label: string }[] = [
  { key: 'today', label: 'Today' }, { key: 'yesterday', label: 'Yesterday' }, { key: 'week', label: 'This Week' },
  { key: 'month', label: 'This Month' }, { key: 'year', label: 'This Year' }, { key: 'all', label: 'All' }, { key: 'custom', label: 'Custom' },
]
/** The table toolbar registers itself here so the period dropdown can sit in front of the search box. */
export const RangeSlotCtx = createContext<{ slot: HTMLElement | null; setSlot: Dispatch<SetStateAction<HTMLElement | null>> }>({ slot: null, setSlot: () => {} })
export function RangeFilter({ value, onChange, options, inline }: { value: DateRange; onChange: (r: DateRange) => void; options?: RangeKey[]; inline?: boolean }) {
  const opts = RANGE_OPTS.filter(o => !options || options.includes(o.key))
  const { slot } = useContext(RangeSlotCtx)
  const body = (
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 no-print sm:flex-none">
      <label className="relative inline-flex w-full min-w-0 items-center sm:w-auto">
        <CalendarDays size={16} className="pointer-events-none absolute left-3 text-blue-600" />
        <select value={value.key} onChange={e => onChange(makeRange(e.target.value as RangeKey, value.from, value.to))} aria-label="Period"
          className="min-h-10 w-full cursor-pointer appearance-none sm:min-w-44 sm:w-auto rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-8 text-sm font-bold text-slate-800 shadow-[0_2px_8px_rgba(15,31,71,.06)] hover:border-blue-300 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-100">
          {opts.map(o => <option key={o.key} value={o.key}>{o.label}</option>)}
        </select>
        <ChevronDown size={16} className="pointer-events-none absolute right-3 text-slate-400" />
      </label>
      {value.key === 'custom' && (
        <div className="flex items-center gap-1.5">
          <input type="date" className="inp !min-h-10 !w-auto !py-1.5" value={value.from} onChange={e => onChange({ ...value, from: e.target.value })} />
          <span className="text-slate-400">to</span>
          <input type="date" className="inp !min-h-10 !w-auto !py-1.5" value={value.to} onChange={e => onChange({ ...value, to: e.target.value })} />
        </div>
      )}
    </div>
  )
  if (inline) return body
  if (slot) return createPortal(body, slot)
  return <div className="mb-3">{body}</div>
}
