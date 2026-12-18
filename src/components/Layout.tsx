import { ReactNode, useMemo, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { BarChart3, Bell, TrendingUp, CalendarDays, BookOpen, Building2, ChevronDown, ChevronRight, DatabaseBackup, Factory, FileText, HandCoins, LayoutDashboard, LogOut, Menu, Package, Pickaxe, Route, ShieldCheck, Truck, Users, Wallet, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAuth, ROLE_LABEL } from '../lib/auth'
import { useAll } from '../lib/store'
import type { ModuleKey } from '../types'
import { cx, addDays, today, makeRange } from '../lib/utils'
import type { RangeKey } from '../lib/utils'
import { dieselStats, pendingPurchases, pendingSales } from '../lib/calc'

const NAV: { to: string; label: string; icon: ReactNode; m: ModuleKey }[] = [
  { to: '/', label: 'Dashboard', icon: <LayoutDashboard size={18} />, m: 'dashboard' },
  { to: '/units', label: 'Company & Units', icon: <Building2 size={18} />, m: 'units' },
  { to: '/mining', label: 'Mining Management', icon: <Pickaxe size={18} />, m: 'mining' },
  { to: '/plant', label: 'Production Management', icon: <Factory size={18} />, m: 'plant' },
  { to: '/vehicles', label: 'Vehicle & Diesel', icon: <Truck size={18} />, m: 'vehicles' },
  { to: '/staff', label: 'Staff & Salary', icon: <Users size={18} />, m: 'staff' },
  { to: '/expenses', label: 'Daily Expenses', icon: <Wallet size={18} />, m: 'expenses' },
  { to: '/purchases', label: 'Purchase & Suppliers', icon: <Package size={18} />, m: 'purchases' },
  { to: '/sales', label: 'Sales & Customers', icon: <FileText size={18} />, m: 'sales' },
  { to: '/accounting', label: 'Accounting & Ledgers', icon: <BookOpen size={18} />, m: 'accounting' },
  { to: '/payments', label: 'Payments', icon: <HandCoins size={18} />, m: 'payments' },
  { to: '/transport', label: 'Transportation', icon: <Route size={18} />, m: 'transport' },
  { to: '/reports', label: 'Reports & Analytics', icon: <BarChart3 size={18} />, m: 'reports' },
  { to: '/users', label: 'User Management', icon: <ShieldCheck size={18} />, m: 'users' },
  { to: '/backup', label: 'Backup & Restore', icon: <DatabaseBackup size={18} />, m: 'backup' },
]

export function Skyline({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 600 160" preserveAspectRatio="xMaxYMax slice" aria-hidden>
      <defs>
        <linearGradient id="skA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#bfdbfe" /><stop offset="1" stopColor="#e0f2fe" /></linearGradient>
        <linearGradient id="skB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#94a3b8" /><stop offset="1" stopColor="#64748b" /></linearGradient>
      </defs>
      <rect width="600" height="160" fill="url(#skA)" opacity=".55" />
      <path d="M0 110 L70 55 L110 85 L170 35 L240 95 L300 60 L380 100 L460 40 L540 90 L600 60 L600 160 L0 160Z" fill="url(#skB)" opacity=".55" />
      <path d="M0 135 L90 95 L160 120 L250 85 L330 125 L420 100 L520 130 L600 105 L600 160 L0 160Z" fill="#475569" opacity=".7" />
      <g stroke="#e2e8f0" strokeWidth="3" fill="none" opacity=".9"><path d="M250 128 L470 30" /><path d="M254 138 L474 40" /></g>
      <g stroke="#cbd5e1" strokeWidth="1.5" opacity=".9">{Array.from({ length: 14 }, (_, i) => <path key={i} d={`M${262 + i * 15} ${123 - i * 6.6} L${266 + i * 15} ${134 - i * 6.6}`} />)}</g>
      <g fill="#e2e8f0" opacity=".9"><rect x="400" y="48" width="44" height="30" /><rect x="470" y="22" width="34" height="22" /><rect x="478" y="60" width="60" height="70" /><rect x="236" y="104" width="42" height="40" /></g>
      <g stroke="#94a3b8" strokeWidth="2" opacity=".9"><path d="M430 78 L430 130 M455 66 L455 130 M505 44 L505 130" /></g>
      <path d="M200 160 L250 125 L300 160Z M360 160 L410 130 L470 160Z M520 160 L560 128 L600 150 L600 160Z" fill="#a8a29e" opacity=".9" />
    </svg>
  )
}

export function Quarry({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 260 130" preserveAspectRatio="xMidYMax slice" aria-hidden>
      <defs><linearGradient id="qg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0b2a5b" stopOpacity="0" /><stop offset="1" stopColor="#0b2a5b" /></linearGradient></defs>
      <path d="M0 130 L0 80 L60 58 L120 78 L190 50 L260 84 L260 130Z" fill="#64748b" />
      <path d="M0 130 L0 100 L50 88 L110 104 L170 84 L260 108 L260 130Z" fill="#a8a29e" />
      <g fill="#f59e0b"><path d="M150 108 L186 108 L192 96 L214 96 L214 108 L220 112 L146 112Z" /><path d="M192 96 L208 62 L214 64 L200 96Z" /><path d="M208 62 L240 70 L238 76 L206 70Z" /><path d="M238 70 L246 82 L238 86 L232 74Z" /><rect x="170" y="86" width="22" height="12" rx="2" /></g>
      <g fill="#1f2937"><rect x="146" y="112" width="74" height="9" rx="4" /></g>
      <rect width="260" height="130" fill="url(#qg)" opacity=".35" />
    </svg>
  )
}

export default function Layout() {
  const { user, can, logout, unitIds, scope, setScope, scopeFn } = useAuth()
  const d = useAll()
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  const [menu, setMenu] = useState(false)
  const [rangeKey, setRangeKey] = useState<RangeKey>('month')
  const loc = useLocation()
  const range = useMemo(() => makeRange(rangeKey), [rangeKey])
  const myUnits = d.manufacturing_units.filter(u => unitIds.includes(u.id))
  const effective = scope === 'all' || !unitIds.includes(scope) ? 'all' : scope
  const company = d.company_settings[0]?.companyName || 'Patidar Stone Manufacturing'
  const alerts = useMemo(() => {
    const t = today()
    return pendingSales(d, scopeFn).filter(x => x.overdueDays > 0).length + pendingPurchases(d, scopeFn).filter(x => x.dueDate <= addDays(t, 2)).length + (dieselStats(d, scopeFn).stock < 500 ? 1 : 0)
  }, [d, scopeFn])
  const initials = (user?.name || 'U').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()

  const sub: Record<string, { to: string; label: string; m: ModuleKey }[]> = {
    '/vehicles': [{ to: '/vehicles', label: 'Trucks & Trips', m: 'vehicles' }, { to: '/diesel', label: 'Diesel Stock & Issue', m: 'diesel' }],
  }
  const links = (
    <nav className="flex-1 space-y-0.5 overflow-y-auto overflow-x-hidden px-3 py-2 scroll-thin">
      {NAV.filter(i => can(i.m)).map(i => {
        const kids = (sub[i.to] || []).filter(k => can(k.m))
        const group = kids.some(k => loc.pathname.startsWith(k.to))
        return (
          <div key={i.to}>
            <NavLink to={i.to} end={i.to === '/'} onClick={() => setOpen(false)}
              className={({ isActive }) => cx('flex items-center gap-2.5 rounded-xl px-2.5 py-[7px] text-[12.5px] font-semibold leading-tight whitespace-nowrap [&>svg]:shrink-0 transition', isActive || group ? 'bg-gradient-to-r from-blue-600 to-blue-500 text-white shadow-lg shadow-blue-900/40' : 'text-slate-200 hover:bg-white/10')}>
              {i.icon}<span className="flex-1">{i.label}</span>{i.to !== '/' && <ChevronRight size={15} className={cx('opacity-60 transition', group && 'rotate-90')} />}
            </NavLink>
            {group && <div className="ml-9 mt-1 space-y-0.5 border-l border-white/15 pl-3">{kids.map(k => <NavLink key={k.to} to={k.to} onClick={() => setOpen(false)} className={({ isActive }) => cx('block rounded-lg px-2 py-1.5 text-[13px] font-semibold', isActive ? 'text-white' : 'text-blue-200 hover:text-white')}>{k.label}</NavLink>)}</div>}
          </div>
        )
      })}
    </nav>
  )
  const brand = (
    <div className="px-4 pb-2 pt-4 text-center">
      <img src={`${import.meta.env.BASE_URL}img/logo.png`} alt="" className="mx-auto h-14 w-auto object-contain" />
      <p className="mt-1 text-xl font-extrabold leading-tight text-white">{company.split(' ').slice(0, 2).join(' ')} ERP</p>
      <p className="text-xs text-blue-200">Manufacturing Management</p>
    </div>
  )
  const side = 'bg-gradient-to-b from-[#0b2a5b] via-[#0a2149] to-[#081a3a]'
  const signOut = <div className="relative h-[clamp(5.5rem,16vh,10rem)] shrink-0 overflow-hidden"><img src={`${import.meta.env.BASE_URL}img/sidebar-art.jpg`} alt="" className="absolute inset-0 h-full w-full object-cover object-bottom" /><div className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-[#081a3a] to-transparent" /></div>
  const bottom = [
    { to: '/', label: 'Home', icon: <LayoutDashboard size={18} />, m: 'dashboard' as ModuleKey },
    { to: '/expenses', label: 'Expense', icon: <Wallet size={18} />, m: 'expenses' as ModuleKey },
    { to: '/mining', label: 'Mining', icon: <Pickaxe size={18} />, m: 'mining' as ModuleKey },
    { to: '/payments', label: 'Payments', icon: <HandCoins size={18} />, m: 'payments' as ModuleKey },
  ]
  return (
    <div className="flex h-full">
      <aside className={cx('hidden w-[228px] shrink-0 flex-col lg:flex no-print', side)}>{brand}{links}{signOut}</aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden no-print">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <aside className={cx('pop relative flex h-full w-72 max-w-[85%] flex-col', side)}>
            <button className="absolute right-3 top-4 text-slate-300" onClick={() => setOpen(false)}><X size={22} /></button>{brand}{links}{signOut}
          </aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="relative shrink-0 bg-[#f1f6fd] no-print">
          <div className="pointer-events-none absolute inset-0 overflow-hidden"><div className="absolute right-0 top-0 hidden h-[138px] w-[55%] max-w-[900px] bg-cover bg-right sm:block" style={{ backgroundImage: `url(${import.meta.env.BASE_URL}img/hero-bg.jpg)`, maskImage: 'linear-gradient(90deg,transparent,black 14%)', WebkitMaskImage: 'linear-gradient(90deg,transparent,black 14%)' }} /></div>
        <header className="relative z-20 flex h-[60px] items-center gap-3 px-3 sm:px-4">
          <button className="relative rounded-xl bg-white p-2.5 shadow-sm hover:bg-slate-50" onClick={() => setOpen(true)} aria-label="Menu"><Menu size={22} /></button>
          <div className="relative min-w-0">
            <h2 className="truncate text-lg font-extrabold text-[#0b2a5b] sm:text-xl">Welcome Back, {user?.name?.split(' ')[0]}!</h2>
            <p className="hidden text-xs text-slate-600 sm:block">Here's your complete business overview</p>
          </div>
          <div className="relative ml-auto flex items-center gap-2 sm:gap-3">
            {loc.pathname === '/' && (
              <label className="hidden items-center gap-2 rounded-lg bg-white px-2.5 py-1.5 text-[13px] font-semibold text-slate-800 shadow-sm sm:flex"><CalendarDays size={16} className="text-slate-600" />
                <select value={rangeKey} onChange={e => setRangeKey(e.target.value as RangeKey)} className="bg-transparent focus:outline-none">
                  <option value="today">Today</option><option value="yesterday">Yesterday</option><option value="week">This Week</option><option value="month">This Month</option><option value="year">This Year</option><option value="all">All Time</option>
                </select></label>
            )}
            <select value={effective} onChange={e => setScope(e.target.value)} className="max-w-[34vw] w-[112px] rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[13px] font-semibold text-slate-800 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-200 sm:max-w-none">
              {myUnits.length > 1 && <option value="all">All Units</option>}
              {myUnits.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
            <button onClick={() => nav('/payments')} className="relative rounded-lg bg-white p-2 shadow-sm hover:bg-slate-50" aria-label="Alerts"><Bell size={20} />{alerts > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[11px] font-bold text-white">{alerts}</span>}</button>
            <div className="relative">
              <button onClick={() => setMenu(m => !m)} className="flex items-center gap-1.5 rounded-lg bg-white py-1 pl-1 pr-2 shadow-sm hover:bg-slate-50">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0b2a5b] text-xs font-bold text-white">{initials}</span>
                <span className="hidden text-[13px] font-semibold sm:block">{user?.name}</span><ChevronDown size={15} className="text-slate-500" />
              </button>
              {menu && (<><div className="fixed inset-0 z-30" onClick={() => setMenu(false)} />
                <div className="pop absolute right-0 z-40 mt-2 w-56 rounded-xl border border-slate-200 bg-white p-2 shadow-xl"><p className="px-3 py-1.5 text-sm font-bold">{user?.name}</p><p className="px-3 pb-2 text-xs text-slate-500">{user && ROLE_LABEL[user.role]}</p>
                  <button onClick={logout} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50"><LogOut size={16} />Sign out</button></div></>)}
            </div>
          </div>
        </header>
        {loc.pathname === '/' && (
          <div className="relative z-10 mx-3 mt-3 flex min-h-[64px] flex-wrap items-center gap-4 overflow-hidden rounded-2xl px-4 py-1.5 text-white shadow-[0_4px_14px_rgba(15,31,71,.18)] sm:mx-4 sm:px-5" style={{ background: 'linear-gradient(90deg,#0b2a5b 0%,#0b2a5b 30%,rgba(11,42,91,.6) 42%,rgba(11,42,91,.12) 62%,rgba(11,42,91,.18) 100%)' }}>
            <TrendingUp size={34} className="shrink-0" />
            <div className="min-w-0 flex-1"><h1 className="text-lg font-extrabold sm:text-xl">Stone Crusher & Aggregate Manufacturing</h1><p className="text-sm text-blue-100">Grow Stronger&nbsp; • &nbsp;Track Better&nbsp; • &nbsp;Manage Smarter</p></div>
            <div className="flex flex-wrap gap-2 pr-1">
              {myUnits.filter(u => u.type === 'manufacturing' && u.active !== false).map(u => { const on = effective === u.id; return (
                <button key={u.id} onClick={() => setScope(on ? 'all' : u.id)} className={cx('flex items-center gap-2.5 rounded-xl px-3.5 py-1.5 text-left', on ? 'bg-blue-500 shadow-lg shadow-blue-900/40' : 'bg-[#1b4a94]/90 hover:bg-[#2559ad]')}>
                  <Building2 size={24} /><span><span className="block text-[15px] font-extrabold leading-tight">{u.name}</span><span className="block text-[11px] leading-tight text-blue-100">{u.address.split(',')[0]}</span></span></button>) })}
            </div>
          </div>
        )}
        </div>
        <main className="scroll-thin flex-1 overflow-y-auto p-3 pb-24 sm:p-4 sm:pt-2.5 lg:pb-3"><Outlet context={{ range }} /></main>
        <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-slate-200 bg-white lg:hidden no-print">
          {bottom.filter(b => can(b.m)).map(b => (
            <NavLink key={b.to} to={b.to} end={b.to === '/'} className={({ isActive }) => cx('flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-semibold', isActive ? 'text-blue-700' : 'text-slate-500')}>{b.icon}{b.label}</NavLink>
          ))}
          <button onClick={() => setOpen(true)} className="flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-semibold text-slate-500"><Menu size={20} />More</button>
        </nav>
      </div>
    </div>
  )
}
