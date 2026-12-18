import { useState } from 'react'
import { Check, ChevronRight, ListChecks, Pencil, Plus, Trash2, X } from 'lucide-react'
import { Button, EmptyState, PageHeader } from '../components/ui'
import { usePage } from '../lib/hooks'
import { db } from '../lib/store'
import { LISTS, addListItem, listItems, listUsage, renameListItem } from '../lib/lists'
import { cx } from '../lib/utils'

export default function Lists() {
  const pg = usePage('units')
  const { d, toast, confirm } = pg
  const [key, setKey] = useState(LISTS[0].key)
  const [text, setText] = useState('')
  const [editId, setEditId] = useState<string | null>(null)
  const [editText, setEditText] = useState('')
  const def = LISTS.find(l => l.key === key)!
  const items = listItems(d, key)

  const add = () => {
    const v = text.trim()
    if (!v) return
    if (items.some(i => i.value.toLowerCase() === v.toLowerCase())) { toast(`"${v}" is already in this list`, 'err'); return }
    addListItem(key, v); setText(''); toast(`${v} added`)
  }
  const saveEdit = (id: string, old: string) => {
    const v = editText.trim()
    if (!v) return
    if (v !== old) {
      if (items.some(i => i.id !== id && i.value.toLowerCase() === v.toLowerCase())) { toast(`"${v}" is already in this list`, 'err'); return }
      renameListItem(key, id, old, v); toast('Name changed')
    }
    setEditId(null)
  }
  const remove = async (id: string, value: string) => {
    const used = listUsage(d, key, value)
    const ok = await confirm({
      title: 'Delete this choice?', danger: true, confirmText: 'Yes, delete',
      message: <>Remove <b>{value}</b> from {def.label}?{used > 0 && <> {used} saved record{used > 1 ? 's' : ''} already use it and will keep this name.</>} This cannot be undone.</>,
    })
    if (!ok) return
    db.remove('dropdown_lists', id, `${def.label}: ${value}`); toast('Deleted')
  }

  return (
    <>
      <PageHeader title="Dropdown Lists" />
      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        <div className="card p-2">
          {LISTS.map(l => {
            const on = l.key === key
            return (
              <button key={l.key} onClick={() => { setKey(l.key); setEditId(null); setText('') }}
                className={cx('flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition', on ? 'bg-blue-50 ring-1 ring-blue-200' : 'hover:bg-slate-50')}>
                <span className={cx('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', on ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500')}><ListChecks size={18} /></span>
                <span className="min-w-0 flex-1"><span className={cx('block truncate text-sm font-bold', on ? 'text-blue-700' : 'text-slate-800')}>{l.label}</span><span className="block truncate text-xs text-slate-500">Used in {l.where}</span></span>
                <span className="rounded-full bg-white px-2 py-0.5 text-xs font-bold text-slate-600 ring-1 ring-slate-200">{listItems(d, l.key).length}</span>
                <ChevronRight size={14} className="text-slate-400" />
              </button>)
          })}
        </div>

        <div className="card overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="text-lg font-extrabold text-slate-900">{def.label}</h2>
            <p className="text-sm text-slate-500">{def.hint} These choices appear in the dropdown on the <b>{def.where}</b> form. You can also add one there with the blue <b>+</b> button.</p>
          </div>
          {pg.canAdd && (
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50/60 px-5 py-3">
              <input className="inp !min-h-10 min-w-[220px] flex-1 sm:max-w-md" placeholder={`Type a new ${def.singular.toLowerCase()} name`} value={text} onChange={e => setText(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} />
              <Button onClick={add} disabled={!text.trim()}><Plus size={16} />Add {def.singular}</Button>
            </div>)}
          {items.length === 0
            ? <EmptyState title="Nothing in this list yet" hint={`Type a name above and press Add to create the first ${def.singular.toLowerCase()}.`} />
            : <ul className="divide-y divide-slate-100">
              {items.map((it, i) => {
                const editing = editId === it.id
                const used = listUsage(d, key, it.value)
                return (
                  <li key={it.id} className="flex items-center gap-3 px-5 py-2.5 hover:bg-blue-50/40">
                    <span className="w-6 text-sm font-semibold text-slate-400">{i + 1}</span>
                    {editing
                      ? <input autoFocus className="inp !min-h-10 flex-1 sm:max-w-md" value={editText} onChange={e => setEditText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') saveEdit(it.id, it.value); if (e.key === 'Escape') setEditId(null) }} />
                      : <span className="min-w-0 flex-1 truncate font-semibold text-slate-800">{it.value}{used > 0 && <span className="ml-2 text-xs font-medium text-slate-400">used in {used}</span>}</span>}
                    {editing
                      ? <div className="flex gap-1.5">
                        <button onClick={() => saveEdit(it.id, it.value)} title="Save" className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100 hover:bg-emerald-600 hover:text-white"><Check size={16} /></button>
                        <button onClick={() => setEditId(null)} title="Cancel" className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-500 ring-1 ring-slate-200 hover:bg-slate-200"><X size={16} /></button>
                      </div>
                      : <div className="flex gap-1.5">
                        {pg.canEdit && <button onClick={() => { setEditId(it.id); setEditText(it.value) }} title="Edit" className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600 ring-1 ring-blue-100 hover:bg-blue-600 hover:text-white"><Pencil size={15} /></button>}
                        {pg.canDelete && <button onClick={() => remove(it.id, it.value)} title="Delete" className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600 ring-1 ring-rose-100 hover:bg-rose-600 hover:text-white"><Trash2 size={15} /></button>}
                      </div>}
                  </li>)
              })}
            </ul>}
        </div>
      </div>
    </>
  )
}
