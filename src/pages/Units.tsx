import { PageHeader, StatCard } from '../components/ui'
import { MasterManager } from '../components/Master'
import { usePage } from '../lib/hooks'
import { dieselStats, profitLoss } from '../lib/calc'
import { makeRange, money, sum, tonsFmt } from '../lib/utils'
import { Building2, Factory, IndianRupee, Wallet } from 'lucide-react'
import type { Unit } from '../types'

export default function Units() {
  const pg = usePage('units')
  const { d } = pg
  const r = makeRange('month')
  return (
    <>
      <PageHeader title="Company & Units" subtitle="Your manufacturing units and the transport business. Each unit keeps its own records." />
      <div className="mb-5 grid gap-3 lg:grid-cols-3">
        {d.manufacturing_units.filter(u => pg.unitIds.includes(u.id)).map(u => {
          const one = (id?: string) => id === u.id, p = profitLoss(d, one, r)
          return (
            <div key={u.id} className="card p-4">
              <div className="mb-3 flex items-center gap-2"><div className="rounded-lg bg-amber-100 p-2 text-amber-700"><Building2 size={18} /></div><div><p className="font-bold">{u.name}</p><p className="text-xs text-stone-500">{u.type === 'transport' ? 'Transport & Carting' : 'Manufacturing Unit'}</p></div></div>
              <div className="grid grid-cols-2 gap-2 text-sm"><div><p className="text-stone-500">Production (month)</p><b>{tonsFmt(sum(d.production_entries.filter(e => one(e.unitId) && e.date >= r.from), e => e.totalOutput))}</b></div>
                <div><p className="text-stone-500">Income (month)</p><b>{money(p.totalIncome)}</b></div><div><p className="text-stone-500">Expenses (month)</p><b>{money(p.expenses)}</b></div><div><p className="text-stone-500">Diesel stock</p><b>{dieselStats(d, one).stock} L</b></div></div>
            </div>)
        })}
      </div>
      <MasterManager pg={pg} cfg={{
        collection: 'manufacturing_units', singular: 'Unit', scoped: false, nameOf: (u: Unit) => u.name,
        uses: [['sales_invoices', 'unitId', 'sales bills'], ['expense_entries', 'unitId', 'expenses'], ['mining_entries', 'unitId', 'mining entries'], ['production_entries', 'unitId', 'production entries'], ['employees', 'unitId', 'staff']],
        defaults: () => ({ name: '', type: 'manufacturing', address: '', phone: '', manager: '', invoicePrefix: '', gstin: '', active: true }),
        prepare: v => ({ ...v, active: v.active === true || v.active === 'true' }),
        validate: (p, v, ed) => (p.d.manufacturing_units.some(u => u.id !== ed?.id && u.invoicePrefix.toLowerCase() === String(v.invoicePrefix).toLowerCase()) ? 'Another unit already uses this bill prefix' : null),
        fields: () => [
          { name: 'name', label: 'Unit name', required: true, span: 2 }, { name: 'type', label: 'Type', type: 'select', options: [{ value: 'manufacturing', label: 'Manufacturing Unit' }, { value: 'transport', label: 'Transport & Carting' }] },
          { name: 'invoicePrefix', label: 'Bill number prefix', required: true, placeholder: 'e.g. U1', help: 'Bills will look like U1/2026-27/0001' },
          { name: 'address', label: 'Address', span: 2 }, { name: 'phone', label: 'Contact number', type: 'tel' }, { name: 'manager', label: 'Unit manager' }, { name: 'gstin', label: 'GST number (optional)' },
          { name: 'active', label: 'Active?', type: 'select', options: [{ value: 'true', label: 'Yes' }, { value: 'false', label: 'No' }] },
        ],
        cols: () => [{ key: 'name', label: 'Unit', render: u => <b>{u.name}</b> }, { key: 'type', label: 'Type', value: u => (u.type === 'transport' ? 'Transport & Carting' : 'Manufacturing') }, { key: 'address', label: 'Address' }, { key: 'phone', label: 'Contact' }, { key: 'manager', label: 'Manager' }, { key: 'invoicePrefix', label: 'Bill Prefix' }],
      }} />
    </>
  )
}
void Factory; void IndianRupee; void Wallet; void StatCard
