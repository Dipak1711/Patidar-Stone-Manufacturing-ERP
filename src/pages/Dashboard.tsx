import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AlertTriangle, ArrowDownLeft, ArrowUpRight, Banknote, Factory, Fuel, IndianRupee, Pickaxe, Plus, Receipt, Truck, Users, Wallet, FileText, Route } from 'lucide-react'
import { Badge, Button, Card, PageHeader, RangeFilter, StatCard } from '../components/ui'
import { ExpenseFormModal } from './Expenses'
import { usePage } from '../lib/hooks'
import { dieselStats, movements, partyBalances, pendingPurchases, pendingSales } from '../lib/calc'
import { addDays, fmtDate, inRange, makeRange, money, round2, sum, today, tonsFmt, groupSum } from '../lib/utils'

const PIE = ['#d97706', '#0f766e', '#475569', '#b91c1c', '#7c3aed', '#0369a1', '#65a30d', '#be185d', '#a16207', '#0e7490']

export default function Dashboard() {
  const pg = usePage('dashboard')
  const { d } = pg
  const nav = useNavigate()
  const [range, setRange] = useState(makeRange('today'))
  const [exOpen, setExOpen] = useState(false)
  const t = today()
  const sc = pg.inScope
  const R = (arr: any[]) => arr.filter(x => sc(x.unitId) && inRange(x.date, range))
  const T = (arr: any[]) => arr.filter(x => sc(x.unitId) && x.date === t)
  const prod = R(d.production_entries), mining = R(d.mining_entries), sales = R(d.sales_invoices), exps = R(d.expense_entries).filter(e => !e.purchaseId)
  const trips = R(d.transport_entries), dieselIss = R(d.diesel_entries)
  const diesel = dieselStats(d, sc)
  const salaryPaid = sum(R(d.salary_entries).filter(s => s.type === 'payment' || s.type === 'advance'), s => s.amount)
  const staffExp = salaryPaid + sum(exps.filter(e => e.category === 'Staff Expenses'), e => e.amount)
  const recv = sum(partyBalances(d, 'customer', sc).filter(x => x.balance > 0), x => x.balance)
  const payable = sum([...partyBalances(d, 'supplier', sc), ...partyBalances(d, 'contractor', sc), ...partyBalances(d, 'employee', sc)].filter(x => x.balance > 0), x => x.balance)
  const ps = pendingSales(d, sc), pp = pendingPurchases(d, sc)
  const overdueC = ps.filter(x => x.overdueDays > 0), dueS = pp.filter(x => x.dueDate <= addDays(t, 2))
  const expiring = d.vehicles.filter(v => sc(v.unitId) && v.insuranceExpiry && v.insuranceExpiry <= addDays(t, 30))
  const recent = useMemo(() => movements(d, sc).slice(-8).reverse(), [d, sc])

  // chart series
  const end = range.to < t ? range.to : t
  const startMin = addDays(end, -29)
  const start = range.from > startMin ? range.from : startMin
  const series = useMemo(() => {
    const out: { day: string; label: string; production: number; mining: number; sales: number; expenses: number }[] = []
    for (let day = start; day <= end; day = addDays(day, 1)) {
      const f = (a: any) => a.date === day && sc(a.unitId)
      out.push({ day, label: day.slice(8) + '/' + day.slice(5, 7), production: round2(sum(d.production_entries.filter(f), x => x.totalOutput)), mining: round2(sum(d.mining_entries.filter(f), x => x.tons)),
        sales: round2(sum(d.sales_invoices.filter(f), x => x.total)), expenses: round2(sum(d.expense_entries.filter(e => f(e) && !e.purchaseId), x => x.amount)) })
    }
    return out
  }, [d, start, end, sc])
  const catData = [...groupSum(exps, e => e.category, e => e.amount)].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 8)
  const q = (to: string, label: string, icon: any, m: any, tone = '') => pg.can(m) && pg.can(m, 'add') && (
    <button key={to} onClick={() => (to === 'expense' ? setExOpen(true) : nav(to))} className="flex flex-col items-center gap-1.5 rounded-xl border border-stone-200 bg-white p-3 text-center text-[13px] font-semibold text-stone-700 shadow-sm transition hover:border-brand-400 hover:bg-amber-50 active:scale-95">
      <span className={`rounded-lg p-2 ${tone || 'bg-amber-100 text-amber-700'}`}>{icon}</span>{label}</button>)

  return (
    <>
      <PageHeader title="Business Dashboard" subtitle={`Showing: ${pg.scopeUnitIds.length === pg.units.length ? 'All Units Together' : pg.scopeUnitIds.map(id => d.manufacturing_units.find(u => u.id === id)?.name).join(', ')}`} />
      <div className="mb-4 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {q('expense', 'Add Expense', <Wallet size={20} />, 'expenses')}
        {q('/mining?add=1', 'Mining Entry', <Pickaxe size={20} />, 'mining', 'bg-stone-200 text-stone-700')}
        {q('/plant?add=1', 'Production', <Factory size={20} />, 'plant', 'bg-sky-100 text-sky-700')}
        {q('/vehicles?add=1', 'Add Trip', <Truck size={20} />, 'vehicles', 'bg-emerald-100 text-emerald-700')}
        {q('/diesel?add=1', 'Give Diesel', <Fuel size={20} />, 'diesel', 'bg-red-100 text-red-700')}
        {q('/sales?new=1', 'Sales Bill', <FileText size={20} />, 'sales')}
        {q('/purchases?new=1', 'Supplier Bill', <Receipt size={20} />, 'purchases', 'bg-stone-200 text-stone-700')}
      </div>
      <div className="mb-4"><RangeFilter value={range} onChange={setRange} /></div>

      {(overdueC.length > 0 || dueS.length > 0 || expiring.length > 0 || diesel.stock < 300) && (
        <div className="mb-4 space-y-1.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          {overdueC.length > 0 && <p className="flex items-center gap-2"><AlertTriangle size={16} /><b>{overdueC.length} customer bill(s)</b> are overdue — {money(sum(overdueC, x => x.pending))} to collect. <button className="font-bold underline" onClick={() => nav('/payments')}>See reminders</button></p>}
          {dueS.length > 0 && <p className="flex items-center gap-2"><AlertTriangle size={16} /><b>{dueS.length} supplier bill(s)</b> are due now / overdue — {money(sum(dueS, x => x.pending))} to pay.</p>}
          {diesel.stock < 300 && <p className="flex items-center gap-2"><AlertTriangle size={16} />Diesel stock is low: <b>{round2(diesel.stock)} L</b>.</p>}
          {expiring.length > 0 && <p className="flex items-center gap-2"><AlertTriangle size={16} />Insurance expiring within 30 days: {expiring.map(v => v.regNo).join(', ')}</p>}
        </div>
      )}

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total Production" value={tonsFmt(sum(prod, p => p.totalOutput))} sub={`Today: ${tonsFmt(sum(T(d.production_entries), p => p.totalOutput))}`} icon={<Factory size={20} />} />
        <StatCard label="Total Sales" value={money(sum(sales, s => s.total))} sub={`Today: ${money(sum(T(d.sales_invoices), s => s.total))}`} icon={<IndianRupee size={20} />} tone="green" />
        <StatCard label="Total Expenses" value={money(sum(exps, e => e.amount))} sub={`Today: ${money(sum(T(d.expense_entries).filter(e => !e.purchaseId), e => e.amount))}`} icon={<Wallet size={20} />} tone="red" />
        <StatCard label="Pending Payments" value={money(recv + payable)} sub="Receivable + Payable" icon={<Banknote size={20} />} tone="amber" onClick={() => nav('/payments')} />
        <StatCard label="Receivables (to get)" value={money(recv)} sub={`${ps.length} open bills`} icon={<ArrowDownLeft size={20} />} tone="green" onClick={() => nav('/payments')} />
        <StatCard label="Payables (to give)" value={money(payable)} sub="Suppliers, contractors, staff" icon={<ArrowUpRight size={20} />} tone="red" onClick={() => nav('/payments')} />
        <StatCard label="Diesel" value={`${round2(sum(dieselIss, e => e.litres))} L`} sub={`${money(sum(dieselIss, e => e.litres) * diesel.avgRate)} · Stock ${round2(diesel.stock)} L`} icon={<Fuel size={20} />} tone="blue" />
        <StatCard label="Staff Expenses" value={money(staffExp)} sub="Salary, advances, allowances" icon={<Users size={20} />} tone="stone" />
      </div>

      <div className="mb-4 grid gap-3 lg:grid-cols-3">
        <Card title="Mining Operations"><div className="grid grid-cols-2 gap-3 p-4 text-sm"><div><p className="text-stone-500">Excavated</p><p className="text-lg font-bold">{tonsFmt(sum(mining, m => m.tons))}</p></div><div><p className="text-stone-500">Contractor cost</p><p className="text-lg font-bold">{money(sum(mining, m => m.amount))}</p></div><div><p className="text-stone-500">Today</p><p className="font-semibold">{tonsFmt(sum(T(d.mining_entries), m => m.tons))}</p></div><div><p className="text-stone-500">Entries</p><p className="font-semibold">{mining.length}</p></div></div></Card>
        <Card title="Plant Production"><div className="grid grid-cols-2 gap-3 p-4 text-sm"><div><p className="text-stone-500">Raw received</p><p className="text-lg font-bold">{tonsFmt(sum(prod, p => p.rawTons))}</p></div><div><p className="text-stone-500">Finished output</p><p className="text-lg font-bold">{tonsFmt(sum(prod, p => p.totalOutput))}</p></div><div><p className="text-stone-500">Yield</p><p className="font-semibold">{sum(prod, p => p.rawTons) ? `${round2((sum(prod, p => p.totalOutput) / sum(prod, p => p.rawTons)) * 100)}%` : '—'}</p></div><div><p className="text-stone-500">Today</p><p className="font-semibold">{tonsFmt(sum(T(d.production_entries), p => p.totalOutput))}</p></div></div></Card>
        <Card title="Truck Operations"><div className="grid grid-cols-2 gap-3 p-4 text-sm"><div><p className="text-stone-500">Trips</p><p className="text-lg font-bold">{sum(trips, x => x.trips)}</p></div><div><p className="text-stone-500">Material moved</p><p className="text-lg font-bold">{tonsFmt(sum(trips, x => x.tons * x.trips))}</p></div><div><p className="text-stone-500">Carting income</p><p className="font-semibold">{money(sum(trips.filter(x => x.kind === 'carting'), x => x.amount))}</p></div><div><p className="text-stone-500">Active vehicles</p><p className="font-semibold">{new Set(trips.map(x => x.vehicleId)).size}</p></div></div></Card>
      </div>

      <div className="mb-4 grid gap-3 lg:grid-cols-3">
        <Card title="Production & Mining (tons per day)" className="lg:col-span-2"><div className="h-64 p-3"><ResponsiveContainer><BarChart data={series} margin={{ left: -10 }}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="label" tick={{ fontSize: 11 }} interval="preserveStartEnd" /><YAxis tick={{ fontSize: 11 }} /><Tooltip /><Legend /><Bar dataKey="mining" name="Mining (T)" fill="#78716c" radius={[3, 3, 0, 0]} /><Bar dataKey="production" name="Production (T)" fill="#d97706" radius={[3, 3, 0, 0]} /></BarChart></ResponsiveContainer></div></Card>
        <Card title="Expenses by Category"><div className="h-64 p-3">{catData.length === 0 ? <p className="pt-20 text-center text-stone-500">No expenses in this period</p> : <ResponsiveContainer><PieChart><Pie data={catData} dataKey="value" nameKey="name" innerRadius={42} outerRadius={80} paddingAngle={2}>{catData.map((_, i) => <Cell key={i} fill={PIE[i % PIE.length]} />)}</Pie><Tooltip formatter={(v: any) => money(Number(v))} /></PieChart></ResponsiveContainer>}</div></Card>
      </div>
      <Card title="Sales vs Expenses (₹ per day)" className="mb-4"><div className="h-60 p-3"><ResponsiveContainer><AreaChart data={series} margin={{ left: 0 }}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="label" tick={{ fontSize: 11 }} interval="preserveStartEnd" /><YAxis tick={{ fontSize: 11 }} tickFormatter={v => (v >= 1000 ? `${v / 1000}k` : v)} /><Tooltip formatter={(v: any) => money(Number(v))} /><Legend /><Area dataKey="sales" name="Sales" stroke="#047857" fill="#34d399" fillOpacity={0.3} /><Area dataKey="expenses" name="Expenses" stroke="#b91c1c" fill="#f87171" fillOpacity={0.25} /></AreaChart></ResponsiveContainer></div></Card>

      <div className="grid gap-3 lg:grid-cols-3">
        <Card title="Recent Transactions" action={<button className="text-sm font-semibold text-brand-700" onClick={() => nav('/accounting')}>View all</button>}>
          {recent.length === 0 ? <p className="p-5 text-center text-sm text-stone-500">No transactions yet.</p> : <div className="divide-y divide-stone-100">{recent.map(m => <div key={m.id} className="flex items-center gap-3 px-4 py-2.5 text-sm"><div className="min-w-0 flex-1"><p className="truncate">{m.desc}</p><p className="text-xs text-stone-500">{fmtDate(m.date)} · {m.mode}</p></div><b className={m.dir === 'in' ? 'text-emerald-700' : 'text-red-600'}>{m.dir === 'in' ? '+' : '-'}{money(m.amount)}</b></div>)}</div>}
        </Card>
        <Card title="Pending Supplier Payments" action={<button className="text-sm font-semibold text-brand-700" onClick={() => nav('/payments')}>View all</button>}>
          {pp.length === 0 ? <p className="p-5 text-center text-sm text-stone-500">All supplier bills are paid.</p> : <div className="divide-y divide-stone-100">{pp.sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 6).map(p => <div key={p.id} className="flex items-center gap-3 px-4 py-2.5 text-sm"><div className="min-w-0 flex-1"><p className="truncate font-medium">{p.party}</p><p className="text-xs text-stone-500">Bill {p.invoiceNo} · {p.overdueDays > 0 ? <span className="font-semibold text-red-600">{p.overdueDays} days overdue</span> : `due ${fmtDate(p.dueDate)}`}</p></div><b>{money(p.pending)}</b></div>)}</div>}
        </Card>
        <Card title="Pending Customer Payments" action={<button className="text-sm font-semibold text-brand-700" onClick={() => nav('/payments')}>View all</button>}>
          {ps.length === 0 ? <p className="p-5 text-center text-sm text-stone-500">All customer bills are received.</p> : <div className="divide-y divide-stone-100">{ps.sort((a, b) => b.overdueDays - a.overdueDays).slice(0, 6).map(p => <div key={p.id} className="flex items-center gap-3 px-4 py-2.5 text-sm"><div className="min-w-0 flex-1"><p className="truncate font-medium">{p.party}</p><p className="text-xs text-stone-500">Bill {p.invoiceNo} · {p.overdueDays > 0 ? <span className="font-semibold text-red-600">{p.overdueDays} days overdue</span> : `due ${fmtDate(p.dueDate)}`}</p></div><b>{money(p.pending)}</b></div>)}</div>}
        </Card>
      </div>
      <ExpenseFormModal pg={pg} open={exOpen} onClose={() => setExOpen(false)} />
    </>
  )
}
void Badge; void Button; void Plus; void Route
