import { useEffect, useMemo, useRef, useState, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, ChevronDown, ChevronRight, ClipboardList, FileText, IndianRupee, Layers, Paperclip, Plus, Save, Trash2, X, Search } from 'lucide-react'
import { Button, Modal, useUi } from './ui'
import { cx, n } from '../lib/utils'
import { db, useCollection, StorageFullError, CName } from '../lib/store'
import type { Attachment } from '../types'
import { addListItem } from '../lib/lists'

export interface Opt { value: string; label: string; sub?: string }
export interface FieldDef {
  name: string; label: string
  type?: 'text' | 'number' | 'date' | 'select' | 'textarea' | 'file' | 'tel' | 'lines' | 'month' | 'info'
  required?: boolean; placeholder?: string; help?: string; allowZero?: boolean
  options?: Opt[] | ((v: any) => Opt[])
  readOnly?: boolean | ((v: any) => boolean)
  show?: (v: any) => boolean
  span?: 1 | 2
  section?: string
  prefix?: string; suffix?: string
  lineFields?: FieldDef[]; lineDerive?: (line: any, changed: string, all: any) => any; addLabel?: string; newLine?: () => any
  info?: (v: any) => ReactNode
  /** a "+" button beside the field: add a new choice to this Settings list without leaving the form */
  listKey?: string
  /** a "+" button beside the field: add a new record (operator, truck, customer...) without leaving the form */
  quickAdd?: QuickAdd
}
export interface QuickAdd {
  title: string; collection: CName
  fields: { name: string; label: string; type?: 'text' | 'number' | 'tel' | 'select'; required?: boolean; placeholder?: string; options?: Opt[]; init?: string }[]
  make: (vals: any, form: any) => any
}

/* ---------- searchable select: the field itself is typeable; the list shows all options, narrowing as you type ---------- */
export function SearchSelect({ value, onChange, options, placeholder = 'Select...', disabled }: { value: string; onChange: (v: string) => void; options: Opt[]; placeholder?: string; disabled?: boolean }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [typed, setTyped] = useState(false)
  const [hi, setHi] = useState(0)
  const [pos, setPos] = useState({ top: 0, left: 0, width: 0, up: false })
  const wrap = useRef<HTMLDivElement>(null)
  const inp = useRef<HTMLInputElement>(null)
  const sel = options.find(o => o.value === value)
  const list = useMemo(() => (typed && q.trim() ? options.filter(o => (o.label + ' ' + (o.sub || '')).toLowerCase().includes(q.trim().toLowerCase())) : options), [options, q, typed])
  useEffect(() => {
    if (!open) return
    const r = wrap.current!.getBoundingClientRect()
    const up = window.innerHeight - r.bottom < 280 && r.top > 280
    setPos({ top: up ? r.top - 4 : r.bottom + 4, left: r.left, width: r.width, up })
    const close = (e: Event) => { if (!(e.target as HTMLElement).closest?.('[data-ss]')) setOpen(false) }
    window.addEventListener('scroll', close, true); window.addEventListener('resize', close as any)
    return () => { window.removeEventListener('scroll', close, true); window.removeEventListener('resize', close as any) }
  }, [open])
  const pick = (v: string) => { onChange(v); setOpen(false); setTyped(false); setQ(''); inp.current?.blur() }
  const openList = () => { if (disabled) return; setQ(''); setTyped(false); setHi(Math.max(0, options.findIndex(o => o.value === value))); setOpen(true) }
  return (
    <>
      <div ref={wrap} className={cx('relative', open && 'z-[82]')}>
        <input ref={inp} disabled={disabled} autoComplete="off" className="inp !pr-9 cursor-text" placeholder={sel ? sel.label : placeholder}
          value={open && typed ? q : sel ? sel.label : ''}
          onFocus={openList} onClick={() => !open && openList()}
          onChange={e => { setQ(e.target.value); setTyped(true); setHi(0); setOpen(true) }}
          onKeyDown={e => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setHi(h => Math.min(list.length - 1, h + 1)) }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setHi(h => Math.max(0, h - 1)) }
            else if (e.key === 'Enter' && open) { e.preventDefault(); if (list[hi]) pick(list[hi].value) }
            else if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false); inp.current?.blur() }
          }} />
        <ChevronDown size={16} className={cx('pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition', open && 'rotate-180')} />
      </div>
      {open && (
        <>
          <div className="fixed inset-0 z-[80]" onClick={() => { setOpen(false); inp.current?.blur() }} />
          <div data-ss className="pop fixed z-[81] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl ring-4 ring-blue-100/60"
            style={{ left: pos.left, width: pos.width, ...(pos.up ? { bottom: window.innerHeight - pos.top } : { top: pos.top }) }}>
            <div className="scroll-thin max-h-60 overflow-y-auto py-1">
              {list.length === 0 && <p className="px-3 py-3 text-sm text-slate-400">Nothing found</p>}
              {list.map((o, i) => (
                <button key={o.value} type="button" onMouseDown={e => e.preventDefault()} onClick={() => pick(o.value)} onMouseEnter={() => setHi(i)}
                  className={cx('block w-full px-3 py-2 text-left text-sm', i === hi ? 'bg-blue-50' : '', o.value === value && 'font-semibold text-blue-700')}>
                  {o.label}{o.sub && <span className="ml-2 text-xs text-slate-400">{o.sub}</span>}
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
  let opts = typeof f.options === 'function' ? f.options(values) : f.options || []
  if (f.listKey && value && !opts.some(o => o.value === value)) opts = [...opts, { value, label: value }]
  switch (f.type) {
    case 'select':
      return <SearchSelect value={value ?? ''} onChange={onChange} options={opts} placeholder={f.placeholder} disabled={!!ro} />
    case 'textarea': return <textarea className="inp resize-none" rows={1} value={value ?? ''} placeholder={f.placeholder} onChange={e => onChange(e.target.value)} readOnly={!!ro} />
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
/* ---------- "+" beside a dropdown: add a new choice / record on the spot ---------- */
function PlusButton({ f, values, onAdded }: { f: FieldDef; values: any; onAdded: (v: string) => void }) {
  const [open, setOpen] = useState(false)
  const [v, setV] = useState<Record<string, string>>({})
  const [err, setErr] = useState('')
  const { toast } = useUi()
  const qa = f.quickAdd
  const fields = qa ? qa.fields : [{ name: 'value', label: `New ${f.label.replace(/\s*\(.*\)\s*$/, '').toLowerCase()}`, type: 'text' as const, required: true, placeholder: 'Type the name', options: undefined, init: '' }]
  const start = () => { setV(Object.fromEntries(fields.map(x => [x.name, x.init ?? '']))); setErr(''); setOpen(true) }
  const save = () => {
    const miss = fields.find(x => x.required && !String(v[x.name] ?? '').trim())
    if (miss) { setErr(`Please fill ${miss.label}`); return }
    try {
      if (qa) {
        const row = db.add(qa.collection, qa.make(v, values), qa.title)
        onAdded(row.id); toast(`${qa.title.replace(/^Add /, '')} added`)
      } else { onAdded(addListItem(f.listKey!, v.value)); toast('Added to the list') }
      setOpen(false)
    } catch (e: any) { setErr(e.message) }
  }
  useEffect(() => {   // Esc closes only this small box, not the whole form behind it
    if (!open) return
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); setOpen(false) } }
    window.addEventListener('keydown', h, true)
    return () => window.removeEventListener('keydown', h, true)
  }, [open])
  const title = qa ? qa.title : `Add to list`
  return (
    <>
      <button type="button" onClick={start} title={title} aria-label={title}
        className="flex w-11 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-white text-blue-600 shadow-sm transition hover:border-blue-400 hover:bg-blue-50 focus:outline-none focus:ring-4 focus:ring-blue-100"><Plus size={20} /></button>
      {open && createPortal(
        <Modal open onClose={() => setOpen(false)} title={qa ? qa.title : `Add ${f.label.replace(/\s*\(.*\)\s*$/, '')}`}
          footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={save}><Plus size={16} />Add</Button></>}>
          <div className="grid gap-3 sm:grid-cols-2" onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); save() } }}>
            {fields.map((x, i) => (
              <div key={x.name} className={fields.length === 1 ? 'sm:col-span-2' : ''}>
                <label className="lbl">{x.label}{x.required && <span className="text-red-500"> *</span>}</label>
                {x.type === 'select'
                  ? <SearchSelect value={v[x.name] ?? ''} onChange={val => setV(o => ({ ...o, [x.name]: val }))} options={x.options || []} />
                  : <input autoFocus={i === 0} className="inp" inputMode={x.type === 'number' ? 'decimal' : undefined} type={x.type === 'tel' ? 'tel' : 'text'} placeholder={x.placeholder} value={v[x.name] ?? ''}
                      onChange={e => { const t = e.target.value; if (x.type === 'number' && !/^\d*\.?\d*$/.test(t)) return; setV(o => ({ ...o, [x.name]: t })) }} />}
              </div>))}
            {err && <p className="text-sm font-semibold text-red-600 sm:col-span-2">{err}</p>}
          </div>
        </Modal>, document.body)}
    </>
  )
}

function Field({ f, values, set }: { f: FieldDef; values: any; set: (name: string, v: any) => void }) {
  if (f.show && !f.show(values)) return null
  if (f.type === 'info') return <div className={cx('rounded-lg bg-amber-50 px-3 py-2.5 text-sm text-amber-900', 'sm:col-span-2')}>{f.info?.(values)}</div>
  if (f.type === 'lines') return <LinesField f={f} values={values} set={set} />
  return (
    <div className={f.type === 'textarea' || f.type === 'file' ? 'sm:col-span-2' : f.span === 2 ? 'sm:col-span-2 lg:col-span-1' : ''}>
      <label className="lbl">{f.label}{f.required && <span className="text-red-500"> *</span>}</label>
      {(f.listKey || f.quickAdd) && !(typeof f.readOnly === 'function' ? f.readOnly(values) : f.readOnly)
        ? <div className="flex items-stretch gap-2"><div className="min-w-0 flex-1"><Control f={f} value={values[f.name]} onChange={v => set(f.name, v)} values={values} /></div><PlusButton f={f} values={values} onAdded={v => set(f.name, v)} /></div>
        : <Control f={f} value={values[f.name]} onChange={v => set(f.name, v)} values={values} />}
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
    <div className="col-span-full rounded-xl border border-slate-200 bg-slate-50/50 p-3">
      <div className="grid gap-y-2">
        {lines.map((l, i) => (
          <div key={i} className="flex items-end gap-2">
            {f.lineFields!.map(lf => (
              <div key={lf.name} className={lf.type === 'select' || lf.span === 2 ? 'min-w-0 flex-1' : 'w-40 shrink-0'}>
                {i === 0 && <label className="mb-0.5 block text-xs font-semibold text-slate-500">{lf.label}</label>}
                <Control f={lf} value={l[lf.name]} onChange={v => upd(i, lf.name, v)} values={{ ...values, ...l }} />
              </div>
            ))}
            <button type="button" onClick={() => set(f.name, lines.filter((_, x) => x !== i))} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-red-500 hover:bg-red-50" aria-label="Remove line"><Trash2 size={18} /></button>
            {i === 0
              ? <button type="button" onClick={() => set(f.name, [...lines, f.newLine ? f.newLine() : {}])} title={f.addLabel || 'Add line'} aria-label={f.addLabel || 'Add line'}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-white text-blue-600 shadow-sm transition hover:border-blue-400 hover:bg-blue-50"><Plus size={20} /></button>
              : <span className="w-10 shrink-0" />}
          </div>
        ))}
        {lines.length === 0 && <button type="button" onClick={() => set(f.name, [f.newLine ? f.newLine() : {}])} className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 bg-white text-blue-600 shadow-sm hover:bg-blue-50" aria-label="Add line"><Plus size={20} /></button>}
      </div>
    </div>
  )
}

/* ---------- full-page form (opens on its own route, with Back) ---------- */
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

const SECTION_ORDER = ['Basic Details', 'Items', 'Amounts', 'Notes & Attachments']
const SECTION_META: Record<string, { icon: ReactNode; badge: string; bar: string }> = {
  'Basic Details': { icon: <ClipboardList size={16} />, badge: 'bg-blue-600 shadow-blue-600/30', bar: 'from-blue-50/80' },
  Items: { icon: <Layers size={16} />, badge: 'bg-indigo-600 shadow-indigo-600/30', bar: 'from-indigo-50/80' },
  Amounts: { icon: <IndianRupee size={16} />, badge: 'bg-emerald-600 shadow-emerald-600/30', bar: 'from-emerald-50/80' },
  'Notes & Attachments': { icon: <Paperclip size={16} />, badge: 'bg-amber-500 shadow-amber-500/30', bar: 'from-amber-50/80' },
}
const EXTRA_META = [{ icon: <FileText size={16} />, badge: 'bg-violet-600 shadow-violet-600/30', bar: 'from-violet-50/80' }, { icon: <FileText size={16} />, badge: 'bg-sky-600 shadow-sky-600/30', bar: 'from-sky-50/80' }]
function sectionsOf(fields: FieldDef[]) {
  const out: { title: string; fields: FieldDef[] }[] = []
  const explicit = fields.some(f => f.section)
  let cur = ''
  for (const f of fields) {
    let t: string
    if (explicit) { cur = f.section || cur || 'Details'; t = cur }
    else if (f.type === 'lines') t = 'Items'
    else if (f.type === 'number' || f.type === 'info') t = 'Amounts'
    else if (f.type === 'textarea' || f.type === 'file') t = 'Notes & Attachments'
    else t = 'Basic Details'
    let sec = out.find(x => x.title === t)
    if (!sec) { sec = { title: t, fields: [] }; out.push(sec) }
    sec.fields.push(f)
  }
  if (!explicit) out.sort((a, b) => SECTION_ORDER.indexOf(a.title) - SECTION_ORDER.indexOf(b.title))
  if (out.length === 1) out[0].title = 'Details'
  return out
}
const PARENT_LABEL: Record<string, string> = { '': 'Dashboard', plant: 'Plant Production', vehicles: 'Trucks & Trips', diesel: 'Diesel', transport: 'Transport', accounting: 'Accounts & Ledgers', staff: 'Staff & Salary', units: 'Company & Units', backup: 'Backup & Restore' }
const isFormUrl = (l: { pathname: string; search: string }) => /\/(new|edit)$/.test(l.pathname) || /[?&]form=/.test(l.search)

function useFormRoute(open: boolean, title: string, onClose: () => void) {
  const loc = useLocation()
  const navigate = useNavigate()
  const pushed = useRef(false)
  const seg = loc.pathname.replace(/\/(new|edit)$/, '').split('/')[1] || ''
  const parent = PARENT_LABEL[seg] ?? (seg.charAt(0).toUpperCase() + seg.slice(1))
  // give the form its own address (e.g. #/mining/new) so the browser Back button works
  useEffect(() => {
    if (open && !pushed.current) {
      const slug = /^edit/i.test(title) ? 'edit' : 'new'
      const base = loc.pathname.replace(/\/(new|edit)$/, '')
      pushed.current = true
      navigate(base === '/' || base === '' ? `/?form=${slug}` : `${base}/${slug}`)
    } else if (!open && pushed.current) {
      pushed.current = false
      if (isFormUrl(loc)) navigate(-1)
    }
  }, [open])  // eslint-disable-line
  useEffect(() => { if (open && pushed.current && !isFormUrl(loc)) { pushed.current = false; onClose() } }, [loc])  // eslint-disable-line
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h)
  }, [open, onClose])  // eslint-disable-line
  return parent
}
export function FullPage({ open, onClose, title, children, aside }: { open: boolean; onClose: () => void; title: string; children: ReactNode; aside?: ReactNode }) {
  const parent = useFormRoute(open, title, onClose)
  if (!open) return null
  const target = document.getElementById('form-root')
  const page = (
    <div className={cx('form-compact scroll-thin z-20 overflow-y-auto bg-[#eaf1fb] px-3 pb-24 pt-2.5 sm:px-4 lg:pb-4', target ? 'absolute inset-0' : 'fixed inset-0')}>
      <div className="mx-auto max-w-[1400px]">
        <div className="mb-2.5 flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/70 bg-white px-4 py-2 shadow-[0_4px_14px_rgba(15,31,71,.08)]">
          <button type="button" onClick={onClose} className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-bold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"><ArrowLeft size={16} />Back</button>
          <nav aria-label="Breadcrumb" className="min-w-0 flex-1"><p className="flex items-center gap-1.5 text-sm font-medium text-slate-500"><button type="button" onClick={onClose} className="hover:text-blue-600 hover:underline">{parent}</button><ChevronRight size={12} /><span className="font-semibold text-slate-700">{title}</span></p></nav>
        </div>
        <div className="space-y-4">
          <div className="space-y-4"><h1 className="px-1 text-lg font-extrabold text-slate-900">{title}</h1>{children}</div>
          <aside className="space-y-4">{aside}</aside>
        </div>
      </div>
    </div>
  )
  return target ? createPortal(page, target) : page
}
export function SectionCard({ title, icon, tone = 'blue', children }: { title: string; icon?: ReactNode; tone?: 'blue' | 'emerald' | 'amber' | 'indigo'; children: ReactNode }) {
  const m = { blue: ['bg-blue-600 shadow-blue-600/30', 'from-blue-50/80'], emerald: ['bg-emerald-600 shadow-emerald-600/30', 'from-emerald-50/80'], amber: ['bg-amber-500 shadow-amber-500/30', 'from-amber-50/80'], indigo: ['bg-indigo-600 shadow-indigo-600/30', 'from-indigo-50/80'] }[tone]
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_4px_14px_rgba(15,31,71,.08)]">
      <h2 className={cx('flex items-center gap-2.5 border-b border-slate-100 bg-gradient-to-r to-white px-4 py-2.5 text-sm font-bold text-slate-800', m[1])}><span className={cx('flex h-7 w-7 items-center justify-center rounded-lg text-white shadow-sm', m[0])}>{icon ?? <ClipboardList size={16} />}</span>{title}</h2>
      <div className="p-4">{children}</div>
    </section>
  )
}

export function FormModal(p: FormModalProps) {
  const { toast } = useUi()
  const parent = useFormRoute(p.open, p.title, p.onClose)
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
  if (!p.open) return null
  const target = typeof document !== 'undefined' ? document.getElementById('form-root') : null
  const secs = sectionsOf(p.fields.filter(f => f.type !== 'info'))
  const infos = p.fields.filter(f => f.type === 'info' && (!f.show || f.show(values)))
  const bottom = p.bottom?.(values)
  const page = (
    <div className={cx('form-compact scroll-thin z-20 overflow-y-auto bg-[#eaf1fb] px-3 pb-24 pt-2.5 sm:px-4 lg:pb-4', target ? 'absolute inset-0' : 'fixed inset-0')}>
      <div className="mx-auto max-w-[1400px]">
        <div className="mb-2.5 flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/70 bg-white px-4 py-2 shadow-[0_4px_14px_rgba(15,31,71,.08)]">
          <button type="button" onClick={p.onClose} className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-bold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"><ArrowLeft size={16} />Back</button>
          <nav aria-label="Breadcrumb" className="min-w-0 flex-1"><p className="flex items-center gap-1.5 text-sm font-medium text-slate-500"><button type="button" onClick={p.onClose} className="hover:text-blue-600 hover:underline">{parent}</button><ChevronRight size={12} /><span className="font-semibold text-slate-700">{p.title}</span></p></nav>
        </div>
        <form onSubmit={e => { e.preventDefault(); submit() }} className="space-y-4">
          {p.top}
          <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_4px_14px_rgba(15,31,71,.08)]">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-2.5"><h1 className="truncate text-lg font-extrabold text-slate-900">{p.title}</h1><p className="shrink-0 text-xs text-slate-500"><span className="font-bold text-red-500">*</span> required fields</p></div>
            {(() => {
              const render = (sec: { title: string; fields: FieldDef[] }, i: number, half?: boolean) => {
                const meta = SECTION_META[sec.title] ?? (sec.title === 'Details' ? SECTION_META['Basic Details'] : EXTRA_META[i % 2])
                return (
                  <section key={sec.title} className={cx(!half && i > 0 && 'border-t border-slate-100')}>
                    <h2 className={cx('flex items-center gap-2.5 bg-gradient-to-r to-white px-4 py-1.5 text-sm font-bold text-slate-800', meta.bar)}>
                      <span className={cx('flex h-7 w-7 items-center justify-center rounded-lg text-white shadow-sm', meta.badge)}>{meta.icon}</span>{sec.title}
                    </h2>
                    <div className={cx('grid grid-cols-1 gap-x-4 gap-y-2.5 px-4 pb-3.5 pt-2.5 sm:grid-cols-2', half ? 'xl:grid-cols-3' : 'lg:grid-cols-3 xl:grid-cols-4')}>
                      {sec.fields.map(f => <Field key={f.name} f={f} values={values} set={set} />)}
                    </div>
                  </section>
                )
              }
              const out: ReactNode[] = []
              for (let i = 0; i < secs.length; i++) {
                const cur = secs[i], nxt = secs[i + 1]
                if (cur.title === 'Amounts' && nxt?.title === 'Notes & Attachments') {
                  out.push(<div key="pair" className="grid border-t border-slate-100 xl:grid-cols-2 xl:divide-x xl:divide-slate-100">{render(cur, i, true)}<div className="border-t border-slate-100 xl:border-t-0">{render(nxt, i + 1, true)}</div></div>)
                  i++
                } else out.push(render(cur, i))
              }
              return out
            })()}
            {(bottom || infos.length > 0) && (
              <section className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-slate-100 bg-gradient-to-r from-sky-50/80 to-white px-4 py-2">
                <h2 className="flex items-center gap-2.5 text-sm font-bold text-slate-800"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-600 text-white shadow-sm shadow-sky-600/30"><ClipboardList size={16} /></span>Summary</h2>
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">{infos.map(f => <div key={f.name} className="rounded-lg bg-amber-50 px-3 py-1.5 text-sm text-amber-900 ring-1 ring-amber-100">{f.info?.(values)}</div>)}{bottom}</div>
              </section>
            )}
            <footer className="border-t border-slate-200 bg-slate-50/70 px-4 py-2.5">
              {error && <div className="mb-3 rounded-xl bg-red-50 px-3 py-2.5 text-sm font-medium text-red-700">{error}</div>}
              <div className="flex flex-wrap items-center justify-end gap-2.5">
                {p.footerExtra}
                <Button variant="secondary" onClick={p.onClose} className="min-w-28 !min-h-10">Cancel</Button>
                <Button onClick={submit} disabled={busy} className="min-w-36 !min-h-10"><Save size={16} />{p.submitLabel || 'Save'}</Button>
              </div>
            </footer>
          </div>
          <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
        </form>
      </div>
    </div>
  )
  return target ? createPortal(page, target) : page
}
