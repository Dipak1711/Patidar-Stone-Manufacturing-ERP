import { createContext, useCallback, useContext, useEffect, useState, ReactNode, ButtonHTMLAttributes } from 'react'
import { AlertTriangle, CheckCircle2, Inbox, X, XCircle } from 'lucide-react'
import { cx, makeRange, DateRange, RangeKey } from '../lib/utils'

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'success'
export function Button({ variant = 'primary', size = 'md', className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md' | 'lg' }) {
  const v: Record<Variant, string> = {
    primary: 'bg-brand-600 text-white hover:bg-brand-700 shadow-sm',
    secondary: 'bg-white text-stone-700 border border-stone-300 hover:bg-stone-50',
    danger: 'bg-red-600 text-white hover:bg-red-700',
    success: 'bg-emerald-600 text-white hover:bg-emerald-700',
    ghost: 'text-stone-600 hover:bg-stone-100',
  }
  const s = { sm: 'px-2.5 py-1.5 text-xs min-h-8', md: 'px-4 py-2 text-sm min-h-11', lg: 'px-5 py-3 text-base min-h-12' }[size]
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
  return <span className={cx('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ring-1 whitespace-nowrap', tones[tone])}>{children}</span>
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

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 no-print">
      <div><h1 className="text-xl font-bold text-stone-900 sm:text-2xl">{title}</h1>{subtitle && <p className="text-sm text-stone-500">{subtitle}</p>}</div>
      <div className="flex flex-wrap gap-2">{actions}</div>
    </div>
  )
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { key: T; label: string; count?: number }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="scroll-thin mb-4 flex gap-1 overflow-x-auto border-b border-stone-200 no-print">
      {tabs.map(t => (
        <button key={t.key} onClick={() => onChange(t.key)}
          className={cx('whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold transition', value === t.key ? 'border-brand-600 text-brand-700' : 'border-transparent text-stone-500 hover:text-stone-800')}>
          {t.label}{t.count !== undefined && <span className="ml-1.5 rounded-full bg-stone-200 px-1.5 text-xs">{t.count}</span>}
        </button>
      ))}
    </div>
  )
}

export function StatCard({ label, value, sub, icon, tone = 'amber', onClick }: { label: string; value: ReactNode; sub?: ReactNode; icon?: ReactNode; tone?: 'amber' | 'green' | 'red' | 'blue' | 'stone'; onClick?: () => void }) {
  const t = { amber: 'bg-amber-100 text-amber-700', green: 'bg-emerald-100 text-emerald-700', red: 'bg-red-100 text-red-700', blue: 'bg-sky-100 text-sky-700', stone: 'bg-stone-200 text-stone-700' }[tone]
  return (
    <div onClick={onClick} className={cx('card flex items-start gap-3 p-4', onClick && 'cursor-pointer transition hover:shadow-md')}>
      {icon && <div className={cx('rounded-lg p-2.5', t)}>{icon}</div>}
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wide text-stone-500">{label}</p>
        <p className="truncate text-xl font-bold text-stone-900 sm:text-2xl">{value}</p>
        {sub && <p className="text-xs text-stone-500">{sub}</p>}
      </div>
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
export function RangeFilter({ value, onChange, options }: { value: DateRange; onChange: (r: DateRange) => void; options?: RangeKey[] }) {
  const opts = RANGE_OPTS.filter(o => !options || options.includes(o.key))
  return (
    <div className="flex flex-wrap items-center gap-2 no-print">
      <div className="scroll-thin flex max-w-full gap-1 overflow-x-auto rounded-lg bg-stone-200/70 p-1">
        {opts.map(o => (
          <button key={o.key} onClick={() => onChange(makeRange(o.key, value.from, value.to))}
            className={cx('whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-semibold transition', value.key === o.key ? 'bg-white text-brand-700 shadow-sm' : 'text-stone-600 hover:text-stone-900')}>{o.label}</button>
        ))}
      </div>
      {value.key === 'custom' && (
        <div className="flex items-center gap-1.5">
          <input type="date" className="inp !min-h-10 !w-auto !py-1.5" value={value.from} onChange={e => onChange({ ...value, from: e.target.value })} />
          <span className="text-stone-400">to</span>
          <input type="date" className="inp !min-h-10 !w-auto !py-1.5" value={value.to} onChange={e => onChange({ ...value, to: e.target.value })} />
        </div>
      )}
    </div>
  )
}
