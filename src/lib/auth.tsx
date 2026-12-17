import { createContext, useCallback, useContext, useEffect, useMemo, useState, ReactNode } from 'react'
import type { Action, AppUser, ModuleKey, Permissions, Role } from '../types'
import { useCollection, setAuditUser } from './store'
import { sha256 } from './utils'
import type { ScopeFn } from './calc'

export const MODULES: { key: ModuleKey; label: string }[] = [
  { key: 'dashboard', label: 'Dashboard' }, { key: 'expenses', label: 'Daily Expenses' },
  { key: 'mining', label: 'Mining' }, { key: 'plant', label: 'Plant Production' },
  { key: 'vehicles', label: 'Trucks & Trips' }, { key: 'diesel', label: 'Diesel' },
  { key: 'staff', label: 'Staff & Salary' }, { key: 'sales', label: 'Sales & Customers' },
  { key: 'purchases', label: 'Purchases & Suppliers' }, { key: 'payments', label: 'Payments & Reminders' },
  { key: 'accounting', label: 'Accounts & Ledger' }, { key: 'transport', label: 'Transport / Carting' },
  { key: 'reports', label: 'Reports' }, { key: 'units', label: 'Units' },
  { key: 'users', label: 'Users & Access' }, { key: 'backup', label: 'Backup & Settings' },
]
const all = { view: true, add: true, edit: true, delete: true }
const addEdit = { view: true, add: true, edit: true, delete: false }
const addOnly = { view: true, add: true, edit: false, delete: false }
const viewOnly = { view: true }

export function defaultPermissions(role: Role): Permissions {
  if (role === 'owner') return Object.fromEntries(MODULES.map(m => [m.key, all])) as Permissions
  if (role === 'manager') return {
    dashboard: viewOnly, expenses: addEdit, mining: addEdit, plant: addEdit, vehicles: addEdit, diesel: addEdit,
    staff: addEdit, transport: addEdit, reports: viewOnly, sales: viewOnly, purchases: viewOnly, payments: viewOnly,
  }
  if (role === 'accountant') return {
    dashboard: viewOnly, accounting: all, sales: all, purchases: all, payments: all, expenses: addEdit,
    reports: viewOnly, staff: viewOnly, transport: viewOnly, mining: viewOnly, plant: viewOnly, diesel: viewOnly, vehicles: viewOnly,
  }
  return { dashboard: viewOnly, expenses: addOnly, mining: addOnly, plant: addOnly, vehicles: addOnly, diesel: addOnly, transport: addOnly }
}
export const ROLE_LABEL: Record<Role, string> = { owner: 'Owner / Admin', manager: 'Unit Manager', accountant: 'Accountant', employee: 'Employee / Operator' }

interface AuthCtx {
  user: AppUser | null
  login: (username: string, password: string) => Promise<string | null>
  logout: () => void
  can: (m: ModuleKey, a?: Action) => boolean
  unitIds: string[]            // units the user may see
  isOwner: boolean
  scopeFn: ScopeFn
  scope: string                // 'all' | unitId
  setScope: (s: string) => void
  scopeUnitIds: string[]       // effective unit ids for current scope
}
const Ctx = createContext<AuthCtx>(null as any)
export const useAuth = () => useContext(Ctx)

export function AuthProvider({ children }: { children: ReactNode }) {
  const users = useCollection<AppUser>('users')
  const units = useCollection<any>('manufacturing_units')
  const [uid, setUid] = useState<string | null>(() => localStorage.getItem('psm_session'))
  const [scope, setScopeState] = useState<string>(() => localStorage.getItem('psm_scope') || 'all')
  const user = useMemo(() => users.find(u => u.id === uid && u.active) || null, [users, uid])

  useEffect(() => { setAuditUser(user?.name || 'System') }, [user])

  const isOwner = user?.role === 'owner'
  const unitIds = useMemo(() => {
    if (!user) return []
    return isOwner || user.unitIds.length === 0 ? units.map((u: any) => u.id) : user.unitIds
  }, [user, units, isOwner])

  const scopeUnitIds = useMemo(() => (scope === 'all' || !unitIds.includes(scope) ? unitIds : [scope]), [scope, unitIds])
  const scopeFn: ScopeFn = useCallback((id) => !id || scopeUnitIds.includes(id), [scopeUnitIds])

  const login = useCallback(async (username: string, password: string) => {
    const h = await sha256(password)
    const u = users.find(x => x.username.toLowerCase() === username.trim().toLowerCase())
    if (!u || u.passwordHash !== h) return 'Wrong username or password'
    if (!u.active) return 'This user is switched off. Please ask the owner.'
    localStorage.setItem('psm_session', u.id); setUid(u.id)
    return null
  }, [users])
  const logout = useCallback(() => { localStorage.removeItem('psm_session'); setUid(null) }, [])
  const can = useCallback((m: ModuleKey, a: Action = 'view') => !!user && (user.role === 'owner' || !!user.permissions?.[m]?.[a]), [user])
  const setScope = (s: string) => { setScopeState(s); localStorage.setItem('psm_scope', s) }

  return <Ctx.Provider value={{ user, login, logout, can, unitIds, isOwner, scopeFn, scope, setScope, scopeUnitIds }}>{children}</Ctx.Provider>
}
