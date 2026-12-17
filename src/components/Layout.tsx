import { ReactNode, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { ChevronDown, ChevronRight, IndianRupee, Settings as SettingsIcon, BarChart3, BookOpen, Building2, DatabaseBackup, Factory, Fuel, HandCoins, LayoutDashboard, LogOut, Menu, Package, Pickaxe, Receipt, Route, ShieldCheck, Truck, Users, Wallet, X, FileText } from 'lucide-react'
import { useAuth, ROLE_LABEL } from '../lib/auth'
import { useCollection } from '../lib/store'
import type { ModuleKey, Unit, Settings } from '../types'
import { cx, fmtDate, today } from '../lib/utils'

type Item = { to: string; label: string; icon: ReactNode; m: ModuleKey; tone: string }
const NAV: { group: string; icon: ReactNode; items: Item[] }[] = [
  { group: 'Main Menu', icon: <LayoutDashboard size={20} />, items: [{ to: '/', label: 'Dashboard', icon: <LayoutDashboard size={18} />, m: 'dashboard', tone: 'bg-orange-100 text-orange-700' }] },
  { group: 'Daily Work', icon: <Factory size={20} />, items: [
    { to: '/expenses', label: 'Daily Expenses', icon: <Wallet size={18} />, m: 'expenses', tone: 'bg-amber-100 text-amber-700' },
    { to: '/mining', label: 'Mining', icon: <Pickaxe size={18} />, m: 'mining', tone: 'bg-stone-200 text-stone-700' },
    { to: '/plant', label: 'Plant Production', icon: <Factory size={18} />, m: 'plant', tone: 'bg-red-100 text-red-700' },
    { to: '/vehicles', label: 'Trucks & Trips', icon: <Truck size={18} />, m: 'vehicles', tone: 'bg-sky-100 text-sky-700' },
    { to: '/diesel', label: 'Diesel', icon: <Fuel size={18} />, m: 'diesel', tone: 'bg-emerald-100 text-emerald-700' },
  ] },
  { group: 'Sales & Money', icon: <IndianRupee size={20} />, items: [
    { to: '/sales', label: 'Sales & Customers', icon: <FileText size={18} />, m: 'sales', tone: 'bg-indigo-100 text-indigo-700' },
    { to: '/purchases', label: 'Purchases & Suppliers', icon: <Package size={18} />, m: 'purchases', tone: 'bg-violet-100 text-violet-700' },
    { to: '/payments', label: 'Payments & Reminders', icon: <HandCoins size={18} />, m: 'payments', tone: 'bg-rose-100 text-rose-700' },
    { to: '/accounting', label: 'Accounts & Ledger', icon: <BookOpen size={18} />, m: 'accounting', tone: 'bg-teal-100 text-teal-700' },
  ] },
  { group: 'People & Business', icon: <Users size={20} />, items: [
    { to: '/staff', label: 'Staff & Salary', icon: <Users size={18} />, m: 'staff', tone: 'bg-blue-100 text-blue-700' },
    { to: '/transport', label: 'Transport / Carting', icon: <Route size={18} />, m: 'transport', tone: 'bg-cyan-100 text-cyan-700' },
    { to: '/reports', label: 'Reports', icon: <BarChart3 size={18} />, m: 'reports', tone: 'bg-fuchsia-100 text-fuchsia-700' },
  ] },
  { group: 'Settings', icon: <SettingsIcon size={20} />, items: [
    { to: '/units', label: 'Units', icon: <Building2 size={18} />, m: 'units', tone: 'bg-lime-100 text-lime-700' },
    { to: '/users', label: 'Users & Access', icon: <ShieldCheck size={18} />, m: 'users', tone: 'bg-purple-100 text-purple-700' },
    { to: '/backup', label: 'Backup & Settings', icon: <DatabaseBackup size={18} />, m: 'backup', tone: 'bg-stone-200 text-stone-700' },
  ] },
]

export default function Layout() {
  const { user, can, logout, unitIds, scope, setScope } = useAuth()
  const units = useCollection<Unit>('manufacturing_units')
  const settings = useCollection<Settings>('company_settings')[0]
  const [open, setOpen] = useState(false)
  const loc = useLocation()
  const myUnits = units.filter(u => unitIds.includes(u.id))
  const effective = scope === 'all' || !unitIds.includes(scope) ? 'all' : scope

  const [closed, setClosed] = useState<Record<string, boolean>>({})
  const nav = (
    <nav className="flex-1 space-y-1.5 overflow-y-auto px-3 py-3 scroll-thin">
      {NAV.map(g => {
        const items = g.items.filter(i => can(i.m))
        if (!items.length) return null
        const hasActive = items.some(i => (i.to === '/' ? loc.pathname === '/' : loc.pathname.startsWith(i.to)))
        const isOpen = closed[g.group] === undefined ? true : !closed[g.group]
        return (
          <div key={g.group}>
            <button onClick={() => setClosed(c => ({ ...c, [g.group]: isOpen }))}
              className={cx('flex w-full items-center gap-3 rounded-2xl px-1.5 py-1.5 text-left transition hover:bg-stone-100', !isOpen && hasActive && 'ring-2 ring-brand-500')}>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-stone-200 bg-stone-50 text-stone-600">{g.icon}</span>
              <span className="flex-1 text-[15px] font-bold text-stone-900">{g.group}</span>
              {isOpen ? <ChevronDown size={17} className="mr-2 text-stone-400" /> : <ChevronRight size={17} className="mr-2 text-stone-400" />}
            </button>
            {isOpen && (
              <div className="ml-6 mt-1 space-y-1 border-l border-stone-200 pb-2 pl-3">
                {items.map(i => (
                  <NavLink key={i.to} to={i.to} end={i.to === '/'} onClick={() => setOpen(false)}
                    className={({ isActive }) => cx('flex items-center gap-3 rounded-2xl px-2 py-2 text-[15px] font-medium transition', isActive ? 'bg-gradient-to-r from-orange-400 to-orange-600 text-white shadow-lg shadow-orange-200' : 'text-stone-600 hover:bg-stone-100')}>
                    {({ isActive }) => (<>
                      <span className={cx('flex h-9 w-9 items-center justify-center rounded-xl', isActive ? 'bg-white/25 text-white' : i.tone)}>{i.icon}</span>{i.label}
                    </>)}
                  </NavLink>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </nav>
  )
  const brand = (
    <div className="flex items-center gap-3 px-5 py-4">
      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-400 to-orange-600 text-white shadow-md shadow-orange-200"><Pickaxe size={22} /></div>
      <div className="leading-tight"><p className="font-extrabold text-stone-900">{settings?.companyName?.split(' ')[0] || 'Patidar'} Stone</p><p className="text-xs text-stone-500">Business Manager</p></div>
    </div>
  )
  const signOut = (
    <div className="border-t border-stone-200 p-3"><button onClick={logout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 font-medium text-stone-600 hover:bg-stone-100"><LogOut size={18} />Sign out</button></div>
  )
  const bottom: { to: string; label: string; icon: ReactNode; m: ModuleKey }[] = [
    { to: '/', label: 'Home', icon: <LayoutDashboard size={20} />, m: 'dashboard' },
    { to: '/expenses', label: 'Expense', icon: <Wallet size={20} />, m: 'expenses' },
    { to: '/mining', label: 'Mining', icon: <Pickaxe size={20} />, m: 'mining' },
    { to: '/payments', label: 'Payments', icon: <HandCoins size={20} />, m: 'payments' },
  ]
  return (
    <div className="flex h-full">
      <aside className="hidden w-72 shrink-0 flex-col border-r border-stone-200 bg-gradient-to-b from-orange-50/60 via-white to-stone-50 lg:flex no-print">
        {brand}{nav}{signOut}
      </aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden no-print">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <aside className="pop relative flex h-full w-80 max-w-[88%] flex-col bg-gradient-to-b from-orange-50/60 via-white to-stone-50">
            <button className="absolute right-3 top-4 text-stone-400" onClick={() => setOpen(false)}><X size={22} /></button>
            {brand}{nav}{signOut}
          </aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b border-stone-200 bg-white px-3 py-2.5 sm:px-5 no-print">
          <button className="rounded-lg p-2 hover:bg-stone-100 lg:hidden" onClick={() => setOpen(true)} aria-label="Menu"><Menu size={22} /></button>
          <div className="min-w-0">
            <label className="hidden text-[11px] font-semibold uppercase tracking-wide text-stone-400 sm:block">Working on</label>
            <select value={effective} onChange={e => setScope(e.target.value)} className="max-w-[56vw] rounded-lg border border-stone-300 bg-stone-50 px-3 py-1.5 text-sm font-bold text-stone-800 focus:outline-none focus:ring-2 focus:ring-brand-200">
              {myUnits.length > 1 && <option value="all">All Units Together</option>}
              {myUnits.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </div>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden text-sm text-stone-500 md:block">{fmtDate(today())}</span>
            <div className="text-right leading-tight">
              <p className="text-sm font-semibold text-stone-800">{user?.name}</p>
              <p className="text-xs text-stone-500">{user && ROLE_LABEL[user.role]}</p>
            </div>
            <button onClick={logout} className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 lg:hidden" aria-label="Sign out"><LogOut size={20} /></button>
          </div>
        </header>
        <main className="scroll-thin flex-1 overflow-y-auto p-3 pb-24 sm:p-5 lg:pb-6" key={loc.pathname.split('/')[1]}>
          <Outlet />
        </main>
        <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-stone-200 bg-white lg:hidden no-print">
          {bottom.filter(b => can(b.m)).map(b => (
            <NavLink key={b.to} to={b.to} end={b.to === '/'} className={({ isActive }) => cx('flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-semibold', isActive ? 'text-brand-700' : 'text-stone-500')}>
              {b.icon}{b.label}
            </NavLink>
          ))}
          <button onClick={() => setOpen(true)} className="flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-semibold text-stone-500"><Menu size={20} />More</button>
        </nav>
      </div>
    </div>
  )
}
