import { useEffect, useMemo, useRef, useState, ReactNode } from 'react'
import { ChevronDown, FileText, Paperclip, Plus, Trash2, X, Search } from 'lucide-react'
import { Button, Modal, useUi } from './ui'
import { cx, n } from '../lib/utils'
import { db, useCollection, StorageFullError } from '../lib/store'
import type { Attachment } from '../types'

export interface Opt { value: string; label: string; sub?: string }
export interface FieldDef {
  name: string; label: string
  type?: 'text' | 'number' | 'date' | 'select' | 'textarea' | 'file' | 'tel' | 'lines' | 'month' | 'info'
  required?: boolean; placeholder?: string; help?: string; allowZero?: boolean
  options?: Opt[] | ((v: any) => Opt[])
  readOnly?: boolean | ((v: any) => boolean)
  show?: (v: any) => boolean
  span?: 1 | 2
  prefix?: string; suffix?: string
  lineFields?: FieldDef[]; lineDerive?: (line: any, changed: string, all: any) => any; addLabel?: string; newLine?: () => any
  info?: (v: any) => ReactNode
}

/* ---------- searchable select ---------- */
export function SearchSelect({ value, onChange, options, placeholder = 'Select...', disabled }: { value: string; onChange: (v: string) => void; options: Opt[]; placeholder?: string; disabled?: boolean }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [pos, setPos] = useState({ top: 0, left: 0, width: 0, up: false })
  const btn = useRef<HTMLButtonElement>(null)
  const sel = options.find(o => o.value === value)
  const list = useMemo(() => options.filter(o => (o.label + ' ' + (o.sub || '')).toLowerCase().includes(q.toLowerCase())), [options, q])
  useEffect(() => {
    if (!open) return
    const r = btn.current!.getBoundingClientRect()
    const up = window.innerHeight - r.bottom < 280 && r.top > 280
    setPos({ top: up ? r.top - 4 : r.bottom + 4, left: r.left, width: r.width, up })
    const close = (e: Event) => { if (!(e.target as HTMLElement).closest?.('[data-ss]')) setOpen(false) }
    window.addEventListener('scroll', close, true); window.addEventListener('resize', close as any)
    return () => { window.removeEventListener('scroll', close, true); window.removeEventListener('resize', close as any) }
  }, [open])
  return (
    <>
      <button ref={btn} type="button" disabled={disabled} onClick={() => { setQ(''); setOpen(o => !o) }} className="inp flex items-center justify-between gap-2 text-left">
        <span className={cx('truncate', !sel && 'text-stone-400')}>{sel ? sel.label : placeholder}</span>
        <ChevronDown size={16} className="shrink-0 text-stone-400" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-[80]" onClick={() => setOpen(false)} />
          <div data-ss className="pop fixed z-[81] overflow-hidden rounded-xl border border-stone-200 bg-white shadow-xl"
            style={{ left: pos.left, width: pos.width, ...(pos.up ? { bottom: window.innerHeight - pos.top } : { top: pos.top }) }}>
            <div className="flex items-center gap-2 border-b border-stone-100 px-3">
              <Search size={15} className="text-stone-400" />
              <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Type to search..." className="w-full py-2.5 text-sm outline-none" />
            </div>
            <div className="scroll-thin max-h-60 overflow-y-auto py-1">
              {list.length === 0 && <p className="px-3 py-3 text-sm text-stone-400">Nothing found</p>}
              {list.map(o => (
                <button key={o.value} type="button" onClick={() => { onChange(o.value); setOpen(false) }}
                  className={cx('block w-full px-3 py-2 text-left text-sm hover:bg-amber-50', o.value === value && 'bg-amber-50 font-semibold')}>
                  {o.label}{o.sub && <span className="ml-2 text-xs text-stone-400">{o.sub}</span>}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </>
  )
}

/* ---------- attachments ---------- */
export interface PendingFile { name: string; mime: string; data: string }
async function compressImage(file: File): Promise<string> {
  const url = await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.onerror = rej; r.readAsDataURL(file) })
  if (!file.type.startsWith('image/')) return url
  return new Promise(res => {
    const img = new Image()
    img.onload = () => {
      const max = 1400, s = Math.min(1, max / Math.max(img.width, img.height))
      const c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
      res(c.toDataURL('image/jpeg', 0.7))
    }
    img.onerror = () => res(url); img.src = url
  })
}
export function FileField({ value, onChange }: { value: any; onChange: (v: any) => void }) {
  const { toast } = useUi()
  const atts = useCollection<Attachment>('attachments')
  const [view, setView] = useState(false)
  const existing = typeof value === 'string' ? atts.find(a => a.id === value) : null
  const pending = value && typeof value === 'object' ? (value as PendingFile) : null
  const label = existing?.name || pending?.name
  const pick = async (f?: File) => {
    if (!f) return
    if (f.size > 5_000_000) return toast('File is too big (max 5 MB). Please take a smaller photo.', 'err')
    if (!f.type.startsWith('image/') && f.type !== 'application/pdf') return toast('Please choose a photo or a PDF file.', 'err')
    const data = await compressImage(f)
    if (data.length > 1_400_000) return toast('File is too big after compressing. Please use a smaller file.', 'err')
    onChange({ name: f.name, mime: data.startsWith('data:image') ? 'image/jpeg' : f.type, data })
  }
  return (
    <div>
      {label ? (
        <div className="flex items-center gap-2 rounded-lg border border-stone-300 bg-stone-50 px-3 py-2">
          <FileText size={18} className="text-brand-600" /><span className="min-w-0 flex-1 truncate text-sm">{label}</span>
          {(existing || pending) && <button type="button" className="text-sm font-semibold text-brand-700" onClick={() => setView(true)}>View</button>}
          <button type="button" onClick={() => onChange('')} className="text-stone-400 hover:text-red-600"><X size={18} /></button>
        </div>
      ) : (
        <label className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-dashed border-stone-300 bg-stone-50 px-3 py-2.5 text-sm font-medium text-stone-600 hover:border-brand-400 hover:bg-amber-50">
          <Paperclip size={16} /> Take photo / Upload bill (photo or PDF)
          <input type="file" accept="image/*,application/pdf" className="hidden" onChange={e => { pick(e.target.files?.[0]); e.target.value = '' }} />
        </label>
      )}
      <AttachmentViewer open={view} onClose={() => setView(false)} file={existing || pending} />
    </div>
  )
}
export function AttachmentViewer({ open, onClose, file }: { open: boolean; onClose: () => void; file: { name: string; mime: string; data: string } | null | undefined }) {
  if (!file) return null
  return (
    <Modal open={open} onClose={onClose} title={file.name} wide>
      {file.mime === 'application/pdf'
        ? <iframe src={file.data} className="h-[70vh] w-full rounded-lg border" title="invoice" />
        : <img src={file.data} alt="invoice" className="mx-auto max-h-[70vh] rounded-lg" />}
    </Modal>
  )
}
export function AttachmentButton({ id }: { id?: string }) {
  const atts = useCollection<Attachment>('attachments')
  const [v, setV] = useState(false)
  const f = id ? atts.find(a => a.id === id) : null
  if (!f) return <span className="text-stone-300">—</span>
  return (<><button onClick={e => { e.stopPropagation(); setV(true) }} className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline"><Paperclip size={14} />View</button><AttachmentViewer open={v} onClose={() => setV(false)} file={f} /></>)
}

/* ---------- field renderer ---------- */
function Control({ f, value, onChange, values }: { f: FieldDef; value: any; onChange: (v: any) => void; values: any }) {
  const ro = typeof f.readOnly === 'function' ? f.readOnly(values) : f.readOnly
  const opts = typeof f.options === 'function' ? f.options(values) : f.options || []
  switch (f.type) {
    case 'select':
      if (opts.length <= 6 && !ro) return (
        <select className="inp" value={value ?? ''} onChange={e => onChange(e.target.value)}>
          <option value="">{f.placeholder || 'Select...'}</option>
          {opts.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>)
      return <SearchSelect value={value ?? ''} onChange={onChange} options={opts} placeholder={f.placeholder} disabled={!!ro} />
    case 'textarea': return <textarea className="inp" rows={2} value={value ?? ''} placeholder={f.placeholder} onChange={e => onChange(e.target.value)} readOnly={!!ro} />
    case 'file': return <FileField value={value} onChange={onChange} />
    case 'date': return <input type="date" className="inp" value={value ?? ''} onChange={e => onChange(e.target.value)} readOnly={!!ro} />
    case 'month': return <input type="month" className="inp" value={value ?? ''} onChange={e => onChange(e.target.value)} />
    case 'number':
      return (
        <div className="relative">
          {f.prefix && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-500">{f.prefix}</span>}
          <input inputMode="decimal" className={cx('inp', f.prefix && '!pl-7', f.suffix && '!pr-14')} value={value ?? ''} placeholder={f.placeholder || '0'} readOnly={!!ro}
            onChange={e => { const v = e.target.value; if (/^-?\d*\.?\d*$/.test(v)) onChange(v) }} onFocus={e => e.target.select()} />
          {f.suffix && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-stone-500">{f.suffix}</span>}
        </div>)
    default: return <input type={f.type === 'tel' ? 'tel' : 'text'} className="inp" value={value ?? ''} placeholder={f.placeholder} onChange={e => onChange(e.target.value)} readOnly={!!ro} />
  }
}
function Field({ f, values, set }: { f: FieldDef; values: any; set: (name: string, v: any) => void }) {
  if (f.show && !f.show(values)) return null
  if (f.type === 'info') return <div className={cx('rounded-lg bg-amber-50 px-3 py-2.5 text-sm text-amber-900', 'sm:col-span-2')}>{f.info?.(values)}</div>
  if (f.type === 'lines') return <LinesField f={f} values={values} set={set} />
  return (
    <div className={f.span === 2 || f.type === 'textarea' || f.type === 'file' ? 'sm:col-span-2' : ''}>
      <label className="lbl">{f.label}{f.required && <span className="text-red-500"> *</span>}</label>
      <Control f={f} value={values[f.name]} onChange={v => set(f.name, v)} values={values} />
      {f.help && <p className="mt-1 text-xs text-stone-500">{f.help}</p>}
    </div>
  )
}
function LinesField({ f, values, set }: { f: FieldDef; values: any; set: (name: string, v: any) => void }) {
  const lines: any[] = values[f.name] || []
  const upd = (i: number, name: string, v: any) => {
    const next = lines.map((l, idx) => {
      if (idx !== i) return l
      let nl = { ...l, [name]: v }
      if (f.lineDerive) nl = { ...nl, ...f.lineDerive(nl, name, values) }
      return nl
    })
    set(f.name, next)
  }
  return (
    <div className="sm:col-span-2">
      <label className="lbl">{f.label}</label>
      <div className="space-y-2">
        {lines.map((l, i) => (
          <div key={i} className="grid grid-cols-2 gap-2 rounded-lg border border-stone-200 bg-stone-50 p-2.5 sm:grid-cols-12">
            {f.lineFields!.map(lf => (
              <div key={lf.name} className={lf.span === 2 ? 'col-span-2 sm:col-span-4' : lf.type === 'select' ? 'col-span-2 sm:col-span-4' : 'sm:col-span-2'}>
                <label className="mb-0.5 block text-xs font-medium text-stone-500">{lf.label}</label>
                <Control f={lf} value={l[lf.name]} onChange={v => upd(i, lf.name, v)} values={{ ...values, ...l }} />
              </div>
            ))}
            <div className="col-span-2 flex items-end justify-end sm:col-span-1">
              <button type="button" onClick={() => set(f.name, lines.filter((_, x) => x !== i))} className="rounded-lg p-2.5 text-red-500 hover:bg-red-50" aria-label="Remove line"><Trash2 size={18} /></button>
            </div>
          </div>
        ))}
        <Button variant="secondary" size="sm" onClick={() => set(f.name, [...lines, f.newLine ? f.newLine() : {}])}><Plus size={14} />{f.addLabel || 'Add line'}</Button>
      </div>
    </div>
  )
}

/* ---------- form modal ---------- */
export interface FormModalProps {
  open: boolean; onClose: () => void; title: string; fields: FieldDef[]
  initial: any
  onSubmit: (values: any) => string | void | Promise<string | void>
  derive?: (values: any, changed: string) => any
  validate?: (values: any) => string | null
  submitLabel?: string; wide?: boolean; footerExtra?: ReactNode
  top?: ReactNode; bottom?: (values: any) => ReactNode
}
function normalize(fields: FieldDef[], v: any) {
  const out = { ...v }
  for (const f of fields) {
    if (f.type === 'number') out[f.name] = n(out[f.name])
    if (f.type === 'lines') out[f.name] = (out[f.name] || []).map((l: any) => {
      const x = { ...l }; for (const lf of f.lineFields!) if (lf.type === 'number') x[lf.name] = n(x[lf.name]); return x
    })
  }
  return out
}
export function FormModal(p: FormModalProps) {
  const { toast } = useUi()
  const [values, setValues] = useState<any>(p.initial)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (p.open) { setValues(p.derive ? { ...p.initial, ...p.derive(p.initial, '') } : p.initial); setError('') } }, [p.open])  // eslint-disable-line
  const set = (name: string, v: any) => setValues((cur: any) => {
    let next = { ...cur, [name]: v }
    if (p.derive) next = { ...next, ...p.derive(next, name) }
    return next
  })
  const submit = async () => {
    for (const f of p.fields) {
      if (f.show && !f.show(values)) continue
      if (f.type === 'info' || f.type === 'lines') continue
      const v = values[f.name]
      if (f.required) {
        if (f.type === 'number') { if (n(v) <= 0 && !f.allowZero) return setError(`Please enter ${f.label}`) }
        else if (v === undefined || v === null || String(v).trim() === '') return setError(`Please fill: ${f.label}`)
      }
      if (f.type === 'number' && n(v) < 0 && !f.allowZero) return setError(`${f.label} cannot be negative`)
    }
    for (const f of p.fields) if (f.type === 'lines' && f.required && !(values[f.name] || []).length) return setError('Please add at least one item')
    let v = normalize(p.fields, values)
    const vErr = p.validate?.(v)
    if (vErr) return setError(vErr)
    setBusy(true)
    try {
      for (const f of p.fields) if (f.type === 'file' && v[f.name] && typeof v[f.name] === 'object') {
        const a = db.add('attachments', { ...(v[f.name] as PendingFile) } as any, 'attachment')
        v = { ...v, [f.name]: a.id }
      }
      const err = await p.onSubmit(v)
      if (err) setError(err)
    } catch (e: any) {
      if (e instanceof StorageFullError) toast(e.message, 'err')
      else setError(e?.message || 'Something went wrong')
    } finally { setBusy(false) }
  }
  return (
    <Modal open={p.open} onClose={p.onClose} title={p.title} wide={p.wide}
      footer={<>{p.footerExtra}<Button variant="secondary" onClick={p.onClose}>Cancel</Button><Button onClick={submit} disabled={busy}>{p.submitLabel || 'Save'}</Button></>}>
      {p.top}
      <form onSubmit={e => { e.preventDefault(); submit() }} className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        {p.fields.map(f => <Field key={f.name} f={f} values={values} set={set} />)}
      </form>
      {p.bottom?.(values)}
      {error && <div className="mt-4 rounded-lg bg-red-50 px-3 py-2.5 text-sm font-medium text-red-700">{error}</div>}
    </Modal>
  )
}
