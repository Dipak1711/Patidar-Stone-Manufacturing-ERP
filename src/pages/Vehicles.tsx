import { useMemo, useState } from 'react'
import { listOpts } from '../lib/lists'
import { qaEmployee } from '../lib/quickAdd'
import { Plus, Truck, Route, Weight } from 'lucide-react'
import { Button, PageHeader, StatCard, Tabs, RangeFilter, Badge } from '../components/ui'
import { DataTable } from '../components/DataTable'
import { FormModal } from '../components/form'
import { MasterManager } from '../components/Master'
import { ExpenseFormModal } from './Expenses'
import { db } from '../lib/store'
import { PageCtx, usePage, deleteWithConfirm } from '../lib/hooks'
import { DateRange, fmtDate, inRange, makeRange, money, n, round2, sum, today, tonsFmt } from '../lib/utils'
import { unitName, vehicleCosts, vehicleName } from '../lib/calc'
import type { DateRange as DR } from '../lib/utils'
import type { Expense, TransportEntry, Vehicle } from '../types'

export function VehicleReport({ pg, range, filter }: { pg: PageCtx; range: DateRange; filter?: (v: Vehicle) => boolean }) {
  const { d } = pg
  const rows = d.vehicles.filter(v => pg.inScope(v.unitId) && (!filter || filter(v))).map(v => ({ v, c: vehicleCosts(d, v.id, range) }))
  return (
    <DataTable rows={rows} rowKey={r => r.v.id} title="Vehicle Expense Report" exportName="vehicle-report"
      cols={[
        { key: 'reg', label: 'Vehicle', value: r => r.v.regNo, render: r => <b>{r.v.regNo}</b> },
        { key: 'trips', label: 'Trips', align: 'right', value: r => r.c.tripCount }, { key: 'tons', label: 'Tons Moved', align: 'right', value: r => r.c.tons, render: r => tonsFmt(r.c.tons) },
        { key: 'l', label: 'Diesel (L)', align: 'right', value: r => r.c.litres }, { key: 'dc', label: 'Diesel Cost', align: 'right', value: r => r.c.dieselCost, render: r => money(r.c.dieselCost) },
        { key: 'oth', label: 'Repairs, Food & Other', align: 'right', value: r => r.c.other, render: r => money(r.c.other) },
        { key: 'drv', label: 'Driver Salary', align: 'right', value: r => r.c.driverSalary, render: r => money(r.c.driverSalary) },
        { key: 'tot', label: 'Total Expense', align: 'right', value: r => r.c.totalCost, render: r => <b>{money(r.c.totalCost)}</b> },
        { key: 'inc', label: 'Carting Income', align: 'right', value: r => r.c.income, render: r => money(r.c.income) },
        { key: 'pr', label: 'Profit / Loss', align: 'right', value: r => r.c.profit, render: r => <b className={r.c.profit >= 0 ? 'text-emerald-700' : 'text-red-600'}>{money(r.c.profit)}</b> },
      ]}
      footer={<tfoot><tr className="border-t-2 bg-stone-50"><td className="td font-bold">Total</td><td className="td text-right font-bold">{sum(rows, r => r.c.tripCount)}</td><td className="td text-right font-bold">{tonsFmt(sum(rows, r => r.c.tons))}</td><td className="td text-right font-bold">{round2(sum(rows, r => r.c.litres))}</td>
        <td className="td text-right font-bold">{money(sum(rows, r => r.c.dieselCost))}</td><td className="td text-right font-bold">{money(sum(rows, r => r.c.other))}</td><td className="td text-right font-bold">{money(sum(rows, r => r.c.driverSalary))}</td><td className="td text-right font-bold">{money(sum(rows, r => r.c.totalCost))}</td><td className="td text-right font-bold">{money(sum(rows, r => r.c.income))}</td><td className="td text-right font-bold">{money(sum(rows, r => r.c.profit))}</td></tr></tfoot>} />
  )
}

export default function Vehicles() {
  const pg = usePage('vehicles')
  const { d } = pg
  const [tab, setTab] = useState<'trips' | 'expenses' | 'report' | 'vehicles'>('trips')
  const [range, setRange] = useState(makeRange('month'))
  const [open, setOpen] = useState(() => /[?&]add=1/.test(window.location.hash))
  const [editing, setEditing] = useState<TransportEntry | null>(null)
  const [exOpen, setExOpen] = useState(false)
  const [exEdit, setExEdit] = useState<Expense | null>(null)
  const trips = useMemo(() => d.transport_entries.filter(t => t.kind === 'internal' && pg.inScope(t.unitId) && inRange(t.date, range)).sort((a, b) => b.date.localeCompare(a.date)), [d, range, pg.inScope])
  const exps = useMemo(() => d.expense_entries.filter(e => e.vehicleId && pg.inScope(e.unitId) && inRange(e.date, range)).sort((a, b) => b.date.localeCompare(a.date)), [d, range, pg.inScope])
  const empName = (id?: string) => d.employees.find(e => e.id === id)?.name || '—'
  const openNew = () => { setEditing(null); setOpen(true) }
  const myVehicles = d.vehicles.filter(v => pg.inScope(v.unitId))
  return (
    <>
      <PageHeader title="Trucks & Trips" subtitle="Trips from mine to crusher plant, vehicle expenses and reports." actions={<>
        {pg.can('expenses', 'add') && <Button size="lg" variant="secondary" onClick={() => { setExEdit(null); setExOpen(true) }}><Plus size={18} />Vehicle Expense</Button>}
        {pg.canAdd && <Button size="lg" onClick={openNew}><Plus size={18} />Add Trip</Button>}</>} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Vehicles" value={myVehicles.length} icon={<Truck size={20} />} />
        <StatCard label="Trips (period)" value={sum(trips, t => t.trips)} icon={<Route size={20} />} tone="blue" />
        <StatCard label="Material Moved" value={tonsFmt(sum(trips, t => t.tons * t.trips))} icon={<Weight size={20} />} tone="green" />
        <StatCard label="Vehicle Expenses" value={money(sum(exps, e => e.amount))} icon={<Truck size={20} />} tone="red" />
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'trips', label: 'Trip Entries', count: trips.length }, { key: 'expenses', label: 'Vehicle Expenses', count: exps.length }, { key: 'report', label: 'Vehicle-wise Report' }, { key: 'vehicles', label: 'Vehicles' }]} />
      <RangeFilter value={range} onChange={setRange} />
      {tab === 'trips' && (
        <DataTable rows={trips} rowKey={r => r.id} title="Trip Entries" exportName="trips"
          cols={[{ key: 'date', label: 'Date', render: r => fmtDate(r.date), value: r => r.date }, { key: 'v', label: 'Vehicle', value: r => vehicleName(d, r.vehicleId), render: r => <b>{vehicleName(d, r.vehicleId)}</b> },
            { key: 'drv', label: 'Driver', value: r => empName(r.driverId) }, { key: 'route', label: 'Route', value: r => `${r.from} → ${r.to}` }, { key: 'mat', label: 'Material', value: r => r.material },
            { key: 'trips', label: 'Trips', align: 'right', value: r => r.trips }, { key: 'tons', label: 'Total Tons', align: 'right', value: r => r.tons * r.trips, render: r => tonsFmt(r.tons * r.trips) }]}
          onEdit={pg.canEdit ? r => { setEditing(r); setOpen(true) } : undefined}
          onDelete={pg.canDelete ? r => deleteWithConfirm(pg, 'transport_entries', r.id, `Trip ${fmtDate(r.date)}`) : undefined}
          empty={{ title: 'No trips in this period', hint: 'Press "Add Trip" to record the day\'s trips.', action: pg.canAdd ? <Button onClick={openNew}><Plus size={16} />Add Trip</Button> : undefined }} />
      )}
      {tab === 'expenses' && (
        <DataTable rows={exps} rowKey={r => r.id} title="Vehicle Expenses" exportName="vehicle-expenses"
          cols={[{ key: 'date', label: 'Date', render: r => fmtDate(r.date), value: r => r.date }, { key: 'v', label: 'Vehicle', value: r => vehicleName(d, r.vehicleId), render: r => <b>{vehicleName(d, r.vehicleId)}</b> },
            { key: 'cat', label: 'Type', render: r => <Badge tone="amber">{r.category}</Badge>, value: r => r.category }, { key: 'desc', label: 'Description' }, { key: 'to', label: 'Paid To', value: r => r.paidTo },
            { key: 'amt', label: 'Amount', align: 'right', render: r => <b>{money(r.amount)}</b> }]}
          onEdit={pg.can('expenses', 'edit') ? r => { setExEdit(r); setExOpen(true) } : undefined}
          onDelete={pg.can('expenses', 'delete') ? r => deleteWithConfirm(pg, 'expense_entries', r.id, `${r.category} ${money(r.amount)}`) : undefined}
          empty={{ title: 'No vehicle expenses in this period', hint: 'Use "Vehicle Expense" for repairs, spare parts, insurance, driver food, etc.' }} />
      )}
      {tab === 'report' && <VehicleReport pg={pg} range={range} />}
      {tab === 'vehicles' && (
        <MasterManager pg={pg} cfg={{
          collection: 'vehicles', singular: 'Vehicle', nameOf: (r: Vehicle) => r.regNo, uses: [['transport_entries', 'vehicleId', 'trips'], ['expense_entries', 'vehicleId', 'expenses']],
          defaults: p => ({ unitId: p.defaultUnit, regNo: '', type: 'Tipper (10 Wheeler)', ownership: 'Own', use: 'Mine to Plant', driverId: '', capacityTons: 25, insuranceExpiry: '' }),
          validate: (p, v, ed) => (p.d.vehicles.some(x => x.id !== ed?.id && x.regNo.replace(/\s|-/g, '').toLowerCase() === String(v.regNo).replace(/\s|-/g, '').toLowerCase()) ? 'This vehicle number is already added' : null),
          fields: p => [
            { name: 'regNo', label: 'Vehicle number', required: true, placeholder: 'GJ-05-AB-1234' }, { name: 'type', label: 'Vehicle type', type: 'select', listKey: 'vehicle_types', options: listOpts(p.d, 'vehicle_types') },
            { name: 'unitId', label: 'Unit', type: 'select', required: true, options: p.unitOpts },
            { name: 'use', label: 'Used for', type: 'select', options: ['Mine to Plant', 'Carting', 'Both'].map(x => ({ value: x, label: x })) },
            { name: 'driverId', label: 'Driver', type: 'select', quickAdd: qaEmployee(p.d, 'Transport'), options: v => p.d.employees.filter(e => e.unitId === v.unitId).map(e => ({ value: e.id, label: e.name, sub: e.designation })) },
            { name: 'ownership', label: 'Ownership', type: 'select', options: ['Own', 'Hired'].map(x => ({ value: x, label: x })) },
            { name: 'capacityTons', label: 'Capacity', type: 'number', suffix: 'tons', allowZero: true }, { name: 'insuranceExpiry', label: 'Insurance valid till', type: 'date' },
          ],
          cols: () => [{ key: 'reg', label: 'Vehicle No.', value: r => r.regNo, render: r => <b>{r.regNo}</b> }, { key: 'type', label: 'Type' }, { key: 'unit', label: 'Unit', value: r => unitName(d, r.unitId) }, { key: 'use', label: 'Used For' },
            { key: 'driver', label: 'Driver', value: r => empName(r.driverId) }, { key: 'ins', label: 'Insurance Till', value: r => r.insuranceExpiry || '', render: r => r.insuranceExpiry ? <span className={r.insuranceExpiry < addDaysStr(30) ? 'font-bold text-red-600' : ''}>{fmtDate(r.insuranceExpiry)}</span> : '—' }],
        }} />
      )}
      <FormModal open={open} onClose={() => setOpen(false)} title={editing ? 'Edit Trip' : 'Add Trip Entry'} initial={editing ? { ...editing } : { date: today(), unitId: pg.defaultUnit, kind: 'internal', vehicleId: '', driverId: '', from: 'Mine', to: 'Crusher Plant', material: 'Raw Stone', tons: 22, trips: 1, remarks: '' }}
        derive={(v, ch) => (ch === 'unitId' ? { vehicleId: '', driverId: '' } : ch === 'vehicleId' ? { driverId: d.vehicles.find(x => x.id === v.vehicleId)?.driverId || '' } : {})}
        fields={[
          { name: 'vehicleId', label: 'Vehicle', type: 'select', required: true, span: 2, options: v => d.vehicles.filter(x => x.unitId === v.unitId).map(x => ({ value: x.id, label: x.regNo, sub: x.use })) },
          { name: 'trips', label: 'Number of trips', type: 'number', required: true }, { name: 'tons', label: 'Tons per trip', type: 'number', required: true, suffix: 'tons' },
          { name: 'info', label: '', type: 'info', info: v => <>Total material moved: <b className="text-lg">{tonsFmt(n(v.trips) * n(v.tons))}</b></> },
          { name: 'from', label: 'From', required: true }, { name: 'to', label: 'To', required: true }, { name: 'material', label: 'Material' },
          { name: 'driverId', label: 'Driver', type: 'select', quickAdd: qaEmployee(d, 'Transport'), options: v => d.employees.filter(e => e.unitId === v.unitId).map(e => ({ value: e.id, label: e.name })) },
          { name: 'date', label: 'Date', type: 'date', required: true }, { name: 'unitId', label: 'Unit', type: 'select', required: true, options: pg.unitOpts },
        ]}
        onSubmit={v => { const row = { ...v, driverId: v.driverId || undefined, amount: 0 }; if (editing) db.update('transport_entries', editing.id, row, `Trip ${v.date}`); else db.add('transport_entries', row, `Trip ${v.date}`); pg.toast('Trip saved'); setOpen(false) }} />
      <ExpenseFormModal pg={pg} open={exOpen} onClose={() => setExOpen(false)} editing={exEdit} preset={{ category: 'Vehicle Maintenance' }} />
    </>
  )
}
import { addDays } from '../lib/utils'
const addDaysStr = (days: number) => addDays(today(), days)
