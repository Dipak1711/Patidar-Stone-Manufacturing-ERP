import { useMemo, useState } from 'react'
import type { QuickAdd } from '../components/form'
import { qaCustomer, qaEmployee, qaVehicle } from '../lib/quickAdd'
import { Plus, Route, IndianRupee, Clock, Truck } from 'lucide-react'
import { Button, PageHeader, StatCard, Tabs, RangeFilter } from '../components/ui'
import { DataTable } from '../components/DataTable'
import { FormModal } from '../components/form'
import { PaymentModal, PaymentPreset } from '../components/PaymentModal'
import { LedgerModal } from '../components/Statement'
import { ExpenseFormModal } from './Expenses'
import { VehicleReport } from './Vehicles'
import { db } from '../lib/store'
import { usePage, deleteWithConfirm } from '../lib/hooks'
import { fmtDate, inRange, makeRange, money, n, round2, sum, today, tonsFmt } from '../lib/utils'
import { cartingDue, vehicleName } from '../lib/calc'
import type { Expense, TransportEntry } from '../types'

export default function Transport() {
  const pg = usePage('transport')
  const { d } = pg
  // records added from the "+" button here belong to the transport business
  const tUnit = d.manufacturing_units.find(u => u.type === 'transport')?.id
  const tq = (q: QuickAdd): QuickAdd => ({ ...q, make: (v, f) => ({ ...q.make(v, f), ...(tUnit ? { unitId: tUnit } : {}) }) })
  const [tab, setTab] = useState<'trips' | 'pending' | 'profit' | 'expenses'>('trips')
  const [range, setRange] = useState(makeRange('month'))
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<TransportEntry | null>(null)
  const [pay, setPay] = useState<PaymentPreset | null>(null)
  const [ledger, setLedger] = useState<string | null>(null)
  const [exOpen, setExOpen] = useState(false)
  const [exEdit, setExEdit] = useState<Expense | null>(null)
  const transportUnit = d.manufacturing_units.find(u => u.type === 'transport')?.id || pg.defaultUnit
  const isCart = (v: { use: string }) => v.use === 'Carting' || v.use === 'Both'
  const trips = useMemo(() => d.transport_entries.filter(t => t.kind === 'carting' && pg.inScope(t.unitId) && inRange(t.date, range)).sort((a, b) => b.date.localeCompare(a.date)), [d, range, pg.inScope])
  const cust = (id?: string) => d.customers.find(c => c.id === id)?.name || '—'
  const pend = d.customers.filter(c => pg.inScope(c.unitId) || d.transport_entries.some(t => t.customerId === c.id && pg.inScope(t.unitId))).map(c => ({ c, ...cartingDue(d, c.id, pg.inScope) })).filter(x => x.charges > 0)
  const vExp = d.expense_entries.filter(e => e.vehicleId && d.vehicles.find(v => v.id === e.vehicleId && isCart(v)) && inRange(e.date, range) && pg.inScope(e.unitId)).sort((a, b) => b.date.localeCompare(a.date))
  const openNew = () => { setEditing(null); setOpen(true) }
  return (
    <>
      <PageHeader title="Transport / Carting" subtitle="Your carting business: trips for customers, charges, payments and vehicle profit." actions={<>
        {pg.can('expenses', 'add') && <Button size="lg" variant="secondary" onClick={() => { setExEdit(null); setExOpen(true) }}><Plus size={18} />Vehicle Expense</Button>}
        {pg.canAdd && <Button size="lg" onClick={openNew}><Plus size={18} />Add Carting Trip</Button>}</>} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Trips (period)" value={sum(trips, t => t.trips)} icon={<Route size={20} />} />
        <StatCard label="Carting Income" value={money(sum(trips, t => t.amount))} icon={<IndianRupee size={20} />} tone="green" />
        <StatCard label="Pending from Customers" value={money(sum(pend, p => Math.max(0, p.pending)))} icon={<Clock size={20} />} tone="red" />
        <StatCard label="Vehicles" value={d.vehicles.filter(v => pg.inScope(v.unitId) && isCart(v)).length} icon={<Truck size={20} />} tone="blue" />
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'trips', label: 'Carting Trips', count: trips.length }, { key: 'pending', label: 'Pending Payments' }, { key: 'profit', label: 'Vehicle Profit' }, { key: 'expenses', label: 'Vehicle Expenses' }]} />
      <RangeFilter value={range} onChange={setRange} />
      {tab === 'trips' && (
        <DataTable rows={trips} rowKey={r => r.id} title="Carting Trips" exportName="carting-trips"
          cols={[{ key: 'date', label: 'Date', value: r => r.date, render: r => fmtDate(r.date) }, { key: 'cust', label: 'Customer', value: r => cust(r.customerId), render: r => <b>{cust(r.customerId)}</b> }, { key: 'v', label: 'Vehicle', value: r => vehicleName(d, r.vehicleId) },
            { key: 'drv', label: 'Driver', value: r => d.employees.find(e => e.id === r.driverId)?.name || '' }, { key: 'route', label: 'Route', value: r => `${r.from} → ${r.to}` }, { key: 'mat', label: 'Material', value: r => r.material },
            { key: 'tons', label: 'Tons', align: 'right', value: r => r.tons * r.trips, render: r => `${r.trips} × ${r.tons} = ${tonsFmt(r.tons * r.trips)}` }, { key: 'rate', label: 'Rate / Ton', align: 'right', render: r => `₹${r.rate || 0}` }, { key: 'amt', label: 'Charges', align: 'right', render: r => <b>{money(r.amount)}</b> }]}
          onEdit={pg.canEdit ? r => { setEditing(r); setOpen(true) } : undefined}
          onDelete={pg.canDelete ? r => deleteWithConfirm(pg, 'transport_entries', r.id, `Trip ${fmtDate(r.date)}`) : undefined}
          footer={<tfoot><tr className="border-t-2 bg-stone-50"><td className="td font-bold" colSpan={8}>Total</td><td className="td text-right font-bold">{money(sum(trips, t => t.amount))}</td><td /></tr></tfoot>}
          empty={{ title: 'No carting trips in this period', hint: 'Press "Add Carting Trip" to record a trip for a customer.', action: pg.canAdd ? <Button onClick={openNew}><Plus size={16} />Add Carting Trip</Button> : undefined }} />
      )}
      {tab === 'pending' && (
        <DataTable rows={pend} rowKey={r => r.c.id} title="Carting Payments Pending" exportName="carting-pending"
          cols={[{ key: 'c', label: 'Customer', value: r => r.c.name, render: r => <b>{r.c.name}</b> }, { key: 'ch', label: 'Total Charges', align: 'right', value: r => r.charges, render: r => money(r.charges) }, { key: 'rc', label: 'Received', align: 'right', value: r => r.received, render: r => money(r.received) },
            { key: 'pd', label: 'Pending', align: 'right', value: r => r.pending, render: r => <b className={r.pending > 0 ? 'text-red-600' : 'text-emerald-600'}>{money(r.pending)}</b> }]}
          extraActions={r => <>
            <Button size="sm" variant="ghost" onClick={() => setLedger(r.c.id)}>Ledger</Button>
            {pg.can('payments', 'add') && r.pending > 0 && <Button size="sm" variant="success" onClick={() => setPay({ direction: 'in', partyType: 'customer', partyId: r.c.id, unitId: transportUnit, pending: r.pending, refLabel: 'Carting charges' })}>Receive</Button>}</>}
          empty={{ title: 'No carting charges yet' }} />
      )}
      {tab === 'profit' && <VehicleReport pg={pg} range={range} filter={isCart} />}
      {tab === 'expenses' && (
        <DataTable rows={vExp} rowKey={r => r.id} title="Transport Vehicle Expenses" exportName="transport-expenses"
          cols={[{ key: 'date', label: 'Date', value: r => r.date, render: r => fmtDate(r.date) }, { key: 'v', label: 'Vehicle', value: r => vehicleName(d, r.vehicleId) }, { key: 'c', label: 'Type', value: r => r.category }, { key: 'd', label: 'Description', value: r => r.description }, { key: 'a', label: 'Amount', align: 'right', render: r => <b>{money(r.amount)}</b> }]}
          onEdit={pg.can('expenses', 'edit') ? r => { setExEdit(r); setExOpen(true) } : undefined} onDelete={pg.can('expenses', 'delete') ? r => deleteWithConfirm(pg, 'expense_entries', r.id, `${r.category} ${money(r.amount)}`) : undefined}
          empty={{ title: 'No vehicle expenses in this period', hint: 'Use "Vehicle Expense" for driver food, repairs, maintenance and more.' }} />
      )}
      <FormModal open={open} onClose={() => setOpen(false)} title={editing ? 'Edit Carting Trip' : 'Add Carting Trip'} initial={editing ? { ...editing } : { date: today(), unitId: transportUnit, kind: 'carting', customerId: '', vehicleId: '', driverId: '', from: '', to: '', material: 'Aggregate', tons: 22, trips: 1, rate: 0, amount: 0, remarks: '' }}
        derive={(v, ch) => { const o: any = {}; if (ch === 'vehicleId') o.driverId = d.vehicles.find(x => x.id === v.vehicleId)?.driverId || ''; if (ch !== 'amount') o.amount = round2(n(v.tons) * n(v.trips) * n(v.rate)); return o }}
        fields={[
          { name: 'customerId', label: 'Customer', type: 'select', required: true, span: 2, quickAdd: qaCustomer(d), options: pg.partyOpts(d.customers) },
          { name: 'vehicleId', label: 'Vehicle', type: 'select', required: true, quickAdd: tq(qaVehicle(d, 'Carting')), options: d.vehicles.filter(v => isCart(v) && pg.inScope(v.unitId)).map(v => ({ value: v.id, label: v.regNo })) },
          { name: 'driverId', label: 'Driver', type: 'select', quickAdd: tq(qaEmployee(d, 'Transport')), options: d.employees.filter(e => pg.inScope(e.unitId)).map(e => ({ value: e.id, label: e.name })) },
          { name: 'from', label: 'From', required: true }, { name: 'to', label: 'To', required: true }, { name: 'material', label: 'Material' },
          { name: 'trips', label: 'Trips', type: 'number', required: true }, { name: 'tons', label: 'Tons per trip', type: 'number', required: true }, { name: 'rate', label: 'Rate per ton', type: 'number', required: true, prefix: '₹' },
          { name: 'amount', label: 'Carting charges (auto, you can change)', type: 'number', required: true, prefix: '₹' },
          { name: 'date', label: 'Date', type: 'date', required: true },
        ]}
        onSubmit={v => { const row = { ...v, driverId: v.driverId || undefined }; if (editing) db.update('transport_entries', editing.id, row, `Carting ${v.date}`); else db.add('transport_entries', row, `Carting ${v.date}`); pg.toast('Trip saved'); setOpen(false) }} />
      <ExpenseFormModal pg={pg} open={exOpen} onClose={() => setExOpen(false)} editing={exEdit} preset={{ category: 'Driver Food Expenses', unitId: transportUnit }} />
      <PaymentModal pg={pg} preset={pay} onClose={() => setPay(null)} />
      <LedgerModal open={!!ledger} onClose={() => setLedger(null)} type="customer" id={ledger || ''} />
    </>
  )
}
