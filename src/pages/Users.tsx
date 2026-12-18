import { useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { Badge, Button, PageHeader, useUi } from '../components/ui'
import { FullPage, SectionCard } from '../components/form'
import { DataTable } from '../components/DataTable'
import { MODULES, ROLE_LABEL, defaultPermissions, useAuth } from '../lib/auth'
import { db, useCollection } from '../lib/store'
import { cx, sha256 } from '../lib/utils'
import type { Action, AppUser, ModuleKey, Permissions, Role, Unit } from '../types'

const ACTIONS: Action[] = ['view', 'add', 'edit', 'delete']
const A_LABEL: Record<Action, string> = { view: 'See', add: 'Add', edit: 'Change', delete: 'Delete' }

export default function Users() {
  const users = useCollection<AppUser>('users')
  const units = useCollection<Unit>('manufacturing_units')
  const { user: me } = useAuth()
  const { toast, confirm } = useUi()
  const [edit, setEdit] = useState<Partial<AppUser> & { password?: string } | null>(null)
  const [err, setErr] = useState('')
  const startNew = () => { setErr(''); setEdit({ name: '', username: '', role: 'employee', unitIds: [], permissions: defaultPermissions('employee'), active: true, password: '' }) }
  const setRole = (role: Role) => setEdit(e => ({ ...e!, role, permissions: defaultPermissions(role) }))
  const toggle = (m: ModuleKey, a: Action) => setEdit(e => {
    const cur = { ...(e!.permissions || {}) } as Permissions
    const row = { ...(cur[m] || {}) }; row[a] = !row[a]
    if (a !== 'view' && row[a]) row.view = true
    if (a === 'view' && !row.view) { row.add = row.edit = row.delete = false }
    cur[m] = row; return { ...e!, permissions: cur }
  })
  const save = async () => {
    const u = edit!
    if (!u.name?.trim() || !u.username?.trim()) return setErr('Please enter name and username')
    if (users.some(x => x.id !== u.id && x.username.toLowerCase() === u.username!.trim().toLowerCase())) return setErr('This username is already taken')
    if (!u.id && !u.password) return setErr('Please set a password')
    if (u.password && u.password.length < 4) return setErr('Password must be at least 4 characters')
    if (u.role !== 'owner' && !(u.unitIds || []).length) { /* empty means all units */ }
    const row: any = { name: u.name.trim(), username: u.username.trim(), role: u.role, unitIds: u.role === 'owner' ? [] : u.unitIds || [], permissions: u.role === 'owner' ? defaultPermissions('owner') : u.permissions, active: u.active !== false }
    if (u.password) row.passwordHash = await sha256(u.password)
    if (u.id) db.update('users', u.id, row, u.name); else db.add('users', row, u.name)
    toast('User saved'); setEdit(null)
  }
  const remove = async (u: AppUser) => {
    if (u.id === me?.id) return toast('You cannot delete yourself', 'err')
    if (users.filter(x => x.role === 'owner').length === 1 && u.role === 'owner') return toast('At least one owner is needed', 'err')
    if (await confirm({ title: 'Delete user?', message: `Remove ${u.name}? They will not be able to sign in.`, danger: true, confirmText: 'Yes, delete' })) { db.remove('users', u.id, u.name); toast('User deleted') }
  }
  return (
    <>
      <PageHeader title="Users & Access" subtitle="Decide who can see, add, change or delete in each part of the software." actions={<Button size="lg" onClick={startNew}><Plus size={18} />Add User</Button>} />
      <DataTable rows={users} rowKey={u => u.id} title="Users" exportName="users"
        cols={[{ key: 'name', label: 'Name', render: u => <b>{u.name}</b> }, { key: 'username', label: 'Username' }, { key: 'role', label: 'Role', value: u => ROLE_LABEL[u.role], render: u => <Badge tone={u.role === 'owner' ? 'amber' : 'blue'}>{ROLE_LABEL[u.role]}</Badge> },
          { key: 'units', label: 'Units', value: u => (u.role === 'owner' || !u.unitIds.length ? 'All units' : u.unitIds.map(id => units.find(x => x.id === id)?.name).join(', ')) }, { key: 'active', label: 'Status', render: u => (u.active ? <Badge tone="green">Active</Badge> : <Badge tone="red">Off</Badge>) }]}
        extraActions={u => <><button onClick={() => { setErr(''); setEdit({ ...u, password: '' }) }} className="mr-1.5 rounded-lg bg-blue-50 p-2 text-blue-600 ring-1 ring-blue-100 transition hover:bg-blue-600 hover:text-white" title="Edit"><Pencil size={16} /></button><button onClick={() => remove(u)} className="rounded-lg bg-rose-50 p-2 text-rose-600 ring-1 ring-rose-100 transition hover:bg-rose-600 hover:text-white" title="Delete"><Trash2 size={16} /></button></>} />
      <FullPage open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Edit User' : 'Add User'}
        aside={<section className="rounded-2xl border border-slate-200/70 bg-white p-4 shadow-[0_4px_14px_rgba(15,31,71,.08)]">
          {err && <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{err}</p>}
          <div className="flex flex-wrap items-center justify-end gap-2.5"><Button variant="secondary" className="min-w-28" onClick={() => setEdit(null)}>Cancel</Button><Button className="min-w-36" onClick={save}>Save User</Button></div></section>}>
        {edit && (<>
          <SectionCard title="Account Details">
            <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="lbl">Full name *</label><input className="inp" value={edit.name || ''} onChange={e => setEdit({ ...edit, name: e.target.value })} /></div>
            <div><label className="lbl">Username *</label><input className="inp" autoCapitalize="off" value={edit.username || ''} onChange={e => setEdit({ ...edit, username: e.target.value })} /></div>
            <div><label className="lbl">{edit.id ? 'New password (leave empty to keep old)' : 'Password *'}</label><input type="text" className="inp" value={edit.password || ''} onChange={e => setEdit({ ...edit, password: e.target.value })} /></div>
            <div><label className="lbl">Role</label><select className="inp" value={edit.role} onChange={e => setRole(e.target.value as Role)}>{(Object.keys(ROLE_LABEL) as Role[]).map(r => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select></div>
          </div>
          <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" className="h-5 w-5 accent-blue-600" checked={edit.active !== false} onChange={e => setEdit({ ...edit, active: e.target.checked })} />This user can sign in</label>
            </div>
          </SectionCard>
          {edit.role !== 'owner' && (<>
            <SectionCard title="Unit Access" tone="emerald">
              <div><label className="lbl">Which units can this person see? (none selected = all)</label><div className="flex flex-wrap gap-2">{units.map(u => { const on = (edit.unitIds || []).includes(u.id); return <button key={u.id} type="button" onClick={() => setEdit({ ...edit, unitIds: on ? edit.unitIds!.filter(x => x !== u.id) : [...(edit.unitIds || []), u.id] })} className={cx('rounded-lg border px-3 py-2 text-sm font-semibold', on ? 'border-brand-500 bg-amber-50 text-brand-800' : 'border-stone-300 text-stone-600')}>{u.name}</button> })}</div></div>
            </SectionCard>
            <SectionCard title="What can this person do?" tone="amber">
            <div>
              <div className="scroll-thin overflow-x-auto rounded-lg border"><table className="w-full text-sm"><thead className="bg-stone-50"><tr><th className="th">Part of software</th>{ACTIONS.map(a => <th key={a} className="th text-center">{A_LABEL[a]}</th>)}</tr></thead>
                <tbody className="divide-y">{MODULES.map(m => <tr key={m.key}><td className="td font-medium">{m.label}</td>{ACTIONS.map(a => <td key={a} className="td text-center"><input type="checkbox" className="h-5 w-5 accent-blue-600" checked={!!edit.permissions?.[m.key]?.[a]} onChange={() => toggle(m.key, a)} /></td>)}</tr>)}</tbody></table></div></div>
            </SectionCard>
          </>)}
        </>)}
      </FullPage>
    </>
  )
}
