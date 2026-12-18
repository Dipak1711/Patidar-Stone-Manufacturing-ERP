import { useMemo, useState } from 'react'
import { listOpts } from '../lib/lists'
import { qaContractor, qaVehicle } from '../lib/quickAdd'
import { Plus, Pickaxe, Scale, IndianRupee, Hammer } from 'lucide-react'
import { Button, PageHeader, StatCard, Tabs, RangeFilter } from '../components/ui'
import { DataTable } from '../components/DataTable'
import { FormModal } from '../components/form'
import { MasterManager } from '../components/Master'
import { PaymentModal, PaymentPreset } from '../components/PaymentModal'
import { LedgerModal } from '../components/Statement'
import { db } from '../lib/store'
import { usePage, deleteWithConfirm } from '../lib/hooks'
import { fmtDate, groupSum, inRange, makeRange, monthLabel, money, round2, sum, today, tonsFmt, n } from '../lib/utils'
import { partyBalances, unitName } from '../lib/calc'
import type { Contractor, MiningEntry } from '../types'

const MATERIALS = ['Basalt Stone (Raw)', 'Trap Rock', 'Boulders', 'Overburden / Waste', 'Other']

export default function Mining() {
  const pg = usePage('mining')
  const { d } = pg
  const [tab, setTab] = useState<'entries' | 'daily' | 'monthly' | 'contractors' | 'master'>('entries')
  const [range, setRange] = useState(makeRange('month'))
  const [open, setOpen] = useState(() => /[?&]add=1/.test(window.location.hash))
  const [editing, setEditing] = useState<MiningEntry | null>(null)
  const [pay, setPay] = useState<PaymentPreset | null>(null)
  const [ledger, setLedger] = useState<string | null>(null)
  const all = d.mining_entries.filter(e => pg.inScope(e.unitId))
  const rows = useMemo(() => all.filter(e => inRange(e.date, range)).sort((a, b) => b.date.localeCompare(a.date)), [all, range])
  const cName = (id: string) => d.contractors.find(c => c.id === id)?.name || '?'
  const tons = sum(rows, r => r.tons)
  const todayTons = sum(all.filter(e => e.date === today()), e => e.tons)
  const initial = editing ? { ...editing } : { date: today(), unitId: pg.defaultUnit, material: MATERIALS[0], contractorId: '', tons: 0, slipNo: '', vehicleId: '', rate: 0, drillingRate: 0, blastingRate: 0, remarks: '' }
  const openNew = () => { setEditing(null); setOpen(true) }

  const group = (keyOf: (e: MiningEntry) => string) => {
    const keys = [...new Set(rows.map(keyOf))].sort().reverse()
    return keys.map(k => { const r = rows.filter(e => keyOf(e) === k); return { k, tons: sum(r, e => e.tons), prod: sum(r, e => e.prodAmount), drill: sum(r, e => e.drillAmount), blast: sum(r, e => e.blastAmount), total: sum(r, e => e.amount), n: r.length } })
  }
  const groupCols = (label: (k: string) => string) => [
    { key: 'k', label: 'Period', render: (r: any) => label(r.k), value: (r: any) => r.k }, { key: 'n', label: 'Entries', align: 'right' as const },
    { key: 'tons', label: 'Tons', align: 'right' as const, render: (r: any) => tonsFmt(r.tons) },
    { key: 'prod', label: 'Production Amount', align: 'right' as const, render: (r: any) => money(r.prod) },
    { key: 'drill', label: 'Drilling', align: 'right' as const, render: (r: any) => money(r.drill) },
    { key: 'blast', label: 'Blasting', align: 'right' as const, render: (r: any) => money(r.blast) },
    { key: 'total', label: 'Total Amount', align: 'right' as const, render: (r: any) => <b>{money(r.total)}</b> },
  ]
  const contractorRows = partyBalances(d, 'contractor', pg.inScope).map(({ party, balance }) => {
    const mine = all.filter(e => e.contractorId === party.id)
    const earned = sum(d.mining_entries.filter(e => e.contractorId === party.id), e => e.amount)
    return { party: party as Contractor, tons: sum(mine, e => e.tons), earned, paid: round2(earned + party.openingBalance - balance), balance }
  })
  return (
    <>
      <PageHeader title="Mining Department" subtitle="Daily excavation, per-ton payment to contractors, drilling and blasting." actions={pg.canAdd && <Button size="lg" onClick={openNew}><Plus size={18} />Add Mining Entry</Button>} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Today's Mining" value={tonsFmt(todayTons)} icon={<Pickaxe size={20} />} />
        <StatCard label="Tons (period)" value={tonsFmt(tons)} icon={<Scale size={20} />} tone="blue" />
        <StatCard label="Contractor Amount" value={money(sum(rows, r => r.prodAmount))} icon={<IndianRupee size={20} />} tone="green" />
        <StatCard label="Drilling + Blasting" value={money(sum(rows, r => r.drillAmount + r.blastAmount))} icon={<Hammer size={20} />} tone="red" />
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'entries', label: 'Production Entries', count: rows.length }, { key: 'daily', label: 'Daily Report' }, { key: 'monthly', label: 'Monthly Report' }, { key: 'contractors', label: 'Contractor Payments' }, { key: 'master', label: 'Contractors' }]} />
      <RangeFilter value={range} onChange={setRange} />
      {tab === 'entries' && (
        <DataTable rows={rows} rowKey={r => r.id} title="Mining Production" exportName="mining-entries"
          cols={[
            { key: 'date', label: 'Date', render: r => fmtDate(r.date), value: r => r.date },
            { key: 'unit', label: 'Unit', value: r => unitName(d, r.unitId) },
            { key: 'contractor', label: 'Contractor', value: r => cName(r.contractorId) },
            { key: 'material', label: 'Material' }, { key: 'slipNo', label: 'Weighment Slip' },
            { key: 'tons', label: 'Tons', align: 'right', render: r => tonsFmt(r.tons) },
            { key: 'rate', label: 'Rate / Ton', align: 'right', value: r => r.rate + r.drillingRate + r.blastingRate, render: r => `₹${r.rate}+${r.drillingRate}+${r.blastingRate}` },
            { key: 'amount', label: 'Amount', align: 'right', render: r => <b>{money(r.amount)}</b> },
          ]}
          onEdit={pg.canEdit ? r => { setEditing(r); setOpen(true) } : undefined}
          onDelete={pg.canDelete ? r => deleteWithConfirm(pg, 'mining_entries', r.id, `${fmtDate(r.date)} ${r.tons} T`) : undefined}
          empty={{ title: 'No mining entries in this period', hint: 'Press "Add Mining Entry" to record excavated tons.', action: pg.canAdd ? <Button onClick={openNew}><Plus size={16} />Add Mining Entry</Button> : undefined }}
          footer={<tfoot><tr className="border-t-2 bg-stone-50"><td className="td font-bold" colSpan={5}>Total</td><td className="td text-right font-bold">{tonsFmt(tons)}</td><td /><td className="td text-right font-bold">{money(sum(rows, r => r.amount))}</td><td /></tr></tfoot>} />
      )}
      {tab === 'daily' && <DataTable rows={group(e => e.date)} rowKey={r => r.k} cols={groupCols(fmtDate)} title="Daily Mining Report" exportName="mining-daily" />}
      {tab === 'monthly' && <DataTable rows={group(e => e.date.slice(0, 7))} rowKey={r => r.k} cols={groupCols(monthLabel)} title="Monthly Mining Report" exportName="mining-monthly" />}
      {tab === 'contractors' && (
        <DataTable rows={contractorRows} rowKey={r => r.party.id} title="Contractor Payments" exportName="contractor-payments"
          cols={[
            { key: 'name', label: 'Contractor', value: r => r.party.name, render: r => <b>{r.party.name}</b> }, { key: 'work', label: 'Work', value: r => r.party.work },
            { key: 'tons', label: 'Tons (period)', align: 'right', render: r => tonsFmt(r.tons) },
            { key: 'earned', label: 'Total Earned', align: 'right', render: r => money(r.earned) }, { key: 'paid', label: 'Paid So Far', align: 'right', render: r => money(r.paid) },
            { key: 'balance', label: 'Remaining to Pay', align: 'right', render: r => <b className={r.balance > 0 ? 'text-red-600' : 'text-emerald-600'}>{money(r.balance)}</b> },
          ]}
          extraActions={r => <>
            <Button size="sm" variant="ghost" onClick={() => setLedger(r.party.id)}>Ledger</Button>
            {pg.can('payments', 'add') && <Button size="sm" variant="success" disabled={r.balance <= 0} onClick={() => setPay({ direction: 'out', partyType: 'contractor', partyId: r.party.id, unitId: r.party.unitId, pending: r.balance, refLabel: 'Contractor payment' })}>Pay</Button>}
          </>} />
      )}
      {tab === 'master' && (
        <MasterManager pg={pg} cfg={{
          collection: 'contractors', singular: 'Contractor', nameOf: (r: Contractor) => r.name, uses: [['mining_entries', 'contractorId', 'mining entries']],
          defaults: p => ({ unitId: p.defaultUnit, name: '', phone: '', work: 'Mining', rate: 100, drillingRate: 0, blastingRate: 0, openingBalance: 0 }),
          fields: p => [
            { name: 'name', label: 'Contractor / Team Name', required: true, span: 2 }, { name: 'phone', label: 'Mobile', type: 'tel' },
            { name: 'unitId', label: 'Unit', type: 'select', required: true, options: p.unitOpts },
            { name: 'work', label: 'Type of Work', type: 'select', listKey: 'work_types', options: listOpts(p.d, 'work_types') },
            { name: 'rate', label: 'Production Rate', type: 'number', prefix: '₹', suffix: '/ton', allowZero: true },
            { name: 'drillingRate', label: 'Drilling Rate', type: 'number', prefix: '₹', suffix: '/ton', allowZero: true },
            { name: 'blastingRate', label: 'Blasting Rate', type: 'number', prefix: '₹', suffix: '/ton', allowZero: true },
            { name: 'openingBalance', label: 'Old pending amount (we owe)', type: 'number', prefix: '₹', allowZero: true, help: 'Only if there was some payment pending before using this software.' },
          ],
          cols: () => [
            { key: 'name', label: 'Name', render: r => <b>{r.name}</b> }, { key: 'phone', label: 'Mobile' }, { key: 'work', label: 'Work' },
            { key: 'unit', label: 'Unit', value: r => unitName(d, r.unitId) },
            { key: 'rate', label: 'Rate / Ton', align: 'right', value: r => r.rate + r.drillingRate + r.blastingRate, render: r => `₹${r.rate} + ${r.drillingRate} + ${r.blastingRate}` },
          ],
        }} />
      )}
      <FormModal open={open} onClose={() => setOpen(false)} title={editing ? 'Edit Mining Entry' : 'Add Mining Production'} initial={initial}
        derive={(v, ch) => {
          const o: any = {}
          if (ch === 'contractorId') { const c = d.contractors.find(x => x.id === v.contractorId); if (c) { o.rate = c.rate; o.drillingRate = c.drillingRate; o.blastingRate = c.blastingRate; o.unitId = c.unitId } }
          if (ch === 'unitId') o.contractorId = ''
          const t = n(v.tons)
          o.prodAmount = round2(t * n(o.rate ?? v.rate)); o.drillAmount = round2(t * n(o.drillingRate ?? v.drillingRate)); o.blastAmount = round2(t * n(o.blastingRate ?? v.blastingRate))
          o.amount = round2(o.prodAmount + o.drillAmount + o.blastAmount)
          return o
        }}
        fields={[
          { name: 'contractorId', label: 'Contractor / Team', type: 'select', required: true, span: 2, quickAdd: qaContractor(d), options: v => d.contractors.filter(c => c.unitId === v.unitId).map(c => ({ value: c.id, label: c.name, sub: c.work })) },
          { name: 'tons', label: 'Tons excavated', type: 'number', required: true, suffix: 'tons' },
          { name: 'slipNo', label: 'Weighment slip no.', placeholder: 'Weighbridge slip number' },
          { name: 'rate', label: 'Production rate', type: 'number', prefix: '₹', suffix: '/ton', allowZero: true },
          { name: 'drillingRate', label: 'Drilling rate', type: 'number', prefix: '₹', suffix: '/ton', allowZero: true },
          { name: 'blastingRate', label: 'Blasting rate', type: 'number', prefix: '₹', suffix: '/ton', allowZero: true },
          { name: 'material', label: 'Material', type: 'select', listKey: 'materials', options: listOpts(d, 'materials') },
          { name: 'info', label: '', type: 'info', info: v => <>Production {money(n(v.prodAmount))} + Drilling {money(n(v.drillAmount))} + Blasting {money(n(v.blastAmount))} = <b className="text-lg">{money(n(v.amount))}</b></> },
          { name: 'date', label: 'Date', type: 'date', required: true }, { name: 'unitId', label: 'Unit', type: 'select', required: true, options: pg.unitOpts },
          { name: 'vehicleId', label: 'Truck (optional)', type: 'select', quickAdd: qaVehicle(d), options: v => d.vehicles.filter(x => x.unitId === v.unitId).map(x => ({ value: x.id, label: x.regNo })) },
          { name: 'remarks', label: 'Remarks (optional)' },
        ]}
        onSubmit={v => {
          const row = { ...v, vehicleId: v.vehicleId || undefined }
          if (editing) db.update('mining_entries', editing.id, row, `Mining ${v.tons} T`); else db.add('mining_entries', row, `Mining ${v.tons} T`)
          pg.toast('Mining entry saved'); setOpen(false)
        }} />
      <PaymentModal pg={pg} preset={pay} onClose={() => setPay(null)} />
      <LedgerModal open={!!ledger} onClose={() => setLedger(null)} type="contractor" id={ledger || ''} />
    </>
  )
}
