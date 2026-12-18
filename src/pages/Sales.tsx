import { useMemo, useState } from 'react'
import { listOpts } from '../lib/lists'
import { qaCustomer } from '../lib/quickAdd'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, FileText, IndianRupee, Plus, Printer, Clock, CheckCircle2 } from 'lucide-react'
import { Button, PageHeader, StatCard, Tabs, RangeFilter, StatusBadge } from '../components/ui'
import { DataTable } from '../components/DataTable'
import { AttachmentButton, FormModal } from '../components/form'
import { MasterManager } from '../components/Master'
import { PaymentModal, PaymentPreset } from '../components/PaymentModal'
import { LedgerModal } from '../components/Statement'
import { db, useAll } from '../lib/store'
import { PageCtx, usePage, deleteWithConfirm } from '../lib/hooks'
import { addDays, amountInWords, fmt, fmtDate, inRange, makeRange, money, n, round2, sum, today, tonsFmt } from '../lib/utils'
import { nextInvoiceNo, partyBalance, salePaid, saleTotals, statusOf, unitName } from '../lib/calc'
import type { Customer, SalesInvoice } from '../types'

const CUSTOMER_TYPES = ['Private Company', 'Government Contractor', 'Local Contractor', 'Individual']

export function SalesFormModal({ pg, open, onClose, editing, quick }: { pg: PageCtx; open: boolean; onClose: () => void; editing?: SalesInvoice | null; quick?: boolean }) {
  const d = pg.d
  const mk = () => {
    const unitId = pg.defaultUnit
    return { customerId: '', unitId, date: today(), invoiceNo: nextInvoiceNo(d, unitId, today()), _auto: true, dueDate: addDays(today(), 15), billType: 'tax', mode: quick ? 'quick' : 'detailed',
      description: 'Aggregate material as per bill', quickAmount: 0, lines: [{ productId: '', qty: '', rate: '', amount: 0 }], discount: 0, royalty: 0, gstPercent: 5, subtotal: 0, gstAmount: 0, total: 0, vehicleNo: '', remarks: '', attachmentId: '', paidNow: 0, payMode: 'Bank' }
  }
  const initial = editing
    ? { ...editing, mode: editing.quick ? 'quick' : 'detailed', description: editing.lines[0]?.description || '', quickAmount: editing.quick ? editing.subtotal : 0, lines: editing.quick ? [{ productId: '', qty: '', rate: '', amount: 0 }] : editing.lines, paidNow: 0, payMode: 'Bank', _auto: false }
    : mk()
  return (
    <FormModal open={open} onClose={onClose} wide title={editing ? 'Edit Sales Bill' : quick ? 'Quick Bill Entry' : 'Create Sales Bill'} initial={initial}
      derive={(v, ch) => {
        const o: any = {}
        if (ch === 'customerId' || ch === 'date') { const c = d.customers.find(x => x.id === v.customerId); o.dueDate = addDays(v.date || today(), c?.creditDays ?? 15); if (ch === 'customerId' && c?.unitId && !editing) { o.unitId = c.unitId } }
        const unitId = o.unitId ?? v.unitId
        if (v._auto && !editing && (ch === 'unitId' || ch === 'date' || ch === 'customerId' || ch === '')) o.invoiceNo = nextInvoiceNo(d, unitId, v.date)
        if (ch === 'invoiceNo') o._auto = false
        if (ch === 'billType' && v.billType === 'cash') o.gstPercent = 0
        if (ch === 'billType' && v.billType === 'tax' && !n(v.gstPercent)) o.gstPercent = 5
        const lines = v.mode === 'quick' ? [{ amount: n(v.quickAmount) }] : (v.lines || [])
        const t = saleTotals(lines.map((l: any) => ({ amount: n(l.amount) })), n(v.discount), n(v.royalty), n(o.gstPercent ?? v.gstPercent), (o.billType ?? v.billType) as any)
        return { ...o, ...t }
      }}
      validate={v => {
        if (d.sales_invoices.some(i => i.id !== editing?.id && i.unitId === v.unitId && i.invoiceNo.trim().toLowerCase() === String(v.invoiceNo).trim().toLowerCase())) return `Bill number ${v.invoiceNo} already exists in this unit`
        if (v.mode === 'detailed') { for (const l of v.lines) if (!l.productId || n(l.qty) <= 0 || n(l.rate) <= 0) return 'Each product line needs a product, quantity and rate' }
        if (v.total <= 0) return 'Bill total must be more than zero'
        if (editing && v.total < salePaid(d, editing) - 0.5) return `Total is less than the amount already received (${money(salePaid(d, editing))})`
        if (!editing && n(v.paidNow) > v.total) return 'Amount received now is more than the bill total'
        return null
      }}
      fields={[
        { name: 'customerId', label: 'Customer', type: 'select', required: true, span: 2, quickAdd: qaCustomer(d), options: v => pg.partyOpts(d.customers.filter(c => !c.unitId || c.unitId === v.unitId || pg.inScope(c.unitId)), false) },
        { name: 'mode', label: 'How do you want to enter?', type: 'select', span: 2, options: [{ value: 'quick', label: 'Quick — only bill number and amount' }, { value: 'detailed', label: 'Detailed — select products, quantity and rate' }] },
        { name: 'invoiceNo', label: 'Bill number', required: true, help: 'Auto number. You can type your own bill number.' }, { name: 'date', label: 'Bill date', type: 'date', required: true },
        { name: 'description', label: 'Bill description', show: v => v.mode === 'quick', span: 2 },
        { name: 'quickAmount', label: 'Bill amount (before GST)', type: 'number', required: true, prefix: '₹', show: v => v.mode === 'quick' },
        { name: 'lines', label: 'Products', type: 'lines', show: v => v.mode === 'detailed', addLabel: 'Add another product', newLine: () => ({ productId: '', qty: '', rate: '', amount: 0 }),
          lineFields: [{ name: 'productId', label: 'Product', type: 'select', options: d.product_master.map(p => ({ value: p.id, label: p.name })) }, { name: 'qty', label: 'Tons', type: 'number' }, { name: 'rate', label: 'Rate / ton', type: 'number', prefix: '₹' }, { name: 'amount', label: 'Amount', type: 'number', readOnly: true }],
          lineDerive: (l, ch) => { const o: any = {}; if (ch === 'productId') { const p = d.product_master.find(x => x.id === l.productId); if (p) o.rate = p.rate }; o.amount = round2(n(o.rate ?? l.rate) * n(l.qty)); return o } },
        { name: 'billType', label: 'Bill type', type: 'select', options: [{ value: 'tax', label: 'Tax Invoice (with GST)' }, { value: 'cash', label: 'Cash Memo (no GST)' }] },
        { name: 'gstPercent', label: 'GST %', type: 'select', show: v => v.billType === 'tax', options: [0, 5, 12, 18].map(x => ({ value: String(x), label: `${x}%` })) },
        { name: 'discount', label: 'Discount', type: 'number', allowZero: true, prefix: '₹' }, { name: 'royalty', label: 'Royalty / other charges', type: 'number', allowZero: true, prefix: '₹', show: v => v.mode === 'detailed' },
        { name: 'info', label: '', type: 'info', info: v => <div>Amount {money(n(v.subtotal))}{n(v.discount) > 0 && <> − Discount {money(n(v.discount))}</>}{n(v.royalty) > 0 && <> + Royalty {money(n(v.royalty))}</>}{n(v.gstAmount) > 0 && <> + GST {money(n(v.gstAmount))}</>}<br />Bill total: <b className="text-lg">{money(n(v.total))}</b> · Due on {fmtDate(v.dueDate)}</div> },
        { name: 'unitId', label: 'Unit', type: 'select', required: true, options: pg.unitOpts }, { name: 'vehicleNo', label: 'Vehicle number (optional)' },
        { name: 'paidNow', label: 'Received now (if any)', type: 'number', allowZero: true, prefix: '₹', show: () => !editing, help: 'Leave 0 if the customer has not paid yet.' },
        { name: 'payMode', label: 'Received by', type: 'select', show: v => !editing && n(v.paidNow) > 0, options: ['Cash', 'Bank', 'UPI'].map(x => ({ value: x, label: x })) },
        { name: 'attachmentId', label: 'Attach bill copy (optional)', type: 'file' },
      ]}
      onSubmit={v => {
        const q = v.mode === 'quick'
        const lines = q ? [{ description: v.description, qty: 1, rate: n(v.quickAmount), amount: n(v.quickAmount) }] : v.lines
        const row: any = { unitId: v.unitId, customerId: v.customerId, invoiceNo: String(v.invoiceNo).trim(), date: v.date, dueDate: v.dueDate, billType: v.billType, quick: q, lines, subtotal: v.subtotal, discount: n(v.discount), royalty: q ? 0 : n(v.royalty), gstPercent: v.billType === 'tax' ? n(v.gstPercent) : 0, gstAmount: v.gstAmount, total: v.total, vehicleNo: v.vehicleNo, remarks: v.remarks, attachmentId: v.attachmentId || undefined }
        let rec: any
        if (editing) { db.update('sales_invoices', editing.id, row, `Sale ${row.invoiceNo}`); rec = editing } else rec = db.add('sales_invoices', row, `Sale ${row.invoiceNo}`)
        if (!editing && n(v.paidNow) > 0) db.add('payments', { date: v.date, unitId: v.unitId, direction: 'in', mode: v.payMode, partyType: 'customer', partyId: v.customerId, refType: 'sale', refId: rec.id, amount: n(v.paidNow), remarks: 'Received with bill', enteredBy: pg.userName } as any, `Receipt ${row.invoiceNo}`)
        pg.toast('Bill saved'); onClose()
      }} />
  )
}

export default function Sales() {
  const pg = usePage('sales')
  const { d } = pg
  const nav = useNavigate()
  const [sp, setSp] = useSearchParams()
  const [tab, setTab] = useState<'bills' | 'customers'>('bills')
  const [range, setRange] = useState(makeRange('month'))
  const [open, setOpen] = useState(!!sp.get('new'))
  const [quick, setQuick] = useState(sp.get('new') === 'quick')
  const [editing, setEditing] = useState<SalesInvoice | null>(null)
  const [pay, setPay] = useState<PaymentPreset | null>(null)
  const [ledger, setLedger] = useState<string | null>(null)
  const [status, setStatus] = useState('')
  const cName = (id: string) => d.customers.find(c => c.id === id)?.name || '?'
  const all = d.sales_invoices.filter(i => pg.inScope(i.unitId))
  const rows = useMemo(() => all.filter(i => inRange(i.date, range)).map(i => { const paid = salePaid(d, i); return { ...i, paid, pending: round2(i.total - paid), status: statusOf(paid, i.total) } }).filter(i => !status || i.status === status).sort((a, b) => b.date.localeCompare(a.date) || b.invoiceNo.localeCompare(a.invoiceNo)), [all, range, status, d])
  const todaySales = sum(all.filter(i => i.date === today()), i => i.total)
  const openNew = (q: boolean) => { setEditing(null); setQuick(q); setOpen(true) }
  const close = () => { setOpen(false); if (sp.get('new')) setSp({}) }
  return (
    <>
      <PageHeader title="Sales & Customers" subtitle="Create bills, print them, and track what each customer owes." actions={pg.canAdd && <>
        <Button size="lg" variant="secondary" onClick={() => openNew(true)}><Plus size={18} />Quick Bill (No. + Amount)</Button>
        <Button size="lg" onClick={() => openNew(false)}><Plus size={18} />Create Sales Bill</Button></>} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Today's Sales" value={money(todaySales)} icon={<IndianRupee size={20} />} />
        <StatCard label="Sales (period)" value={money(sum(rows, r => r.total))} sub={`${rows.length} bills`} icon={<FileText size={20} />} tone="blue" />
        <StatCard label="Received" value={money(sum(rows, r => r.paid))} icon={<CheckCircle2 size={20} />} tone="green" />
        <StatCard label="Pending from Customers" value={money(sum(rows, r => r.pending))} icon={<Clock size={20} />} tone="red" />
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'bills', label: 'Sales Bills' }, { key: 'customers', label: 'Customers' }]} />
      {tab === 'bills' && (<>
        <RangeFilter value={range} onChange={setRange} />
        <DataTable rows={rows} rowKey={r => r.id} title="Sales Bills" exportName="sales-bills"
          filters={<select className="inp !w-auto" value={status} onChange={e => setStatus(e.target.value)}><option value="">All status</option><option>Pending</option><option>Partly Paid</option><option>Paid</option></select>}
          cols={[
            { key: 'inv', label: 'Bill No.', value: r => r.invoiceNo, render: r => <Link to={`/sales/${r.id}/print`} className="font-bold text-brand-700 hover:underline">{r.invoiceNo}</Link> },
            { key: 'date', label: 'Date', render: r => fmtDate(r.date), value: r => r.date }, { key: 'cust', label: 'Customer', value: r => cName(r.customerId) },
            { key: 'unit', label: 'Unit', value: r => unitName(d, r.unitId) }, { key: 'type', label: 'Type', value: r => (r.billType === 'tax' ? 'Tax Invoice' : 'Cash Memo') },
            { key: 'total', label: 'Total', align: 'right', render: r => <b>{money(r.total)}</b> }, { key: 'paid', label: 'Received', align: 'right', render: r => money(r.paid) },
            { key: 'pending', label: 'Pending', align: 'right', render: r => <b className={r.pending > 0 ? 'text-red-600' : ''}>{money(r.pending)}</b> },
            { key: 'due', label: 'Due Date', value: r => r.dueDate, render: r => fmtDate(r.dueDate) }, { key: 'status', label: 'Status', render: r => <StatusBadge s={r.status} /> },
            { key: 'att', label: 'Copy', noExport: true, render: r => <AttachmentButton id={r.attachmentId} /> },
          ]}
          extraActions={r => <>
            <button onClick={() => nav(`/sales/${r.id}/print`)} className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 hover:text-brand-700" title="Print bill"><Printer size={16} /></button>
            {pg.can('payments', 'add') && r.pending > 0 && <Button size="sm" variant="success" onClick={() => setPay({ direction: 'in', partyType: 'customer', partyId: r.customerId, unitId: r.unitId, refType: 'sale', refId: r.id, pending: r.pending, refLabel: `Bill ${r.invoiceNo}` })}>Receive</Button>}</>}
          onEdit={pg.canEdit ? r => { setEditing(all.find(x => x.id === r.id)!); setQuick(r.quick); setOpen(true) } : undefined}
          onDelete={pg.canDelete ? r => deleteWithConfirm(pg, 'sales_invoices', r.id, `Bill ${r.invoiceNo}`, null, () => db.removeWhere('payments', p => p.refType === 'sale' && p.refId === r.id)) : undefined}
          empty={{ title: 'No sales bills in this period', hint: 'Press "Create Sales Bill" to make the first bill.', action: pg.canAdd ? <Button onClick={() => openNew(false)}><Plus size={16} />Create Sales Bill</Button> : undefined }}
          footer={<tfoot><tr className="border-t-2 bg-stone-50"><td className="td font-bold" colSpan={5}>Total</td><td className="td text-right font-bold">{money(sum(rows, r => r.total))}</td><td className="td text-right font-bold">{money(sum(rows, r => r.paid))}</td><td className="td text-right font-bold">{money(sum(rows, r => r.pending))}</td><td colSpan={3} /></tr></tfoot>} />
      </>)}
      {tab === 'customers' && (
        <MasterManager pg={pg} cfg={{
          collection: 'customers', singular: 'Customer', nameOf: (r: Customer) => r.name, uses: [['sales_invoices', 'customerId', 'sales bills'], ['transport_entries', 'customerId', 'carting trips']],
          defaults: p => ({ unitId: p.defaultUnit, name: '', phone: '', address: '', gstin: '', kind: 'Private Company', creditDays: 15, openingBalance: 0 }),
          fields: p => [
            { name: 'name', label: 'Customer name', required: true, span: 2 }, { name: 'phone', label: 'Mobile', type: 'tel' },
            { name: 'kind', label: 'Customer type', type: 'select', listKey: 'customer_types', options: listOpts(p.d, 'customer_types') },
            { name: 'address', label: 'Address', span: 2 }, { name: 'gstin', label: 'GST number (optional)' },
            { name: 'unitId', label: 'Unit', type: 'select', options: [{ value: '', label: 'All units (shared)' }, ...p.unitOpts] },
            { name: 'creditDays', label: 'Credit days', type: 'number', allowZero: true, suffix: 'days', help: 'Due date of bills is set automatically.' },
            { name: 'openingBalance', label: 'Old pending amount (customer owes)', type: 'number', allowZero: true, prefix: '₹', help: 'Only if the customer owed money before starting this software.' },
          ],
          cols: () => [{ key: 'name', label: 'Customer', render: r => <b>{r.name}</b> }, { key: 'phone', label: 'Mobile' }, { key: 'kind', label: 'Type' }, { key: 'unit', label: 'Unit', value: r => unitName(d, r.unitId) },
            { key: 'bal', label: 'Customer Owes', align: 'right', value: r => partyBalance(d, 'customer', r.id), render: r => { const b = partyBalance(d, 'customer', r.id); return <b className={b > 0 ? 'text-red-600' : 'text-emerald-600'}>{money(b)}</b> } }],
          rowActions: (p, r) => <Button size="sm" variant="ghost" onClick={() => setLedger(r.id)}>Ledger</Button>,
        }} />
      )}
      <SalesFormModal pg={pg} open={open} onClose={close} editing={editing} quick={quick} />
      <PaymentModal pg={pg} preset={pay} onClose={() => setPay(null)} />
      <LedgerModal open={!!ledger} onClose={() => setLedger(null)} type="customer" id={ledger || ''} />
    </>
  )
}

export function InvoicePrint() {
  const { id } = useParams()
  const d = useAll()
  const nav = useNavigate()
  const inv = d.sales_invoices.find(i => i.id === id)
  if (!inv) return <p className="p-6">Bill not found.</p>
  const s = d.company_settings[0], unit = d.manufacturing_units.find(u => u.id === inv.unitId), cust = d.customers.find(c => c.id === inv.customerId)
  const paid = salePaid(d, inv), pending = round2(inv.total - paid)
  return (
    <div>
      <div className="mb-3 flex gap-2 no-print"><Button variant="secondary" onClick={() => nav(-1)}><ArrowLeft size={16} />Back</Button><Button onClick={() => window.print()}><Printer size={16} />Print / Save as PDF</Button></div>
      <div className="print-area mx-auto max-w-3xl rounded-xl border border-stone-300 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-start justify-between border-b-2 border-stone-800 pb-4">
          <div><h1 className="text-2xl font-extrabold text-stone-900">{s?.companyName}</h1><p className="text-sm font-semibold text-stone-600">{unit?.name}</p><p className="text-sm text-stone-600">{unit?.address || s?.address}</p>{(unit?.phone || s?.phone) && <p className="text-sm text-stone-600">Mobile: {unit?.phone || s?.phone}</p>}{(unit?.gstin || s?.gstin) && <p className="text-sm text-stone-600">GSTIN: {unit?.gstin || s?.gstin}</p>}</div>
          <div className="text-right"><p className="text-xl font-bold uppercase text-brand-700">{inv.billType === 'tax' ? 'Tax Invoice' : 'Cash Memo'}</p><p className="mt-1 text-sm">Bill No: <b>{inv.invoiceNo}</b></p><p className="text-sm">Date: <b>{fmtDate(inv.date)}</b></p><p className="text-sm">Due: {fmtDate(inv.dueDate)}</p></div>
        </div>
        <div className="grid gap-4 py-4 sm:grid-cols-2"><div><p className="text-xs font-semibold uppercase text-stone-500">Bill to</p><p className="font-bold">{cust?.name}</p><p className="text-sm text-stone-600">{cust?.address}</p>{cust?.phone && <p className="text-sm text-stone-600">Mobile: {cust.phone}</p>}{cust?.gstin && <p className="text-sm text-stone-600">GSTIN: {cust.gstin}</p>}</div>
          <div className="sm:text-right">{inv.vehicleNo && <p className="text-sm">Vehicle No: <b>{inv.vehicleNo}</b></p>}</div></div>
        <table className="w-full text-sm"><thead><tr className="border-y border-stone-300 bg-stone-50 text-left"><th className="px-2 py-2">#</th><th className="px-2 py-2">Description</th><th className="px-2 py-2 text-right">Qty (T)</th><th className="px-2 py-2 text-right">Rate</th><th className="px-2 py-2 text-right">Amount</th></tr></thead>
          <tbody>{inv.lines.map((l, i) => (<tr key={i} className="border-b border-stone-100"><td className="px-2 py-2">{i + 1}</td><td className="px-2 py-2">{l.productId ? d.product_master.find(p => p.id === l.productId)?.name : l.description}</td><td className="px-2 py-2 text-right">{inv.quick ? '' : l.qty}</td><td className="px-2 py-2 text-right">{inv.quick ? '' : fmt(l.rate)}</td><td className="px-2 py-2 text-right">{fmt(l.amount)}</td></tr>))}</tbody></table>
        <div className="mt-3 ml-auto w-full max-w-xs space-y-1 text-sm">
          <div className="flex justify-between"><span>Sub total</span><span>{money(inv.subtotal)}</span></div>
          {inv.discount > 0 && <div className="flex justify-between"><span>Discount</span><span>- {money(inv.discount)}</span></div>}
          {inv.royalty > 0 && <div className="flex justify-between"><span>Royalty / other charges</span><span>{money(inv.royalty)}</span></div>}
          {inv.gstAmount > 0 && <><div className="flex justify-between"><span>CGST @ {inv.gstPercent / 2}%</span><span>{money(inv.gstAmount / 2)}</span></div><div className="flex justify-between"><span>SGST @ {inv.gstPercent / 2}%</span><span>{money(inv.gstAmount / 2)}</span></div></>}
          <div className="flex justify-between border-t-2 border-stone-800 pt-1 text-lg font-bold"><span>Total</span><span>{money(inv.total)}</span></div>
          <div className="flex justify-between text-emerald-700"><span>Received</span><span>{money(paid)}</span></div>
          <div className="flex justify-between font-bold text-red-600"><span>Balance</span><span>{money(pending)}</span></div>
        </div>
        <p className="mt-4 text-sm"><b>Amount in words:</b> {amountInWords(inv.total)}</p>
        <div className="mt-6 grid gap-4 border-t border-stone-200 pt-3 text-xs text-stone-600 sm:grid-cols-2"><div><p className="font-semibold">Bank details</p><p>{s?.bankDetails}</p><p className="mt-2 font-semibold">Terms</p><p>{s?.invoiceTerms}</p></div><div className="flex flex-col justify-end sm:items-end"><div className="h-14" /><p className="font-semibold">For {s?.companyName}</p><p>Authorised Signatory</p></div></div>
      </div>
    </div>
  )
}
