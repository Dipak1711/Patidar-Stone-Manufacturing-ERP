import { ReactNode, useEffect, useMemo, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { BarChart3, Bell, TrendingUp, CalendarDays, BookOpen, Building2, ChevronDown, ChevronRight, Briefcase, Calculator, Crown, DatabaseBackup, Factory, Fuel, HardHat, FileText, HandCoins, LayoutDashboard, LogOut, Menu, Package, Pickaxe, Route, ShieldCheck, Truck, Users, Wallet, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAuth, ROLE_LABEL } from '../lib/auth'
import { useAll } from '../lib/store'
import type { ModuleKey } from '../types'
import { cx, addDays, today, makeRange } from '../lib/utils'
import type { RangeKey } from '../lib/utils'
import { dieselStats, pendingPurchases, pendingSales } from '../lib/calc'

type NavItem = { to: string; label: string; m: ModuleKey; icon?: ReactNode }
const GROUPS: { key: string; label: string; hint: string; icon: ReactNode; items: NavItem[] }[] = [
  { key: 'ops', label: 'Operations', hint: 'Mine, plant, trucks', icon: <Factory size={18} />, items: [
    { to: '/mining', label: 'Mining', m: 'mining' }, { to: '/plant', label: 'Plant Production', m: 'plant' },
    { to: '/vehicles', label: 'Trucks & Trips', m: 'vehicles' }, { to: '/diesel', label: 'Diesel Stock & Issue', m: 'diesel' },
    { to: '/transport', label: 'Transport / Carting', m: 'transport' } ] },
  { key: 'trade', label: 'Sales & Purchase', hint: 'Bills & parties', icon: <FileText size={18} />, items: [
    { to: '/sales', label: 'Sales & Customers', m: 'sales' }, { to: '/purchases', label: 'Purchase & Suppliers', m: 'purchases' } ] },
  { key: 'money', label: 'Money', hint: 'Cash & ledgers', icon: <Wallet size={18} />, items: [
    { to: '/expenses', label: 'Daily Expenses', m: 'expenses' }, { to: '/payments', label: 'Payments', m: 'payments' },
    { to: '/accounting', label: 'Accounts & Ledgers', m: 'accounting' } ] },
  { key: 'people', label: 'People', hint: 'Staff & salary', icon: <Users size={18} />, items: [
    { to: '/staff', label: 'Staff & Salary', m: 'staff' } ] },
  { key: 'insight', label: 'Reports', hint: 'All reports', icon: <BarChart3 size={18} />, items: [
    { to: '/reports', label: 'Reports & Analytics', m: 'reports' } ] },
  { key: 'admin', label: 'Settings', hint: 'Users & backup', icon: <ShieldCheck size={18} />, items: [
    { to: '/units', label: 'Company & Units', m: 'units' }, { to: '/users', label: 'User Management', m: 'users' },
    { to: '/backup', label: 'Backup & Restore', m: 'backup' } ] },
]

const ITEM_ICON: Record<string, [ReactNode, string]> = {
  '/mining': [<Pickaxe size={18} />, 'bg-amber-100 text-amber-700'], '/plant': [<Factory size={18} />, 'bg-sky-100 text-sky-700'],
  '/vehicles': [<Truck size={18} />, 'bg-indigo-100 text-indigo-700'], '/diesel': [<Fuel size={18} />, 'bg-rose-100 text-rose-700'],
  '/transport': [<Route size={18} />, 'bg-teal-100 text-teal-700'], '/sales': [<FileText size={18} />, 'bg-violet-100 text-violet-700'],
  '/purchases': [<Package size={18} />, 'bg-orange-100 text-orange-700'], '/expenses': [<Wallet size={18} />, 'bg-emerald-100 text-emerald-700'],
  '/payments': [<HandCoins size={18} />, 'bg-blue-100 text-blue-700'], '/accounting': [<BookOpen size={18} />, 'bg-cyan-100 text-cyan-700'],
  '/staff': [<Users size={18} />, 'bg-pink-100 text-pink-700'], '/reports': [<BarChart3 size={18} />, 'bg-yellow-100 text-yellow-700'],
  '/units': [<Building2 size={18} />, 'bg-slate-200 text-slate-700'], '/users': [<ShieldCheck size={18} />, 'bg-lime-100 text-lime-700'],
  '/backup': [<DatabaseBackup size={18} />, 'bg-fuchsia-100 text-fuchsia-700'],
}

const ROLE_BADGE: Record<string, { icon: typeof Crown; bg: string }> = {
  owner: { icon: Crown, bg: 'from-amber-400 to-orange-500' },
  manager: { icon: Briefcase, bg: 'from-indigo-400 to-indigo-600' },
  accountant: { icon: Calculator, bg: 'from-emerald-400 to-emerald-600' },
  employee: { icon: HardHat, bg: 'from-sky-400 to-blue-600' },
}
function RoleBadge({ role, size = 36 }: { role?: string; size?: number }) {
  const b = ROLE_BADGE[role ?? 'employee'] ?? ROLE_BADGE.employee
  const I = b.icon
  return <span style={{ width: size, height: size }} className={cx('flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-white shadow-inner', b.bg)}><I size={Math.round(size * 0.52)} strokeWidth={2.2} /></span>
}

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

  const groupOf = (path: string) => GROUPS.find(g => g.items.some(it => it.to !== '/' && path.startsWith(it.to)))?.key ?? ''
  const [openGroup, setOpenGroup] = useState(groupOf(loc.pathname))
  useEffect(() => { const g = groupOf(loc.pathname); if (g) setOpenGroup(g) }, [loc.pathname])
  const links = (
    <nav className="flex-1 space-y-1.5 overflow-y-auto overflow-x-hidden px-3 py-1 scroll-thin">
      {can('dashboard') && (
        <NavLink to="/" end onClick={() => setOpen(false)} className={({ isActive }) => cx('flex items-center gap-3 rounded-2xl px-2.5 py-2 text-[14px] font-bold transition', isActive ? 'bg-gradient-to-r from-[#3b82f6] to-[#1d4ed8] text-white shadow-lg shadow-blue-600/25' : 'text-slate-800 hover:bg-slate-100')}>
          {({ isActive }) => <><span className={cx('flex h-9 w-9 items-center justify-center rounded-xl', isActive ? 'bg-white/25' : 'border border-slate-200 bg-slate-50 text-slate-600')}><LayoutDashboard size={18} /></span>Dashboard</>}
        </NavLink>
      )}
      {GROUPS.map(g => {
        const items = g.items.filter(it => can(it.m))
        if (!items.length) return null
        const current = groupOf(loc.pathname) === g.key
        const expanded = openGroup === g.key
        return (
          <div key={g.key}>
            <button onClick={() => setOpenGroup(expanded ? '' : g.key)} aria-expanded={expanded}
              className={cx('flex w-full items-center gap-3 rounded-2xl px-2.5 py-2 text-left transition', current ? 'bg-blue-50/70' : 'hover:bg-slate-100')}>
              <span className={cx('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border', current ? 'border-blue-200 bg-blue-50 text-blue-600' : 'border-slate-200 bg-slate-50 text-slate-600')}>{g.icon}</span>
              <span className="min-w-0 flex-1 whitespace-nowrap text-[14px] font-bold text-slate-900">{g.label}</span>
              {expanded ? <ChevronDown size={16} className="shrink-0 text-slate-400" /> : <ChevronRight size={16} className="shrink-0 text-slate-400" />}
            </button>
            {expanded && (
              <div className="pop ml-[22px] mt-1 space-y-0.5 border-l border-slate-200 pl-3">
                {items.map(it => {
                  const [ic, tint] = ITEM_ICON[it.to] ?? [null, 'bg-slate-100 text-slate-600']
                  return (
                    <NavLink key={it.to} to={it.to} onClick={() => setOpen(false)}
                      className={({ isActive }) => cx('flex items-center gap-2.5 rounded-xl px-1.5 py-1.5 text-[13px] transition', isActive ? 'bg-blue-50 font-bold text-slate-900 ring-1 ring-blue-200' : 'font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900')}>
                      <span className={cx('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', tint)}>{ic}</span>
                      <span className="truncate">{it.label}</span>
                    </NavLink>
                  )
                })}
              </div>
            )}
          </div>
        )
      })}
    </nav>
  )
  const brand = (
    <div className="flex items-center gap-3 px-4 pb-3 pt-5">
      <span className="flex h-11 w-14 shrink-0 items-center justify-center rounded-xl bg-blue-50 ring-1 ring-blue-100"><img src={`${import.meta.env.BASE_URL}img/logo.png`} alt="" className="h-9 w-auto object-contain" /></span>
      <span className="min-w-0"><span className="block truncate text-[17px] font-extrabold leading-tight tracking-tight text-slate-900">{company.split(' ').slice(0, 2).join(' ')}</span><span className="block whitespace-nowrap text-[9.5px] font-bold uppercase tracking-[.1em] text-blue-600">Manufacturing ERP</span></span>
    </div>
  )
  const side = 'bg-[#fcfcfd] border-r border-slate-200'
  const sideStyle = {}
  const signOut = (
    <div className="shrink-0 space-y-2 p-3">
      <div className="flex items-center gap-2.5 rounded-xl bg-slate-50 px-2.5 py-2 ring-1 ring-slate-200">
        <RoleBadge role={user?.role} size={34} />
        <span className="min-w-0 flex-1"><span className="block truncate text-[12.5px] font-bold leading-tight text-slate-800">{user?.name}</span><span className="block text-[10.5px] leading-tight text-slate-500">{user && ROLE_LABEL[user.role]}</span></span>
        <button onClick={logout} title="Sign out" aria-label="Sign out" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-800"><LogOut size={16} /></button>
      </div>
    </div>
  )
  const bottom = [
    { to: '/', label: 'Home', icon: <LayoutDashboard size={20} />, m: 'dashboard' as ModuleKey },
    { to: '/expenses', label: 'Expense', icon: <Wallet size={20} />, m: 'expenses' as ModuleKey },
    { to: '/mining', label: 'Mining', icon: <Pickaxe size={20} />, m: 'mining' as ModuleKey },
    { to: '/payments', label: 'Payments', icon: <HandCoins size={20} />, m: 'payments' as ModuleKey },
  ]
  return (
    <div className="flex h-full">
      <aside className={cx('hidden w-[248px] shrink-0 flex-col lg:flex no-print', side)}>{brand}{links}{signOut}</aside>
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
          <div className="pointer-events-none absolute inset-0 overflow-hidden"><div className="absolute right-0 top-0 hidden h-[138px] w-full bg-cover bg-center sm:block" style={{ backgroundImage: `url(${import.meta.env.BASE_URL}img/hero-bg.jpg)`, maskImage: 'linear-gradient(90deg,transparent 18%,black 52%)', WebkitMaskImage: 'linear-gradient(90deg,transparent 18%,black 52%)' }} /></div>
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
              <button onClick={() => setMenu(m => !m)} title={user ? `${user.name} · ${ROLE_LABEL[user.role]}` : ''} aria-label="Account menu" className="flex items-center rounded-full bg-white p-1 shadow-md ring-2 ring-white/70 transition hover:scale-105">
                <RoleBadge role={user?.role} />

              </button>
              {menu && (<><div className="fixed inset-0 z-30" onClick={() => setMenu(false)} />
                <div className="pop absolute right-0 z-40 mt-2 w-56 rounded-xl border border-slate-200 bg-white p-2 shadow-xl"><p className="px-3 py-1.5 text-sm font-bold">{user?.name}</p><p className="px-3 pb-2 text-xs text-slate-500">{user && ROLE_LABEL[user.role]}</p>
                  <button onClick={logout} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50"><LogOut size={16} />Sign out</button></div></>)}
            </div>
          </div>
        </header>
        {(
          <div className="relative z-10 mx-3 mt-3 flex min-h-[64px] flex-wrap items-center gap-4 overflow-hidden rounded-2xl px-4 py-1.5 text-white shadow-[0_4px_14px_rgba(15,31,71,.18)] sm:mx-4 sm:px-5" style={{ background: 'linear-gradient(90deg,#0b2a5b 0%,#0b2a5b 30%,rgba(11,42,91,.6) 42%,rgba(11,42,91,.12) 62%,rgba(11,42,91,.18) 100%)' }}>
            <TrendingUp size={34} className="shrink-0" />
            <div className="min-w-0 flex-1"><h1 className="text-lg font-extrabold sm:text-xl">Stone Crusher & Aggregate Manufacturing</h1><p className="text-sm text-blue-100">Grow Stronger&nbsp; • &nbsp;Track Better&nbsp; • &nbsp;Manage Smarter</p></div>
            <div className="flex flex-wrap gap-2 pr-1">
              {myUnits.filter(u => u.type === 'manufacturing' && u.active !== false).map((u, i) => { const on = effective === u.id; return (
                <button key={u.id} onClick={() => setScope(on ? 'all' : u.id)} aria-pressed={on} className={cx('group flex items-center gap-2.5 rounded-full py-1.5 pl-1.5 pr-4 text-left shadow-lg ring-1 transition hover:-translate-y-0.5', on ? 'bg-white text-slate-900 ring-white' : 'bg-white/90 text-slate-800 ring-white/60 backdrop-blur hover:bg-white')}>
                  <span className={cx('flex h-9 w-9 items-center justify-center rounded-full text-white shadow-md', i % 2 === 0 ? 'bg-gradient-to-br from-blue-500 to-blue-700' : 'bg-gradient-to-br from-emerald-500 to-teal-600')}><Building2 size={18} /></span>
                  <span><span className="flex items-center gap-1.5 text-[14px] font-extrabold leading-tight">{u.name}<span className={cx('h-2 w-2 rounded-full', on ? 'bg-blue-500 ring-2 ring-blue-200' : 'bg-emerald-500')} /></span><span className="block text-[11px] font-medium leading-tight text-slate-500">{on ? 'Selected · tap to clear' : u.address.split(',')[0]}</span></span></button>) })}
            </div>
          </div>
        )}
        </div>
        <div className="relative flex min-h-0 flex-1 flex-col"><main className="scroll-thin flex-1 overflow-y-auto p-3 pb-24 sm:p-4 sm:pt-2.5 lg:pb-3"><Outlet context={{ range }} /></main><div id="form-root" /></div>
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
