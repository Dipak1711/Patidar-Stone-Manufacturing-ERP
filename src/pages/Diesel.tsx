import { useMemo, useState } from 'react'
import { qaEmployee } from '../lib/quickAdd'
import { Plus, Fuel, Droplets, TrendingDown, IndianRupee } from 'lucide-react'
import { Button, PageHeader, StatCard, Tabs, RangeFilter } from '../components/ui'
import { DataTable } from '../components/DataTable'
import { FormModal } from '../components/form'
import { db } from '../lib/store'
import { usePage, deleteWithConfirm } from '../lib/hooks'
import { fmtDate, inRange, makeRange, monthLabel, money, n, round2, sum, today } from '../lib/utils'
import { dieselStats, unitName, vehicleName } from '../lib/calc'
import { PurchaseFormModal } from './Purchases'
import type { DieselIssue } from '../types'

export default function Diesel() {
  const pg = usePage('diesel')
  const { d } = pg
  const [tab, setTab] = useState<'issues' | 'purchases' | 'report'>('issues')
  const [range, setRange] = useState(makeRange('month'))
  const [open, setOpen] = useState(() => /[?&]add=1/.test(window.location.hash))
  const [buyOpen, setBuyOpen] = useState(false)
  const [editing, setEditing] = useState<DieselIssue | null>(null)
  const st = dieselStats(d, pg.inScope)
  const issues = useMemo(() => d.diesel_entries.filter(e => pg.inScope(e.unitId) && inRange(e.date, range)).sort((a, b) => b.date.localeCompare(a.date)), [d, range, pg.inScope])
  const buys = d.purchase_invoices.filter(p => p.category === 'Diesel' && pg.inScope(p.unitId) && inRange(p.date, range)).sort((a, b) => b.date.localeCompare(a.date))
  const targets = (unitId: string) => [...d.vehicles.filter(v => v.unitId === unitId).map(v => ({ value: v.id, label: v.regNo })), { value: 'PLANT', label: 'Plant Machinery (Crusher / Loader)' }, { value: 'MINE', label: 'Mining Machinery (JCB / Poclain)' }]
  const sName = (id: string) => d.suppliers.find(s => s.id === id)?.name || '?'
  const openNew = () => { setEditing(null); setOpen(true) }
  // monthly vehicle-wise report
  const months = [...new Set(issues.map(i => i.date.slice(0, 7)))].sort().reverse()
  const targetIds = [...new Set(issues.map(i => i.target))]
  const report = targetIds.map(t => {
    const o: any = { t, name: vehicleName(d, t), total: 0 }
    for (const m of months) { o[m] = sum(issues.filter(i => i.target === t && i.date.startsWith(m)), i => i.litres); o.total += o[m] }
    o.cost = round2(o.total * st.avgRate); return o
  }).sort((a, b) => b.total - a.total)
  return (
    <>
      <PageHeader title="Diesel Management" subtitle="Diesel bought, given to trucks & machines, and stock remaining." actions={<>
        {pg.can('purchases', 'add') && <Button size="lg" variant="secondary" onClick={() => setBuyOpen(true)}><Plus size={18} />Diesel Purchase</Button>}
        {pg.canAdd && <Button size="lg" onClick={openNew}><Plus size={18} />Give Diesel</Button>}</>} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Diesel Stock Now" value={`${round2(st.stock)} L`} sub="Bought − Given" icon={<Droplets size={20} />} tone={st.stock < 200 ? 'red' : 'green'} />
        <StatCard label="Total Bought" value={`${round2(st.bought)} L`} sub={money(st.cost)} icon={<Fuel size={20} />} tone="blue" />
        <StatCard label="Total Given" value={`${round2(st.issued)} L`} icon={<TrendingDown size={20} />} />
        <StatCard label="Average Rate" value={`₹${st.avgRate}/L`} icon={<IndianRupee size={20} />} tone="stone" />
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'issues', label: 'Diesel Given', count: issues.length }, { key: 'purchases', label: 'Diesel Purchases', count: buys.length }, { key: 'report', label: 'Vehicle-wise Report' }]} />
      <RangeFilter value={range} onChange={setRange} />
      {tab === 'issues' && (
        <DataTable rows={issues} rowKey={r => r.id} title="Diesel Issued" exportName="diesel-issued"
          cols={[{ key: 'date', label: 'Date', render: r => fmtDate(r.date), value: r => r.date }, { key: 'unit', label: 'Unit', value: r => unitName(d, r.unitId) },
            { key: 'target', label: 'Given To', value: r => vehicleName(d, r.target), render: r => <b>{vehicleName(d, r.target)}</b> },
            { key: 'driver', label: 'Driver', value: r => d.employees.find(e => e.id === r.driverId)?.name || '' },
            { key: 'litres', label: 'Litres', align: 'right', render: r => `${r.litres} L` }, { key: 'cost', label: 'Cost (avg rate)', align: 'right', value: r => round2(r.litres * st.avgRate), render: r => money(r.litres * st.avgRate) }, { key: 'remarks', label: 'Remarks' }]}
          onEdit={pg.canEdit ? r => { setEditing(r); setOpen(true) } : undefined}
          onDelete={pg.canDelete ? r => deleteWithConfirm(pg, 'diesel_entries', r.id, `${r.litres} L diesel`) : undefined}
          empty={{ title: 'No diesel given in this period', hint: 'Press "Give Diesel" to record diesel issued to a truck or machine.' }}
          footer={<tfoot><tr className="border-t-2 bg-stone-50"><td className="td font-bold" colSpan={4}>Total</td><td className="td text-right font-bold">{round2(sum(issues, i => i.litres))} L</td><td className="td text-right font-bold">{money(sum(issues, i => i.litres) * st.avgRate)}</td><td /><td /></tr></tfoot>} />
      )}
      {tab === 'purchases' && (
        <DataTable rows={buys} rowKey={r => r.id} title="Diesel Purchases" exportName="diesel-purchases"
          cols={[{ key: 'date', label: 'Date', render: r => fmtDate(r.date), value: r => r.date }, { key: 'sup', label: 'Supplier', value: r => sName(r.supplierId) }, { key: 'inv', label: 'Bill No.', value: r => r.invoiceNo },
            { key: 'unit', label: 'Unit', value: r => unitName(d, r.unitId) }, { key: 'l', label: 'Litres', align: 'right', value: r => r.litres || 0, render: r => `${r.litres} L` },
            { key: 'rate', label: 'Rate / L', align: 'right', render: r => `₹${r.rate}` }, { key: 'total', label: 'Amount', align: 'right', render: r => <b>{money(r.total)}</b> }]}
          empty={{ title: 'No diesel purchases in this period', hint: 'Press "Diesel Purchase" when diesel is bought.' }}
          footer={<tfoot><tr className="border-t-2 bg-stone-50"><td className="td font-bold" colSpan={4}>Total</td><td className="td text-right font-bold">{round2(sum(buys, b => b.litres || 0))} L</td><td /><td className="td text-right font-bold">{money(sum(buys, b => b.total))}</td></tr></tfoot>} />
      )}
      {tab === 'report' && (
        <DataTable rows={report} rowKey={r => r.t} title="Diesel Consumption Report" exportName="diesel-report"
          cols={[{ key: 'name', label: 'Vehicle / Machine', render: r => <b>{r.name}</b>, value: r => r.name },
            ...months.map(m => ({ key: m, label: monthLabel(m), align: 'right' as const, value: (r: any) => r[m], render: (r: any) => `${r[m]} L` })),
            { key: 'total', label: 'Total Litres', align: 'right', render: r => <b>{round2(r.total)} L</b> }, { key: 'cost', label: 'Approx Cost', align: 'right', render: r => money(r.cost) }]} />
      )}
      <FormModal open={open} onClose={() => setOpen(false)} title={editing ? 'Edit Diesel Entry' : 'Give Diesel'} initial={editing ? { ...editing } : { date: today(), unitId: pg.defaultUnit, target: '', litres: 0, driverId: '', remarks: '' }}
        derive={(v, ch) => (ch === 'unitId' ? { target: '' } : ch === 'target' ? { driverId: d.vehicles.find(x => x.id === v.target)?.driverId || '' } : {})}
        fields={[
          { name: 'target', label: 'Given to (vehicle or machine)', type: 'select', required: true, span: 2, options: v => targets(v.unitId) },
          { name: 'litres', label: 'Diesel quantity', type: 'number', required: true, suffix: 'litres' },
          { name: 'info', label: '', type: 'info', info: v => <>Diesel in stock: <b>{round2(st.stock + (editing ? editing.litres : 0))} L</b>{n(v.litres) > st.stock + (editing?.litres || 0) && <span className="font-bold text-red-700"> — you are giving more than the stock! Please check.</span>}</> },
          { name: 'date', label: 'Date', type: 'date', required: true }, { name: 'unitId', label: 'Unit', type: 'select', required: true, options: pg.unitOpts },
          { name: 'driverId', label: 'Driver (optional)', type: 'select', quickAdd: qaEmployee(d, 'Transport'), options: v => d.employees.filter(e => e.unitId === v.unitId).map(e => ({ value: e.id, label: e.name })) },
          { name: 'remarks', label: 'Remarks (optional)' },
        ]}
        onSubmit={v => { const row = { ...v, driverId: v.driverId || undefined }; if (editing) db.update('diesel_entries', editing.id, row, `${v.litres} L diesel`); else db.add('diesel_entries', row, `${v.litres} L diesel`); pg.toast('Diesel entry saved'); setOpen(false) }} />
      <PurchaseFormModal pg={pg} open={buyOpen} onClose={() => setBuyOpen(false)} preset={{ category: 'Diesel', description: 'Diesel purchase' }} />
    </>
  )
}
