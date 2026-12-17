import type { AllData } from './store'
import type { PartyType, PayMode, PurchaseInvoice, SalesInvoice } from '../types'
import { DateRange, daysBetween, inRange, round2, sum, today } from './utils'

export type ScopeFn = (unitId: string | undefined) => boolean
export const allScope: ScopeFn = () => true

export const nameOf = (d: AllData, type: PartyType, id: string): string => {
  const list: any[] =
    type === 'customer' ? d.customers : type === 'supplier' ? d.suppliers :
    type === 'contractor' ? d.contractors : type === 'employee' ? d.employees : []
  return list.find(x => x.id === id)?.name || (type === 'other' ? 'Other' : 'Unknown')
}
export const unitName = (d: AllData, id?: string) => d.manufacturing_units.find(u => u.id === id)?.name || 'All Units'
export const vehicleName = (d: AllData, id?: string) => {
  if (id === 'PLANT') return 'Plant Machinery'
  if (id === 'MINE') return 'Mining Machinery (JCB / Poclain)'
  return d.vehicles.find(v => v.id === id)?.regNo || '—'
}

/* ---------- invoice payments ---------- */
export function salePaid(d: AllData, inv: SalesInvoice) {
  return sum(d.payments.filter(p => p.refType === 'sale' && p.refId === inv.id), p => p.amount)
}
export function purchasePaid(d: AllData, inv: PurchaseInvoice) {
  return round2(
    sum(d.payments.filter(p => p.refType === 'purchase' && p.refId === inv.id), p => p.amount) +
    sum(d.expense_entries.filter(e => e.purchaseId === inv.id), e => e.amount))
}
export type PayStatus = 'Paid' | 'Partly Paid' | 'Pending'
export const statusOf = (paid: number, total: number): PayStatus =>
  paid >= total - 0.5 ? 'Paid' : paid > 0 ? 'Partly Paid' : 'Pending'

export interface Due { id: string; kind: 'sale' | 'purchase'; party: string; partyId: string; unitId: string; invoiceNo: string
  date: string; dueDate: string; total: number; paid: number; pending: number; overdueDays: number; phone: string }
export function pendingSales(d: AllData, scope: ScopeFn = allScope): Due[] {
  return d.sales_invoices.filter(i => scope(i.unitId)).map(i => {
    const paid = salePaid(d, i)
    const c = d.customers.find(x => x.id === i.customerId)
    return { id: i.id, kind: 'sale' as const, party: c?.name || '?', partyId: i.customerId, unitId: i.unitId, invoiceNo: i.invoiceNo, date: i.date,
      dueDate: i.dueDate, total: i.total, paid, pending: round2(i.total - paid), overdueDays: daysBetween(i.dueDate, today()), phone: c?.phone || '' }
  }).filter(x => x.pending > 0.5)
}
export function pendingPurchases(d: AllData, scope: ScopeFn = allScope): Due[] {
  return d.purchase_invoices.filter(i => scope(i.unitId)).map(i => {
    const paid = purchasePaid(d, i)
    const s = d.suppliers.find(x => x.id === i.supplierId)
    return { id: i.id, kind: 'purchase' as const, party: s?.name || '?', partyId: i.supplierId, unitId: i.unitId, invoiceNo: i.invoiceNo, date: i.date,
      dueDate: i.dueDate, total: i.total, paid, pending: round2(i.total - paid), overdueDays: daysBetween(i.dueDate, today()), phone: s?.phone || '' }
  }).filter(x => x.pending > 0.5)
}

/* ---------- party statement & balance ---------- */
export interface StatementRow { date: string; desc: string; ref: string; bill: number; paid: number; balance: number; sort: number }
/** balance: customer => what they owe us; supplier/contractor/employee => what we owe */
export function statement(d: AllData, type: PartyType, id: string, range?: DateRange): { rows: StatementRow[]; opening: number; closing: number } {
  const raw: Omit<StatementRow, 'balance'>[] = []
  let opening = 0
  const adj = d.ledger_entries.filter(a => a.partyType === type && a.partyId === id)
  for (const a of adj) raw.push({ date: a.date, desc: `Adjustment: ${a.remarks}`, ref: '', bill: a.effect === 'increase' ? a.amount : 0, paid: a.effect === 'decrease' ? a.amount : 0, sort: 1 })
  const pay = (dir: 'in' | 'out') => d.payments.filter(p => p.partyType === type && p.partyId === id && p.direction === dir)
  if (type === 'customer') {
    opening = d.customers.find(x => x.id === id)?.openingBalance || 0
    for (const i of d.sales_invoices.filter(i => i.customerId === id)) raw.push({ date: i.date, desc: `Sales bill`, ref: i.invoiceNo, bill: i.total, paid: 0, sort: 0 })
    for (const p of pay('in')) raw.push({ date: p.date, desc: `Received (${p.mode})${p.remarks ? ' - ' + p.remarks : ''}`, ref: p.refNo || '', bill: 0, paid: p.amount, sort: 2 })
    for (const t of d.transport_entries.filter(t => t.customerId === id && t.kind === 'carting')) raw.push({ date: t.date, desc: `Carting charges ${t.from}→${t.to}`, ref: '', bill: t.amount, paid: 0, sort: 0 })
  } else if (type === 'supplier') {
    opening = d.suppliers.find(x => x.id === id)?.openingBalance || 0
    for (const i of d.purchase_invoices.filter(i => i.supplierId === id)) raw.push({ date: i.date, desc: i.description || 'Purchase bill', ref: i.invoiceNo, bill: i.total, paid: 0, sort: 0 })
    for (const p of pay('out')) raw.push({ date: p.date, desc: `Paid (${p.mode})${p.remarks ? ' - ' + p.remarks : ''}`, ref: p.refNo || '', bill: 0, paid: p.amount, sort: 2 })
    const pids = new Set(d.purchase_invoices.filter(i => i.supplierId === id).map(i => i.id))
    for (const e of d.expense_entries.filter(e => e.purchaseId && pids.has(e.purchaseId))) raw.push({ date: e.date, desc: `Paid via daily expense (${e.mode})`, ref: '', bill: 0, paid: e.amount, sort: 2 })
  } else if (type === 'contractor') {
    opening = d.contractors.find(x => x.id === id)?.openingBalance || 0
    for (const m of d.mining_entries.filter(m => m.contractorId === id)) raw.push({ date: m.date, desc: `${m.tons} T ${m.material} @ ₹${m.rate + m.drillingRate + m.blastingRate}/T`, ref: m.slipNo, bill: m.amount, paid: 0, sort: 0 })
    for (const p of pay('out')) raw.push({ date: p.date, desc: `Paid (${p.mode})${p.remarks ? ' - ' + p.remarks : ''}`, ref: p.refNo || '', bill: 0, paid: p.amount, sort: 2 })
  } else if (type === 'employee') {
    opening = d.employees.find(x => x.id === id)?.openingBalance || 0
    for (const s of d.salary_entries.filter(s => s.employeeId === id)) {
      if (s.type === 'earning') raw.push({ date: s.date, desc: `Salary earned ${s.month}${s.tons ? ` (${s.tons} T)` : s.days ? ` (${s.days} days)` : ''}`, ref: '', bill: s.amount, paid: 0, sort: 0 })
      else if (s.type === 'deduction') raw.push({ date: s.date, desc: `Deduction${s.remarks ? ': ' + s.remarks : ''}`, ref: '', bill: 0, paid: s.amount, sort: 1 })
      else if (s.type === 'advance') raw.push({ date: s.date, desc: `Advance given (${s.mode || 'Cash'})`, ref: '', bill: 0, paid: s.amount, sort: 2 })
      else raw.push({ date: s.date, desc: `Salary paid ${s.month} (${s.mode || 'Cash'})`, ref: '', bill: 0, paid: s.amount, sort: 2 })
    }
  }
  raw.sort((a, b) => a.date.localeCompare(b.date) || a.sort - b.sort)
  let bal = opening
  const rows: StatementRow[] = raw.map(r => { bal = round2(bal + r.bill - r.paid); return { ...r, balance: bal } })
  if (!range) return { rows, opening, closing: bal }
  let open = opening
  const filtered: StatementRow[] = []
  for (const r of rows) {
    if (r.date < range.from) open = r.balance
    else if (r.date <= range.to) filtered.push(r)
  }
  return { rows: filtered, opening: open, closing: filtered.length ? filtered[filtered.length - 1].balance : open }
}
export const partyBalance = (d: AllData, type: PartyType, id: string) => statement(d, type, id).closing

export function partyBalances(d: AllData, type: PartyType, scope: ScopeFn = allScope) {
  const list: any[] = type === 'customer' ? d.customers : type === 'supplier' ? d.suppliers : type === 'contractor' ? d.contractors : d.employees
  return list.filter(x => scope(x.unitId)).map(x => ({ party: x, balance: partyBalance(d, type, x.id) }))
}

/* ---------- money movements ---------- */
export interface Movement {
  id: string; date: string; unitId: string; dir: 'in' | 'out'; mode: PayMode; amount: number
  partyType: PartyType | 'expense'; partyName: string; desc: string; source: 'payment' | 'expense' | 'salary'; head: string
}
export function movements(d: AllData, scope: ScopeFn = allScope): Movement[] {
  const out: Movement[] = []
  for (const p of d.payments) {
    if (!scope(p.unitId)) continue
    const who = nameOf(d, p.partyType, p.partyId)
    const inv = p.refType === 'sale' ? d.sales_invoices.find(i => i.id === p.refId)?.invoiceNo : p.refType === 'purchase' ? d.purchase_invoices.find(i => i.id === p.refId)?.invoiceNo : ''
    out.push({ id: p.id, date: p.date, unitId: p.unitId, dir: p.direction, mode: p.mode, amount: p.amount, partyType: p.partyType, partyName: who,
      desc: `${p.direction === 'in' ? 'Received from' : 'Paid to'} ${who}${inv ? ' (Bill ' + inv + ')' : ''}${p.remarks ? ' - ' + p.remarks : ''}`, source: 'payment',
      head: p.partyType === 'customer' ? 'Sales Receipts' : p.partyType === 'supplier' ? 'Supplier Payments' : p.partyType === 'contractor' ? 'Contractor Payments' : 'Other Payments' })
  }
  for (const e of d.expense_entries) {
    if (!scope(e.unitId)) continue
    out.push({ id: e.id, date: e.date, unitId: e.unitId, dir: 'out', mode: e.mode, amount: e.amount, partyType: 'expense', partyName: e.paidTo || e.category,
      desc: `${e.category}: ${e.description}`, source: 'expense', head: e.purchaseId ? 'Supplier Payments' : e.category })
  }
  for (const s of d.salary_entries) {
    if (!scope(s.unitId) || (s.type !== 'advance' && s.type !== 'payment')) continue
    const who = nameOf(d, 'employee', s.employeeId)
    out.push({ id: s.id, date: s.date, unitId: s.unitId, dir: 'out', mode: s.mode || 'Cash', amount: s.amount, partyType: 'employee', partyName: who,
      desc: `${s.type === 'advance' ? 'Advance to' : 'Salary paid to'} ${who}`, source: 'salary', head: 'Staff Salary & Advances' })
  }
  return out.sort((a, b) => a.date.localeCompare(b.date))
}
export interface BookRow extends Movement { balance: number }
export function book(d: AllData, kind: 'cash' | 'bank', scope: ScopeFn, range?: DateRange) {
  const isMode = (m: PayMode) => (kind === 'cash' ? m === 'Cash' : m !== 'Cash')
  const s = d.company_settings[0]
  // opening balances are shown only for the combined view (they are company-level figures)
  const opening0 = scope('__probe__') ? 0 : 0
  void opening0
  const base = (kind === 'cash' ? s?.openingCash : s?.openingBank) || 0
  let bal = d.manufacturing_units.every(u => scope(u.id)) ? base : 0
  const rows: BookRow[] = []
  let opening = bal
  for (const m of movements(d, scope).filter(m => isMode(m.mode))) {
    bal = round2(bal + (m.dir === 'in' ? m.amount : -m.amount))
    if (range && m.date < range.from) { opening = bal; continue }
    if (range && m.date > range.to) continue
    rows.push({ ...m, balance: bal })
  }
  return { rows, opening, closing: rows.length ? rows[rows.length - 1].balance : opening }
}

/* ---------- stock ---------- */
export function productStock(d: AllData, scope: ScopeFn = allScope) {
  return d.product_master.map(p => {
    const produced = sum(d.production_entries.filter(e => scope(e.unitId)), e => sum(e.outputs.filter(o => o.productId === p.id), o => o.qty))
    const sold = sum(d.sales_invoices.filter(i => scope(i.unitId)), i => sum(i.lines.filter(l => l.productId === p.id), l => l.qty))
    return { product: p, produced, sold, stock: round2(produced - sold) }
  })
}
export function dieselStats(d: AllData, scope: ScopeFn = allScope) {
  const buys = d.purchase_invoices.filter(p => p.category === 'Diesel' && scope(p.unitId))
  const bought = sum(buys, b => b.litres || 0)
  const cost = sum(buys, b => b.total)
  const issued = sum(d.diesel_entries.filter(e => scope(e.unitId)), e => e.litres)
  const avgRate = bought ? cost / bought : 0
  return { bought, cost, issued, stock: round2(bought - issued), avgRate: round2(avgRate) }
}

/* ---------- vehicle costs ---------- */
export function vehicleCosts(d: AllData, vehicleId: string, range: DateRange) {
  const avg = dieselStats(d).avgRate
  const issues = d.diesel_entries.filter(e => e.target === vehicleId && inRange(e.date, range))
  const litres = sum(issues, e => e.litres)
  const dieselCost = round2(litres * avg)
  const ex = d.expense_entries.filter(e => e.vehicleId === vehicleId && inRange(e.date, range))
  const byCat = new Map<string, number>()
  for (const e of ex) byCat.set(e.category, (byCat.get(e.category) || 0) + e.amount)
  const dieselCash = byCat.get('Diesel Expenses') || 0
  const other = sum(ex, e => e.amount)
  const trips = d.transport_entries.filter(t => t.vehicleId === vehicleId && inRange(t.date, range))
  const income = sum(trips.filter(t => t.kind === 'carting'), t => t.amount)
  const tons = sum(trips, t => t.tons * Math.max(t.trips, 1))
  const veh = d.vehicles.find(v => v.id === vehicleId)
  const driverSalary = veh?.driverId ? sum(d.salary_entries.filter(s => s.employeeId === veh.driverId && s.type === 'earning' && inRange(s.date, range)), s => s.amount) : 0
  const totalCost = round2(dieselCost + other + driverSalary)
  return { driverSalary, litres, dieselCost, dieselCash, other, byCat, income, tons, tripCount: sum(trips, t => t.trips), totalCost, profit: round2(income - totalCost), kmDiesel: dieselCost }
}

/* ---------- P&L ---------- */
export function profitLoss(d: AllData, scope: ScopeFn, range: DateRange) {
  const sales = d.sales_invoices.filter(i => scope(i.unitId) && inRange(i.date, range))
  const salesIncome = sum(sales, i => i.subtotal - i.discount + i.royalty)
  const carting = sum(d.transport_entries.filter(t => t.kind === 'carting' && scope(t.unitId) && inRange(t.date, range)), t => t.amount)
  const purchases = d.purchase_invoices.filter(i => scope(i.unitId) && inRange(i.date, range))
  const purchaseCost = sum(purchases, i => i.amount)
  const mining = sum(d.mining_entries.filter(m => scope(m.unitId) && inRange(m.date, range)), m => m.amount)
  const salary = sum(d.salary_entries.filter(s => scope(s.unitId) && inRange(s.date, range) && s.type === 'earning'), s => s.amount)
  const deductions = sum(d.salary_entries.filter(s => scope(s.unitId) && inRange(s.date, range) && s.type === 'deduction'), s => s.amount)
  const expenses = sum(d.expense_entries.filter(e => scope(e.unitId) && inRange(e.date, range) && !e.purchaseId), e => e.amount)
  const totalIncome = round2(salesIncome + carting)
  const totalCost = round2(purchaseCost + mining + salary - 0 + expenses)
  return { salesIncome, carting, totalIncome, purchaseCost, mining, salary, deductions, expenses, totalCost, profit: round2(totalIncome - totalCost),
    gstCollected: sum(sales, i => i.gstAmount), gstPaid: sum(purchases, i => i.gstAmount) }
}

export function nextInvoiceNo(d: AllData, unitId: string, dateISO: string) {
  const u = d.manufacturing_units.find(x => x.id === unitId)
  const prefix = u?.invoicePrefix || 'INV'
  const y = +dateISO.slice(0, 4), m = +dateISO.slice(5, 7)
  const s = m >= 4 ? y : y - 1
  const fy = `${s}-${String(s + 1).slice(2)}`
  const head = `${prefix}/${fy}/`
  let max = 0
  for (const i of d.sales_invoices) if (i.invoiceNo.startsWith(head)) max = Math.max(max, parseInt(i.invoiceNo.slice(head.length)) || 0)
  return head + String(max + 1).padStart(4, '0')
}

export function saleTotals(lines: { amount: number }[], discount: number, royalty: number, gstPercent: number, billType: 'tax' | 'cash') {
  const subtotal = round2(lines.reduce((s, l) => s + (l.amount || 0), 0))
  const taxable = Math.max(0, subtotal - discount)
  const gstAmount = billType === 'tax' ? round2((taxable * gstPercent) / 100) : 0
  const total = round2(taxable + royalty + gstAmount)
  return { subtotal, gstAmount, total }
}

/** carting charges not yet received from a customer (payments not tied to a sales bill) */
export function cartingDue(d: AllData, customerId: string, scope: ScopeFn = allScope) {
  const charges = sum(d.transport_entries.filter(t => t.kind === 'carting' && t.customerId === customerId && scope(t.unitId)), t => t.amount)
  const got = sum(d.payments.filter(p => p.partyType === 'customer' && p.partyId === customerId && p.direction === 'in' && p.refType !== 'sale' && scope(p.unitId)), p => p.amount)
  return { charges, received: got, pending: round2(charges - got) }
}
