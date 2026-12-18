import { useMemo, useState } from 'react'
import { listOpts } from '../lib/lists'
import { qaEmployee } from '../lib/quickAdd'
import { Plus, Factory, PackageCheck, Percent } from 'lucide-react'
import { Button, PageHeader, StatCard, Tabs, RangeFilter } from '../components/ui'
import { DataTable } from '../components/DataTable'
import { FormModal } from '../components/form'
import { MasterManager } from '../components/Master'
import { db } from '../lib/store'
import { usePage, deleteWithConfirm } from '../lib/hooks'
import { fmtDate, inRange, makeRange, monthLabel, money, n, round2, sum, today, tonsFmt } from '../lib/utils'
import { productStock, unitName } from '../lib/calc'
import type { ProductionEntry, Product } from '../types'

export default function Plant() {
  const pg = usePage('plant')
  const { d } = pg
  const [tab, setTab] = useState<'entries' | 'daily' | 'monthly' | 'stock' | 'products'>('entries')
  const [range, setRange] = useState(makeRange('month'))
  const [open, setOpen] = useState(() => /[?&]add=1/.test(window.location.hash))
  const [editing, setEditing] = useState<ProductionEntry | null>(null)
  const all = d.production_entries.filter(e => pg.inScope(e.unitId))
  const rows = useMemo(() => all.filter(e => inRange(e.date, range)).sort((a, b) => b.date.localeCompare(a.date)), [all, range])
  const pName = (id: string) => d.product_master.find(p => p.id === id)?.name || '?'
  const raw = sum(rows, r => r.rawTons), out = sum(rows, r => r.totalOutput)
  const todayOut = sum(all.filter(e => e.date === today()), e => e.totalOutput)
  const empName = (id?: string) => d.employees.find(e => e.id === id)?.name || '—'
  const openNew = () => { setEditing(null); setOpen(true) }
  const initial = editing ? { ...editing } : { date: today(), unitId: pg.defaultUnit, machine: '', operatorId: '', rawTons: 0, outputs: d.product_master.slice(0, 3).map(p => ({ productId: p.id, qty: 0 })), remarks: '' }
  const group = (keyOf: (e: ProductionEntry) => string) => [...new Set(rows.map(keyOf))].sort().reverse().map(k => {
    const r = rows.filter(e => keyOf(e) === k)
    const o: any = { k, raw: sum(r, e => e.rawTons), total: sum(r, e => e.totalOutput) }
    for (const p of d.product_master) o[p.id] = sum(r, e => sum(e.outputs.filter(x => x.productId === p.id), x => x.qty))
    return o
  })
  const gcols = (label: (k: string) => string) => [
    { key: 'k', label: 'Period', render: (r: any) => label(r.k), value: (r: any) => r.k },
    { key: 'raw', label: 'Raw Received', align: 'right' as const, render: (r: any) => tonsFmt(r.raw) },
    ...d.product_master.map(p => ({ key: p.id, label: p.name, align: 'right' as const, render: (r: any) => (r[p.id] ? tonsFmt(r[p.id]) : '—'), value: (r: any) => r[p.id] })),
    { key: 'total', label: 'Total Output', align: 'right' as const, render: (r: any) => <b>{tonsFmt(r.total)}</b> },
  ]
  const stock = productStock(d, pg.inScope)
  return (
    <>
      <PageHeader title="Plant / Crushing Production" subtitle="Raw material received → crushing → finished aggregate." actions={pg.canAdd && <Button size="lg" onClick={openNew}><Plus size={18} />Add Production</Button>} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Today's Production" value={tonsFmt(todayOut)} icon={<Factory size={20} />} />
        <StatCard label="Raw Received (period)" value={tonsFmt(raw)} icon={<PackageCheck size={20} />} tone="blue" />
        <StatCard label="Finished Output (period)" value={tonsFmt(out)} icon={<Factory size={20} />} tone="green" />
        <StatCard label="Yield" value={raw ? `${round2((out / raw) * 100)}%` : '—'} sub="Output ÷ raw material" icon={<Percent size={20} />} tone="stone" />
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'entries', label: 'Production History', count: rows.length }, { key: 'daily', label: 'Daily Summary' }, { key: 'monthly', label: 'Monthly Summary' }, { key: 'stock', label: 'Stock in Hand' }, { key: 'products', label: 'Products & Rates' }]} />
      <RangeFilter value={range} onChange={setRange} />
      {tab === 'entries' && (
        <DataTable rows={rows} rowKey={r => r.id} title="Plant Production" exportName="plant-production"
          cols={[
            { key: 'date', label: 'Date', render: r => fmtDate(r.date), value: r => r.date }, { key: 'unit', label: 'Unit', value: r => unitName(d, r.unitId) },
            { key: 'machine', label: 'Machine / Plant' }, { key: 'op', label: 'Operator', value: r => empName(r.operatorId) },
            { key: 'raw', label: 'Raw Received', align: 'right', value: r => r.rawTons, render: r => tonsFmt(r.rawTons) },
            { key: 'outs', label: 'Products Made', value: r => r.outputs.filter(o => o.qty).map(o => `${pName(o.productId)}: ${o.qty}`).join(', '), render: r => <span className="block max-w-sm whitespace-normal text-xs">{r.outputs.filter(o => o.qty).map(o => `${pName(o.productId)} ${o.qty}T`).join(' · ')}</span> },
            { key: 'total', label: 'Total Output', align: 'right', render: r => <b>{tonsFmt(r.totalOutput)}</b> },
          ]}
          onEdit={pg.canEdit ? r => { setEditing(r); setOpen(true) } : undefined}
          onDelete={pg.canDelete ? r => deleteWithConfirm(pg, 'production_entries', r.id, `Production ${fmtDate(r.date)}`) : undefined}
          empty={{ title: 'No production entries in this period', hint: 'Press "Add Production" to record the crushing output.', action: pg.canAdd ? <Button onClick={openNew}><Plus size={16} />Add Production</Button> : undefined }} />
      )}
      {tab === 'daily' && <DataTable rows={group(e => e.date)} rowKey={r => r.k} cols={gcols(fmtDate)} title="Daily Production Summary" exportName="production-daily" />}
      {tab === 'monthly' && <DataTable rows={group(e => e.date.slice(0, 7))} rowKey={r => r.k} cols={gcols(monthLabel)} title="Monthly Production Summary" exportName="production-monthly" />}
      {tab === 'stock' && (
        <DataTable rows={stock} rowKey={r => r.product.id} title="Stock in Hand" exportName="stock"
          cols={[{ key: 'p', label: 'Product', value: r => r.product.name, render: r => <b>{r.product.name}</b> },
            { key: 'produced', label: 'Total Produced', align: 'right', render: r => tonsFmt(r.produced) }, { key: 'sold', label: 'Total Sold', align: 'right', render: r => tonsFmt(r.sold) },
            { key: 'stock', label: 'Stock Available', align: 'right', render: r => <b className={r.stock < 0 ? 'text-red-600' : 'text-emerald-700'}>{tonsFmt(r.stock)}</b> }]} />
      )}
      {tab === 'products' && (
        <MasterManager pg={pg} cfg={{
          collection: 'product_master', singular: 'Product', scoped: false, nameOf: (r: Product) => r.name, uses: [['sales_invoices', 'productId', 'bills']],
          defaults: () => ({ name: '', rate: 0, hsn: '2517', gst: 5 }),
          fields: () => [{ name: 'name', label: 'Product name', required: true, span: 2, placeholder: 'e.g. 20 mm Aggregate' }, { name: 'rate', label: 'Selling rate', type: 'number', prefix: '₹', suffix: '/ton', required: true },
            { name: 'gst', label: 'GST %', type: 'select', options: [0, 5, 12, 18].map(x => ({ value: String(x), label: `${x}%` })) }, { name: 'hsn', label: 'HSN code' }],
          cols: () => [{ key: 'name', label: 'Product', render: r => <b>{r.name}</b> }, { key: 'rate', label: 'Rate / Ton', align: 'right', render: r => money(r.rate) }, { key: 'gst', label: 'GST', align: 'right', render: r => `${r.gst}%` }, { key: 'hsn', label: 'HSN' }],
        }} />
      )}
      <FormModal open={open} onClose={() => setOpen(false)} title={editing ? 'Edit Production' : 'Add Plant Production'} initial={initial} wide
        derive={v => ({ totalOutput: round2((v.outputs || []).reduce((s: number, o: any) => s + n(o.qty), 0)) })}
        validate={v => (v.totalOutput > v.rawTons * 1.02 ? 'Finished output is more than the raw material received. Please check the tons.' : null)}
        fields={[
          { name: 'rawTons', label: 'Raw material received', type: 'number', required: true, suffix: 'tons', span: 1 },
          { name: 'machine', label: 'Machine / Plant', type: 'select', listKey: 'machines', options: listOpts(d, 'machines') },
          { name: 'outputs', label: 'Finished products made (tons)', type: 'lines', addLabel: 'Add another product', required: true, newLine: () => ({ productId: '', qty: '' }),
            lineFields: [{ name: 'productId', label: 'Product', type: 'select', options: d.product_master.map(p => ({ value: p.id, label: p.name })) }, { name: 'qty', label: 'Tons', type: 'number', suffix: 'T' }] },
          { name: 'info', label: '', type: 'info', info: v => <>Total finished output: <b className="text-lg">{tonsFmt(n(v.totalOutput))}</b>{n(v.rawTons) > 0 && <> · Yield {round2((n(v.totalOutput) / n(v.rawTons)) * 100)}%</>}</> },
          { name: 'date', label: 'Date', type: 'date', required: true }, { name: 'unitId', label: 'Unit', type: 'select', required: true, options: pg.unitOpts },
          { name: 'operatorId', label: 'Operator', type: 'select', quickAdd: qaEmployee(d, 'Plant'), options: v => d.employees.filter(e => e.unitId === v.unitId).map(e => ({ value: e.id, label: e.name, sub: e.designation })) },
          { name: 'remarks', label: 'Remarks (optional)', type: 'textarea' },
        ]}
        onSubmit={v => {
          const row = { ...v, outputs: v.outputs.filter((o: any) => o.productId && o.qty > 0), operatorId: v.operatorId || undefined }
          if (!row.outputs.length) return 'Please enter tons for at least one product'
          if (editing) db.update('production_entries', editing.id, row, `Production ${v.date}`); else db.add('production_entries', row, `Production ${v.date}`)
          pg.toast('Production saved'); setOpen(false)
        }} />
    </>
  )
}
