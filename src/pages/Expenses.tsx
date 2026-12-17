import { useMemo, useState } from 'react'
import { Plus, Wallet, CalendarDays, Layers } from 'lucide-react'
import { Button, PageHeader, StatCard, Tabs, RangeFilter, Badge } from '../components/ui'
import { DataTable } from '../components/DataTable'
import { AttachmentButton, FormModal } from '../components/form'
import { db } from '../lib/store'
import { PageCtx, usePage, deleteWithConfirm } from '../lib/hooks'
import { EXPENSE_CATS } from '../lib/seed'
import { fmtDate, groupSum, inRange, makeRange, money, sum, today, cx } from '../lib/utils'
import { pendingPurchases, purchasePaid, unitName, vehicleName } from '../lib/calc'
import type { Expense } from '../types'

const VEHICLE_CATS = ['Driver Food Expenses', 'Vehicle Maintenance', 'Spare Parts', 'Diesel Expenses', 'Vehicle Insurance & Other', 'Transportation Expenses']

export function ExpenseFormModal({ pg, open, onClose, editing, preset }: { pg: PageCtx; open: boolean; onClose: () => void; editing?: Expense | null; preset?: Partial<Expense> }) {
  const d = pg.d
  const pendingFor = (unitId: string) => pendingPurchases(d, id => id === unitId)
  const initial = editing ? { ...editing } : { category: '', amount: 0, description: '', paidTo: '', date: today(), unitId: pg.defaultUnit, mode: 'Cash', enteredBy: pg.userName, vehicleId: '', purchaseId: '', attachmentId: '', ...preset }
  return (
    <FormModal open={open} onClose={onClose} title={editing ? 'Edit Expense' : 'Add Daily Expense'} initial={initial}
      derive={(v, ch) => {
        const out: any = {}
        if (ch === 'category' && v.category !== 'Supplier Payments') out.purchaseId = ''
        if (ch === 'purchaseId' && v.purchaseId) {
          const inv = d.purchase_invoices.find(i => i.id === v.purchaseId)!
          const sup = d.suppliers.find(s => s.id === inv.supplierId)
          out.amount = Math.max(0, inv.total - purchasePaid(d, inv) + (editing?.purchaseId === inv.id ? editing.amount : 0)); out.paidTo = sup?.name || ''; out.description = out.description || `Bill ${inv.invoiceNo} - ${inv.description}`
        }
        if (ch === 'unitId') { out.vehicleId = ''; out.purchaseId = '' }
        return out
      }}
      fields={[
        { name: 'category', label: 'What is the expense for?', type: 'select', required: true, options: EXPENSE_CATS.map(c => ({ value: c, label: c })), span: 2 },
        { name: 'purchaseId', label: 'Which supplier bill is being paid?', type: 'select', show: v => v.category === 'Supplier Payments', span: 2,
          help: 'Selecting the bill will reduce its pending amount automatically.',
          options: v => pendingFor(v.unitId).map(p => ({ value: p.id, label: `${p.party} · Bill ${p.invoiceNo}`, sub: `Pending ${money(p.pending)}` })).concat(editing?.purchaseId ? [{ value: editing.purchaseId, label: 'Current bill', sub: '' }] : []) },
        { name: 'amount', label: 'Amount', type: 'number', required: true, prefix: '₹' },
        { name: 'paidTo', label: 'Paid to / Vendor', placeholder: 'Name of person or shop' },
        { name: 'description', label: 'Description', required: true, placeholder: 'e.g. Vegetables for kitchen', span: 2 },
        { name: 'vehicleId', label: 'Vehicle (if this is for a vehicle)', type: 'select', show: v => VEHICLE_CATS.includes(v.category), options: v => d.vehicles.filter(x => x.unitId === v.unitId).map(x => ({ value: x.id, label: x.regNo })) },
        { name: 'date', label: 'Date', type: 'date', required: true },
        { name: 'unitId', label: 'Unit', type: 'select', required: true, options: pg.unitOpts },
        { name: 'mode', label: 'Paid by', type: 'select', required: true, options: ['Cash', 'Bank', 'UPI'].map(x => ({ value: x, label: x })) },
        { name: 'enteredBy', label: 'Entered by', readOnly: true },
        { name: 'attachmentId', label: 'Bill photo / PDF (optional)', type: 'file' },
      ]}
      onSubmit={v => {
        const row = { ...v, purchaseId: v.category === 'Supplier Payments' ? v.purchaseId || undefined : undefined, vehicleId: v.vehicleId || undefined }
        if (editing) db.update('expense_entries', editing.id, row, `${v.category} ${v.amount}`); else db.add('expense_entries', row, `${v.category} ${v.amount}`)
        pg.toast('Expense saved'); onClose()
      }} />
  )
}

export default function Expenses() {
  const pg = usePage('expenses')
  const { d } = pg
  const [tab, setTab] = useState<'list' | 'daily' | 'cat'>('list')
  const [range, setRange] = useState(makeRange('month'))
  const [cat, setCat] = useState('')
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Expense | null>(null)
  const all = d.expense_entries.filter(e => pg.inScope(e.unitId))
  const rows = useMemo(() => all.filter(e => inRange(e.date, range) && (!cat || e.category === cat)).sort((a, b) => b.date.localeCompare(a.date)), [all, range, cat])
  const todayTotal = sum(all.filter(e => e.date === today()), e => e.amount)
  const total = sum(rows, e => e.amount)
  const byCat = [...groupSum(rows, r => r.category, r => r.amount)].sort((a, b) => b[1] - a[1])
  const byDate = [...groupSum(rows, r => r.date, r => r.amount)].sort((a, b) => b[0].localeCompare(a[0]))
  const countByDate = (dt: string) => rows.filter(r => r.date === dt).length
  const openNew = () => { setEditing(null); setOpen(true) }
  return (
    <>
      <PageHeader title="Daily Expenses" subtitle="Add every day's spending here. The owner sees it instantly." actions={pg.canAdd && <Button size="lg" onClick={openNew}><Plus size={18} />Add Expense</Button>} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard label="Today's Expenses" value={money(todayTotal)} icon={<Wallet size={20} />} tone="red" />
        <StatCard label="Selected Period" value={money(total)} sub={`${rows.length} entries`} icon={<CalendarDays size={20} />} tone="amber" />
        <StatCard label="Biggest Category" value={byCat[0]?.[0] || '—'} sub={byCat[0] ? money(byCat[0][1]) : ''} icon={<Layers size={20} />} tone="blue" />
      </div>
      <div className="mb-3"><RangeFilter value={range} onChange={setRange} /></div>
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'list', label: 'All Entries', count: rows.length }, { key: 'daily', label: 'Daily Summary' }, { key: 'cat', label: 'By Category' }]} />
      {tab === 'list' && (
        <DataTable rows={rows} rowKey={r => r.id} exportName="daily-expenses" title="Daily Expenses"
          filters={<select className="inp !w-auto" value={cat} onChange={e => setCat(e.target.value)}><option value="">All categories</option>{EXPENSE_CATS.map(c => <option key={c}>{c}</option>)}</select>}
          cols={[
            { key: 'date', label: 'Date', render: r => fmtDate(r.date), value: r => r.date },
            { key: 'category', label: 'Category', render: r => <Badge tone="amber">{r.category}</Badge> },
            { key: 'description', label: 'Description', render: r => <span className="block max-w-xs truncate">{r.description}</span> },
            { key: 'paidTo', label: 'Paid To' },
            { key: 'amount', label: 'Amount', align: 'right', render: r => <b>{money(r.amount)}</b> },
            { key: 'mode', label: 'Mode' },
            { key: 'unit', label: 'Unit', value: r => unitName(d, r.unitId) },
            { key: 'vehicle', label: 'Vehicle', value: r => (r.vehicleId ? vehicleName(d, r.vehicleId) : '') },
            { key: 'enteredBy', label: 'Entered By' },
            { key: 'att', label: 'Bill', noExport: true, render: r => <AttachmentButton id={r.attachmentId} /> },
          ]}
          onEdit={pg.canEdit ? r => { setEditing(r); setOpen(true) } : undefined}
          onDelete={pg.canDelete ? r => deleteWithConfirm(pg, 'expense_entries', r.id, `${r.category} ${money(r.amount)}`) : undefined}
          empty={{ title: 'No expenses in this period', hint: 'Press "Add Expense" to enter today\'s spending.', action: pg.canAdd ? <Button onClick={openNew}><Plus size={16} />Add Expense</Button> : undefined }}
          footer={<tfoot><tr className="border-t-2 bg-stone-50"><td className="td font-bold" colSpan={4}>Total</td><td className="td text-right font-bold">{money(total)}</td><td colSpan={6} /></tr></tfoot>} />
      )}
      {tab === 'daily' && (
        <DataTable rows={byDate} rowKey={r => r[0]} exportName="daily-expense-summary" title="Daily Expense Summary" defaultSort={{ key: 'date', dir: 'desc' }}
          cols={[{ key: 'date', label: 'Date', render: r => fmtDate(r[0]), value: r => r[0] }, { key: 'n', label: 'Entries', align: 'right', value: r => countByDate(r[0]) }, { key: 'amt', label: 'Total Spent', align: 'right', value: r => r[1], render: r => <b>{money(r[1])}</b> }]} />
      )}
      {tab === 'cat' && (
        <div className="card divide-y divide-stone-100">
          {byCat.length === 0 && <p className="p-6 text-center text-stone-500">No expenses in this period.</p>}
          {byCat.map(([c, v]) => (
            <div key={c} className="px-4 py-3">
              <div className="mb-1 flex justify-between text-sm"><span className="font-medium">{c}</span><b>{money(v)}</b></div>
              <div className="h-2 rounded-full bg-stone-100"><div className={cx('h-2 rounded-full bg-brand-500')} style={{ width: `${(v / (byCat[0][1] || 1)) * 100}%` }} /></div>
            </div>
          ))}
        </div>
      )}
      <ExpenseFormModal pg={pg} open={open} onClose={() => setOpen(false)} editing={editing} />
    </>
  )
}
