import { db, AllData, CName } from './store'
import { uid } from './utils'
import type { Opt } from '../components/form'

export interface ListDef { key: string; label: string; singular: string; hint: string; where: string; defaults: string[]; usedIn: [CName, string][] }

/** Dropdown lists the owner can manage from Settings → Dropdown Lists */
export const LISTS: ListDef[] = [
  { key: 'machines', label: 'Machines / Plants', singular: 'Machine', where: 'Plant Production', hint: 'Crusher lines and plants used in daily production.',
    defaults: ['Crusher Line A', 'Crusher Line B', 'Cone Crusher', 'Jaw Crusher', 'VSI / Sand Plant'], usedIn: [['production_entries', 'machine']] },
  { key: 'materials', label: 'Mining Materials', singular: 'Material', where: 'Mining', hint: 'Raw material types brought from the mine.',
    defaults: ['Basalt Stone (Raw)', 'Trap Rock', 'Boulders', 'Overburden / Waste', 'Other'], usedIn: [['mining_entries', 'material']] },
  { key: 'work_types', label: 'Type of Work', singular: 'Work type', where: 'Mining contractors', hint: 'Kind of work a mining contractor does.',
    defaults: ['Mining', 'Drilling & Blasting', 'Loading', 'Other'], usedIn: [['contractors', 'work']] },
  { key: 'vehicle_types', label: 'Vehicle Types', singular: 'Vehicle type', where: 'Trucks & Trips', hint: 'Trucks, dumpers and other vehicles.',
    defaults: ['Tipper (10 Wheeler)', 'Tipper (6 Wheeler)', 'Dumper', 'Trailer', 'JCB / Loader', 'Other'], usedIn: [['vehicles', 'type']] },
  { key: 'departments', label: 'Departments', singular: 'Department', where: 'Staff', hint: 'Departments for your staff.',
    defaults: ['Mining', 'Plant', 'Transport', 'Office', 'Kitchen', 'Other'], usedIn: [['employees', 'department']] },
  { key: 'customer_types', label: 'Customer Types', singular: 'Customer type', where: 'Sales customers', hint: 'Groups of customers.',
    defaults: ['Private Company', 'Government Contractor', 'Local Contractor', 'Individual'], usedIn: [['customers', 'kind']] },
  { key: 'supplier_kinds', label: 'Supplier Supplies', singular: 'Supply', where: 'Suppliers', hint: 'What a supplier sells you.',
    defaults: ['Diesel', 'Spare Parts', 'Explosives', 'Material', 'Kitchen', 'Other'], usedIn: [['suppliers', 'kind']] },
  { key: 'purchase_types', label: 'Purchase Types', singular: 'Purchase type', where: 'Purchases', hint: 'Type of a supplier bill.',
    defaults: ['Material', 'Diesel', 'Spare Parts', 'Explosives', 'Kitchen / Grocery', 'Other'], usedIn: [['purchase_invoices', 'category']] },
]
export const listDef = (key: string) => LISTS.find(l => l.key === key)

const SEED = '__seed'
/** items of one list, in the order they were added */
export function listItems(d: AllData, key: string) {
  return d.dropdown_lists.filter(r => r.list === key)
}
export function listOpts(d: AllData, key: string): Opt[] {
  const rows = listItems(d, key)
  // before the first-run fill has happened, still show the built-in choices
  const seeded = d.dropdown_lists.some(r => r.list === SEED && r.value === key)
  const vals = seeded || rows.length ? rows.map(r => r.value) : listDef(key)?.defaults || []
  return vals.map(x => ({ value: x, label: x }))
}
/** first-run fill: put the built-in choices into each list once (kept in backups too) */
export function ensureLists() {
  const rows = db.all<any>('dropdown_lists')
  const add: any[] = []
  for (const l of LISTS) {
    if (rows.some(r => r.list === SEED && r.value === l.key)) continue
    const existing = rows.filter(r => r.list === l.key).map(r => r.value.toLowerCase())
    for (const v of l.defaults) if (!existing.includes(v.toLowerCase())) add.push({ id: uid('dl'), list: l.key, value: v })
    add.push({ id: uid('dl'), list: SEED, value: l.key })
  }
  if (add.length) db.set('dropdown_lists', [...rows, ...add])
}
export function addListItem(key: string, value: string): string {
  const v = value.trim()
  const have = db.all<any>('dropdown_lists').find(r => r.list === key && r.value.toLowerCase() === v.toLowerCase())
  if (have) return have.value
  db.add('dropdown_lists', { list: key, value: v }, listDef(key)?.label || 'Dropdown list')
  return v
}

/** how many saved records currently use this choice */
export function listUsage(d: AllData, key: string, value: string) {
  return (listDef(key)?.usedIn || []).reduce((t, [c, f]) => t + (d[c] as any[]).filter(r => r[f] === value).length, 0)
}
/** rename a choice and carry the new name into the records that already use it */
export function renameListItem(key: string, id: string, oldValue: string, newValue: string) {
  const v = newValue.trim()
  db.update('dropdown_lists', id, { value: v }, `${listDef(key)?.label}: ${oldValue} → ${v}`)
  for (const [c, f] of listDef(key)?.usedIn || []) {
    const rows = db.all<any>(c)
    if (rows.some(r => r[f] === oldValue)) db.set(c, rows.map(r => (r[f] === oldValue ? { ...r, [f]: v } : r)))
  }
}
