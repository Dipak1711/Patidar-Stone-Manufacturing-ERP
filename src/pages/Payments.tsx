import { useMemo, useState } from 'react'
import { AlertTriangle, ArrowDownLeft, ArrowUpRight, BellRing, MessageCircle, Phone } from 'lucide-react'
import { Badge, Button, PageHeader, StatCard, Tabs, RangeFilter } from '../components/ui'
import { DataTable } from '../components/DataTable'
import { PaymentModal, PaymentPreset } from '../components/PaymentModal'
import { LedgerModal } from '../components/Statement'
import { SalaryModal } from './Staff'
import { usePage } from '../lib/hooks'
import { cartingDue, movements, nameOf, partyBalances, pendingPurchases, pendingSales } from '../lib/calc'
import { fmtDate, inRange, makeRange, money, round2, sum, today } from '../lib/utils'
import { paymentReminderText, sendReminder } from '../lib/notify'

export default function Payments() {
  const pg = usePage('payments')
  const { d } = pg
  const [tab, setTab] = useState<'receive' | 'pay' | 'contractors' | 'salary' | 'remind' | 'history'>('remind')
  const [pay, setPay] = useState<PaymentPreset | null>(null)
  const [ledger, setLedger] = useState<{ type: any; id: string } | null>(null)
  const [salary, setSalary] = useState<string | null>(null)
  const [range, setRange] = useState(makeRange('month'))
  const [dir, setDir] = useState('')
  const sales = pendingSales(d, pg.inScope), buys = pendingPurchases(d, pg.inScope)
  const contractors = partyBalances(d, 'contractor', pg.inScope).filter(x => x.balance > 0.5)
  const employees = partyBalances(d, 'employee', pg.inScope).filter(x => x.balance > 0.5)
  const customerDue = useMemo(() => partyBalances(d, 'customer', pg.inScope).filter(x => x.balance > 0.5).map(x => ({ ...x, invoices: sales.filter(s => s.partyId === x.party.id) })), [d, sales, pg.inScope])
  const supplierDue = partyBalances(d, 'supplier', pg.inScope).filter(x => x.balance > 0.5)
  const overdue = (x: { dueDate: string }) => x.dueDate < today()
  const hist = useMemo(() => movements(d, pg.inScope).filter(m => inRange(m.date, range) && (!dir || m.dir === dir)).sort((a, b) => b.date.localeCompare(a.date)), [d, range, dir, pg.inScope])
  const company = d.company_settings[0]?.companyName || 'Our company'
  const pendingBadge = (due: string) => (due < today() ? <Badge tone="red">Overdue {Math.round((Date.parse(today()) - Date.parse(due)) / 86400000)} days</Badge> : <Badge tone="gray">Due {fmtDate(due)}</Badge>)

  const dueSoonSuppliers = buys.filter(b => b.dueDate <= addDaysIso(7)).sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  return (
    <>
      <PageHeader title="Payments & Reminders" subtitle="Everything pending in one place — no need to call anyone at night." />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="To Receive" value={money(sum(customerDue, x => x.balance))} sub={`${customerDue.length} customers`} icon={<ArrowDownLeft size={20} />} tone="green" onClick={() => setTab('receive')} />
        <StatCard label="To Pay Suppliers" value={money(sum(supplierDue, x => x.balance))} sub={`${supplierDue.length} suppliers`} icon={<ArrowUpRight size={20} />} tone="red" onClick={() => setTab('pay')} />
        <StatCard label="Contractors" value={money(sum(contractors, x => x.balance))} sub={`${contractors.length} to pay`} icon={<ArrowUpRight size={20} />} tone="amber" onClick={() => setTab('contractors')} />
        <StatCard label="Staff Salary" value={money(sum(employees, x => x.balance))} sub={`${employees.length} pending`} icon={<ArrowUpRight size={20} />} tone="blue" onClick={() => setTab('salary')} />
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'remind', label: 'Reminders' }, { key: 'receive', label: 'Customers Pending' }, { key: 'pay', label: 'Suppliers Pending' }, { key: 'contractors', label: 'Contractors' }, { key: 'salary', label: 'Salary' }, { key: 'history', label: 'Payment History' }]} />

      {tab === 'remind' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="card">
            <div className="flex items-center gap-2 border-b border-stone-100 px-4 py-3"><BellRing size={18} className="text-red-600" /><h3 className="font-semibold">Money to collect from customers</h3></div>
            {customerDue.length === 0 && <p className="p-6 text-center text-stone-500">No customer payment is pending.</p>}
            <div className="divide-y divide-stone-100">
              {customerDue.sort((a, b) => b.balance - a.balance).map(({ party, balance, invoices }) => {
                const late = invoices.filter(i => i.overdueDays > 0)
                return (
                  <div key={party.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <div className="min-w-0 basis-full sm:flex-1 sm:basis-0"><p className="font-semibold">{party.name}</p><p className="text-xs text-stone-500">{invoices.length} bill(s){late.length > 0 && <span className="font-semibold text-red-600"> · {late.length} overdue (up to {Math.max(...late.map(l => l.overdueDays))} days)</span>}</p></div>
                    <b className="text-red-600">{money(balance)}</b>
                    <div className="ml-auto flex gap-1.5">
                      {party.phone && <a href={`tel:${party.phone}`} className="rounded-lg border border-stone-300 p-2 text-stone-600 hover:bg-stone-50" title="Call"><Phone size={16} /></a>}
                      <Button size="sm" variant="success" disabled={!party.phone} onClick={() => sendReminder('whatsapp', { phone: party.phone, text: paymentReminderText(company, party.name, money(balance), invoices.map(i => i.invoiceNo)) })}><MessageCircle size={14} />Remind</Button>
                      {pg.canAdd && <Button size="sm" onClick={() => setPay({ direction: 'in', partyType: 'customer', partyId: party.id, unitId: party.unitId || pg.defaultUnit, pending: balance, refLabel: 'Customer balance' })}>Receive</Button>}
                    </div>
                  </div>)
              })}
            </div>
          </div>
          <div className="card">
            <div className="flex items-center gap-2 border-b border-stone-100 px-4 py-3"><AlertTriangle size={18} className="text-amber-600" /><h3 className="font-semibold">Payments to make (overdue / due in 7 days)</h3></div>
            {dueSoonSuppliers.length === 0 && <p className="p-6 text-center text-stone-500">No supplier bill is due this week.</p>}
            <div className="divide-y divide-stone-100">
              {dueSoonSuppliers.map(b => (
                <div key={b.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <div className="min-w-0 basis-full sm:flex-1 sm:basis-0"><p className="font-semibold">{b.party}</p><p className="text-xs text-stone-500">Bill {b.invoiceNo} · {pendingBadge(b.dueDate)}</p></div>
                  <b>{money(b.pending)}</b>
                  {pg.canAdd && <Button size="sm" variant="success" onClick={() => setPay({ direction: 'out', partyType: 'supplier', partyId: b.partyId, unitId: b.unitId, refType: 'purchase', refId: b.id, pending: b.pending, refLabel: `Bill ${b.invoiceNo}` })}>Pay</Button>}
                </div>))}
            </div>
            <p className="border-t border-stone-100 px-4 py-2 text-xs text-stone-500">Reminders open WhatsApp with the message ready — just press send. Automatic sending can be added later.</p>
          </div>
        </div>
      )}

      {tab === 'receive' && (
        <DataTable rows={sales} rowKey={r => r.id} title="Customer Pending Bills" exportName="customer-pending"
          cols={[{ key: 'party', label: 'Customer', render: r => <b>{r.party}</b> }, { key: 'inv', label: 'Bill No.', value: r => r.invoiceNo }, { key: 'date', label: 'Bill Date', value: r => r.date, render: r => fmtDate(r.date) },
            { key: 'due', label: 'Due', value: r => r.dueDate, render: r => pendingBadge(r.dueDate) }, { key: 'total', label: 'Bill Amount', align: 'right', render: r => money(r.total) }, { key: 'paid', label: 'Received', align: 'right', render: r => money(r.paid) },
            { key: 'pending', label: 'Remaining', align: 'right', render: r => <b className="text-red-600">{money(r.pending)}</b> }]}
          extraActions={r => <>
            <Button size="sm" variant="ghost" onClick={() => setLedger({ type: 'customer', id: r.partyId })}>Ledger</Button>
            {pg.canAdd && <Button size="sm" variant="success" onClick={() => setPay({ direction: 'in', partyType: 'customer', partyId: r.partyId, unitId: r.unitId, refType: 'sale', refId: r.id, pending: r.pending, refLabel: `Bill ${r.invoiceNo}` })}>Receive</Button>}</>}
          empty={{ title: 'No pending customer bills', hint: 'All customer bills are fully received.' }} />
      )}
      {tab === 'pay' && (
        <DataTable rows={buys} rowKey={r => r.id} title="Supplier Pending Bills" exportName="supplier-pending"
          cols={[{ key: 'party', label: 'Supplier', render: r => <b>{r.party}</b> }, { key: 'inv', label: 'Bill No.', value: r => r.invoiceNo }, { key: 'date', label: 'Bill Date', value: r => r.date, render: r => fmtDate(r.date) },
            { key: 'due', label: 'Due', value: r => r.dueDate, render: r => pendingBadge(r.dueDate) }, { key: 'total', label: 'Bill Amount', align: 'right', render: r => money(r.total) }, { key: 'paid', label: 'Paid', align: 'right', render: r => money(r.paid) },
            { key: 'pending', label: 'Remaining', align: 'right', render: r => <b className="text-red-600">{money(r.pending)}</b> }]}
          extraActions={r => <>
            <Button size="sm" variant="ghost" onClick={() => setLedger({ type: 'supplier', id: r.partyId })}>Ledger</Button>
            {pg.canAdd && <Button size="sm" variant="success" onClick={() => setPay({ direction: 'out', partyType: 'supplier', partyId: r.partyId, unitId: r.unitId, refType: 'purchase', refId: r.id, pending: r.pending, refLabel: `Bill ${r.invoiceNo}` })}>Pay</Button>}</>}
          empty={{ title: 'No pending supplier bills', hint: 'All supplier bills are fully paid.' }} />
      )}
      {tab === 'contractors' && (
        <DataTable rows={contractors} rowKey={r => r.party.id} title="Contractor Payments Pending" exportName="contractor-pending"
          cols={[{ key: 'name', label: 'Contractor', value: r => r.party.name, render: r => <b>{r.party.name}</b> }, { key: 'work', label: 'Work', value: r => r.party.work }, { key: 'bal', label: 'Remaining to Pay', align: 'right', value: r => r.balance, render: r => <b className="text-red-600">{money(r.balance)}</b> }]}
          extraActions={r => <>
            <Button size="sm" variant="ghost" onClick={() => setLedger({ type: 'contractor', id: r.party.id })}>Ledger</Button>
            {pg.canAdd && <Button size="sm" variant="success" onClick={() => setPay({ direction: 'out', partyType: 'contractor', partyId: r.party.id, unitId: r.party.unitId, pending: r.balance, refLabel: 'Contractor payment' })}>Pay</Button>}</>}
          empty={{ title: 'No contractor payment pending' }} />
      )}
      {tab === 'salary' && (
        <DataTable rows={employees} rowKey={r => r.party.id} title="Salary Pending" exportName="salary-pending"
          cols={[{ key: 'name', label: 'Employee', value: r => r.party.name, render: r => <b>{r.party.name}</b> }, { key: 'des', label: 'Work', value: r => r.party.designation }, { key: 'bal', label: 'Pending Salary', align: 'right', value: r => r.balance, render: r => <b className="text-red-600">{money(r.balance)}</b> }]}
          extraActions={r => <>
            <Button size="sm" variant="ghost" onClick={() => setLedger({ type: 'employee', id: r.party.id })}>Report</Button>
            {pg.can('staff', 'add') && <Button size="sm" variant="success" onClick={() => setSalary(r.party.id)}>Pay</Button>}</>}
          empty={{ title: 'No salary pending' }} />
      )}
      {tab === 'history' && (<>
        <RangeFilter value={range} onChange={setRange} />
        <DataTable rows={hist} rowKey={r => r.id} title="Payment History" exportName="payment-history"
          filters={<select className="inp !w-auto" value={dir} onChange={e => setDir(e.target.value)}><option value="">Money in & out</option><option value="in">Money received</option><option value="out">Money paid</option></select>}
          cols={[{ key: 'date', label: 'Date', value: r => r.date, render: r => fmtDate(r.date) }, { key: 'desc', label: 'Details', render: r => <span className="block max-w-md whitespace-normal">{r.desc}</span> }, { key: 'head', label: 'Type', value: r => r.head },
            { key: 'mode', label: 'Mode' }, { key: 'in', label: 'Received', align: 'right', value: r => (r.dir === 'in' ? r.amount : 0), render: r => (r.dir === 'in' ? <b className="text-emerald-700">{money(r.amount)}</b> : '') },
            { key: 'out', label: 'Paid', align: 'right', value: r => (r.dir === 'out' ? r.amount : 0), render: r => (r.dir === 'out' ? <b className="text-red-600">{money(r.amount)}</b> : '') }]}
          defaultSort={{ key: 'date', dir: 'desc' }}
          footer={<tfoot><tr className="border-t-2 bg-stone-50"><td className="td font-bold" colSpan={4}>Total</td><td className="td text-right font-bold">{money(sum(hist.filter(h => h.dir === 'in'), h => h.amount))}</td><td className="td text-right font-bold">{money(sum(hist.filter(h => h.dir === 'out'), h => h.amount))}</td></tr></tfoot>}
          empty={{ title: 'No payments in this period' }} />
      </>)}
      <PaymentModal pg={pg} preset={pay} onClose={() => setPay(null)} />
      <SalaryModal pg={pg} open={salary !== null} onClose={() => setSalary(null)} employeeId={salary || ''} />
      <LedgerModal open={!!ledger} onClose={() => setLedger(null)} type={ledger?.type || 'customer'} id={ledger?.id || ''} />
    </>
  )
}
import { addDays } from '../lib/utils'
const addDaysIso = (n: number) => addDays(today(), n)
void cartingDue; void nameOf; void round2
