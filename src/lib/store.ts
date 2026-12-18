import { useSyncExternalStore } from 'react'
import { uid } from './utils'

export const COLLECTIONS = [
  'company_settings', 'manufacturing_units', 'users', 'customers', 'suppliers', 'employees', 'contractors',
  'vehicles', 'mining_entries', 'production_entries', 'diesel_entries', 'expense_entries', 'purchase_invoices',
  'sales_invoices', 'payments', 'salary_entries', 'ledger_entries', 'transport_entries', 'product_master',
  'attachments', 'backup_history', 'audit_log', 'dropdown_lists',
] as const
export type CName = typeof COLLECTIONS[number]

const PREFIX = 'psm_'
const cache = new Map<string, any[]>()
const listeners = new Set<() => void>()
let currentUser = 'System'
export const setAuditUser = (n: string) => { currentUser = n }

function load(name: string): any[] {
  if (cache.has(name)) return cache.get(name)!
  let rows: any[] = []
  try { rows = JSON.parse(localStorage.getItem(PREFIX + name) || '[]') } catch { rows = [] }
  cache.set(name, rows)
  return rows
}
export class StorageFullError extends Error {}
function persist(name: string, rows: any[]) {
  try { localStorage.setItem(PREFIX + name, JSON.stringify(rows)) }
  catch { throw new StorageFullError('Browser storage is full. Please remove old attachments or take a backup and clear space.') }
}
function emit() { listeners.forEach(l => l()) }

export const db = {
  all<T = any>(name: CName): T[] { return load(name) as T[] },
  set(name: CName, rows: any[], silent = false) {
    const prev = load(name)
    persist(name, rows)       // throws before cache changes if storage full
    void prev
    cache.set(name, rows)
    if (!silent) emit()
  },
  add<T extends object>(name: CName, row: T, summary?: string): T & { id: string } {
    const r = { ...row, id: (row as any).id || uid(name.slice(0, 3)), createdAt: new Date().toISOString() } as any
    db.set(name, [...load(name), r])
    if (name !== 'audit_log' && name !== 'backup_history') audit('add', name, summary || describe(r))
    return r
  },
  update(name: CName, id: string, patch: any, summary?: string) {
    const rows = load(name).map(r => (r.id === id ? { ...r, ...patch } : r))
    db.set(name, rows)
    if (name !== 'audit_log') audit('edit', name, summary || describe(rows.find(r => r.id === id) || {}))
  },
  remove(name: CName, id: string, summary?: string) {
    const old = load(name).find(r => r.id === id)
    db.set(name, load(name).filter(r => r.id !== id))
    if (name !== 'audit_log') audit('delete', name, summary || describe(old || {}))
  },
  removeWhere(name: CName, pred: (r: any) => boolean) {
    db.set(name, load(name).filter(r => !pred(r)))
  },
  get<T = any>(name: CName, id?: string): T | undefined { return load(name).find(r => r.id === id) },
  version: 0,
}

function describe(r: any) {
  return r.invoiceNo || r.name || r.regNo || r.description || r.category || r.date || r.id || ''
}
function audit(action: 'add' | 'edit' | 'delete', collection: string, summary: string) {
  const rows = load('audit_log')
  const e = { id: uid('aud'), at: new Date().toISOString(), user: currentUser, action, collection, summary: String(summary).slice(0, 120) }
  const next = [...rows, e].slice(-1500)
  try { persist('audit_log', next); cache.set('audit_log', next); emit() } catch { /* ignore */ }
}

let ver = 0
const snapshots = new Map<string, number>()
export function subscribe(cb: () => void) { listeners.add(cb); return () => { listeners.delete(cb) } }
const bump = () => { ver++ }
listeners.add(bump)

/** subscribe to a single collection */
export function useCollection<T = any>(name: CName): T[] {
  return useSyncExternalStore(subscribe, () => load(name) as T[], () => load(name) as T[])
}
/** subscribe to everything; returns a stable object per change */
let allCache: { v: number; data: any } | null = null
export function getAll() {
  if (allCache && allCache.v === ver) return allCache.data
  const data: any = {}
  for (const c of COLLECTIONS) data[c] = load(c)
  allCache = { v: ver, data }
  return data
}
export function useAll(): AllData {
  return useSyncExternalStore(subscribe, () => { void snapshots; return getAll() }, () => getAll())
}
import type * as T from '../types'
export interface AllData {
  company_settings: T.Settings[]; manufacturing_units: T.Unit[]; users: T.AppUser[]
  customers: T.Customer[]; suppliers: T.Supplier[]; employees: T.Employee[]; contractors: T.Contractor[]
  vehicles: T.Vehicle[]; mining_entries: T.MiningEntry[]; production_entries: T.ProductionEntry[]
  diesel_entries: T.DieselIssue[]; expense_entries: T.Expense[]; purchase_invoices: T.PurchaseInvoice[]
  sales_invoices: T.SalesInvoice[]; payments: T.Payment[]; salary_entries: T.SalaryEntry[]
  ledger_entries: T.LedgerAdjustment[]; transport_entries: T.TransportEntry[]; product_master: T.Product[]
  attachments: T.Attachment[]; backup_history: T.BackupRecord[]; audit_log: T.AuditEntry[]; dropdown_lists: T.DropdownItem[]
}

export function exportAll(): Record<string, any[]> {
  const out: Record<string, any[]> = {}
  for (const c of COLLECTIONS) out[c] = load(c)
  return out
}
export function replaceAll(data: Record<string, any[]>) {
  for (const c of COLLECTIONS) {
    const rows = Array.isArray(data[c]) ? data[c] : []
    persist(c, rows); cache.set(c, rows)
  }
  emit()
}
export function clearAll(keep: CName[] = []) {
  for (const c of COLLECTIONS) {
    if (keep.includes(c)) continue
    persist(c, []); cache.set(c, [])
  }
  emit()
}
export function isEmptyStore() { return COLLECTIONS.every(c => load(c).length === 0) }
export function storageUsageKB() {
  let t = 0
  for (const c of COLLECTIONS) t += (localStorage.getItem(PREFIX + c) || '').length
  return Math.round(t / 1024)
}
