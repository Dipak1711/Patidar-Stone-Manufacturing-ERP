import { ReactNode, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, ChevronLeft, ChevronRight, Download, Pencil, Printer, Search, Trash2 } from 'lucide-react'
import { Button, EmptyState, RangeSlotCtx } from './ui'
import { cx, download, toCSV } from '../lib/utils'

function FacetSelect({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState({ top: 0, left: 0, width: 0, max: 300 })
  const btn = useRef<HTMLButtonElement>(null)
  const all = 'All ' + label.replace(/ \/.*$/, '')
  useEffect(() => {
    if (!open) return
    const r = btn.current!.getBoundingClientRect()
    const below = window.innerHeight - r.bottom - 90
    const up = below < 200 && r.top > below
    setPos({ top: up ? Math.max(8, r.top - 4 - Math.min(300, r.top - 90)) : r.bottom + 4, left: Math.min(r.left, window.innerWidth - Math.max(r.width, 220) - 8), width: Math.max(r.width, 220), max: Math.min(300, up ? r.top - 90 : below) })
    const close = (e: Event) => { if (!(e.target as HTMLElement).closest?.('[data-fs]')) setOpen(false) }
    window.addEventListener('scroll', close, true); window.addEventListener('resize', close)
    return () => { window.removeEventListener('scroll', close, true); window.removeEventListener('resize', close) }
  }, [open])
  const items = [{ v: '', l: all }, ...options.map(o => ({ v: o, l: o }))]
  return (
    <>
      <button ref={btn} type="button" aria-label={label} onClick={() => setOpen(o => !o)}
        className={cx('flex min-h-10 min-w-0 flex-1 basis-[42%] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-sm font-semibold shadow-sm focus:outline-none focus:ring-4 focus:ring-blue-100 sm:flex-none sm:basis-auto', value ? 'border-blue-400 bg-blue-50 text-blue-700' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300')}>
        <span className="truncate">{value || all}</span><ChevronDown size={16} className="shrink-0 text-slate-400" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-[80]" onClick={() => setOpen(false)} />
          <div data-fs className="fixed z-[81] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl ring-4 ring-blue-100/60" style={{ top: pos.top, left: pos.left, width: pos.width }}>
            <div className="scroll-thin overflow-y-auto overscroll-contain py-1" style={{ maxHeight: pos.max }}>
              {items.map(o => (
                <button key={o.v} type="button" onClick={() => { onChange(o.v); setOpen(false) }}
                  className={cx('block w-full px-3 py-2.5 text-left text-sm hover:bg-blue-50', o.v === value && 'bg-blue-50 font-semibold text-blue-700')}>{o.l}</button>
              ))}
            </div>
          </div>
        </>
      )}
    </>
  )
}

export interface Col<T> {
  key: string; label: string; render?: (r: T) => ReactNode
  value?: (r: T) => string | number            // sorting + CSV + search
  align?: 'right' | 'center'; className?: string; noExport?: boolean; hideMobile?: boolean
}
interface Props<T> {
  rows: T[]; cols: Col<T>[]; rowKey: (r: T) => string
  title?: string; filters?: ReactNode; searchPlaceholder?: string
  pageSize?: number; onRowClick?: (r: T) => void
  onEdit?: (r: T) => void; onDelete?: (r: T) => void; extraActions?: (r: T) => ReactNode
  exportName?: string; footer?: ReactNode; empty?: { title: string; hint?: string; action?: ReactNode }
  defaultSort?: { key: string; dir: 'asc' | 'desc' }; toolbar?: ReactNode; hideTools?: boolean
}
function pageList(cur: number, total: number): number[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i)
  const set = new Set([0, total - 1, cur - 1, cur, cur + 1])
  const arr = [...set].filter(x => x >= 0 && x < total).sort((a, b) => a - b)
  const out: number[] = []
  arr.forEach((x, i) => { if (i && x - arr[i - 1] > 1) out.push(-1); out.push(x) })
  return out
}
export function DataTable<T>(p: Props<T>) {
  const [q, setQ] = useState('')
  const { setSlot } = useContext(RangeSlotCtx)
  const slotRef = useRef<HTMLDivElement>(null)
  useEffect(() => { const el = slotRef.current; if (!el) return; setSlot(el); return () => setSlot(cur => (cur === el ? null : cur)) }, [p.hideTools])  // eslint-disable-line
  const [page, setPage] = useState(0)
  const [sort, setSort] = useState(p.defaultSort || null)
  const [size, setSize] = useState(p.pageSize || 10)
  const val = (c: Col<T>, r: T): string | number => c.value ? c.value(r) : ((r as any)[c.key] ?? '')
  // automatic column filters: columns with a few repeating text values (Unit, Machine, Operator...) get a dropdown
  const [openRows, setOpenRows] = useState<Set<string>>(new Set())
  const [colFilter, setColFilter] = useState<Record<string, string>>({})
  const facets = useMemo(() => {
    if (p.filters || p.hideTools) return []
    const out: { key: string; label: string; options: string[] }[] = []
    for (const c of p.cols) {
      if (c.align === 'right' || c.noExport || /unit/i.test(c.key + ' ' + c.label) || /date|remark|note|slip|no\.?$|amount|total|rate/i.test(c.key)) continue
      const set = new Set<string>()
      for (const r of p.rows) { const v = String(val(c, r)).trim(); if (v) set.add(v); if (set.size > 12) break }
      if (set.size < 2 || set.size > 12 || set.size > p.rows.length / 2) continue   // only columns whose values repeat
      const opts = [...set]
      if (opts.some(v => v.length > 28 || /^[\d.,₹\-\s/]+$/.test(v))) continue
      out.push({ key: c.key, label: c.label, options: opts.sort((a, b) => a.localeCompare(b)) })
      if (out.length >= 3) break
    }
    return out
  }, [p.rows, p.cols, p.filters, p.hideTools])  // eslint-disable-line
  // short columns (dates, units, names) never wrap; long text columns may
  const shortCols = useMemo(() => {
    const out = new Set<string>()
    for (const c of p.cols) {
      let max = 0
      for (const r of p.rows.slice(0, 60)) max = Math.max(max, String(val(c, r)).length)
      if (max <= 30) out.add(c.key)
    }
    return out
  }, [p.rows, p.cols])  // eslint-disable-line
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase()
    let r = s ? p.rows.filter(row => p.cols.some(c => String(val(c, row)).toLowerCase().includes(s))) : p.rows
    for (const f of facets) {
      const want = colFilter[f.key]
      if (want) { const c = p.cols.find(c => c.key === f.key)!; r = r.filter(row => String(val(c, row)).trim() === want) }
    }
    if (sort) {
      const c = p.cols.find(c => c.key === sort.key)
      if (c) r = [...r].sort((a, b) => {
        const x = val(c, a), y = val(c, b)
        const cmp = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))
        return sort.dir === 'asc' ? cmp : -cmp
      })
    }
    return r
  }, [p.rows, q, sort, colFilter, facets])  // eslint-disable-line
  useEffect(() => setPage(0), [q, p.rows.length, size, colFilter])
  const pages = Math.max(1, Math.ceil(filtered.length / size))
  const view = filtered.slice(page * size, page * size + size)
  const hasActions = p.onEdit || p.onDelete || p.extraActions
  const exportable = p.cols.filter(c => !c.noExport)
  const doCSV = () => download(`${p.exportName || p.title || 'export'}.csv`, toCSV(exportable.map(c => c.label), filtered.map(r => exportable.map(c => val(c, r)))))
  return (
    <div className="space-y-3">
      {!p.hideTools && (
        <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-slate-200/70 bg-white px-3 py-3 sm:px-4 shadow-[0_4px_14px_rgba(15,31,71,.06)] no-print">
          <div className="relative w-full sm:w-auto sm:min-w-[200px] sm:flex-1 sm:max-w-sm">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input className="inp !rounded-full !pl-9" placeholder={p.searchPlaceholder || 'Search...'} value={q} onChange={e => setQ(e.target.value)} />
          </div>
          {facets.map(f => (
            <FacetSelect key={f.key} label={f.label} value={colFilter[f.key] || ''} options={f.options} onChange={v => setColFilter(c => ({ ...c, [f.key]: v }))} />))}
          {Object.values(colFilter).some(Boolean) && <button onClick={() => setColFilter({})} className="rounded-lg px-2 py-1 text-xs font-bold text-rose-600 hover:bg-rose-50">Clear</button>}
          {p.filters && <div className="flex min-w-0 flex-1 basis-[42%] flex-wrap gap-2 sm:flex-none sm:basis-auto [&>select]:min-w-0 [&>select]:flex-1">{p.filters}</div>}
          <div className="flex w-full items-center gap-2 sm:contents">
          <div ref={slotRef} className="contents" />
          <div className="ml-auto flex shrink-0 items-center justify-end gap-2 sm:gap-3">
            <span className="hidden text-sm text-slate-500 sm:block"><b className="text-slate-700">{filtered.length}</b> of {p.rows.length} {p.rows.length === 1 ? 'record' : 'records'}</span>
            {p.toolbar}
            <Button variant="secondary" size="sm" onClick={doCSV} title="Download for Excel" className="!border-emerald-200 !bg-emerald-50 !text-emerald-700 hover:!bg-emerald-100"><Download size={14} />Excel</Button>
            <Button variant="secondary" size="sm" onClick={() => window.print()} className="!border-indigo-200 !bg-indigo-50 !text-indigo-700 hover:!bg-indigo-100"><Printer size={14} />Print</Button>
          </div>
          </div>
        </div>
      )}
    <div className="card print-area overflow-hidden">
      {p.title && <div className="hidden px-4 pt-3 text-lg font-bold print:block">{p.title}</div>}
      {filtered.length === 0 ? (
        <EmptyState title={q ? 'No matching records' : p.empty?.title || 'No records yet'} hint={q ? 'Try a different search word.' : p.empty?.hint} action={q ? undefined : p.empty?.action} />
      ) : (
        <>
        {(
          <div className="divide-y divide-slate-100 sm:hidden print:hidden">
            {view.map(r => {
              const [head, ...rest] = p.cols
              const editBtns = (<>
                  {p.onEdit && <button onClick={() => p.onEdit!(r)} className="rounded-lg bg-blue-50 p-2 text-blue-600 ring-1 ring-blue-100" title="Edit"><Pencil size={16} /></button>}
                  {p.onDelete && <button onClick={() => p.onDelete!(r)} className="rounded-lg bg-rose-50 p-2 text-rose-600 ring-1 ring-rose-100" title="Delete"><Trash2 size={16} /></button>}
                </>)
              return (
                <div key={p.rowKey(r)} onClick={() => p.onRowClick?.(r)} className={cx('space-y-2.5 px-4 py-3.5', p.onRowClick && 'active:bg-blue-50')}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 text-[15px] font-bold text-slate-900">{head.render ? head.render(r) : String(val(head, r))}</div>
                    {(p.onEdit || p.onDelete) && <div className="flex shrink-0 items-center gap-1.5" onClick={e => e.stopPropagation()}>{editBtns}</div>}
                  </div>
                  {(() => {
                    const cols = rest.filter(c => !c.hideMobile && String(val(c, r)).trim() !== '' && String(val(c, r)) !== '—')
                    const txt = (c: typeof cols[number]) => String(val(c, r))
                    const total = [...cols].reverse().find(c => c.align === 'right')
                    const main = cols.filter(c => c !== total && c.align !== 'right' && txt(c).length <= 22).slice(0, 2)
                    if (total) main.push(total)
                    const more = cols.filter(c => !main.includes(c))
                    const isOpen = openRows.has(p.rowKey(r))
                    const cell = (c: typeof cols[number]) => (
                      <div key={c.key} className={cx('min-w-0', txt(c).length > 28 && 'col-span-full')}>
                        <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{c.label}</dt>
                        <dd className="break-words text-[13.5px] font-medium text-slate-800 [&_span]:!whitespace-normal">{c.render ? c.render(r) : txt(c)}</dd>
                      </div>)
                    return (
                      <>
                        <dl className="grid grid-cols-3 gap-x-3">{main.map(cell)}</dl>
                        {more.length > 0 && isOpen && <dl className="grid grid-cols-2 gap-x-4 gap-y-2 border-t border-slate-100 pt-2.5">{more.map(cell)}</dl>}
                        {(more.length > 0 || p.extraActions) && (
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            {more.length > 0 ? <button type="button" onClick={e => { e.stopPropagation(); setOpenRows(o => { const n = new Set(o); const k = p.rowKey(r); n.has(k) ? n.delete(k) : n.add(k); return n }) }}
                              className="flex items-center gap-1 text-xs font-bold text-blue-600">{isOpen ? 'Hide details' : 'More details'}<ChevronDown size={14} className={cx('transition', isOpen && 'rotate-180')} /></button> : <span />}
                            {p.extraActions && <div className="flex items-center gap-1.5" onClick={e => e.stopPropagation()}>{p.extraActions(r)}</div>}
                          </div>)}
                      </>)
                  })()}
                </div>)
            })}
          </div>)}
        <div className={'scroll-thin hidden overflow-x-auto sm:block print:block'}>
          <table className="w-full min-w-[640px] text-left">
            <thead className="border-b border-slate-200 bg-gradient-to-r from-slate-100 to-slate-50">
              <tr>
                {p.cols.map(c => (
                  <th key={c.key} className={cx('th cursor-pointer select-none', c.align === 'right' && '!text-right', c.align === 'center' && '!text-center')}
                    onClick={() => setSort(s => (s?.key === c.key ? (s.dir === 'asc' ? { key: c.key, dir: 'desc' } : null) : { key: c.key, dir: 'asc' }))}>
                    <span className="inline-flex items-center gap-1">{c.label}{sort?.key === c.key && (sort.dir === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}</span>
                  </th>
                ))}
                {hasActions && <th className="th no-print" />}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {view.map(r => (
                <tr key={p.rowKey(r)} onClick={() => p.onRowClick?.(r)} className={cx('odd:bg-white even:bg-slate-50/40 hover:bg-blue-50/60 hover:shadow-[inset_3px_0_0_#3b82f6]', p.onRowClick && 'cursor-pointer')}>
                  {p.cols.map(c => (
                    <td key={c.key} className={cx('td', shortCols.has(c.key) && 'whitespace-nowrap', c.align === 'right' && 'text-right tabular-nums', c.align === 'center' && 'text-center', c.className)}>
                      {c.render ? c.render(r) : String(val(c, r))}
                    </td>
                  ))}
                  {hasActions && (
                    <td className="td no-print whitespace-nowrap text-right" onClick={e => e.stopPropagation()}>
                      {p.extraActions?.(r)}
                      {p.onEdit && <button onClick={() => p.onEdit!(r)} className="mr-1.5 rounded-lg bg-blue-50 p-2 text-blue-600 ring-1 ring-blue-100 transition hover:bg-blue-600 hover:text-white hover:shadow-md hover:shadow-blue-600/30" title="Edit"><Pencil size={16} /></button>}
                      {p.onDelete && <button onClick={() => p.onDelete!(r)} className="rounded-lg bg-rose-50 p-2 text-rose-600 ring-1 ring-rose-100 transition hover:bg-rose-600 hover:text-white hover:shadow-md hover:shadow-rose-600/30" title="Delete"><Trash2 size={16} /></button>}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
            {p.footer}
          </table>
        </div>
        </>
      )}
      {filtered.length > 10 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-4 py-2.5 text-sm text-slate-500 no-print">
          <div className="flex items-center gap-3">
            <span>Showing <b className="text-slate-700">{page * size + 1}–{Math.min(filtered.length, page * size + size)}</b> of <b className="text-slate-700">{filtered.length}</b></span>
            <label className="hidden items-center gap-1.5 sm:flex">Rows
              <select value={size} onChange={e => setSize(+e.target.value)} className="rounded-lg border border-slate-300 bg-white px-1.5 py-1 text-xs font-semibold text-slate-700">
                {[10, 15, 25, 50, 100].map(x => <option key={x} value={x}>{x}</option>)}
              </select>
            </label>
          </div>
          <div className="flex w-full items-center justify-between gap-1 sm:w-auto sm:justify-start">
            <button disabled={page === 0} onClick={() => setPage(page - 1)} className="flex h-10 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:border-blue-300 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-40 sm:h-8 sm:px-2"><ChevronLeft size={14} />Prev</button>
            <span className="text-xs font-semibold text-slate-600 sm:hidden">Page {page + 1} of {pages}</span>
            {pageList(page, pages).map((x, i) => x === -1
              ? <span key={i} className="hidden px-1 text-slate-400 sm:inline">…</span>
              : <button key={i} onClick={() => setPage(x)} className={cx('hidden h-8 min-w-8 rounded-lg px-2 text-xs font-bold sm:block', x === page ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30' : 'border border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:text-blue-700')}>{x + 1}</button>)}
            <button disabled={page >= pages - 1} onClick={() => setPage(page + 1)} className="flex h-10 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:border-blue-300 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-40 sm:h-8 sm:px-2">Next<ChevronRight size={14} /></button>
          </div>
        </div>
      )}
    </div>
    </div>
  )
}
