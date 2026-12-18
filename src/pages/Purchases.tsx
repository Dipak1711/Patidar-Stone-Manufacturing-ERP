import { useMemo, useState } from 'react'
import { listOpts } from '../lib/lists'
import { qaSupplier } from '../lib/quickAdd'
import { Plus, Receipt, Clock, CheckCircle2 } from 'lucide-react'
import { Button, PageHeader, StatCard, Tabs, RangeFilter, StatusBadge } from '../components/ui'
import { DataTable } from '../components/DataTable'
import { AttachmentButton, FormModal } from '../components/form'
import { MasterManager } from '../components/Master'
import { PaymentModal, PaymentPreset } from '../components/PaymentModal'
import { LedgerModal } from '../components/Statement'
import { db } from '../lib/store'
import { PageCtx, usePage, deleteWithConfirm } from '../lib/hooks'
import { addDays, fmtDate, inRange, makeRange, money, n, round2, sum, today } from '../lib/utils'
import { partyBalance, purchasePaid, statusOf, unitName } from '../lib/calc'
import type { PurchaseInvoice, Supplier } from '../types'
import { useSearchParams } from 'react-router-dom'

export const PURCHASE_CATS = ['Material', 'Diesel', 'Spare Parts', 'Explosives', 'Kitchen / Grocery', 'Other']

export function PurchaseFormModal({ pg, open, onClose, editing, preset }: { pg: PageCtx; open: boolean; onClose: () => void; editing?: PurchaseInvoice | null; preset?: Partial<PurchaseInvoice> }) {
  const d = pg.d
  const initial = editing ? { ...editing } : { supplierId: '', unitId: pg.defaultUnit, invoiceNo: '', date: today(), dueDate: '', category: 'Material', description: '', qty: 0, rate: 0, amount: 0, gstAmount: 0, total: 0, litres: 0, attachmentId: '', paidNow: 0, mode: 'Bank', ...preset }
  const isDiesel = (v: any) => v.category === 'Diesel'
  return (
    <FormModal open={open} onClose={onClose} title={editing ? 'Edit Purchase Bill' : preset?.category === 'Diesel' ? 'Add Diesel Purchase' : 'Add Supplier Bill'} initial={initial} wide
      derive={(v, ch) => {
        const o: any = {}
        if (ch === 'supplierId' || ch === 'date') {
          const s = d.suppliers.find(x => x.id === v.supplierId)
          o.dueDate = addDays(v.date || today(), s?.creditDays ?? 15)
          if (ch === 'supplierId' && s && s.unitId && !editing) o.unitId = s.unitId
        }
        if (ch === 'qty' || ch === 'rate') { const a = round2(n(v.qty) * n(v.rate)); if (a > 0) o.amount = a }
        if (isDiesel(v) && (ch === 'qty' || ch === 'category')) o.litres = n(v.qty)
        const amt = n(o.amount ?? v.amount)
        o.total = round2(amt + n(v.gstAmount))
        return o
      }}
      validate={v => {
        const dup = d.purchase_invoices.find(p => p.supplierId === v.supplierId && p.invoiceNo.trim().toLowerCase() === String(v.invoiceNo).trim().toLowerCase() && p.id !== editing?.id)
        if (dup) return `Bill no. ${v.invoiceNo} is already entered for this supplier (${fmtDate(dup.date)}). Please check to avoid double entry.`
        if (!editing && v.paidNow > v.total) return 'Amount paid now is more than the bill total'
        if (editing && v.total < purchasePaid(d, editing) - 0.5) return `Bill total is less than the already paid amount (${money(purchasePaid(d, editing))})`
        return null
      }}
      fields={[
        { name: 'supplierId', label: 'Supplier', type: 'select', required: true, span: 2, quickAdd: qaSupplier(d), options: v => pg.partyOpts(d.suppliers.filter(s => !s.unitId || s.unitId === v.unitId || pg.inScope(s.unitId)), false) },
        { name: 'invoiceNo', label: 'Bill / Invoice number', required: true }, { name: 'date', label: 'Bill date', type: 'date', required: true },
        { name: 'category', label: 'What type of purchase?', type: 'select', listKey: 'purchase_types', options: listOpts(d, 'purchase_types') },
        { name: 'description', label: 'What came in the bill?', required: true, placeholder: 'e.g. Crusher jaw plate, 2 nos', span: 2 },
        { name: 'qty', label: isDiesel(initial) ? 'Diesel quantity' : 'Quantity (optional)', type: 'number', allowZero: true, suffix: isDiesel(initial) ? 'litres' : '' },
        { name: 'rate', label: isDiesel(initial) ? 'Rate per litre' : 'Rate (optional)', type: 'number', allowZero: true, prefix: '₹' },
        { name: 'amount', label: 'Bill amount (before GST)', type: 'number', required: true, prefix: '₹' },
        { name: 'gstAmount', label: 'GST amount (if any)', type: 'number', allowZero: true, prefix: '₹' },
        { name: 'info', label: '', type: 'info', info: v => <>Total bill amount: <b className="text-lg">{money(n(v.total))}</b> · Due date {fmtDate(v.dueDate)}</> },
        { name: 'unitId', label: 'Unit', type: 'select', required: true, options: pg.unitOpts },
        { name: 'paidNow', label: 'Paid now (if paid)', type: 'number', allowZero: true, prefix: '₹', show: () => !editing, help: 'Leave 0 if the payment is pending.' },
        { name: 'mode', label: 'Payment mode', type: 'select', show: v => !editing && n(v.paidNow) > 0, options: ['Cash', 'Bank', 'UPI'].map(x => ({ value: x, label: x })) },
        { name: 'attachmentId', label: 'Bill photo / PDF', type: 'file' },
      ]}
      onSubmit={v => {
        const { paidNow, mode, info, ...rest } = v
        const row = { ...rest, litres: rest.category === 'Diesel' ? n(rest.qty) : undefined, enteredBy: pg.userName }
        if (rest.category === 'Diesel' && n(rest.qty) <= 0) return 'Please enter diesel litres'
        let rec: any
        if (editing) { db.update('purchase_invoices', editing.id, row, `Bill ${v.invoiceNo}`); rec = { id: editing.id } } else rec = db.add('purchase_invoices', row, `Bill ${v.invoiceNo}`)
        if (!editing && n(paidNow) > 0) db.add('payments', { date: v.date, unitId: v.unitId, direction: 'out', mode, partyType: 'supplier', partyId: v.supplierId, refType: 'purchase', refId: rec.id, amount: n(paidNow), remarks: 'Paid with bill entry', enteredBy: pg.userName } as any, `Payment ${v.invoiceNo}`)
        pg.toast('Bill saved'); onClose()
      }} />
  )
}

export default function Purchases() {
  const pg = usePage('purchases')
  const { d } = pg
  const [sp, setSp] = useSearchParams()
  const [tab, setTab] = useState<'bills' | 'suppliers'>('bills')
  const [range, setRange] = useState(makeRange('month'))
  const [open, setOpen] = useState(sp.get('new') === '1')
  const [editing, setEditing] = useState<PurchaseInvoice | null>(null)
  const [pay, setPay] = useState<PaymentPreset | null>(null)
  const [ledger, setLedger] = useState<string | null>(null)
  const [status, setStatus] = useState('')
  const sName = (id: string) => d.suppliers.find(s => s.id === id)?.name || '?'
  const all = d.purchase_invoices.filter(p => pg.inScope(p.unitId))
  const rows = useMemo(() => all.filter(p => inRange(p.date, range)).map(p => { const paid = purchasePaid(d, p); return { ...p, paid, pending: round2(p.total - paid), status: statusOf(paid, p.total) } }).filter(p => !status || p.status === status).sort((a, b) => b.date.localeCompare(a.date)), [all, range, status, d])
  const openNew = () => { setEditing(null); setOpen(true) }
  const close = () => { setOpen(false); if (sp.get('new')) setSp({}) }
  return (
    <>
      <PageHeader title="Purchases & Suppliers" subtitle="Enter supplier bills, upload the bill photo, track payment status." actions={pg.canAdd && <Button size="lg" onClick={openNew}><Plus size={18} />Add Supplier Bill</Button>} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Bills Total" value={money(sum(rows, r => r.total))} icon={<Receipt size={20} />} />
        <StatCard label="Paid" value={money(sum(rows, r => r.paid))} icon={<CheckCircle2 size={20} />} tone="green" />
        <StatCard label="Pending to Pay" value={money(sum(rows, r => r.pending))} icon={<Clock size={20} />} tone="red" />
        <StatCard label="Number of Bills" value={rows.length} icon={<Receipt size={20} />} tone="stone" />
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'bills', label: 'Supplier Bills' }, { key: 'suppliers', label: 'Suppliers' }]} />
      {tab === 'bills' && (<>
        <RangeFilter value={range} onChange={setRange} />
        <DataTable rows={rows} rowKey={r => r.id} title="Purchase Bills" exportName="purchase-bills"
          filters={<select className="inp !w-auto" value={status} onChange={e => setStatus(e.target.value)}><option value="">All status</option><option>Pending</option><option>Partly Paid</option><option>Paid</option></select>}
          cols={[
            { key: 'date', label: 'Date', render: r => fmtDate(r.date), value: r => r.date }, { key: 'inv', label: 'Bill No.', value: r => r.invoiceNo, render: r => <b>{r.invoiceNo}</b> },
            { key: 'sup', label: 'Supplier', value: r => sName(r.supplierId) }, { key: 'desc', label: 'Description', render: r => <span className="block max-w-xs truncate">{r.description}</span> },
            { key: 'cat', label: 'Type', value: r => r.category }, { key: 'unit', label: 'Unit', value: r => unitName(d, r.unitId) },
            { key: 'total', label: 'Total', align: 'right', render: r => money(r.total) }, { key: 'paid', label: 'Paid', align: 'right', render: r => money(r.paid) },
            { key: 'pending', label: 'Pending', align: 'right', render: r => <b className={r.pending > 0 ? 'text-red-600' : ''}>{money(r.pending)}</b> },
            { key: 'due', label: 'Due Date', value: r => r.dueDate, render: r => fmtDate(r.dueDate) },
            { key: 'status', label: 'Status', render: r => <StatusBadge s={r.status} /> }, { key: 'att', label: 'Bill', noExport: true, render: r => <AttachmentButton id={r.attachmentId} /> },
          ]}
          extraActions={r => pg.can('payments', 'add') && r.pending > 0 ? <Button size="sm" variant="success" onClick={() => setPay({ direction: 'out', partyType: 'supplier', partyId: r.supplierId, unitId: r.unitId, refType: 'purchase', refId: r.id, pending: r.pending, refLabel: `Bill ${r.invoiceNo}` })}>Pay</Button> : null}
          onEdit={pg.canEdit ? r => { setEditing(all.find(x => x.id === r.id)!); setOpen(true) } : undefined}
          onDelete={pg.canDelete ? async r => deleteWithConfirm(pg, 'purchase_invoices', r.id, `Bill ${r.invoiceNo}`, null, () => { db.removeWhere('payments', p => p.refType === 'purchase' && p.refId === r.id); db.removeWhere('expense_entries', e => e.purchaseId === r.id) }) : undefined}
          empty={{ title: 'No supplier bills in this period', hint: 'Press "Add Supplier Bill" when material or goods arrive.', action: pg.canAdd ? <Button onClick={openNew}><Plus size={16} />Add Supplier Bill</Button> : undefined }} />
      </>)}
      {tab === 'suppliers' && (
        <MasterManager pg={pg} cfg={{
          collection: 'suppliers', singular: 'Supplier', nameOf: (r: Supplier) => r.name, uses: [['purchase_invoices', 'supplierId', 'supplier bills']],
          defaults: p => ({ unitId: p.defaultUnit, name: '', phone: '', address: '', gstin: '', kind: 'Material', creditDays: 15, openingBalance: 0 }),
          fields: p => [
            { name: 'name', label: 'Supplier name', required: true, span: 2 }, { name: 'phone', label: 'Mobile', type: 'tel' },
            { name: 'kind', label: 'Supplies', type: 'select', listKey: 'supplier_kinds', options: listOpts(p.d, 'supplier_kinds') },
            { name: 'address', label: 'Address', span: 2 }, { name: 'gstin', label: 'GST number (optional)' },
            { name: 'unitId', label: 'Unit', type: 'select', options: [{ value: '', label: 'All units (shared)' }, ...p.unitOpts] },
            { name: 'creditDays', label: 'Credit days', type: 'number', allowZero: true, suffix: 'days' },
            { name: 'openingBalance', label: 'Old pending amount (we owe)', type: 'number', allowZero: true, prefix: '₹', help: 'Only if payment was pending before starting this software.' },
          ],
          cols: p => [
            { key: 'name', label: 'Supplier', render: r => <b>{r.name}</b> }, { key: 'phone', label: 'Mobile' }, { key: 'kind', label: 'Supplies' },
            { key: 'unit', label: 'Unit', value: r => unitName(d, r.unitId) },
            { key: 'bal', label: 'We Owe', align: 'right', value: r => partyBalance(d, 'supplier', r.id), render: r => { const b = partyBalance(d, 'supplier', r.id); return <b className={b > 0 ? 'text-red-600' : 'text-emerald-600'}>{money(b)}</b> } },
          ],
          rowActions: (p, r) => <Button size="sm" variant="ghost" onClick={() => setLedger(r.id)}>Ledger</Button>,
        }} />
      )}
      <PurchaseFormModal pg={pg} open={open} onClose={close} editing={editing} />
      <PaymentModal pg={pg} preset={pay} onClose={() => setPay(null)} />
      <LedgerModal open={!!ledger} onClose={() => setLedger(null)} type="supplier" id={ledger || ''} />
    </>
  )
}
