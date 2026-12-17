import { ReactNode, useState } from 'react'
import { Plus } from 'lucide-react'
import { Button } from './ui'
import { DataTable, Col } from './DataTable'
import { FieldDef, FormModal } from './form'
import { db, CName } from '../lib/store'
import { PageCtx, deleteWithConfirm, usedBy } from '../lib/hooks'
import type { ModuleKey } from '../types'

export interface MasterConfig<T extends { id: string }> {
  collection: CName; singular: string; module?: ModuleKey
  fields: (pg: PageCtx) => FieldDef[]
  cols: (pg: PageCtx) => Col<T>[]
  defaults: (pg: PageCtx) => any
  scoped?: boolean   // filter list by unit scope (default true)
  uses?: [CName, string, string][]
  nameOf: (r: T) => string
  validate?: (pg: PageCtx, v: any, editing?: T) => string | null
  rowActions?: (pg: PageCtx, r: T) => ReactNode
  onRowClick?: (r: T) => void
  extraButtons?: ReactNode
  note?: ReactNode
  prepare?: (v: any) => any
}
export function MasterManager<T extends { id: string }>({ pg, cfg }: { pg: PageCtx; cfg: MasterConfig<T> }) {
  const [editing, setEditing] = useState<T | null>(null)
  const [open, setOpen] = useState(false)
  const rows = (pg.d[cfg.collection] as any[]).filter(r => cfg.scoped === false || pg.inScope(r.unitId)) as T[]
  const openNew = () => { setEditing(null); setOpen(true) }
  return (
    <>
      <DataTable rows={rows} rowKey={r => r.id} cols={cfg.cols(pg)} exportName={cfg.singular + 's'} title={cfg.singular + ' list'}
        onRowClick={cfg.onRowClick}
        onEdit={pg.canEdit ? r => { setEditing(r); setOpen(true) } : undefined}
        onDelete={pg.canDelete ? r => deleteWithConfirm(pg, cfg.collection, r.id, cfg.nameOf(r), cfg.uses ? usedBy(pg.d, r.id, cfg.uses) : null) : undefined}
        extraActions={cfg.rowActions ? r => cfg.rowActions!(pg, r) : undefined}
        toolbar={<>{cfg.extraButtons}{pg.canAdd && <Button size="sm" onClick={openNew}><Plus size={15} />Add {cfg.singular}</Button>}</>}
        empty={{ title: `No ${cfg.singular.toLowerCase()} added yet`, hint: `Click "Add ${cfg.singular}" to create the first one.`, action: pg.canAdd ? <Button onClick={openNew}><Plus size={16} />Add {cfg.singular}</Button> : undefined }} />
      {cfg.note}
      <FormModal open={open} onClose={() => setOpen(false)} title={editing ? `Edit ${cfg.singular}` : `Add ${cfg.singular}`}
        fields={cfg.fields(pg)} initial={editing ? { ...editing } : cfg.defaults(pg)}
        validate={v => cfg.validate?.(pg, v, editing || undefined) || null}
        onSubmit={v => {
          const row = cfg.prepare ? cfg.prepare(v) : v
          if (editing) db.update(cfg.collection, editing.id, row); else db.add(cfg.collection, row)
          setOpen(false); pg.toast(`${cfg.singular} saved`)
        }} />
    </>
  )
}
