import { useAll, CName, db, AllData } from './store'
import { useAuth } from './auth'
import { useUi } from '../components/ui'
import type { ModuleKey } from '../types'
import type { Opt } from '../components/form'
import { today } from './utils'

export function usePage(module: ModuleKey) {
  const d = useAll()
  const auth = useAuth()
  const ui = useUi()
  const units = d.manufacturing_units.filter(u => auth.unitIds.includes(u.id) && u.active !== false)
  const defaultUnit = auth.scopeUnitIds.length === 1 ? auth.scopeUnitIds[0] : (units.find(u => u.type === 'manufacturing')?.id || units[0]?.id || '')
  const unitOpts: Opt[] = units.map(u => ({ value: u.id, label: u.name }))
  const inScope = auth.scopeFn
  return {
    d, ...auth, ...ui, units, unitOpts, defaultUnit, inScope, today: today(),
    canAdd: auth.can(module, 'add'), canEdit: auth.can(module, 'edit'), canDelete: auth.can(module, 'delete'),
    userName: auth.user?.name || '',
    /** options for party-like lists in current scope (shared parties with empty unit always shown) */
    partyOpts: (list: { id: string; name?: string; regNo?: string; unitId?: string; phone?: string }[], scoped = true): Opt[] =>
      list.filter(x => !scoped || inScope(x.unitId)).map(x => ({ value: x.id, label: x.name || x.regNo || '', sub: x.phone })),
  }
}
export type PageCtx = ReturnType<typeof usePage>

/** which other records still use this one? returns a readable reason or null */
export function usedBy(d: AllData, id: string, refs: [CName, string, string][]): string | null {
  for (const [c, field, label] of refs) {
    const cnt = (d[c] as any[]).filter(r => r[field] === id).length
    if (cnt) return `It is used in ${cnt} ${label}. Remove those first, or edit this record instead.`
  }
  return null
}
export async function deleteWithConfirm(pg: PageCtx, collection: CName, id: string, name: string, block?: string | null, extra?: () => void) {
  if (block) { pg.toast(`Cannot delete ${name}. ${block}`, 'err'); return }
  const ok = await pg.confirm({ title: 'Delete this record?', message: <>Are you sure you want to delete <b>{name}</b>? This cannot be undone.</>, confirmText: 'Yes, delete', danger: true })
  if (!ok) return
  try { extra?.(); db.remove(collection, id, name); pg.toast('Deleted') } catch (e: any) { pg.toast(e.message, 'err') }
}
