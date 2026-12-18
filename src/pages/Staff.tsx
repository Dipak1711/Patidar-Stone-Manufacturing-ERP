import { useMemo, useState } from 'react'
import { listOpts } from '../lib/lists'
import { Banknote, HandCoins, Users as UsersIcon, Wallet } from 'lucide-react'
import { Badge, Button, PageHeader, StatCard, Tabs, RangeFilter } from '../components/ui'
import { DataTable } from '../components/DataTable'
import { FormModal } from '../components/form'
import { MasterManager } from '../components/Master'
import { LedgerModal } from '../components/Statement'
import { db } from '../lib/store'
import { PageCtx, usePage, deleteWithConfirm } from '../lib/hooks'
import { fmtDate, inRange, makeRange, monthLabel, money, n, round2, sum, today } from '../lib/utils'
import { partyBalance, unitName } from '../lib/calc'
import type { Employee, PayType, SalaryEntry } from '../types'

export const PAY_LABEL: Record<PayType, string> = { monthly: 'Fixed Monthly Salary', perTon: 'Per-Ton Contract', daily: 'Daily Wage', custom: 'Custom Payment' }
const MODES = ['Cash', 'Bank', 'UPI'].map(x => ({ value: x, label: x }))
const DEPTS = ['Mining', 'Plant', 'Transport', 'Office', 'Kitchen', 'Other']

export function SalaryModal({ pg, open, onClose, employeeId }: { pg: PageCtx; open: boolean; onClose: () => void; employeeId?: string }) {
  const { d } = pg
  const emps = d.employees.filter(e => e.active && pg.inScope(e.unitId))
  const calc = (v: any, ch: string) => {
    const e = d.employees.find(x => x.id === v.employeeId)
    const o: any = {}
    if (!e) return { earned: 0, prevBalance: 0, net: 0, payNow: 0 }
    if (ch === 'employeeId' || ch === 'month') {
      o.rate = e.rate
      const already = d.salary_entries.some(s => s.employeeId === e.id && s.type === 'earning' && s.month === v.month)
      o.already = already
      if (ch === 'employeeId') { o.days = e.payType === 'daily' ? 26 : 0; o.tons = 0; o.customAmount = 0 }
    }
    const x = { ...v, ...o }
    const already = x.already
    let earned = 0
    if (e.payType === 'monthly') earned = n(x.rate)
    if (e.payType === 'daily') earned = n(x.days) * n(x.rate)
    if (e.payType === 'perTon') earned = n(x.tons) * n(x.rate)
    if (e.payType === 'custom') earned = n(x.customAmount)
    if (already) earned = 0
    o.earned = round2(earned)
    o.prevBalance = partyBalance(d, 'employee', e.id)
    o.advances = sum(d.salary_entries.filter(s => s.employeeId === e.id && s.type === 'advance' && s.month === v.month), s => s.amount)
    o.net = round2(o.prevBalance + o.earned - n(x.deduction))
    if (ch !== 'payNow') o.payNow = Math.max(0, o.net)
    return o
  }
  const emp = (v: any) => d.employees.find(x => x.id === v.employeeId)
  return (
    <FormModal open={open} onClose={onClose} title="Calculate & Pay Salary" wide submitLabel="Save Salary / Payment"
      initial={{ employeeId: employeeId || '', month: today().slice(0, 7), date: today(), days: 0, tons: 0, rate: 0, customAmount: 0, deduction: 0, deductionNote: '', payNow: 0, mode: 'Bank', earned: 0, prevBalance: 0, net: 0, advances: 0, already: false }}
      derive={(v, ch) => (ch === '' && !v.employeeId ? {} : calc(v, ch === '' ? 'employeeId' : ch))}
      fields={[
        { name: 'employeeId', label: 'Select employee', type: 'select', required: true, span: 2, options: emps.map(e => ({ value: e.id, label: e.name, sub: `${e.designation} · ${PAY_LABEL[e.payType]}` })) },
        { name: 'month', label: 'Salary month', type: 'month', required: true },
        { name: 'date', label: 'Payment date', type: 'date', required: true },
        { name: 'days', label: 'Days worked', type: 'number', allowZero: true, show: v => emp(v)?.payType === 'daily', suffix: 'days' },
        { name: 'tons', label: 'Production this month', type: 'number', allowZero: true, show: v => emp(v)?.payType === 'perTon', suffix: 'tons' },
        { name: 'rate', label: 'Rate', type: 'number', allowZero: true, prefix: '₹', show: v => !!emp(v) && emp(v)!.payType !== 'custom', suffix: '' },
        { name: 'customAmount', label: 'Amount to add for this month', type: 'number', allowZero: true, prefix: '₹', show: v => emp(v)?.payType === 'custom' },
        { name: 'deduction', label: 'Other deduction (optional)', type: 'number', allowZero: true, prefix: '₹', show: v => !!emp(v) },
        { name: 'deductionNote', label: 'Reason for deduction', show: v => n(v.deduction) > 0 },
        { name: 'info', label: '', type: 'info', show: v => !!emp(v), info: v => (
          <div className="space-y-0.5">
            {v.already && <div className="font-semibold text-red-700">Salary for {monthLabel(v.month)} is already added for this person. Only the payment will be recorded.</div>}
            <div>This month's salary: <b>{money(n(v.earned))}</b></div>
            <div>Previous pending after old advances & payments: <b>{money(n(v.prevBalance))}</b> <span className="text-xs">(advances already given this month: {money(n(v.advances))} — already deducted)</span></div>
            <div className="text-base">Net payable: <b className="text-lg">{money(n(v.net))}</b></div>
          </div>) },
        { name: 'payNow', label: 'Pay now', type: 'number', allowZero: true, prefix: '₹', show: v => !!emp(v), help: 'Type less than the payable amount for a part payment; the rest stays pending.' },
        { name: 'mode', label: 'Paid by', type: 'select', options: MODES, show: v => !!emp(v) },
      ]}
      validate={v => (n(v.payNow) > n(v.net) + 0.5 ? `Pay amount is more than payable (${money(v.net)}). Use "Give Advance" for advance payments.` : null)}
      onSubmit={v => {
        const e = emp(v)!
        const base = { unitId: e.unitId, employeeId: e.id, month: v.month }
        if (v.earned > 0) db.add('salary_entries', { ...base, date: v.date, type: 'earning', amount: v.earned, days: e.payType === 'daily' ? n(v.days) : undefined, tons: e.payType === 'perTon' ? n(v.tons) : undefined, rate: e.payType === 'custom' ? undefined : n(v.rate) } as any, `Salary ${e.name} ${v.earned}`)
        if (n(v.deduction) > 0) db.add('salary_entries', { ...base, date: v.date, type: 'deduction', amount: n(v.deduction), remarks: v.deductionNote } as any, `Deduction ${e.name}`)
        if (n(v.payNow) > 0) db.add('salary_entries', { ...base, date: v.date, type: 'payment', amount: n(v.payNow), mode: v.mode, remarks: 'Salary payment' } as any, `Paid ${e.name} ${v.payNow}`)
        pg.toast('Salary saved'); onClose()
      }} />
  )
}

export function AdvanceModal({ pg, open, onClose, employeeId }: { pg: PageCtx; open: boolean; onClose: () => void; employeeId?: string }) {
  const { d } = pg
  return (
    <FormModal open={open} onClose={onClose} title="Give Advance (Upad)" initial={{ employeeId: employeeId || '', date: today(), amount: 0, mode: 'Cash', remarks: '' }}
      fields={[
        { name: 'employeeId', label: 'Employee', type: 'select', required: true, span: 2, options: d.employees.filter(e => e.active && pg.inScope(e.unitId)).map(e => ({ value: e.id, label: e.name, sub: e.designation })) },
        { name: 'info', label: '', type: 'info', show: v => !!v.employeeId, info: v => <>Current pending salary: <b>{money(partyBalance(d, 'employee', v.employeeId))}</b>. This advance will be cut from the next salary automatically.</> },
        { name: 'amount', label: 'Advance amount', type: 'number', required: true, prefix: '₹' }, { name: 'date', label: 'Date', type: 'date', required: true },
        { name: 'mode', label: 'Paid by', type: 'select', options: MODES }, { name: 'remarks', label: 'Remarks (optional)' },
      ]}
      onSubmit={v => { const e = d.employees.find(x => x.id === v.employeeId)!; db.add('salary_entries', { unitId: e.unitId, employeeId: e.id, type: 'advance', date: v.date, month: v.date.slice(0, 7), amount: v.amount, mode: v.mode, remarks: v.remarks } as any, `Advance ${e.name} ${v.amount}`); pg.toast('Advance saved'); onClose() }} />
  )
}

export default function Staff() {
  const pg = usePage('staff')
  const { d } = pg
  const [tab, setTab] = useState<'staff' | 'history'>('staff')
  const [range, setRange] = useState(makeRange('month'))
  const [salary, setSalary] = useState<string | null>(null)
  const [adv, setAdv] = useState<string | null>(null)
  const [ledger, setLedger] = useState<string | null>(null)
  const [typeF, setTypeF] = useState('')
  const emps = d.employees.filter(e => pg.inScope(e.unitId))
  const pending = sum(emps, e => Math.max(0, partyBalance(d, 'employee', e.id)))
  const hist = useMemo(() => d.salary_entries.filter(s => pg.inScope(s.unitId) && inRange(s.date, range) && (!typeF || s.type === typeF)).sort((a, b) => b.date.localeCompare(a.date)), [d, range, typeF, pg.inScope])
  const eName = (id: string) => d.employees.find(e => e.id === id)?.name || '?'
  const T: Record<string, [string, 'green' | 'blue' | 'amber' | 'red']> = { earning: ['Salary Earned', 'blue'], payment: ['Salary Paid', 'green'], advance: ['Advance', 'amber'], deduction: ['Deduction', 'red'] }
  return (
    <>
      <PageHeader title="Staff & Salary" subtitle="Contract, daily and monthly workers — salary is calculated automatically." actions={<>
        {pg.canAdd && <Button size="lg" variant="secondary" onClick={() => setAdv('')}><HandCoins size={18} />Give Advance</Button>}
        {pg.canAdd && <Button size="lg" onClick={() => setSalary('')}><Banknote size={18} />Pay Salary</Button>}</>} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total Staff" value={emps.filter(e => e.active).length} icon={<UsersIcon size={20} />} />
        <StatCard label="Salary Pending" value={money(pending)} icon={<Wallet size={20} />} tone="red" />
        <StatCard label="Salary Paid (period)" value={money(sum(hist.filter(h => h.type === 'payment'), h => h.amount))} icon={<Banknote size={20} />} tone="green" />
        <StatCard label="Advances (period)" value={money(sum(hist.filter(h => h.type === 'advance'), h => h.amount))} icon={<HandCoins size={20} />} tone="amber" />
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'staff', label: 'Staff List' }, { key: 'history', label: 'Payment History' }]} />
      {tab === 'staff' && (
        <MasterManager pg={pg} cfg={{
          collection: 'employees', singular: 'Employee', nameOf: (r: Employee) => r.name, uses: [['salary_entries', 'employeeId', 'salary records'], ['transport_entries', 'driverId', 'trips']],
          defaults: p => ({ unitId: p.defaultUnit, name: '', phone: '', department: 'Plant', designation: '', payType: 'monthly', rate: 0, joinDate: today(), openingBalance: 0, active: true }),
          fields: p => [
            { name: 'name', label: 'Employee name', required: true, span: 2 }, { name: 'phone', label: 'Mobile', type: 'tel' },
            { name: 'unitId', label: 'Unit', type: 'select', required: true, options: p.unitOpts },
            { name: 'department', label: 'Department', type: 'select', listKey: 'departments', options: listOpts(p.d, 'departments') }, { name: 'designation', label: 'Designation / Work', placeholder: 'Driver, Operator, Helper...' },
            { name: 'payType', label: 'How is he/she paid?', type: 'select', required: true, options: Object.entries(PAY_LABEL).map(([value, label]) => ({ value, label })) },
            { name: 'rate', label: 'Rate', type: 'number', allowZero: true, prefix: '₹', help: 'Monthly salary, or rate per ton, or per day. Not needed for Custom.' },
            { name: 'joinDate', label: 'Joining date', type: 'date' },
            { name: 'openingBalance', label: 'Old pending salary (we owe)', type: 'number', allowZero: true, prefix: '₹' },
            { name: 'active', label: 'Working now?', type: 'select', options: [{ value: 'true', label: 'Yes' }, { value: 'false', label: 'No (left)' }] },
          ],
          prepare: v => ({ ...v, active: v.active === true || v.active === 'true' }),
          cols: () => [
            { key: 'name', label: 'Name', render: r => <b>{r.name}</b> }, { key: 'desig', label: 'Work', value: r => `${r.designation} (${r.department})` }, { key: 'unit', label: 'Unit', value: r => unitName(d, r.unitId) },
            { key: 'pay', label: 'Payment Type', value: r => PAY_LABEL[r.payType], render: r => <Badge tone="blue">{PAY_LABEL[r.payType]}</Badge> },
            { key: 'rate', label: 'Rate', align: 'right', value: r => r.rate, render: r => (r.payType === 'custom' ? '—' : `₹${r.rate}${r.payType === 'perTon' ? '/ton' : r.payType === 'daily' ? '/day' : '/month'}`) },
            { key: 'bal', label: 'Pending Salary', align: 'right', value: r => partyBalance(d, 'employee', r.id), render: r => { const b = partyBalance(d, 'employee', r.id); return <b className={b > 0 ? 'text-red-600' : 'text-emerald-600'}>{money(b)}</b> } },
          ],
          rowActions: (p, r) => <>
            <Button size="sm" variant="ghost" onClick={() => setLedger(r.id)}>Report</Button>
            {p.canAdd && <Button size="sm" variant="ghost" onClick={() => setAdv(r.id)}>Advance</Button>}
            {p.canAdd && <Button size="sm" variant="success" onClick={() => setSalary(r.id)}>Pay</Button>}
          </>,
        }} />
      )}
      {tab === 'history' && (<>
        <RangeFilter value={range} onChange={setRange} />
        <DataTable rows={hist} rowKey={r => r.id} title="Salary Payment History" exportName="salary-history"
          filters={<select className="inp !w-auto" value={typeF} onChange={e => setTypeF(e.target.value)}><option value="">All types</option>{Object.entries(T).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select>}
          cols={[{ key: 'date', label: 'Date', render: r => fmtDate(r.date), value: r => r.date }, { key: 'emp', label: 'Employee', value: r => eName(r.employeeId), render: r => <b>{eName(r.employeeId)}</b> },
            { key: 'type', label: 'Type', value: r => T[r.type][0], render: r => <Badge tone={T[r.type][1]}>{T[r.type][0]}</Badge> }, { key: 'month', label: 'For Month', value: r => r.month, render: r => monthLabel(r.month) },
            { key: 'detail', label: 'Details', value: r => (r.tons ? `${r.tons} T × ₹${r.rate}` : r.days ? `${r.days} days × ₹${r.rate}` : r.remarks || '') },
            { key: 'mode', label: 'Mode', value: r => r.mode || '' }, { key: 'amt', label: 'Amount', align: 'right', render: r => <b>{money(r.amount)}</b> }]}
          onDelete={pg.canDelete ? r => deleteWithConfirm(pg, 'salary_entries', r.id, `${T[r.type][0]} ${money(r.amount)}`) : undefined}
          empty={{ title: 'No salary records in this period', hint: 'Use "Pay Salary" or "Give Advance".' }} />
      </>)}
      <SalaryModal pg={pg} open={salary !== null} onClose={() => setSalary(null)} employeeId={salary || ''} />
      <AdvanceModal pg={pg} open={adv !== null} onClose={() => setAdv(null)} employeeId={adv || ''} />
      <LedgerModal open={!!ledger} onClose={() => setLedger(null)} type="employee" id={ledger || ''} />
    </>
  )
}
