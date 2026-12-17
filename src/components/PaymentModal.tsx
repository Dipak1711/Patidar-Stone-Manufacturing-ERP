import { FormModal } from './form'
import { db } from '../lib/store'
import { PageCtx } from '../lib/hooks'
import { money, round2, today } from '../lib/utils'
import type { PartyType } from '../types'
import { nameOf } from '../lib/calc'

export interface PaymentPreset {
  direction: 'in' | 'out'; partyType: PartyType; partyId: string; unitId: string
  refType?: 'sale' | 'purchase' | 'trip'; refId?: string; pending: number; refLabel?: string; mode?: 'Cash' | 'Bank' | 'UPI'
}
export function PaymentModal({ pg, preset, onClose }: { pg: PageCtx; preset: PaymentPreset | null; onClose: () => void }) {
  const p = preset
  const who = p ? nameOf(pg.d, p.partyType, p.partyId) : ''
  return (
    <FormModal open={!!p} onClose={onClose} title={p?.direction === 'in' ? 'Receive Payment' : 'Make Payment'}
      submitLabel={p?.direction === 'in' ? 'Save Receipt' : 'Save Payment'}
      initial={{ date: today(), amount: p ? Math.max(0, p.pending) : 0, mode: p?.mode || 'Bank', refNo: '', remarks: '' }}
      fields={[
        { name: 'info', label: '', type: 'info', info: () => <><b>{who}</b>{p?.refLabel ? ` · ${p.refLabel}` : ''}<br />Pending amount: <b>{money(p?.pending || 0)}</b></> },
        { name: 'amount', label: 'Amount', type: 'number', required: true, prefix: '₹', help: 'You can type a smaller amount for a part payment.' },
        { name: 'date', label: 'Date', type: 'date', required: true },
        { name: 'mode', label: 'Paid by', type: 'select', required: true, options: ['Cash', 'Bank', 'UPI'].map(x => ({ value: x, label: x })) },
        { name: 'refNo', label: 'Cheque / Transaction no. (optional)' },
        { name: 'remarks', label: 'Remarks (optional)', type: 'textarea' },
      ]}
      validate={v => (p && p.refId && round2(v.amount) > round2(p.pending) + 0.5 ? `Amount is more than pending ${money(p.pending)}` : null)}
      onSubmit={v => {
        if (!p) return
        db.add('payments', { date: v.date, unitId: p.unitId, direction: p.direction, mode: v.mode, partyType: p.partyType, partyId: p.partyId, refType: p.refType, refId: p.refId, amount: v.amount, remarks: v.remarks, refNo: v.refNo, enteredBy: pg.userName } as any, `${p.direction === 'in' ? 'Receipt' : 'Payment'} ${who} ${v.amount}`)
        pg.toast(p.direction === 'in' ? 'Receipt saved' : 'Payment saved'); onClose()
      }} />
  )
}
