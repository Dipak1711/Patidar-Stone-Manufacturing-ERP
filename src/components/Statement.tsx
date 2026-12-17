import { useMemo, useRef, useState } from 'react'
import { Download, Printer } from 'lucide-react'
import { Button, Modal, RangeFilter } from './ui'
import { useAll } from '../lib/store'
import { nameOf, statement } from '../lib/calc'
import type { PartyType } from '../types'
import { download, fmtDate, makeRange, money, printNode, toCSV } from '../lib/utils'

const LABELS: Record<string, [string, string, string]> = {
  customer: ['Bill Amount', 'Received', 'Customer owes'], supplier: ['Bill Amount', 'Paid', 'We owe'],
  contractor: ['Work Amount', 'Paid', 'We owe'], employee: ['Salary Earned', 'Paid / Deducted', 'We owe'],
}
export function StatementView({ type, id }: { type: PartyType; id: string }) {
  const d = useAll()
  const [range, setRange] = useState(makeRange('all'))
  const ref = useRef<HTMLDivElement>(null)
  const s = useMemo(() => statement(d, type, id, range), [d, type, id, range])
  const [a, b, c] = LABELS[type] || LABELS.supplier
  const name = nameOf(d, type, id)
  const csv = () => download(`ledger-${name}.csv`, toCSV(['Date', 'Particulars', 'Ref', a, b, 'Balance'], [['', 'Opening Balance', '', '', '', s.opening], ...s.rows.map(r => [r.date, r.desc, r.ref, r.bill, r.paid, r.balance]), ['', 'Closing Balance', '', '', '', s.closing]]))
  return (
    <div className="print-area" ref={ref}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div><h3 className="text-lg font-bold">{name}</h3><p className="text-sm text-stone-500 capitalize">{type} ledger</p></div>
        <div className="flex gap-2 no-print"><Button variant="secondary" size="sm" onClick={csv}><Download size={14} />Excel</Button><Button variant="secondary" size="sm" onClick={() => printNode(ref.current, 'Ledger')}><Printer size={14} />Print</Button></div>
      </div>
      <div className="mb-3"><RangeFilter value={range} onChange={setRange} options={['month', 'year', 'all', 'custom']} /></div>
      <div className="scroll-thin overflow-x-auto rounded-lg border border-stone-200">
        <table className="w-full min-w-max text-sm">
          <thead className="bg-stone-50"><tr><th className="th">Date</th><th className="th">Particulars</th><th className="th">Ref</th><th className="th text-right">{a}</th><th className="th text-right">{b}</th><th className="th text-right">Balance</th></tr></thead>
          <tbody className="divide-y divide-stone-100">
            <tr className="bg-stone-50/60"><td className="td" colSpan={5}><b>Opening balance</b></td><td className="td text-right font-semibold">{money(s.opening)}</td></tr>
            {s.rows.map((r, i) => (
              <tr key={i}><td className="td whitespace-nowrap">{fmtDate(r.date)}</td><td className="td">{r.desc}</td><td className="td">{r.ref}</td>
                <td className="td text-right tabular-nums">{r.bill ? money(r.bill) : ''}</td><td className="td text-right tabular-nums">{r.paid ? money(r.paid) : ''}</td><td className="td text-right font-medium tabular-nums">{money(r.balance)}</td></tr>
            ))}
            <tr className="bg-amber-50"><td className="td" colSpan={5}><b>{c} (closing balance)</b></td><td className="td text-right text-base font-bold">{money(s.closing)}</td></tr>
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-stone-500">Positive balance means: {type === 'customer' ? 'the customer has to pay us' : 'we have to pay'}. Negative balance means the opposite (advance / extra paid).</p>
    </div>
  )
}
export function LedgerModal({ open, onClose, type, id }: { open: boolean; onClose: () => void; type: PartyType; id: string }) {
  return <Modal open={open} onClose={onClose} title="Ledger / Statement" wide>{open && <StatementView type={type} id={id} />}</Modal>
}
