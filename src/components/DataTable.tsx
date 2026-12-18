import { ReactNode, useEffect, useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Download, Pencil, Printer, Search, Trash2 } from 'lucide-react'
import { Button, EmptyState } from './ui'
import { cx, download, toCSV } from '../lib/utils'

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
  const [page, setPage] = useState(0)
  const [sort, setSort] = useState(p.defaultSort || null)
  const [size, setSize] = useState(p.pageSize || 15)
  const val = (c: Col<T>, r: T): string | number => c.value ? c.value(r) : ((r as any)[c.key] ?? '')
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase()
    let r = s ? p.rows.filter(row => p.cols.some(c => String(val(c, row)).toLowerCase().includes(s))) : p.rows
    if (sort) {
      const c = p.cols.find(c => c.key === sort.key)
      if (c) r = [...r].sort((a, b) => {
        const x = val(c, a), y = val(c, b)
        const cmp = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))
        return sort.dir === 'asc' ? cmp : -cmp
      })
    }
    return r
  }, [p.rows, q, sort])  // eslint-disable-line
  useEffect(() => setPage(0), [q, p.rows.length, size])
  const pages = Math.max(1, Math.ceil(filtered.length / size))
  const view = filtered.slice(page * size, page * size + size)
  const hasActions = p.onEdit || p.onDelete || p.extraActions
  const exportable = p.cols.filter(c => !c.noExport)
  const doCSV = () => download(`${p.exportName || p.title || 'export'}.csv`, toCSV(exportable.map(c => c.label), filtered.map(r => exportable.map(c => val(c, r)))))
  return (
    <div className="card print-area">
      {!p.hideTools && (
        <div className="flex flex-wrap items-center gap-2 border-b border-stone-100 p-3 no-print">
          <div className="relative min-w-[180px] flex-1 sm:max-w-xs">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input className="inp !pl-9" placeholder={p.searchPlaceholder || 'Search...'} value={q} onChange={e => setQ(e.target.value)} />
          </div>
          {p.filters}
          <div className="ml-auto flex gap-2">
            {p.toolbar}
            <Button variant="secondary" size="sm" onClick={doCSV} title="Download for Excel"><Download size={14} />Excel</Button>
            <Button variant="secondary" size="sm" onClick={() => window.print()}><Printer size={14} />Print</Button>
          </div>
        </div>
      )}
      {p.title && <div className="hidden px-4 pt-3 text-lg font-bold print:block">{p.title}</div>}
      {filtered.length === 0 ? (
        <EmptyState title={q ? 'No matching records' : p.empty?.title || 'No records yet'} hint={q ? 'Try a different search word.' : p.empty?.hint} action={q ? undefined : p.empty?.action} />
      ) : (
        <div className="scroll-thin overflow-x-auto">
          <table className="w-full min-w-max text-left">
            <thead className="border-b border-slate-200 bg-slate-50">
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
                <tr key={p.rowKey(r)} onClick={() => p.onRowClick?.(r)} className={cx('hover:bg-blue-50/50', p.onRowClick && 'cursor-pointer')}>
                  {p.cols.map(c => (
                    <td key={c.key} className={cx('td', c.align === 'right' && 'text-right tabular-nums', c.align === 'center' && 'text-center', c.className)}>
                      {c.render ? c.render(r) : String(val(c, r))}
                    </td>
                  ))}
                  {hasActions && (
                    <td className="td no-print whitespace-nowrap text-right" onClick={e => e.stopPropagation()}>
                      {p.extraActions?.(r)}
                      {p.onEdit && <button onClick={() => p.onEdit!(r)} className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 hover:text-brand-700" title="Edit"><Pencil size={16} /></button>}
                      {p.onDelete && <button onClick={() => p.onDelete!(r)} className="rounded-lg p-2 text-stone-500 hover:bg-red-50 hover:text-red-600" title="Delete"><Trash2 size={16} /></button>}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
            {p.footer}
          </table>
        </div>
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
          <div className="flex items-center gap-1">
            <button disabled={page === 0} onClick={() => setPage(page - 1)} className="flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-600 hover:border-blue-300 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-40"><ChevronLeft size={14} />Prev</button>
            {pageList(page, pages).map((x, i) => x === -1
              ? <span key={i} className="px-1 text-slate-400">…</span>
              : <button key={i} onClick={() => setPage(x)} className={cx('h-8 min-w-8 rounded-lg px-2 text-xs font-bold', x === page ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30' : 'border border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:text-blue-700')}>{x + 1}</button>)}
            <button disabled={page >= pages - 1} onClick={() => setPage(page + 1)} className="flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-600 hover:border-blue-300 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-40">Next<ChevronRight size={14} /></button>
          </div>
        </div>
      )}
    </div>
  )
}
