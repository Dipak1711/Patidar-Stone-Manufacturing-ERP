import { COLLECTIONS, db, isEmptyStore, replaceAll, clearAll, exportAll } from './store'
import { addDays, round2, sha256, today, uid, monthOf } from './utils'
import { defaultPermissions } from './auth'
import { saleTotals } from './calc'

const EXPENSE_CATS = [
  'Staff Expenses', 'Driver Food Expenses', 'Lunch and Dinner', 'Kitchen and Vegetable Expenses', 'Diesel Expenses',
  'Vehicle Maintenance', 'Machine Maintenance', 'Spare Parts', 'Mining Expenses', 'Plant Expenses',
  'Transportation Expenses', 'Supplier Payments', 'Vehicle Insurance & Other', 'Other Expenses',
]
export { EXPENSE_CATS }

async function baseRecords() {
  const base: Record<string, any[]> = {}
  for (const c of COLLECTIONS) base[c] = []
  base.company_settings = [{
    id: 'settings', companyName: 'Patidar Stone Manufacturing', ownerName: 'Owner', phone: '', address: 'Surat District, Gujarat',
    gstin: '', bankDetails: 'Bank: ____________  A/c No: ____________  IFSC: ____________', openingCash: 200000, openingBank: 4000000, defaultCreditDays: 15,
    invoiceTerms: 'Goods once sold will not be taken back. Interest @18% p.a. on delayed payment.',
  }]
  base.manufacturing_units = [
    { id: 'u1', name: 'Unit 1', type: 'manufacturing', address: 'Surat District, Gujarat', phone: '', invoicePrefix: 'U1', active: true },
    { id: 'u2', name: 'Unit 2', type: 'manufacturing', address: 'Surat District, Gujarat', phone: '', invoicePrefix: 'U2', active: true },
    { id: 'u3', name: 'Transport & Carting', type: 'transport', address: 'Surat District, Gujarat', phone: '', invoicePrefix: 'TR', active: true },
  ]
  const users: [string, string, string, string, any[]][] = [
    ['usr_owner', 'Owner', 'owner', 'owner123', []], ['usr_mgr1', 'Unit 1 Manager', 'manager1', 'manager123', ['u1']],
    ['usr_acc', 'Accountant', 'accountant', 'account123', []], ['usr_op', 'Plant Operator', 'operator', 'operator123', ['u1']],
  ]
  const roles = ['owner', 'manager', 'accountant', 'employee'] as const
  base.users = await Promise.all(users.map(async ([id, name, username, pw, unitIds], i) => ({
    id, name, username, passwordHash: await sha256(pw), role: roles[i], unitIds, permissions: defaultPermissions(roles[i]), active: true,
  })))
  base.product_master = [
    { id: 'p10', name: '10 mm Aggregate', rate: 650, hsn: '2517', gst: 5 },
    { id: 'p20', name: '20 mm Aggregate', rate: 600, hsn: '2517', gst: 5 },
    { id: 'p40', name: '40 mm Aggregate', rate: 560, hsn: '2517', gst: 5 },
    { id: 'pdust', name: 'Stone Dust / Crush Sand', rate: 450, hsn: '2517', gst: 5 },
    { id: 'pgsb', name: 'GSB Material', rate: 420, hsn: '2517', gst: 5 },
    { id: 'pwmm', name: 'Wet Mix Macadam (WMM)', rate: 480, hsn: '2517', gst: 5 },
  ]
  return base
}

export async function ensureSeed() {
  if (!isEmptyStore()) return
  await loadStarterHistory()
}

/** Fills the app with a realistic 6 week business history, used on first launch so every screen has data to work with. */
export async function loadStarterHistory() {
  const base = await baseRecords()
  let seed = 7
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
  const ri = (a: number, z: number) => Math.round(a + rnd() * (z - a))
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rnd() * arr.length)]
  const T0 = today()
  const D = (back: number) => addDays(T0, -back)
  const id = (p: string) => uid(p)

  const mk = (unitId: string, name: string, phone: string, kind: string, days = 15, ob = 0) => ({ id: id('par'), unitId, name, phone, address: 'Surat, Gujarat', gstin: '', creditDays: days, openingBalance: ob, kind })
  const customers = [
    mk('u1', 'Shree Ganesh Infra Pvt Ltd', '9825011001', 'Private Company', 30), mk('u1', 'Navkar Infrastructure Ltd', '9825011002', 'Private Company', 30),
    mk('u1', 'Sardar Road Works (Govt Contractor)', '9825011003', 'Government Contractor', 45), mk('u1', 'Ramesh Patel (Local)', '9825011004', 'Local Contractor', 7),
    mk('u2', 'Om Sai Constructions', '9825022001', 'Private Company', 30), mk('u2', 'Jay Ambe Builders', '9825022002', 'Local Contractor', 10),
    mk('u2', 'Khodiyar Highway Projects (Govt)', '9825022003', 'Government Contractor', 60), mk('u2', 'Surat Ready Mix Co.', '9825022004', 'Private Company', 20),
    mk('u3', 'Bharat Cement Depot', '9825033001', 'Private Company', 15), mk('u3', 'Dhanlaxmi Constructions', '9825033002', 'Local Contractor', 10),
  ]
  const suppliers = [
    mk('u1', 'Bharat Petro Pump', '9898011001', 'Diesel', 10), mk('u2', 'Shree Hari Fuels', '9898011002', 'Diesel', 10),
    mk('u1', 'Vishwakarma Spares', '9898011003', 'Spare Parts', 15), mk('u2', 'Jay Bhavani Tyres', '9898011004', 'Spare Parts', 15),
    mk('u1', 'Gujarat Explosives Agency', '9898011005', 'Explosives', 20), mk('u2', 'Patel Hardware & Electricals', '9898011006', 'Material', 15),
    mk('u3', 'Annapurna Kirana Store', '9898011007', 'Kitchen', 7),
  ]
  const contractors = [
    { id: id('con'), unitId: 'u1', name: 'Rajubhai Mining Team', phone: '9712011001', work: 'Mining', rate: 100, drillingRate: 18, blastingRate: 12, openingBalance: 0 },
    { id: id('con'), unitId: 'u1', name: 'Kanubhai Mining Team', phone: '9712011002', work: 'Mining', rate: 95, drillingRate: 18, blastingRate: 12, openingBalance: 0 },
    { id: id('con'), unitId: 'u2', name: 'Sureshbhai Mining Team', phone: '9712022001', work: 'Mining', rate: 105, drillingRate: 20, blastingRate: 14, openingBalance: 0 },
    { id: id('con'), unitId: 'u2', name: 'Dineshbhai Drilling & Blasting', phone: '9712022002', work: 'Drilling & Blasting', rate: 90, drillingRate: 20, blastingRate: 14, openingBalance: 0 },
  ]
  const emp = (unitId: string, name: string, dept: string, desig: string, payType: string, rate: number) =>
    ({ id: id('emp'), unitId, name, phone: '97' + ri(10000000, 99999999), department: dept, designation: desig, payType, rate, joinDate: '2024-04-01', openingBalance: 0, active: true })
  const employees = [
    emp('u1', 'Hitesh Patel', 'Office', 'Unit Manager', 'monthly', 32000), emp('u1', 'Mahesh Vasava', 'Plant', 'Plant Operator', 'monthly', 22000),
    emp('u1', 'Ajay Chaudhary', 'Plant', 'Crusher Helper', 'perTon', 8), emp('u1', 'Bharat Gamit', 'Plant', 'Crusher Helper', 'perTon', 8),
    emp('u1', 'Sanjay Rathod', 'Mining', 'JCB Operator', 'daily', 900), emp('u1', 'Dilip Solanki', 'Transport', 'Driver', 'monthly', 18000),
    emp('u1', 'Prakash Yadav', 'Transport', 'Driver', 'monthly', 18000), emp('u1', 'Rakesh Mistry', 'Office', 'Weighbridge Clerk', 'monthly', 15000),
    emp('u2', 'Naresh Desai', 'Office', 'Unit Manager', 'monthly', 30000), emp('u2', 'Kiran Vasava', 'Plant', 'Plant Operator', 'monthly', 21000),
    emp('u2', 'Mohan Gamit', 'Plant', 'Crusher Helper', 'perTon', 8), emp('u2', 'Vinod Chauhan', 'Transport', 'Driver', 'monthly', 18000),
    emp('u2', 'Ashok Parmar', 'Transport', 'Driver', 'daily', 800), emp('u3', 'Jignesh Rana', 'Transport', 'Driver', 'monthly', 20000),
    emp('u3', 'Pravin Koli', 'Transport', 'Driver', 'daily', 850),
  ]
  const veh = (unitId: string, regNo: string, use: string, driverId: string) => ({ id: id('veh'), unitId, regNo, type: 'Tipper (10 Wheeler)', ownership: 'Own', use, driverId, capacityTons: 25, insuranceExpiry: addDays(T0, ri(20, 300)) })
  const vehicles = [
    veh('u1', 'GJ-05-AX-4101', 'Mine to Plant', employees[5].id), veh('u1', 'GJ-05-AX-4102', 'Mine to Plant', employees[6].id),
    veh('u2', 'GJ-05-BT-7201', 'Mine to Plant', employees[11].id), veh('u2', 'GJ-05-BT-7202', 'Mine to Plant', employees[12].id),
    veh('u3', 'GJ-05-CZ-9001', 'Carting', employees[13].id), veh('u3', 'GJ-05-CZ-9002', 'Carting', employees[14].id),
  ]
  const O = {
    mining: [] as any[], production: [] as any[], diesel: [] as any[], expenses: [] as any[], purchases: [] as any[], sales: [] as any[],
    payments: [] as any[], salary: [] as any[], transport: [] as any[], attachments: [] as any[],
  }
  const svg = (t: string) => 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><rect width="600" height="800" fill="#fffdf5" stroke="#d6d3d1"/><text x="40" y="70" font-size="26" font-family="sans-serif" font-weight="bold">TAX INVOICE</text><text x="40" y="115" font-size="18" font-family="sans-serif">${t}</text><line x1="40" y1="140" x2="560" y2="140" stroke="#999"/><text x="40" y="190" font-size="16" font-family="sans-serif">Goods received - photo of supplier bill</text></svg>`)
  const dieselRate = 90

  for (let back = 40; back >= 0; back--) {
    const date = D(back)
    const dow = new Date(date + 'T00:00:00').getDay()
    for (const u of ['u1', 'u2']) {
      if (dow === 0 && rnd() < 0.8) continue
      const cons = contractors.filter(c => c.unitId === u)
      const uvs = vehicles.filter(v => v.unitId === u)
      // mining
      let dayTons = 0
      for (let k = 0; k < ri(1, 2); k++) {
        const c = pick(cons), tons = ri(280, 720); dayTons += tons
        const pa = round2(tons * c.rate), da = round2(tons * c.drillingRate), ba = round2(tons * c.blastingRate)
        O.mining.push({ id: id('min'), date, unitId: u, material: 'Basalt Stone (Raw)', contractorId: c.id, tons, slipNo: `W${ri(1000, 9999)}`, vehicleId: pick(uvs).id, rate: c.rate, drillingRate: c.drillingRate, blastingRate: c.blastingRate, prodAmount: pa, drillAmount: da, blastAmount: ba, amount: round2(pa + da + ba), remarks: '' })
      }
      // plant
      const raw = round2(dayTons * 0.97)
      const split: [string, number][] = [['p10', 0.22], ['p20', 0.28], ['p40', 0.16], ['pdust', 0.2], ['pgsb', 0.08], ['pwmm', 0.04]]
      const outputs = split.map(([p, f]) => ({ productId: p, qty: round2(raw * f * (0.94 + rnd() * 0.06)) }))
      O.production.push({ id: id('prd'), date, unitId: u, machine: u === 'u1' ? 'Crusher Line A' : 'Crusher Line B', operatorId: employees.find(e => e.unitId === u && e.designation === 'Plant Operator')!.id, rawTons: raw, outputs, totalOutput: round2(outputs.reduce((s, o) => s + o.qty, 0)), remarks: '' })
      // trips and diesel
      for (const v of uvs) if (rnd() < 0.85) {
        const trips = ri(6, 12)
        O.transport.push({ id: id('trp'), date, unitId: u, kind: 'internal', vehicleId: v.id, driverId: v.driverId, from: 'Mine', to: 'Crusher Plant', material: 'Raw Stone', tons: 22, trips, amount: 0, remarks: '' })
        O.diesel.push({ id: id('dsl'), date, unitId: u, target: v.id, litres: ri(70, 130), driverId: v.driverId, remarks: '' })
      }
      O.diesel.push({ id: id('dsl'), date, unitId: u, target: 'PLANT', litres: ri(120, 190), remarks: 'Crusher & loader' })
      O.diesel.push({ id: id('dsl'), date, unitId: u, target: 'MINE', litres: ri(90, 150), remarks: 'JCB / Poclain' })
      // expenses
      const staffName = u === 'u1' ? 'Hitesh Patel' : 'Naresh Desai'
      const ex = (category: string, description: string, amount: number, paidTo: string, vehicleId?: string) =>
        O.expenses.push({ id: id('exp'), date, unitId: u, category, description, amount, paidTo, mode: 'Cash', enteredBy: staffName, vehicleId })
      ex('Driver Food Expenses', 'Drivers lunch / dinner on road', ri(300, 700), 'Roadside Dhaba', pick(uvs).id)
      ex('Kitchen and Vegetable Expenses', 'Vegetables and groceries for plant kitchen', ri(600, 1500), 'Local Vegetable Market')
      if (rnd() < 0.5) ex('Lunch and Dinner', 'Staff lunch & dinner', ri(500, 1200), 'Plant Canteen')
      if (rnd() < 0.35) ex('Vehicle Maintenance', 'Puncture / greasing / small repair', ri(400, 2500), 'Local Garage', pick(uvs).id)
      if (rnd() < 0.25) ex('Machine Maintenance', 'Crusher belt / bearing work', ri(800, 6000), 'Mahesh Engineering')
      if (rnd() < 0.2) ex('Spare Parts', 'Spare parts for vehicle', ri(1500, 8000), 'Vishwakarma Spares', pick(uvs).id)
      if (rnd() < 0.3) ex('Staff Expenses', 'Staff tea / travel / allowance', ri(300, 1500), staffName)
      if (rnd() < 0.2) ex('Plant Expenses', 'Water tanker / electricity small bill', ri(500, 3000), 'Local Vendor')
      // sales
      for (let k = 0; k < ri(2, 3); k++) {
        const cust = pick(customers.filter(c => c.unitId === u))
        const nl = ri(1, 2), prods = [...base.product_master].sort(() => rnd() - 0.5).slice(0, nl)
        const lines = prods.map(p => { const qty = ri(40, 110), rate = p.rate + ri(-20, 20); return { productId: p.id, qty, rate, amount: round2(qty * rate) } })
        const billType: 'tax' | 'cash' = cust.kind === 'Local Contractor' && rnd() < 0.5 ? 'cash' : 'tax'
        const t = saleTotals(lines, 0, 0, 5, billType)
        const seq = O.sales.filter(s => s.unitId === u).length + 1
        const prefix = u === 'u1' ? 'U1' : 'U2'
        const fyS = +date.slice(5, 7) >= 4 ? +date.slice(0, 4) : +date.slice(0, 4) - 1
        const inv = { id: id('sal'), unitId: u, customerId: cust.id, invoiceNo: `${prefix}/${fyS}-${String(fyS + 1).slice(2)}/${String(seq).padStart(4, '0')}`, date, dueDate: addDays(date, cust.creditDays), billType, quick: false, lines, subtotal: t.subtotal, discount: 0, royalty: 0, gstPercent: 5, gstAmount: t.gstAmount, total: t.total, vehicleNo: pick(uvs).regNo, remarks: '' }
        O.sales.push(inv)
        const r = rnd(), age = back
        const pay = (amt: number, d2: string, mode: string) => { if (d2 <= T0 && amt > 0) O.payments.push({ id: id('pay'), date: d2, unitId: u, direction: 'in', mode, partyType: 'customer', partyId: cust.id, refType: 'sale', refId: inv.id, amount: round2(amt), remarks: '', enteredBy: 'Accountant' }) }
        if (r < 0.4 && age > 3) pay(t.total, addDays(date, ri(1, Math.min(age, 12))), pick(['Bank', 'Bank', 'Cash', 'UPI']))
        else if (r < 0.7 && age > 6) { pay(Math.round(t.total * 0.5 / 100) * 100, addDays(date, ri(1, Math.min(age, 6))), 'Bank') }
      }
    }
  }
  // diesel purchases + other purchases
  for (let back = 40; back >= 0; back -= 4) {
    for (const u of ['u1', 'u2']) {
      const sup = suppliers.find(s => s.kind === 'Diesel' && s.unitId === u)!
      const litres = ri(1500, 2200), rate = dieselRate + ri(-2, 2), amount = litres * rate
      const pu = { id: id('pur'), unitId: u, supplierId: sup.id, invoiceNo: `DS-${ri(10000, 99999)}`, date: D(back), dueDate: addDays(D(back), 10), category: 'Diesel', description: `Diesel purchase ${litres} L`, qty: litres, rate, amount, gstAmount: 0, total: amount, litres, enteredBy: 'Accountant' }
      O.purchases.push(pu)
      const r = rnd()
      if (r < 0.6 && back > 10) O.payments.push({ id: id('pay'), date: addDays(D(back), 6), unitId: u, direction: 'out', mode: 'Bank', partyType: 'supplier', partyId: sup.id, refType: 'purchase', refId: pu.id, amount: amount, remarks: '', enteredBy: 'Accountant' })
      else if (r < 0.8 && back > 6) O.payments.push({ id: id('pay'), date: addDays(D(back), 4), unitId: u, direction: 'out', mode: 'Bank', partyType: 'supplier', partyId: sup.id, refType: 'purchase', refId: pu.id, amount: Math.round(amount / 2 / 1000) * 1000, remarks: 'Part payment', enteredBy: 'Accountant' })
    }
  }
  const others: [string, string, string, string, number, number][] = [
    ['u1', 'Vishwakarma Spares', 'Spare Parts', 'Crusher jaw plates and bearings', 1, 42000], ['u2', 'Jay Bhavani Tyres', 'Spare Parts', 'Truck tyres (4 nos)', 4, 18500],
    ['u1', 'Gujarat Explosives Agency', 'Explosives', 'Blasting material - detonators and gelatin', 1, 86000], ['u2', 'Patel Hardware & Electricals', 'Material', 'Conveyor belt and electrical cables', 1, 31500],
    ['u1', 'Vishwakarma Spares', 'Spare Parts', 'Hydraulic hose and filters', 1, 12400],
  ]
  others.forEach(([u, sn, cat, desc, qty, tot], i) => {
    const sup = suppliers.find(s => s.name === sn)!, date = D(30 - i * 6)
    const att = i < 2 ? { id: id('att'), name: `invoice-${i + 1}.svg`, mime: 'image/svg+xml', data: svg(`${sn} - ${desc}`) } : null
    if (att) O.attachments.push(att)
    const amount = round2(tot / 1.18), gst = round2(tot - amount)
    const pu = { id: id('pur'), unitId: u, supplierId: sup.id, invoiceNo: `INV-${ri(100, 999)}`, date, dueDate: addDays(date, 15), category: cat, description: desc, qty, rate: round2(amount / qty), amount, gstAmount: gst, total: tot, attachmentId: att?.id, enteredBy: 'Accountant' }
    O.purchases.push(pu)
    if (i % 2 === 0) O.payments.push({ id: id('pay'), date: addDays(date, 8), unitId: u, direction: 'out', mode: 'Bank', partyType: 'supplier', partyId: sup.id, refType: 'purchase', refId: pu.id, amount: i === 0 ? tot : Math.round(tot / 2), remarks: '', enteredBy: 'Accountant' })
  })
  // carting trips (transport business)
  const tc = customers.filter(c => c.unitId === 'u3'), tv = vehicles.filter(v => v.unitId === 'u3')
  for (let back = 38; back >= 0; back--) for (const v of tv) if (rnd() < 0.7) {
    const cust = pick(tc), tons = ri(20, 25), trips = ri(1, 3), rate = ri(180, 320), amount = round2(tons * trips * rate)
    const te = { id: id('trp'), date: D(back), unitId: 'u3', kind: 'carting', vehicleId: v.id, driverId: v.driverId, from: pick(['Surat Plant', 'Kamrej', 'Sachin']), to: pick(['Navsari', 'Bharuch', 'Vapi', 'Bardoli']), material: pick(['Aggregate', 'Sand', 'Cement']), tons, trips, customerId: cust.id, rate, amount, remarks: '' }
    O.transport.push(te)
    O.diesel.push({ id: id('dsl'), date: D(back), unitId: 'u3', target: v.id, litres: ri(60, 110), driverId: v.driverId })
    O.expenses.push({ id: id('exp'), date: D(back), unitId: 'u3', category: 'Driver Food Expenses', description: 'Driver food on trip', amount: ri(250, 500), paidTo: 'Roadside Dhaba', mode: 'Cash', enteredBy: 'Jignesh Rana', vehicleId: v.id })
    if (rnd() < 0.5 && back > 10) O.payments.push({ id: id('pay'), date: addDays(D(back), ri(2, 9)), unitId: 'u3', direction: 'in', mode: 'Bank', partyType: 'customer', partyId: cust.id, remarks: 'Carting payment', enteredBy: 'Accountant', amount: round2(amount * (rnd() < 0.5 ? 1 : 0.5)) })
  }
  // an unit-3 diesel supplier bill
  const kSup = suppliers.find(s => s.unitId === 'u3')!
  O.purchases.push({ id: id('pur'), unitId: 'u3', supplierId: kSup.id, invoiceNo: 'AK-221', date: D(12), dueDate: D(5), category: 'Other', description: 'Driver kitchen groceries', qty: 1, rate: 8400, amount: 8400, gstAmount: 0, total: 8400, enteredBy: 'Accountant' })
  // contractor payments (part of what is earned)
  for (const c of contractors) {
    const earned = O.mining.filter(m => m.contractorId === c.id)
    for (const w of [28, 14]) {
      const upto = earned.filter(m => m.date <= D(w)).reduce((s, m) => s + m.amount, 0)
      if (upto > 0) O.payments.push({ id: id('pay'), date: D(w - 2), unitId: c.unitId, direction: 'out', mode: 'Bank', partyType: 'contractor', partyId: c.id, amount: Math.round(upto * (w === 28 ? 0.5 : 0.25) / 1000) * 1000, remarks: 'Part payment', enteredBy: 'Accountant' })
    }
  }
  // salary: previous month earnings and payments, advances
  const prevMonth = monthOf(addDays(T0.slice(0, 7) + '-01', -1))
  const curMonth = T0.slice(0, 7)
  for (const e of employees) {
    const payDate = `${curMonth}-0${ri(3, 8)}`
    let amount = e.rate, days: number | undefined, tons: number | undefined
    if (e.payType === 'daily') { days = ri(24, 28); amount = days * e.rate }
    if (e.payType === 'perTon') { tons = ri(6500, 9000); amount = tons * e.rate }
    O.salary.push({ id: id('sal'), date: `${prevMonth}-28`, unitId: e.unitId, employeeId: e.id, type: 'earning', month: prevMonth, amount, days, tons, rate: e.rate })
    if (rnd() < 0.5) O.salary.push({ id: id('sal'), date: `${prevMonth}-${ri(10, 20)}`, unitId: e.unitId, employeeId: e.id, type: 'advance', month: prevMonth, amount: ri(2, 5) * 1000, mode: 'Cash', remarks: 'Advance' })
    if (payDate <= T0) {
      const adv = O.salary.filter(s => s.employeeId === e.id && s.type === 'advance').reduce((s, x) => s + x.amount, 0)
      O.salary.push({ id: id('sal'), date: payDate, unitId: e.unitId, employeeId: e.id, type: 'payment', month: prevMonth, amount: Math.max(0, amount - adv - (rnd() < 0.2 ? ri(1, 4) * 1000 : 0)), mode: 'Bank', remarks: 'Monthly salary' })
    }
  }
  const mp: Record<string, string> = { mining: 'mining_entries', production: 'production_entries', diesel: 'diesel_entries', expenses: 'expense_entries', purchases: 'purchase_invoices', sales: 'sales_invoices', payments: 'payments', salary: 'salary_entries', transport: 'transport_entries', attachments: 'attachments' }
  const next: Record<string, any[]> = { ...base, customers, suppliers, contractors, employees, vehicles }
  for (const [k, c] of Object.entries(mp)) next[c] = (O as any)[k]
  const addId = (rows: any[]) => rows.map(r => ({ createdAt: new Date().toISOString(), ...r }))
  for (const k of Object.keys(next)) next[k] = addId(next[k])
  replaceAll(next)
}

/** Removes all business records but keeps users, units, settings and products so the owner can begin with real data. */
export function startFresh() {
  const keep = ['company_settings', 'manufacturing_units', 'users', 'product_master', 'backup_history', 'dropdown_lists'] as const
  clearAll([...keep])
}
void exportAll
void db
