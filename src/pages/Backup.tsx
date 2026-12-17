import { useRef, useState } from 'react'
import { AlertTriangle, DatabaseBackup, Download, HardDrive, RotateCcw, Trash2, Upload } from 'lucide-react'
import { Badge, Button, Card, Modal, PageHeader, Tabs, useUi } from '../components/ui'
import { DataTable } from '../components/DataTable'
import { FormModal } from '../components/form'
import { COLLECTIONS, db, exportAll, replaceAll, storageUsageKB, useCollection } from '../lib/store'
import { startFresh } from '../lib/seed'
import { usePage } from '../lib/hooks'
import { download, fmtDate, today } from '../lib/utils'
import type { AuditEntry, BackupRecord, Settings } from '../types'

const LABEL: Record<string, string> = { customers: 'Customers', suppliers: 'Suppliers', employees: 'Staff', contractors: 'Contractors', vehicles: 'Vehicles', mining_entries: 'Mining entries', production_entries: 'Production entries', diesel_entries: 'Diesel entries', expense_entries: 'Expenses', purchase_invoices: 'Purchase bills', sales_invoices: 'Sales bills', payments: 'Payments', salary_entries: 'Salary entries', transport_entries: 'Trips', ledger_entries: 'Adjustments', product_master: 'Products', manufacturing_units: 'Units', users: 'Users', attachments: 'Attachments' }

export default function Backup() {
  const pg = usePage('backup')
  const { toast, confirm } = useUi()
  const hist = useCollection<BackupRecord>('backup_history')
  const audit = useCollection<AuditEntry>('audit_log')
  const settings = useCollection<Settings>('company_settings')[0]
  const [tab, setTab] = useState<'backup' | 'company' | 'activity'>('backup')
  const fileRef = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<{ data: Record<string, any[]>; name: string } | null>(null)
  const [setOpen, setSetOpen] = useState(false)
  const lastExport = [...hist].filter(h => h.kind === 'export').sort((a, b) => b.at.localeCompare(a.at))[0]

  const exportNow = (note = 'Manual backup') => {
    const data = exportAll()
    const json = JSON.stringify({ app: 'patidar-stone-erp', version: 1, exportedAt: new Date().toISOString(), data })
    download(`backup-${today()}-${new Date().toTimeString().slice(0, 5).replace(':', '')}.json`, json, 'application/json')
    db.add('backup_history', { at: new Date().toISOString(), kind: 'export', note, size: Math.round(json.length / 1024) })
    toast('Backup file downloaded. Keep it safe (e.g. email it to yourself or save to Google Drive).')
  }
  const pick = async (f?: File) => {
    if (!f) return
    try {
      const j = JSON.parse(await f.text())
      const data = j.data || j
      if (j.app !== 'patidar-stone-erp' && !data.manufacturing_units) throw new Error()
      setPending({ data, name: f.name })
    } catch { toast('This file is not a valid backup file.', 'err') }
  }
  const doImport = async (mode: 'replace' | 'merge') => {
    if (!pending) return
    const ok = await confirm({ title: mode === 'replace' ? 'Replace ALL current data?' : 'Add missing records from backup?', danger: mode === 'replace', confirmText: mode === 'replace' ? 'Yes, replace everything' : 'Yes, merge', message: mode === 'replace' ? 'All current records will be removed and replaced with the backup. A safety backup of your current data will be downloaded first.' : 'Records already present will NOT be changed. Only records missing here will be added.' })
    if (!ok) return
    try {
      if (mode === 'replace') { exportNow('Automatic safety backup before restore'); replaceAll(pending.data) }
      else {
        const cur = exportAll(); const next: Record<string, any[]> = {}
        for (const c of COLLECTIONS) { const ids = new Set((cur[c] || []).map(r => r.id)); next[c] = [...(cur[c] || []), ...((pending.data[c] as any[]) || []).filter(r => !ids.has(r.id))] }
        replaceAll(next)
      }
      db.add('backup_history', { at: new Date().toISOString(), kind: 'import', note: `${mode === 'replace' ? 'Restored' : 'Merged'} from ${pending.name}`, size: 0 })
      toast('Backup restored successfully'); setPending(null)
    } catch (e: any) { toast(e.message || 'Could not restore', 'err') }
  }
  const fresh = async () => {
    if (!(await confirm({ title: 'Delete ALL business records?', danger: true, confirmText: 'Yes, start fresh', message: 'This removes every customer, bill, expense, entry and payment. Users, units, products and company details are kept. A backup file will be downloaded first.' }))) return
    exportNow('Automatic safety backup before clearing'); startFresh(); toast('All records cleared. You can start entering your real data.')
  }
  const counts = (data: Record<string, any[]>) => Object.keys(LABEL).filter(k => (data[k] || []).length).map(k => [LABEL[k], data[k].length] as const)
  return (
    <>
      <PageHeader title="Backup & Settings" subtitle="Keep your data safe and set your company details." />
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'backup', label: 'Backup & Restore' }, { key: 'company', label: 'Company Details' }, { key: 'activity', label: 'Activity Log' }]} />
      {tab === 'backup' && (<div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="card p-4"><HardDrive className="mb-2 text-brand-600" /><p className="text-sm text-stone-500">Data stored in this browser</p><p className="text-xl font-bold">{storageUsageKB()} KB</p><p className="text-xs text-stone-500">Browser limit is about 5000 KB</p></div>
          <div className="card p-4"><DatabaseBackup className="mb-2 text-brand-600" /><p className="text-sm text-stone-500">Last backup</p><p className="text-xl font-bold">{lastExport ? fmtDate(lastExport.at) : 'Never'}</p>{!lastExport && <p className="text-xs font-semibold text-red-600">Please take a backup now</p>}</div>
          <div className="card flex flex-col justify-center gap-2 p-4"><Button size="lg" onClick={() => exportNow()}><Download size={18} />Download Backup</Button></div>
        </div>
        <Card title="Restore from a backup file"><div className="p-4"><p className="mb-3 text-sm text-stone-600">Choose a backup file you downloaded earlier. You will see what is inside and confirm before anything changes.</p>
          <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={e => { pick(e.target.files?.[0]); e.target.value = '' }} />
          <Button variant="secondary" onClick={() => fileRef.current?.click()}><Upload size={16} />Choose Backup File</Button></div></Card>
        <Card title="Backup history"><DataTable hideTools rows={[...hist].sort((a, b) => b.at.localeCompare(a.at))} rowKey={r => r.id} cols={[{ key: 'at', label: 'When', render: r => new Date(r.at).toLocaleString('en-IN') }, { key: 'kind', label: 'Type', render: r => <Badge tone={r.kind === 'export' ? 'green' : 'blue'}>{r.kind === 'export' ? 'Backup' : 'Restore'}</Badge> }, { key: 'note', label: 'Note' }, { key: 'size', label: 'Size', render: r => (r.size ? `${r.size} KB` : '') }]} empty={{ title: 'No backups yet' }} /></Card>
        {pg.isOwner && <Card title="Start with fresh data"><div className="flex flex-wrap items-center justify-between gap-3 p-4"><p className="max-w-xl text-sm text-stone-600"><AlertTriangle className="mr-1 inline text-amber-600" size={16} />Use this once, when you are ready to begin entering your real records. All current entries are removed.</p><Button variant="danger" onClick={fresh}><Trash2 size={16} />Clear All Records</Button></div></Card>}
      </div>)}
      {tab === 'company' && settings && (
        <Card title="Company details (shown on printed bills)" action={<Button size="sm" onClick={() => setSetOpen(true)}>Edit</Button>}>
          <dl className="grid gap-3 p-4 text-sm sm:grid-cols-2">{([['Company name', settings.companyName], ['Owner', settings.ownerName], ['Mobile', settings.phone], ['GST number', settings.gstin], ['Address', settings.address], ['Opening cash balance', `₹${settings.openingCash}`], ['Opening bank balance', `₹${settings.openingBank}`], ['Default credit days', settings.defaultCreditDays], ['Bank details on bill', settings.bankDetails], ['Terms on bill', settings.invoiceTerms]] as const).map(([k, v]) => <div key={k}><dt className="text-stone-500">{k}</dt><dd className="font-semibold">{v || '—'}</dd></div>)}</dl>
        </Card>
      )}
      {tab === 'activity' && <DataTable rows={[...audit].reverse()} rowKey={r => r.id} title="Activity Log" exportName="activity-log" pageSize={20}
        cols={[{ key: 'at', label: 'When', render: r => new Date(r.at).toLocaleString('en-IN'), value: r => r.at }, { key: 'user', label: 'Who' }, { key: 'action', label: 'What', render: r => <Badge tone={r.action === 'add' ? 'green' : r.action === 'edit' ? 'amber' : 'red'}>{r.action === 'add' ? 'Added' : r.action === 'edit' ? 'Changed' : 'Deleted'}</Badge> }, { key: 'collection', label: 'Where', render: r => LABEL[r.collection.replace('_entries', '_entries')] || r.collection.replace(/_/g, ' ') }, { key: 'summary', label: 'Details' }]} empty={{ title: 'No activity recorded yet' }} />}
      <Modal open={!!pending} onClose={() => setPending(null)} title="Backup file contents" footer={<><Button variant="secondary" onClick={() => setPending(null)}>Cancel</Button><Button variant="secondary" onClick={() => doImport('merge')}>Add missing records only</Button><Button variant="danger" onClick={() => doImport('replace')}><RotateCcw size={16} />Replace everything</Button></>}>
        {pending && <><p className="mb-3 text-sm text-stone-600">File: <b>{pending.name}</b></p><div className="grid grid-cols-2 gap-2 text-sm">{counts(pending.data).map(([k, v]) => <div key={k} className="flex justify-between rounded-lg bg-stone-50 px-3 py-1.5"><span>{k}</span><b>{v}</b></div>)}</div>
          <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900"><b>Replace everything</b> removes current data (a safety backup is downloaded first). <b>Add missing records</b> keeps all current data and only adds what is not here yet.</p></>}
      </Modal>
      {settings && <FormModal open={setOpen} onClose={() => setSetOpen(false)} title="Company Details" initial={{ ...settings }}
        fields={[{ name: 'companyName', label: 'Company name', required: true, span: 2 }, { name: 'ownerName', label: 'Owner name' }, { name: 'phone', label: 'Mobile', type: 'tel' }, { name: 'address', label: 'Address', span: 2 }, { name: 'gstin', label: 'GST number' }, { name: 'defaultCreditDays', label: 'Default credit days', type: 'number', allowZero: true },
          { name: 'openingCash', label: 'Opening cash balance', type: 'number', allowZero: true, prefix: '₹' }, { name: 'openingBank', label: 'Opening bank balance', type: 'number', allowZero: true, prefix: '₹' },
          { name: 'bankDetails', label: 'Bank details (printed on bill)', type: 'textarea' }, { name: 'invoiceTerms', label: 'Terms (printed on bill)', type: 'textarea' }]}
        onSubmit={v => { db.update('company_settings', settings.id, v, 'Company details'); toast('Saved'); setSetOpen(false) }} />}
    </>
  )
}
