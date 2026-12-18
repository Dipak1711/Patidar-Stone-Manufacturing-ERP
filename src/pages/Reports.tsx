import { useMemo, useRef, useState } from 'react'
import { Download, FileSpreadsheet, Printer } from 'lucide-react'
import { Button, PageHeader, RangeFilter } from '../components/ui'
import { DataTable } from '../components/DataTable'
import { usePage, PageCtx } from '../lib/hooks'
import { book, dieselStats, movements, nameOf, partyBalances, pendingPurchases, pendingSales, profitLoss, purchasePaid, salePaid, statusOf, unitName, vehicleCosts, vehicleName } from '../lib/calc'
import { DateRange, downloadExcel, fmtDate, inRange, makeRange, monthLabel, round2, sum, toCSV, download } from '../lib/utils'

type Cell = string | number
interface Rep { headers: string[]; rows: Cell[][]; total?: Cell[] }

const mk = (pg: PageCtx, r: DateRange): Record<string, () => Rep> => {
  const { d } = pg, sc = pg.inScope
  const days = (keyFn: (s: string) => string) => {
    const keys = new Set<string>()
    const add = (arr: { date: string; unitId?: string }[]) => arr.filter(a => inRange(a.date, r) && sc(a.unitId)).forEach(a => keys.add(keyFn(a.date)))
    add(d.sales_invoices); add(d.mining_entries); add(d.production_entries); add(d.expense_entries); add(d.purchase_invoices)
    return [...keys].sort()
  }
  const business = (keyFn: (s: string) => string, label: (k: string) => string): Rep => {
    const rows = days(keyFn).map(k => {
      const f = (a: { date: string; unitId?: string }) => keyFn(a.date) === k && sc(a.unitId) && inRange(a.date, r)
      return [label(k), round2(sum(d.mining_entries.filter(f), x => x.tons)), round2(sum(d.production_entries.filter(f), x => x.totalOutput)), round2(sum(d.sales_invoices.filter(f), x => x.total)), round2(sum(d.purchase_invoices.filter(f), x => x.total)), round2(sum(d.expense_entries.filter(f), x => x.amount)), round2(sum(d.diesel_entries.filter(f), x => x.litres))] as Cell[]
    })
    return { headers: ['Period', 'Mining (T)', 'Production (T)', 'Sales (₹)', 'Purchases (₹)', 'Expenses (₹)', 'Diesel Given (L)'], rows, total: ['Total', ...[1, 2, 3, 4, 5, 6].map(i => round2(sum(rows, x => x[i] as number)))] }
  }
  const mn = d.mining_entries.filter(x => sc(x.unitId) && inRange(x.date, r)), pr = d.production_entries.filter(x => sc(x.unitId) && inRange(x.date, r))
  const sl = d.sales_invoices.filter(x => sc(x.unitId) && inRange(x.date, r)), pu = d.purchase_invoices.filter(x => sc(x.unitId) && inRange(x.date, r))
  const ex = d.expense_entries.filter(x => sc(x.unitId) && inRange(x.date, r))
  return {
    'Daily Business Report': () => business(s => s, fmtDate),
    'Monthly Business Report': () => business(s => s.slice(0, 7), monthLabel),
    'Unit-wise Report': () => {
      const rows = d.manufacturing_units.filter(u => sc(u.id)).map(u => { const one = (id?: string) => id === u.id; const p = profitLoss(d, one, r)
        return [u.name, round2(sum(d.mining_entries.filter(x => one(x.unitId) && inRange(x.date, r)), x => x.tons)), round2(sum(d.production_entries.filter(x => one(x.unitId) && inRange(x.date, r)), x => x.totalOutput)), p.totalIncome, p.expenses, p.totalCost, p.profit] as Cell[] })
      return { headers: ['Unit', 'Mining (T)', 'Production (T)', 'Income (₹)', 'Daily Expenses (₹)', 'Total Cost (₹)', 'Profit (₹)'], rows, total: ['Total', ...[1, 2, 3, 4, 5, 6].map(i => round2(sum(rows, x => x[i] as number)))] }
    },
    'Mining Production Report': () => { const rows = mn.sort((a, b) => a.date.localeCompare(b.date)).map(m => [fmtDate(m.date), unitName(d, m.unitId), nameOf(d, 'contractor', m.contractorId), m.material, m.slipNo, m.tons, m.rate, m.drillingRate, m.blastingRate, m.amount] as Cell[])
      return { headers: ['Date', 'Unit', 'Contractor', 'Material', 'Slip No', 'Tons', 'Rate', 'Drilling', 'Blasting', 'Amount (₹)'], rows, total: ['Total', '', '', '', '', round2(sum(mn, x => x.tons)), '', '', '', round2(sum(mn, x => x.amount))] } },
    'Plant Production Report': () => { const rows = pr.sort((a, b) => a.date.localeCompare(b.date)).map(p => [fmtDate(p.date), unitName(d, p.unitId), p.machine, p.rawTons, ...d.product_master.map(m => round2(sum(p.outputs.filter(o => o.productId === m.id), o => o.qty))), p.totalOutput] as Cell[])
      return { headers: ['Date', 'Unit', 'Machine', 'Raw (T)', ...d.product_master.map(p => p.name), 'Total (T)'], rows, total: ['Total', '', '', ...Array.from({ length: d.product_master.length + 2 }, (_, i) => round2(sum(rows, x => x[3 + i] as number)))] } },
    'Sales Report': () => { const rows = sl.sort((a, b) => a.date.localeCompare(b.date)).map(i => { const paid = salePaid(d, i); return [fmtDate(i.date), i.invoiceNo, nameOf(d, 'customer', i.customerId), unitName(d, i.unitId), i.subtotal - i.discount + i.royalty, i.gstAmount, i.total, paid, round2(i.total - paid), statusOf(paid, i.total)] as Cell[] })
      return { headers: ['Date', 'Bill No', 'Customer', 'Unit', 'Amount', 'GST', 'Total', 'Received', 'Pending', 'Status'], rows, total: ['Total', '', '', '', ...[4, 5, 6, 7, 8].map(i => round2(sum(rows, x => x[i] as number))), ''] } },
    'Purchase Report': () => { const rows = pu.sort((a, b) => a.date.localeCompare(b.date)).map(i => { const paid = purchasePaid(d, i); return [fmtDate(i.date), i.invoiceNo, nameOf(d, 'supplier', i.supplierId), i.category, i.description, i.total, paid, round2(i.total - paid), statusOf(paid, i.total)] as Cell[] })
      return { headers: ['Date', 'Bill No', 'Supplier', 'Type', 'Description', 'Total', 'Paid', 'Pending', 'Status'], rows, total: ['Total', '', '', '', '', ...[5, 6, 7].map(i => round2(sum(rows, x => x[i] as number))), ''] } },
    'Daily Expense Report': () => { const rows = ex.sort((a, b) => a.date.localeCompare(b.date)).map(e => [fmtDate(e.date), unitName(d, e.unitId), e.category, e.description, e.paidTo, e.mode, e.enteredBy, e.amount] as Cell[])
      return { headers: ['Date', 'Unit', 'Category', 'Description', 'Paid To', 'Mode', 'Entered By', 'Amount (₹)'], rows, total: ['Total', '', '', '', '', '', '', round2(sum(ex, x => x.amount))] } },
    'Diesel Consumption Report': () => { const iss = d.diesel_entries.filter(x => sc(x.unitId) && inRange(x.date, r)); const avg = dieselStats(d).avgRate
      const ids = [...new Set(iss.map(i => i.target))]; const rows = ids.map(t => { const l = round2(sum(iss.filter(i => i.target === t), i => i.litres)); return [vehicleName(d, t), iss.filter(i => i.target === t).length, l, round2(l * avg)] as Cell[] }).sort((a, b) => (b[2] as number) - (a[2] as number))
      return { headers: ['Vehicle / Machine', 'Times Given', 'Litres', 'Approx Cost (₹)'], rows, total: ['Total', '', round2(sum(rows, x => x[2] as number)), round2(sum(rows, x => x[3] as number))] } },
    'Vehicle Expense Report': () => { const rows = d.vehicles.filter(v => sc(v.unitId)).map(v => { const c = vehicleCosts(d, v.id, r); return [v.regNo, c.tripCount, round2(c.tons), c.litres, c.dieselCost, c.other, c.driverSalary, c.totalCost, c.income, c.profit] as Cell[] })
      return { headers: ['Vehicle', 'Trips', 'Tons', 'Diesel (L)', 'Diesel Cost', 'Repairs/Other', 'Driver Salary', 'Total Expense', 'Income', 'Profit'], rows, total: ['Total', ...Array.from({ length: 9 }, (_, i) => round2(sum(rows, x => x[i + 1] as number)))] } },
    'Staff Salary Report': () => { const rows = d.employees.filter(e => sc(e.unitId)).map(e => { const s = d.salary_entries.filter(x => x.employeeId === e.id && inRange(x.date, r)); const bal = partyBalances(d, 'employee', sc).find(b => b.party.id === e.id)?.balance || 0
      return [e.name, e.designation, unitName(d, e.unitId), round2(sum(s.filter(x => x.type === 'earning'), x => x.amount)), round2(sum(s.filter(x => x.type === 'advance'), x => x.amount)), round2(sum(s.filter(x => x.type === 'deduction'), x => x.amount)), round2(sum(s.filter(x => x.type === 'payment'), x => x.amount)), bal] as Cell[] })
      return { headers: ['Employee', 'Work', 'Unit', 'Earned', 'Advances', 'Deductions', 'Paid', 'Pending Now'], rows, total: ['Total', '', '', ...[3, 4, 5, 6, 7].map(i => round2(sum(rows, x => x[i] as number)))] } },
    'Contractor Payment Report': () => { const rows = d.contractors.filter(c => sc(c.unitId)).map(c => { const m = d.mining_entries.filter(x => x.contractorId === c.id && inRange(x.date, r)); const paid = sum(d.payments.filter(p => p.partyType === 'contractor' && p.partyId === c.id && inRange(p.date, r)), p => p.amount); const bal = partyBalances(d, 'contractor', sc).find(b => b.party.id === c.id)?.balance || 0
      return [c.name, c.work, round2(sum(m, x => x.tons)), round2(sum(m, x => x.amount)), paid, bal] as Cell[] })
      return { headers: ['Contractor', 'Work', 'Tons', 'Amount Earned', 'Paid in Period', 'Remaining Now'], rows, total: ['Total', '', ...[2, 3, 4, 5].map(i => round2(sum(rows, x => x[i] as number)))] } },
    'Supplier Outstanding Report': () => { const rows = pendingPurchases(d, sc).sort((a, b) => a.party.localeCompare(b.party)).map(p => [p.party, p.invoiceNo, fmtDate(p.date), fmtDate(p.dueDate), p.total, p.paid, p.pending, Math.max(0, p.overdueDays)] as Cell[])
      return { headers: ['Supplier', 'Bill No', 'Bill Date', 'Due Date', 'Bill Amount', 'Paid', 'Pending', 'Days Overdue'], rows, total: ['Total', '', '', '', ...[4, 5, 6].map(i => round2(sum(rows, x => x[i] as number))), ''] } },
    'Customer Outstanding Report': () => { const rows = pendingSales(d, sc).sort((a, b) => a.party.localeCompare(b.party)).map(p => [p.party, p.invoiceNo, fmtDate(p.date), fmtDate(p.dueDate), p.total, p.paid, p.pending, Math.max(0, p.overdueDays)] as Cell[])
      return { headers: ['Customer', 'Bill No', 'Bill Date', 'Due Date', 'Bill Amount', 'Received', 'Pending', 'Days Overdue'], rows, total: ['Total', '', '', '', ...[4, 5, 6].map(i => round2(sum(rows, x => x[i] as number))), ''] } },
    'Cash Book': () => bookRep(d, 'cash', sc, r), 'Bank Book': () => bookRep(d, 'bank', sc, r),
    'Profit & Loss Summary': () => { const p = profitLoss(d, sc, r)
      const rows: Cell[][] = [['Sales income', p.salesIncome], ['Carting income', p.carting], ['TOTAL INCOME', p.totalIncome], ['Purchases', p.purchaseCost], ['Mining contractor cost', p.mining], ['Staff salary', p.salary], ['Daily expenses', p.expenses], ['TOTAL COST', p.totalCost], [p.profit >= 0 ? 'NET PROFIT' : 'NET LOSS', p.profit]]
      return { headers: ['Item', 'Amount (₹)'], rows } },
  }
}
function bookRep(d: any, kind: 'cash' | 'bank', sc: any, r: DateRange): Rep {
  const b = book(d, kind, sc, r)
  const rows: Cell[][] = [['', 'Opening balance', '', '', '', b.opening], ...b.rows.map(x => [fmtDate(x.date), x.desc, x.mode, x.dir === 'in' ? x.amount : '', x.dir === 'out' ? x.amount : '', x.balance] as Cell[])]
  return { headers: ['Date', 'Particulars', 'Mode', 'Money In', 'Money Out', 'Balance'], rows, total: ['Total', '', '', round2(sum(b.rows.filter(x => x.dir === 'in'), x => x.amount)), round2(sum(b.rows.filter(x => x.dir === 'out'), x => x.amount)), b.closing] }
}

export default function Reports() {
  const pg = usePage('reports')
  const [range, setRange] = useState(makeRange('month'))
  const [name, setName] = useState('Daily Business Report')
  const defs = useMemo(() => mk(pg, range), [pg.d, pg.scopeUnitIds, range])  // eslint-disable-line
  const rep = useMemo(() => defs[name](), [defs, name])
  const ref = useRef<HTMLDivElement>(null)
  const isNum = (c: number) => rep.rows.some(r => typeof r[c] === 'number')
  const scopeLabel = pg.scopeUnitIds.length === pg.units.length ? 'All Units' : pg.scopeUnitIds.map(id => unitName(pg.d, id)).join(', ')
  const csv = () => download(`${name}.csv`, toCSV(rep.headers, [...rep.rows, ...(rep.total ? [rep.total] : [])]))
  const xls = () => downloadExcel(`${name}.xls`, `${name} (${fmtDate(range.from)} to ${fmtDate(range.to)})`, rep.headers, [...rep.rows, ...(rep.total ? [rep.total] : [])])
  return (
    <>
      <PageHeader title="Reports" subtitle="Choose a report and a date range. Print it or download for Excel." />
      <div className="card mb-4 grid gap-3 p-4 lg:grid-cols-[1fr_auto] no-print">
        <div className="grid gap-3 sm:grid-cols-2"><div><label className="lbl">Which report?</label>
          <select className="inp" value={name} onChange={e => setName(e.target.value)}>{Object.keys(defs).map(k => <option key={k}>{k}</option>)}</select></div>
          <div><label className="lbl">Date range</label><RangeFilter inline value={range} onChange={setRange} /></div></div>
        <div className="flex items-end gap-2"><Button variant="secondary" onClick={csv}><Download size={16} />CSV</Button><Button variant="secondary" onClick={xls}><FileSpreadsheet size={16} />Excel</Button><Button onClick={() => window.print()}><Printer size={16} />Print</Button></div>
      </div>
      <div ref={ref}>
        <div className="mb-2 hidden print:block"><h2 className="text-xl font-bold">{pg.d.company_settings[0]?.companyName} — {name}</h2><p className="text-sm">{scopeLabel} · {fmtDate(range.from)} to {fmtDate(range.to)}</p></div>
        <DataTable rows={rep.rows} rowKey={r => String(rep.rows.indexOf(r))} title={name} exportName={name} pageSize={50}
          cols={rep.headers.map((h, i) => ({ key: String(i), label: h, align: isNum(i) ? ('right' as const) : undefined, value: (r: Cell[]) => r[i], render: (r: Cell[]) => (typeof r[i] === 'number' ? Number(r[i]).toLocaleString('en-IN', { maximumFractionDigits: 2 }) : String(r[i] ?? '')) }))}
          footer={rep.total ? <tfoot><tr className="border-t-2 bg-stone-50">{rep.total.map((c, i) => <td key={i} className={`td font-bold ${typeof c === 'number' ? 'text-right' : ''}`}>{typeof c === 'number' ? c.toLocaleString('en-IN', { maximumFractionDigits: 2 }) : c}</td>)}</tr></tfoot> : undefined}
          empty={{ title: 'No data for this report in the selected dates', hint: 'Try a different date range or unit.' }} />
      </div>
    </>
  )
}
void movements
