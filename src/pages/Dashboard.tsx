import { ReactNode, useMemo, useState } from 'react'
import { useNavigate, useOutletContext } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Handshake, HardHat, ChartNoAxesColumn, ArrowDown, ArrowUp, Banknote, Bell, Building2, Droplets, Factory, FileText, Fuel, HandCoins, IndianRupee, Landmark, LineChart, Pickaxe, Plus, Receipt, TrendingUp, Truck, Users, Wallet, Wrench, Zap, BarChart3, Info, Clock, PackageCheck, Coins } from 'lucide-react'
import { ExpenseFormModal } from './Expenses'
import { usePage } from '../lib/hooks'
import { book, dieselStats, partyBalances, pendingPurchases, pendingSales, profitLoss, purchasePaid, salePaid, statusOf } from '../lib/calc'
import type { DateRange } from '../lib/utils'
import { addDays, cx, fmtDate, inRange, lakh, makeRange, money, round2, sum, today, tonsFmt } from '../lib/utils'

const QC: Record<string, string> = {
  rose: 'border-rose-100 bg-rose-50 text-rose-700 hover:border-rose-300', indigo: 'border-indigo-100 bg-indigo-50 text-indigo-700 hover:border-indigo-300',
  amber: 'border-amber-100 bg-amber-50 text-amber-700 hover:border-amber-300', emerald: 'border-emerald-100 bg-emerald-50 text-emerald-700 hover:border-emerald-300',
  sky: 'border-sky-100 bg-sky-50 text-sky-700 hover:border-sky-300', violet: 'border-violet-100 bg-violet-50 text-violet-700 hover:border-violet-300',
}
const TONES: Record<string, [string, string]> = ({
  blue: ['bg-gradient-to-r from-blue-50/80 to-white border-b border-blue-100', 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'],
  indigo: ['bg-gradient-to-r from-indigo-50/80 to-white border-b border-indigo-100', 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/30'],
  green: ['bg-gradient-to-r from-emerald-50/80 to-white border-b border-emerald-100', 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/30'],
  amber: ['bg-gradient-to-r from-amber-50/80 to-white border-b border-amber-100', 'bg-amber-500 text-white shadow-sm shadow-amber-500/30'],
  violet: ['bg-gradient-to-r from-violet-50/80 to-white border-b border-violet-100', 'bg-violet-600 text-white shadow-sm shadow-violet-600/30'],
  sky: ['bg-gradient-to-r from-sky-50/80 to-white border-b border-sky-100', 'bg-sky-600 text-white shadow-sm shadow-sky-600/30'],
})
function Section({ icon, title, action, children, className, tone = 'blue' }: { icon: ReactNode; title: string; action?: ReactNode; children: ReactNode; className?: string; tone?: string }) {
  return (
    <div className={cx('flex flex-col overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_4px_14px_rgba(15,31,71,.10)]', className)}>
      <div className={cx('flex items-center justify-between px-4 py-1 text-slate-800', (TONES[tone] ?? TONES.blue)[0])}><h3 className="flex items-center gap-2.5 whitespace-nowrap text-sm font-bold"><span className={cx('flex h-6 w-6 items-center justify-center rounded-lg', (TONES[tone] ?? TONES.blue)[1])}>{icon}</span>{title}</h3>{action}</div>
      {children}
    </div>
  )
}
const shortDate = (iso: string) => new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
function Spark({ data, color }: { data: number[]; color: string }) {
  const max = Math.max(...data, 1), w = 100, h = 30
  const pts = data.map((v, i) => `${(i / Math.max(data.length - 1, 1)) * w},${h - 3 - (v / max) * (h - 8)}`).join(' ')
  return <svg viewBox={`0 0 ${w} ${h}`} className="h-6 w-11 shrink-0" preserveAspectRatio="none"><polyline points={pts} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
}

/** hover card for the Production Trend chart */
function TrendTip({ active, payload }: { active?: boolean; payload?: any[] }) {
  if (!active || !payload?.length) return null
  const rows = [{ name: 'Mining', color: '#2563eb' }, { name: 'Production', color: '#f59e0b' }].map(r => ({ ...r, v: payload.find(p => p.dataKey === r.name)?.value ?? 0 }))
  return (
    <div className="min-w-[190px] rounded-xl border border-slate-200 bg-white p-3 shadow-[0_10px_30px_rgba(15,31,71,.16)]">
      <p className="mb-2 border-b border-slate-100 pb-2 text-[13px] font-bold text-slate-800">{payload[0].payload.full}</p>
      <div className="space-y-1.5">
        {rows.map(r => (
          <div key={r.name} className="flex items-center justify-between gap-6 text-[13px]">
            <span className="flex items-center gap-2 font-medium text-slate-500"><span className="h-2.5 w-2.5 rounded-full" style={{ background: r.color }} />{r.name}</span>
            <span className="font-bold text-slate-800">{Number(r.v).toLocaleString('en-IN')} <span className="text-xs font-semibold text-slate-400">T</span></span>
          </div>))}
      </div>
    </div>
  )
}

export default function Dashboard() {
  const pg = usePage('dashboard')
  const { d } = pg
  const nav = useNavigate()
  const sc = pg.inScope
  const { range } = useOutletContext<{ range: DateRange }>()
  const [exOpen, setExOpen] = useState(false)
  const [months, setMonths] = useState(6)
  const today0 = today()

  const dayVal = (day: string, kind: string) => {
    const f = (a: any) => a.date === day && sc(a.unitId)
    switch (kind) {
      case 'sales': return sum(d.sales_invoices.filter(f), x => x.total)
      case 'exp': return sum(d.expense_entries.filter(e => f(e) && !e.purchaseId), x => x.amount)
      case 'mining': return sum(d.mining_entries.filter(f), x => x.tons)
      case 'prod': return sum(d.production_entries.filter(f), x => x.totalOutput)
      case 'trips': return sum(d.transport_entries.filter(f), x => x.trips)
      default: return sum(d.diesel_entries.filter(f), x => x.litres)
    }
  }
  const anyOn = (day: string) => ['sales', 'exp', 'mining', 'prod', 'trips', 'diesel'].some(k => dayVal(day, k) > 0)
  let t = today0
  for (let i = 0; i < 60 && !anyOn(t); i++) t = addDays(t, -1)
  if (!anyOn(t)) t = today0
  const kpis = [
    { k: 'sales', label: "Today's Sales", icon: <IndianRupee size={20} />, fmt: (v: number) => lakh(v), bg: '', ic: 'rounded-xl bg-emerald-100 p-1.5 text-emerald-600', lb: 'text-slate-500', sp: '#10b981', go: '/sales' },
    { k: 'exp', label: "Today's Expenses", icon: <Wallet size={20} />, fmt: (v: number) => lakh(v), bg: '', ic: 'rounded-xl bg-rose-100 p-1.5 text-rose-600', lb: 'text-slate-500', sp: '#f43f5e', go: '/expenses' },
    { k: 'mining', label: "Today's Mining", icon: <Pickaxe size={20} />, fmt: (v: number) => `${Math.round(v).toLocaleString('en-IN')} MT`, bg: '', ic: 'rounded-xl bg-amber-100 p-1.5 text-amber-600', lb: 'text-slate-500', sp: '#f59e0b', go: '/mining' },
    { k: 'prod', label: "Today's Production", icon: <Factory size={20} />, fmt: (v: number) => `${Math.round(v).toLocaleString('en-IN')} MT`, bg: '', ic: 'rounded-xl bg-indigo-100 p-1.5 text-indigo-600', lb: 'text-slate-500', sp: '#6366f1', go: '/plant' },
    { k: 'trips', label: "Today's Trips", icon: <Truck size={20} />, fmt: (v: number) => String(v), bg: '', ic: 'rounded-xl bg-sky-100 p-1.5 text-sky-600', lb: 'text-slate-500', sp: '#0ea5e9', go: '/vehicles' },
    { k: 'diesel', label: 'Diesel Consumed', icon: <Fuel size={20} />, fmt: (v: number) => `${Math.round(v).toLocaleString('en-IN')} L`, bg: '', ic: 'rounded-xl bg-orange-100 p-1.5 text-orange-600', lb: 'text-slate-500', sp: '#f97316', go: '/diesel' },
  ].map(c => {
    const series = Array.from({ length: 7 }, (_, i) => dayVal(addDays(t, i - 6), c.k))
    const now = series[6], prev = series[5]
    return { ...c, now, pct: prev > 0 ? ((now - prev) / prev) * 100 : null, series }
  })

  const recv = sum(partyBalances(d, 'customer', sc).filter(x => x.balance > 0), x => x.balance)
  const sup = sum(partyBalances(d, 'supplier', sc).filter(x => x.balance > 0), x => x.balance)
  const con = sum(partyBalances(d, 'contractor', sc).filter(x => x.balance > 0), x => x.balance)
  const stf = partyBalances(d, 'employee', sc).filter(x => x.balance > 0)
  const cash = book(d, 'cash', sc).closing, bank = book(d, 'bank', sc).closing
  const F = { strokeWidth: 1.8 }
  const fin = [
    { label: 'Customer Receivables', v: recv, icon: <Users size={20} {...F} />, c: 'bg-blue-100 text-blue-600 ring-1 ring-blue-200', go: '/payments' },
    { label: 'Supplier Payables', v: sup, icon: <Handshake size={20} {...F} />, c: 'bg-rose-100 text-rose-600 ring-1 ring-rose-200', go: '/payments' },
    { label: 'Contractor Pending', v: con, icon: <HardHat size={20} {...F} />, c: 'bg-amber-100 text-amber-600 ring-1 ring-amber-200', go: '/payments' },
    { label: 'Staff Salary Pending', v: sum(stf, x => x.balance), icon: <Users size={20} {...F} />, c: 'bg-violet-100 text-violet-600 ring-1 ring-violet-200', go: '/staff' },
    { label: 'Cash Balance', v: cash, icon: <Banknote size={20} {...F} />, c: 'bg-emerald-100 text-emerald-600 ring-1 ring-emerald-200', go: '/accounting' },
    { label: 'Bank Balance', v: bank, icon: <Landmark size={20} {...F} />, c: 'bg-sky-100 text-sky-600 ring-1 ring-sky-200', go: '/accounting' },
  ]
  const finMax = Math.max(1, ...fin.map(f => Math.abs(f.v)))
  const FBAR = ['bg-blue-600', 'bg-amber-400', 'bg-red-500', 'bg-violet-500', 'bg-emerald-500', 'bg-sky-500']

  const mUnits = d.manufacturing_units.filter(u => pg.unitIds.includes(u.id) && u.active !== false && u.type === 'manufacturing')
  const unitCard = (u: typeof mUnits[number], i: number) => {
    const one = (id?: string) => id === u.id
    const f = (a: any) => one(a.unitId) && inRange(a.date, range)
    const p = profitLoss(d, one, range)
    const rows: [string, string, ReactNode][] = [
      ['Mining', tonsFmt(Math.round(sum(d.mining_entries.filter(f), x => x.tons))), <Pickaxe size={15} className="text-amber-600" />],
      ['Production', tonsFmt(Math.round(sum(d.production_entries.filter(f), x => x.totalOutput))), <Factory size={15} className="text-indigo-600" />],
      ['Sales', lakh(sum(d.sales_invoices.filter(f), x => x.total)), <IndianRupee size={15} className="text-emerald-600" />],
      ['Expenses', lakh(p.expenses), <Wallet size={15} className="text-rose-600" />],
      ['Trips', String(sum(d.transport_entries.filter(f), x => x.trips)), <Truck size={15} className="text-sky-600" />],
    ]
    return (
      <div key={u.id} className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className={cx('flex items-center justify-between px-3 py-1.5 text-sm font-bold text-white', i % 2 === 0 ? 'bg-gradient-to-r from-blue-700 to-blue-500' : 'bg-gradient-to-r from-teal-700 to-emerald-500')}>
          <span className="truncate">{u.name} – {u.address.split(',')[0]}</span><span className="rounded-full bg-emerald-500 px-2.5 py-0.5 text-xs">Active</span></div>
        <div className="flex flex-1 gap-3 p-3">
          <img src={`${import.meta.env.BASE_URL}img/unit${i % 2 === 0 ? 1 : 2}.jpg`} alt="" className="hidden w-24 shrink-0 self-stretch rounded-lg object-cover sm:block" />
          <div className="flex flex-1 flex-col justify-between py-0.5 text-[13px]">{rows.map(([l, v, ic]) => <div key={l} className="flex items-center gap-2"><span className="w-4">{ic}</span><span className="flex-1 text-slate-600">{l}</span><b className="whitespace-nowrap">{v}</b></div>)}</div>
        </div>
      </div>
    )
  }

  const trend = useMemo(() => {
    const out: { m: string; full: string; Mining: number; Production: number }[] = []
    const now = new Date()
    for (let i = months - 1; i >= 0; i--) {
      const dt = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`
      const f = (a: any) => a.date.startsWith(key) && sc(a.unitId)
      out.push({ m: dt.toLocaleString('en', { month: 'short' }), full: dt.toLocaleString('en', { month: 'long', year: 'numeric' }), Mining: Math.round(sum(d.mining_entries.filter(f), x => x.tons)), Production: Math.round(sum(d.production_entries.filter(f), x => x.totalOutput)) })
    }
    return out
  }, [d, months, sc])

  const ps = pendingSales(d, sc), pp = pendingPurchases(d, sc)
  const expiring = d.vehicles.filter(v => sc(v.unitId) && v.insuranceExpiry && v.insuranceExpiry <= addDays(today0, 30))
  const diesel = dieselStats(d, sc)
  const alerts: [ReactNode, string, string | number, string, string][] = [
    [<span className="flex h-6 w-6 items-center justify-center rounded-md bg-rose-100 text-rose-600"><Truck size={16} /></span>, 'Supplier Payments Due', pp.length, pp.length ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700', '/payments'],
    [<span className="flex h-6 w-6 items-center justify-center rounded-md bg-amber-100 text-amber-600"><Users size={16} /></span>, 'Customer Outstanding Bills', ps.length, 'bg-amber-100 text-amber-800', '/payments'],
    [<span className="flex h-6 w-6 items-center justify-center rounded-md bg-violet-100 text-violet-600"><FileText size={16} /></span>, 'Staff Salaries Pending', stf.length, 'bg-slate-100 text-slate-700', '/staff'],
    [<span className="flex h-6 w-6 items-center justify-center rounded-md bg-sky-100 text-sky-600"><Wrench size={16} /></span>, 'Vehicle Insurance Due', expiring.length, expiring.length ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700', '/vehicles'],
    [<span className="flex h-6 w-6 items-center justify-center rounded-md bg-orange-100 text-orange-600"><Info size={16} /></span>, 'Diesel Stock Low (< 500L)', diesel.stock < 500 ? 'Yes' : 'No', diesel.stock < 500 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-700', '/diesel'],
  ]
  const recent = useMemo(() => {
    const r: { date: string; text: string; amount: number; status: string; at: string }[] = []
    for (const i of d.sales_invoices.filter(i => sc(i.unitId))) r.push({ date: i.date, text: 'Customer Invoice', amount: i.total, status: statusOf(salePaid(d, i), i.total), at: i.createdAt || i.date })
    for (const i of d.purchase_invoices.filter(i => sc(i.unitId))) r.push({ date: i.date, text: i.category === 'Diesel' ? 'Diesel Purchase' : 'Supplier Bill', amount: i.total, status: statusOf(purchasePaid(d, i), i.total), at: i.createdAt || i.date })
    for (const e of d.expense_entries.filter(e => sc(e.unitId))) r.push({ date: e.date, text: e.category, amount: e.amount, status: 'Paid', at: e.createdAt || e.date })
    for (const s of d.salary_entries.filter(s => sc(s.unitId) && s.type === 'payment')) r.push({ date: s.date, text: 'Staff Payment', amount: s.amount, status: 'Paid', at: s.createdAt || s.date })
    return r.sort((a, b) => b.date.localeCompare(a.date) || b.at.localeCompare(a.at)).slice(0, 4)
  }, [d, sc])
  const stTone = (s: string) => (s === 'Paid' ? 'bg-emerald-100 text-emerald-700' : s === 'Partly Paid' ? 'bg-violet-100 text-violet-700' : 'bg-amber-100 text-amber-800')

  const thisM = makeRange('month')
  const prevStart = (() => { const x = new Date(); x.setMonth(x.getMonth() - 1, 1); return x })()
  const prevKey = `${prevStart.getFullYear()}-${String(prevStart.getMonth() + 1).padStart(2, '0')}`
  const pNow = profitLoss(d, sc, thisM).profit
  const pPrev = profitLoss(d, sc, { key: 'custom', from: `${prevKey}-01`, to: `${prevKey}-31` }).profit
  const pPct = pPrev > 0 ? ((pNow - pPrev) / pPrev) * 100 : null

  const quick: [string, ReactNode, string, string, ModuleKeyT][] = [
    ['Add Expense', <Wallet size={22} />, 'expense', 'rose', 'expenses'],
    ['Create Invoice', <FileText size={22} />, '/sales?new=1', 'indigo', 'sales'],
    ['Mining Entry', <Pickaxe size={22} />, '/mining?add=1', 'amber', 'mining'],
    ['Production Entry', <Factory size={22} />, '/plant?add=1', 'emerald', 'plant'],
    ['Add Trip', <Truck size={22} />, '/vehicles?add=1', 'sky', 'vehicles'],
    ['Record Payment', <Coins size={22} />, '/payments', 'violet', 'payments'],
  ]

  const quickBtns = quick.filter(([, , , , m]) => pg.can(m, 'add') || m === 'payments' && pg.can('payments')).map(([label, ic, to, grad]) => (
    <button key={label} onClick={() => (to === 'expense' ? setExOpen(true) : nav(to))} className={cx('flex flex-col items-center justify-center gap-1 whitespace-nowrap rounded-xl border px-2 py-1.5 text-[13px] font-bold transition hover:-translate-y-0.5 hover:shadow-md active:scale-95', QC[grad])}>{ic}{label}</button>
  ))

  return (
    <div className="flex min-h-full flex-col gap-3">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {kpis.map(c => {
          const bad = c.pct !== null && (c.k === 'exp' || c.k === 'diesel' ? c.pct > 0 : c.pct < 0)
          return (
            <button key={c.k} onClick={() => nav(c.go)} title={`${c.label}: compared with the previous day`} className={cx('rounded-2xl border border-slate-200/80 bg-white px-3.5 py-2 text-left shadow-[0_2px_8px_rgba(15,31,71,.06)] transition hover:-translate-y-px hover:shadow-md', c.bg)}>
              <div className="flex items-center justify-between gap-2"><p className="truncate text-[12px] font-semibold leading-tight text-slate-500">{c.label}</p><span className={cx('shrink-0 [&>svg]:h-4 [&>svg]:w-4', c.ic.replace('p-1.5', 'p-1.5'))}>{c.icon}</span></div>
              <div className="flex items-end justify-between gap-1"><p className="whitespace-nowrap text-[20px] font-extrabold leading-tight text-slate-900">{c.fmt(c.now)}</p><Spark data={c.series} color={c.sp} /></div>
              <div className="mt-0.5 flex items-center gap-1.5 text-[11px]">
                {c.pct === null ? <span className="text-slate-400">No earlier data</span> : <><span className={cx('flex items-center gap-0.5 rounded-full px-1.5 py-px font-bold', bad ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-700')}>{c.pct >= 0 ? <ArrowUp size={11} /> : <ArrowDown size={11} />}{Math.abs(Math.round(c.pct))}%</span><span className="text-slate-400">vs yesterday</span></>}
              </div>
            </button>
          )
        })}
      </div>


      <div className="grid gap-3 xl:grid-cols-[40fr_60fr]">
        <Section icon={<ChartNoAxesColumn size={16} strokeWidth={3} />} title="Financial Overview" tone="blue" action={<button onClick={() => nav('/accounting')} className="whitespace-nowrap text-[13px] font-bold text-blue-600 hover:text-blue-800">View Details →</button>}>
          <div className="grid flex-1 grid-cols-1 content-center gap-1.5 p-2 min-[420px]:grid-cols-2">
            {fin.map((f, n) => {
              const pct = Math.max(4, Math.round((Math.abs(f.v) / finMax) * 100))
              const tag = n < 4 ? (pct >= 66 ? ['High', 'text-red-600'] : pct >= 25 ? ['Normal', 'text-emerald-600'] : ['Low', 'text-emerald-600']) : null
              return (
                <button key={f.label} onClick={() => nav(f.go)} className="rounded-xl border border-slate-100 bg-slate-50/60 flex flex-col justify-center px-3 pb-1.5 pt-1 text-left transition hover:border-blue-200 hover:bg-white hover:shadow-sm">
                  <span className="flex items-center gap-3">
                    <span className={cx('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', f.c)}>{f.icon}</span>
                    <span className="min-w-0 flex-1"><span className="block truncate text-[12px] font-medium leading-tight text-slate-500">{f.label}</span>
                      <span className="flex items-baseline justify-between gap-2"><b className="whitespace-nowrap text-[16px] font-extrabold leading-tight text-slate-900">{lakh(f.v)}</b>{tag && <span className={cx('text-[12px] font-bold', tag[1])}>{tag[0]}</span>}</span></span>
                  </span>
                  {tag && <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-slate-200"><span className={cx('block h-full rounded-full', FBAR[n])} style={{ width: `${pct}%` }} /></span>}
                </button>
              )
            })}
          </div>
        </Section>
        {mUnits.length === 1 ? (
          <div className="grid flex-1 gap-3 lg:grid-cols-2">{mUnits.map(unitCard)}
            <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-3 shadow-[0_4px_14px_rgba(15,31,71,.10)]">
              <p className="mb-2 text-sm font-bold text-slate-800">Quick Actions</p>
              <div className="grid flex-1 grid-cols-2 gap-2.5">{quickBtns}</div>
            </div>
          </div>
        ) : (
        <Section icon={<Building2 size={15} />} title="Manufacturing Units Summary" tone="indigo" >
          <div className="grid flex-1 gap-3 p-2.5 md:grid-cols-2">{mUnits.map(unitCard)}</div>
        </Section>
        )}
      </div>

      <div className="grid flex-1 gap-3 xl:grid-cols-[38fr_29fr_33fr]">
        <Section icon={<BarChart3 size={15} />} title="Production Trend" tone="green" action={<div className="flex rounded-lg bg-slate-100 p-0.5 text-xs font-bold">{[3, 6, 12].map(m => <button key={m} onClick={() => setMonths(m)} className={cx('rounded-md px-2.5 py-1', months === m ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900')}>{m === 12 ? '1Y' : `${m}M`}</button>)}</div>}>
          <div className="min-h-32 flex-1 p-1"><ResponsiveContainer width="100%" height="100%"><BarChart data={trend} margin={{ left: 0, right: 8 }}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="m" tick={{ fontSize: 12 }} /><YAxis tick={{ fontSize: 11 }} tickFormatter={(v: number) => (v >= 1000 ? `${+(v / 1000).toFixed(1)}k` : String(v))} width={40} axisLine={false} tickLine={false} /><Tooltip content={<TrendTip />} cursor={{ fill: 'rgba(37,99,235,.06)' }} /><Legend iconType="circle" iconSize={8} /><Bar dataKey="Mining" fill="#2563eb" radius={[4, 4, 0, 0]} /><Bar dataKey="Production" fill="#f59e0b" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div>
        </Section>
        <Section icon={<Bell size={15} />} title="Pending Payments & Alerts" tone="amber" action={<button onClick={() => nav('/payments')} className="whitespace-nowrap text-xs font-semibold text-blue-600 hover:text-blue-800">View All →</button>}>
          <div className="flex flex-1 flex-col divide-y divide-slate-100">{alerts.map(([ic, label, n, tone, go]) => <button key={label} onClick={() => nav(go)} className="flex w-full flex-1 items-center gap-2.5 px-3 py-0 text-left hover:bg-slate-50"><span>{ic}</span><span className="flex-1 text-[13px] font-semibold leading-tight">{label}</span><span className={cx('min-w-9 rounded-full px-2.5 text-center text-[13px] font-bold', tone)}>{n}</span></button>)}</div>
        </Section>
        <Section icon={<Clock size={15} />} title="Recent Transactions" tone="violet" action={<button onClick={() => nav('/accounting')} className="whitespace-nowrap text-xs font-semibold text-blue-600 hover:text-blue-800">View All →</button>}>
          <div className="flex-1 overflow-hidden"><table className="h-full w-full text-xs"><thead><tr className="text-left text-xs text-slate-500"><th className="px-2 py-2">Date</th><th className="px-2 py-2">Particulars</th><th className="px-2 py-2 text-right">Amount</th><th className="px-2 py-2">Status</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{recent.map((r, i) => <tr key={i}><td className="whitespace-nowrap px-2 py-1.5">{shortDate(r.date)}</td><td className="whitespace-nowrap px-2 py-1.5">{r.text}</td><td className="whitespace-nowrap px-2 py-1.5 text-right font-semibold">{money(Math.round(r.amount))}</td><td className="px-2 py-1.5"><span className={cx('rounded-full px-2 py-0.5 text-[11px] font-bold', stTone(r.status))}>{r.status === 'Partly Paid' ? 'Partial' : r.status}</span></td></tr>)}
              {recent.length === 0 && <tr><td colSpan={4} className="px-3 py-6 text-center text-slate-500">No transactions yet</td></tr>}</tbody></table></div>
        </Section>
      </div>

      <div className={cx('grid gap-3', mUnits.length > 1 && 'xl:grid-cols-[75fr_25fr]')}>
        {mUnits.length > 1 && <Section icon={<Zap size={15} />} title="Quick Actions" tone="sky" >
          <div className="grid grid-cols-2 gap-2.5 p-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {quickBtns}
          </div>
        </Section>}
        <div className="relative flex items-center gap-4 overflow-hidden rounded-2xl bg-gradient-to-br from-blue-700 via-blue-600 to-indigo-500 px-4 py-2.5 text-white shadow-lg">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15"><LineChart size={24} /></span>
          <div className="min-w-0"><p className="truncate text-[13px] font-bold text-blue-100">{pNow >= 0 ? 'Business is on track!' : 'Costs are higher than income'}</p>
            <p className={cx('text-xl font-extrabold leading-tight', pNow >= 0 ? 'text-emerald-300' : 'text-red-300')}>{lakh(pNow)} {pPct !== null && <span className="text-sm">{pPct >= 0 ? '↑' : '↓'} {Math.abs(Math.round(pPct))}%</span>}</p>
            <p className="text-[11px] text-blue-100">Total Profit (This Month)</p></div>
        </div>
      </div>
      <ExpenseFormModal pg={pg} open={exOpen} onClose={() => setExOpen(false)} />
    </div>
  )
}
type ModuleKeyT = import('../types').ModuleKey
void Plus; void Receipt; void Droplets; void PackageCheck
