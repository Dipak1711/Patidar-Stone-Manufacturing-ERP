import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDownLeft, ArrowUpRight, Banknote, Landmark, Plus, Scale, TrendingUp } from 'lucide-react'
import { Button, PageHeader, StatCard, Tabs, RangeFilter, Badge } from '../components/ui'
import { DataTable } from '../components/DataTable'
import { FormModal } from '../components/form'
import { StatementView } from '../components/Statement'
import { db } from '../lib/store'
import { PageCtx, usePage, deleteWithConfirm } from '../lib/hooks'
import { book, movements, nameOf, partyBalances, pendingPurchases, pendingSales, profitLoss, salePaid, purchasePaid, vehicleName } from '../lib/calc'
import { fmtDate, inRange, makeRange, money, n, round2, sum, today } from '../lib/utils'
import type { PartyType } from '../types'

type Tab = 'overview' | 'vouchers' | 'cash' | 'bank' | 'ledger' | 'general' | 'outstanding' | 'pnl'

function VoucherModal({ pg, open, onClose, preset }: { pg: PageCtx; open: boolean; onClose: () => void; preset: { direction: 'in' | 'out'; mode: string } }) {
  const { d } = pg
  const partyList = (t: string): any[] => (t === 'customer' ? d.customers : t === 'supplier' ? d.suppliers : t === 'contractor' ? d.contractors : d.employees)
  return (
    <FormModal open={open} onClose={onClose} title={`${preset.mode === 'Cash' ? 'Cash' : 'Bank'} ${preset.direction === 'in' ? 'Receipt (money in)' : 'Payment (money out)'}`}
      initial={{ date: today(), unitId: pg.defaultUnit, partyType: preset.direction === 'in' ? 'customer' : 'supplier', partyId: '', refId: '', amount: 0, mode: preset.mode, refNo: '', remarks: '' }}
      derive={(v, ch) => {
        const o: any = {}
        if (ch === 'partyType') { o.partyId = ''; o.refId = '' }
        if (ch === 'partyId') o.refId = ''
        if (ch === 'refId' && v.refId) { const pen = v.partyType === 'customer' ? pendingSales(d).find(x => x.id === v.refId) : pendingPurchases(d).find(x => x.id === v.refId); if (pen) o.amount = pen.pending }
        return o
      }}
      fields={[
        { name: 'partyType', label: 'Party type', type: 'select', required: true, options: (preset.direction === 'in' ? ['customer', 'supplier'] : ['supplier', 'contractor', 'customer']).map(x => ({ value: x, label: x[0].toUpperCase() + x.slice(1) })) },
        { name: 'partyId', label: 'Party', type: 'select', required: true, options: v => partyList(v.partyType).filter(x => pg.inScope(x.unitId)).map(x => ({ value: x.id, label: x.name })) },
        { name: 'refId', label: 'Against which bill? (optional)', type: 'select', span: 2, show: v => (v.partyType === 'customer' || v.partyType === 'supplier') && !!v.partyId,
          options: v => (v.partyType === 'customer' ? pendingSales(d) : pendingPurchases(d)).filter(x => x.partyId === v.partyId).map(x => ({ value: x.id, label: `Bill ${x.invoiceNo}`, sub: `Pending ${money(x.pending)}` })) },
        { name: 'amount', label: 'Amount', type: 'number', required: true, prefix: '₹' }, { name: 'date', label: 'Date', type: 'date', required: true },
        { name: 'mode', label: 'Mode', type: 'select', options: ['Cash', 'Bank', 'UPI'].map(x => ({ value: x, label: x })) }, { name: 'unitId', label: 'Unit', type: 'select', required: true, options: pg.unitOpts },
        { name: 'refNo', label: 'Cheque / Transaction no.' }, { name: 'remarks', label: 'Remarks' },
      ]}
      onSubmit={v => {
        const refType = v.refId ? (v.partyType === 'customer' ? 'sale' : 'purchase') : undefined
        db.add('payments', { date: v.date, unitId: v.unitId, direction: preset.direction, mode: v.mode, partyType: v.partyType, partyId: v.partyId, refType, refId: v.refId || undefined, amount: v.amount, remarks: v.remarks, refNo: v.refNo, enteredBy: pg.userName } as any, `${preset.direction === 'in' ? 'Receipt' : 'Payment'} ${v.amount}`)
        pg.toast('Entry saved'); onClose()
      }} />
  )
}

export default function Accounting() {
  const pg = usePage('accounting')
  const { d } = pg
  const [tab, setTab] = useState<Tab>('overview')
  const [range, setRange] = useState(makeRange('month'))
  const [voucher, setVoucher] = useState<{ direction: 'in' | 'out'; mode: string } | null>(null)
  const [lt, setLt] = useState<PartyType | 'vehicle'>('customer')
  const [lid, setLid] = useState('')
  const [head, setHead] = useState('')
  const [adjOpen, setAdjOpen] = useState(false)
  const cash = book(d, 'cash', pg.inScope), bank = book(d, 'bank', pg.inScope)
  const cashR = book(d, 'cash', pg.inScope, range), bankR = book(d, 'bank', pg.inScope, range)
  const recv = sum(partyBalances(d, 'customer', pg.inScope).filter(x => x.balance > 0), x => x.balance)
  const pays = sum([...partyBalances(d, 'supplier', pg.inScope), ...partyBalances(d, 'contractor', pg.inScope), ...partyBalances(d, 'employee', pg.inScope)].filter(x => x.balance > 0), x => x.balance)
  const pl = useMemo(() => profitLoss(d, pg.inScope, range), [d, range, pg.inScope])
  const moves = useMemo(() => movements(d, pg.inScope).filter(m => inRange(m.date, range)).sort((a, b) => b.date.localeCompare(a.date)), [d, range, pg.inScope])
  const gl = useMemo(() => {
    const rows: { date: string; head: string; desc: string; debit: number; credit: number }[] = []
    for (const i of d.sales_invoices.filter(i => pg.inScope(i.unitId) && inRange(i.date, range))) {
      rows.push({ date: i.date, head: 'Sales Income', desc: `Bill ${i.invoiceNo} - ${nameOf(d, 'customer', i.customerId)}`, debit: 0, credit: round2(i.subtotal - i.discount + i.royalty) })
      if (i.gstAmount) rows.push({ date: i.date, head: 'GST Collected', desc: `Bill ${i.invoiceNo}`, debit: 0, credit: i.gstAmount })
    }
    for (const t of d.transport_entries.filter(t => t.kind === 'carting' && pg.inScope(t.unitId) && inRange(t.date, range))) rows.push({ date: t.date, head: 'Carting Income', desc: `${vehicleName(d, t.vehicleId)} ${t.from}→${t.to}`, debit: 0, credit: t.amount })
    for (const p of d.purchase_invoices.filter(p => pg.inScope(p.unitId) && inRange(p.date, range))) {
      rows.push({ date: p.date, head: `Purchases - ${p.category}`, desc: `Bill ${p.invoiceNo} - ${nameOf(d, 'supplier', p.supplierId)}`, debit: p.amount, credit: 0 })
      if (p.gstAmount) rows.push({ date: p.date, head: 'GST Paid (Input)', desc: `Bill ${p.invoiceNo}`, debit: p.gstAmount, credit: 0 })
    }
    for (const m of d.mining_entries.filter(m => pg.inScope(m.unitId) && inRange(m.date, range))) rows.push({ date: m.date, head: 'Mining Contractor Cost', desc: `${nameOf(d, 'contractor', m.contractorId)} - ${m.tons} T`, debit: m.amount, credit: 0 })
    for (const s of d.salary_entries.filter(s => s.type === 'earning' && pg.inScope(s.unitId) && inRange(s.date, range))) rows.push({ date: s.date, head: 'Staff Salary', desc: nameOf(d, 'employee', s.employeeId), debit: s.amount, credit: 0 })
    for (const e of d.expense_entries.filter(e => !e.purchaseId && pg.inScope(e.unitId) && inRange(e.date, range))) rows.push({ date: e.date, head: `Expense - ${e.category}`, desc: e.description, debit: e.amount, credit: 0 })
    return rows.sort((a, b) => b.date.localeCompare(a.date))
  }, [d, range, pg.inScope])
  const heads = [...new Set(gl.map(g => g.head))].sort()
  const glRows = gl.filter(g => !head || g.head === head)
  const adj = d.ledger_entries.filter(a => pg.inScope(a.unitId))
  const partyOptions = (t: string) => (t === 'customer' ? d.customers : t === 'supplier' ? d.suppliers : t === 'contractor' ? d.contractors : t === 'employee' ? d.employees : d.vehicles).filter((x: any) => pg.inScope(x.unitId)).map((x: any) => ({ value: x.id, label: x.name || x.regNo }))
  const bookCols = (rows: any[]) => [
    { key: 'date', label: 'Date', value: (r: any) => r.date, render: (r: any) => fmtDate(r.date) }, { key: 'desc', label: 'Particulars', render: (r: any) => <span className="block max-w-md whitespace-normal">{r.desc}</span> },
    { key: 'mode', label: 'Mode' }, { key: 'in', label: 'Money In', align: 'right' as const, value: (r: any) => (r.dir === 'in' ? r.amount : 0), render: (r: any) => (r.dir === 'in' ? <span className="text-emerald-700">{money(r.amount)}</span> : '') },
    { key: 'out', label: 'Money Out', align: 'right' as const, value: (r: any) => (r.dir === 'out' ? r.amount : 0), render: (r: any) => (r.dir === 'out' ? <span className="text-red-600">{money(r.amount)}</span> : '') },
    { key: 'bal', label: 'Balance', align: 'right' as const, render: (r: any) => <b>{money(r.balance)}</b> },
  ]
  const BookTab = ({ b, title }: { b: typeof cash; title: string }) => (
    <DataTable rows={b.rows} rowKey={r => r.id} title={title} exportName={title} cols={bookCols(b.rows)}
      toolbar={<span className="hidden text-sm text-stone-500 sm:block">Opening: <b>{money(b.opening)}</b> · Closing: <b>{money(b.closing)}</b></span>}
      empty={{ title: 'No entries in this period' }} />
  )
  const tabs: { key: Tab; label: string }[] = [{ key: 'overview', label: 'Overview' }, { key: 'vouchers', label: 'Receipts & Payments' }, { key: 'cash', label: 'Cash Book' }, { key: 'bank', label: 'Bank Book' }, { key: 'ledger', label: 'Party Ledger' }, { key: 'general', label: 'General Ledger' }, { key: 'outstanding', label: 'Outstanding' }, { key: 'pnl', label: 'Profit & Loss' }]
  return (
    <>
      <PageHeader title="Accounts & Ledger" subtitle="Enter bills with just number and amount — all ledgers update by themselves." actions={pg.canAdd && <>
        <Link to="/sales?new=quick"><Button variant="secondary">+ Sales Bill</Button></Link>
        <Link to="/purchases?new=1"><Button variant="secondary">+ Purchase Bill</Button></Link></>} />
      <div className="mb-3"><RangeFilter value={range} onChange={setRange} /></div>
      <Tabs value={tab} onChange={setTab} tabs={tabs} />

      {tab === 'overview' && (<>
        <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Cash in Hand" value={money(cash.closing)} icon={<Banknote size={20} />} tone="green" />
          <StatCard label="Bank Balance" value={money(bank.closing)} icon={<Landmark size={20} />} tone="blue" />
          <StatCard label="Receivable (to get)" value={money(recv)} icon={<ArrowDownLeft size={20} />} tone="amber" />
          <StatCard label="Payable (to give)" value={money(pays)} icon={<ArrowUpRight size={20} />} tone="red" />
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="card p-4"><h3 className="mb-2 font-semibold">Profit & Loss ({fmtDate(range.from)} to {fmtDate(range.to)})</h3>
            <div className="space-y-1 text-sm"><Row l="Total income" v={pl.totalIncome} /><Row l="Total cost & expenses" v={-pl.totalCost} /><div className="my-1 border-t" /><Row l="Profit / Loss" v={pl.profit} bold /></div></div>
          <div className="card p-4"><h3 className="mb-2 font-semibold">Money in this period</h3>
            <div className="space-y-1 text-sm"><Row l="Cash received" v={sum(moves.filter(m => m.dir === 'in' && m.mode === 'Cash'), m => m.amount)} /><Row l="Bank / UPI received" v={sum(moves.filter(m => m.dir === 'in' && m.mode !== 'Cash'), m => m.amount)} /><Row l="Cash paid" v={-sum(moves.filter(m => m.dir === 'out' && m.mode === 'Cash'), m => m.amount)} /><Row l="Bank / UPI paid" v={-sum(moves.filter(m => m.dir === 'out' && m.mode !== 'Cash'), m => m.amount)} /></div></div>
        </div>
      </>)}

      {tab === 'vouchers' && (<>
        {pg.canAdd && <div className="mb-3 flex flex-wrap gap-2">
          <Button variant="success" onClick={() => setVoucher({ direction: 'in', mode: 'Cash' })}><Plus size={16} />Cash Receipt</Button><Button variant="success" onClick={() => setVoucher({ direction: 'in', mode: 'Bank' })}><Plus size={16} />Bank Receipt</Button>
          <Button variant="danger" onClick={() => setVoucher({ direction: 'out', mode: 'Cash' })}><Plus size={16} />Cash Payment</Button><Button variant="danger" onClick={() => setVoucher({ direction: 'out', mode: 'Bank' })}><Plus size={16} />Bank Payment</Button></div>}
        <DataTable rows={moves} rowKey={r => r.id} title="Day Book" exportName="day-book"
          cols={[{ key: 'date', label: 'Date', value: r => r.date, render: r => fmtDate(r.date) }, { key: 'desc', label: 'Details', render: r => <span className="block max-w-md whitespace-normal">{r.desc}</span> }, { key: 'head', label: 'Type', value: r => r.head, render: r => <Badge tone={r.dir === 'in' ? 'green' : 'amber'}>{r.head}</Badge> },
            { key: 'mode', label: 'Mode' }, { key: 'in', label: 'In', align: 'right', value: r => (r.dir === 'in' ? r.amount : 0), render: r => (r.dir === 'in' ? money(r.amount) : '') }, { key: 'out', label: 'Out', align: 'right', value: r => (r.dir === 'out' ? r.amount : 0), render: r => (r.dir === 'out' ? money(r.amount) : '') }]}
          onDelete={pg.canDelete ? r => (r.source === 'payment' ? deleteWithConfirm(pg, 'payments', r.id, r.desc) : pg.toast(r.source === 'expense' ? 'Delete this from Daily Expenses page' : 'Delete this from Staff & Salary page', 'err')) : undefined}
          empty={{ title: 'No money entries in this period' }} />
      </>)}
      {tab === 'cash' && <BookTab b={cashR} title="Cash Book" />}
      {tab === 'bank' && <BookTab b={bankR} title="Bank Book" />}

      {tab === 'ledger' && (<>
        <div className="mb-3 grid max-w-2xl gap-2 sm:grid-cols-3 no-print">
          <select className="inp" value={lt} onChange={e => { setLt(e.target.value as any); setLid('') }}><option value="customer">Customer Ledger</option><option value="supplier">Supplier Ledger</option><option value="contractor">Contractor Ledger</option><option value="employee">Employee Ledger</option><option value="vehicle">Vehicle Expense Ledger</option></select>
          <select className="inp sm:col-span-2" value={lid} onChange={e => setLid(e.target.value)}><option value="">Select {lt}...</option>{partyOptions(lt).map((o: any) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
        </div>
        {lid && lt !== 'vehicle' && <div className="card p-4"><StatementView type={lt as PartyType} id={lid} /></div>}
        {lid && lt === 'vehicle' && <VehicleLedger pg={pg} id={lid} range={range} />}
        {!lid && <div className="card p-8 text-center text-stone-500">Choose a party above to see the full ledger.</div>}
        {pg.canAdd && <div className="mt-4"><Button variant="secondary" onClick={() => setAdjOpen(true)}>+ Adjustment entry (correction / opening balance)</Button></div>}
        {adj.length > 0 && <div className="mt-3"><DataTable rows={adj} rowKey={r => r.id} title="Adjustments" hideTools cols={[{ key: 'date', label: 'Date', render: r => fmtDate(r.date) }, { key: 'p', label: 'Party', render: r => `${r.partyType}: ${nameOf(d, r.partyType, r.partyId)}` }, { key: 'e', label: 'Effect', render: r => (r.effect === 'increase' ? 'Balance increased' : 'Balance reduced') }, { key: 'a', label: 'Amount', align: 'right', render: r => money(r.amount) }, { key: 'r', label: 'Reason' , value: r => r.remarks }]} onDelete={pg.canDelete ? r => deleteWithConfirm(pg, 'ledger_entries', r.id, 'adjustment') : undefined} /></div>}
      </>)}

      {tab === 'general' && (
        <DataTable rows={glRows} rowKey={(r: any) => r.date + r.head + r.desc + r.debit + r.credit + Math.random()} title="General Ledger" exportName="general-ledger"
          filters={<select className="inp !w-auto" value={head} onChange={e => setHead(e.target.value)}><option value="">All accounts</option>{heads.map(h => <option key={h}>{h}</option>)}</select>}
          cols={[{ key: 'date', label: 'Date', value: r => r.date, render: r => fmtDate(r.date) }, { key: 'head', label: 'Account', value: r => r.head }, { key: 'desc', label: 'Particulars', render: r => <span className="block max-w-md whitespace-normal">{r.desc}</span> },
            { key: 'dr', label: 'Debit (Cost)', align: 'right', value: r => r.debit, render: r => (r.debit ? money(r.debit) : '') }, { key: 'cr', label: 'Credit (Income)', align: 'right', value: r => r.credit, render: r => (r.credit ? money(r.credit) : '') }]}
          footer={<tfoot><tr className="border-t-2 bg-stone-50"><td className="td font-bold" colSpan={3}>Total</td><td className="td text-right font-bold">{money(sum(glRows, r => r.debit))}</td><td className="td text-right font-bold">{money(sum(glRows, r => r.credit))}</td></tr></tfoot>} />
      )}

      {tab === 'outstanding' && (
        <div className="grid gap-4 lg:grid-cols-2">
          {([['customer', 'Customers owe us'], ['supplier', 'We owe suppliers'], ['contractor', 'We owe contractors'], ['employee', 'We owe staff']] as [PartyType, string][]).map(([t, title]) => {
            const rows = partyBalances(d, t, pg.inScope).filter(x => Math.abs(x.balance) > 0.5).sort((a, b) => b.balance - a.balance)
            return (<div key={t} className="card"><div className="flex items-center justify-between border-b border-stone-100 px-4 py-3"><h3 className="font-semibold">{title}</h3><b>{money(sum(rows, r => r.balance))}</b></div>
              {rows.length === 0 ? <p className="p-5 text-center text-sm text-stone-500">Nothing outstanding.</p> : <div className="divide-y divide-stone-100">{rows.map(r => <div key={r.party.id} className="flex justify-between px-4 py-2.5 text-sm"><span>{r.party.name}</span><b className={r.balance > 0 ? 'text-red-600' : 'text-emerald-600'}>{money(r.balance)}</b></div>)}</div>}</div>)
          })}
        </div>
      )}

      {tab === 'pnl' && (
        <div className="card mx-auto max-w-2xl p-5"><h3 className="mb-3 text-lg font-bold">Profit & Loss Summary</h3>
          <p className="mb-3 text-sm text-stone-500">{fmtDate(range.from)} to {fmtDate(range.to)}</p>
          <div className="space-y-1.5 text-sm"><h4 className="mt-2 font-bold text-emerald-700">Income</h4><Row l="Sales (material sold)" v={pl.salesIncome} /><Row l="Carting / transport income" v={pl.carting} /><Row l="Total income" v={pl.totalIncome} bold />
            <h4 className="mt-4 font-bold text-red-700">Cost & Expenses</h4><Row l="Purchases (diesel, spares, material etc.)" v={pl.purchaseCost} /><Row l="Mining contractor cost (incl. drilling & blasting)" v={pl.mining} /><Row l="Staff salary" v={pl.salary} /><Row l="Daily expenses" v={pl.expenses} /><Row l="Total cost" v={pl.totalCost} bold />
            <div className="my-3 border-t-2" /><div className={`flex justify-between text-lg font-extrabold ${pl.profit >= 0 ? 'text-emerald-700' : 'text-red-600'}`}><span>{pl.profit >= 0 ? 'Net Profit' : 'Net Loss'}</span><span>{money(pl.profit)}</span></div>
            <p className="pt-2 text-xs text-stone-500">GST collected {money(pl.gstCollected)} · GST paid on purchases {money(pl.gstPaid)} (GST is not counted in profit).</p></div></div>
      )}
      {voucher && <VoucherModal pg={pg} open onClose={() => setVoucher(null)} preset={voucher} />}
      <FormModal open={adjOpen} onClose={() => setAdjOpen(false)} title="Adjustment Entry" initial={{ partyType: 'customer', partyId: '', effect: 'increase', amount: 0, date: today(), unitId: pg.defaultUnit, remarks: '' }}
        derive={(v, ch) => (ch === 'partyType' ? { partyId: '' } : {})}
        fields={[{ name: 'partyType', label: 'Party type', type: 'select', required: true, options: ['customer', 'supplier', 'contractor', 'employee'].map(x => ({ value: x, label: x[0].toUpperCase() + x.slice(1) })) },
          { name: 'partyId', label: 'Party', type: 'select', required: true, options: v => partyOptions(v.partyType) },
          { name: 'effect', label: 'What to do', type: 'select', required: true, options: [{ value: 'increase', label: 'Increase balance (more due)' }, { value: 'decrease', label: 'Reduce balance (discount / write-off)' }] },
          { name: 'amount', label: 'Amount', type: 'number', required: true, prefix: '₹' }, { name: 'date', label: 'Date', type: 'date', required: true }, { name: 'remarks', label: 'Reason', required: true, span: 2 }]}
        onSubmit={v => { db.add('ledger_entries', v, `Adjustment ${v.amount}`); pg.toast('Adjustment saved'); setAdjOpen(false) }} />
    </>
  )
}
const Row = ({ l, v, bold }: { l: string; v: number; bold?: boolean }) => <div className={`flex justify-between ${bold ? 'font-bold' : ''}`}><span>{l}</span><span className="tabular-nums">{money(v)}</span></div>

function VehicleLedger({ pg, id, range }: { pg: PageCtx; id: string; range: ReturnType<typeof makeRange> }) {
  const { d } = pg
  const rows = d.expense_entries.filter(e => e.vehicleId === id && inRange(e.date, range)).sort((a, b) => a.date.localeCompare(b.date))
  const dl = d.diesel_entries.filter(e => e.target === id && inRange(e.date, range))
  return (
    <div className="card p-4"><h3 className="mb-2 text-lg font-bold">{vehicleName(d, id)} — expense ledger</h3>
      <DataTable rows={rows} rowKey={r => r.id} hideTools title="Vehicle expenses" cols={[{ key: 'date', label: 'Date', render: r => fmtDate(r.date) }, { key: 'c', label: 'Type', value: r => r.category }, { key: 'd', label: 'Description', value: r => r.description }, { key: 'a', label: 'Amount', align: 'right', render: r => money(r.amount) }]}
        footer={<tfoot><tr className="border-t-2 bg-stone-50"><td className="td font-bold" colSpan={3}>Total expenses</td><td className="td text-right font-bold">{money(sum(rows, r => r.amount))}</td></tr></tfoot>} />
      <p className="mt-2 text-sm text-stone-600">Diesel given to this vehicle in the period: <b>{round2(sum(dl, e => e.litres))} litres</b></p></div>
  )
}
void n; void salePaid; void purchasePaid; void Scale; void TrendingUp
