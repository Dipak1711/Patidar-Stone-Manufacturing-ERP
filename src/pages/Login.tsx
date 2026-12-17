import { useState } from 'react'
import { Pickaxe, Lock, User, Eye, EyeOff } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { Button } from '../components/ui'
import { useCollection } from '../lib/store'
import type { Settings } from '../types'
import { cx } from '../lib/utils'

const LOGINS = [
  { role: 'Owner', username: 'owner', password: 'owner123' },
  { role: 'Unit Manager', username: 'manager1', password: 'manager123' },
  { role: 'Accountant', username: 'accountant', password: 'account123' },
  { role: 'Operator', username: 'operator', password: 'operator123' },
]

export default function Login() {
  const { login } = useAuth()
  const s = useCollection<Settings>('company_settings')[0]
  const [sel, setSel] = useState(0)
  const [u, setU] = useState(LOGINS[0].username)
  const [p, setP] = useState(LOGINS[0].password)
  const [show, setShow] = useState(false)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const pick = (i: number) => { setSel(i); setU(LOGINS[i].username); setP(LOGINS[i].password); setErr('') }
  const go = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true)
    const r = await login(u, p); setBusy(false)
    if (r) setErr(r)
  }
  return (
    <div className="flex min-h-full items-center justify-center bg-gradient-to-br from-stone-900 via-stone-800 to-amber-900 p-4">
      <div className="pop grid w-full max-w-4xl overflow-hidden rounded-3xl bg-white shadow-2xl md:grid-cols-2">
        <div className="hidden flex-col items-center justify-center bg-gradient-to-br from-stone-800 to-amber-700 p-10 text-center text-white md:flex">
          <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-3xl bg-white/15 ring-2 ring-white/40"><Pickaxe size={42} /></div>
          <h1 className="text-3xl font-extrabold">{s?.companyName || 'Patidar Stone Manufacturing'}</h1>
          <p className="mt-2 text-xs font-semibold uppercase tracking-[0.3em] text-amber-200">Secure Access</p>
          <div className="my-5 h-1 w-32 rounded bg-white/70" />
          <p className="max-w-xs text-amber-50/90">Mining, crushing plant, trucks, sales and accounts — all in one place.</p>
        </div>
        <form onSubmit={go} className="p-6 sm:p-9">
          <h2 className="text-3xl font-extrabold text-stone-900">Sign in</h2>
          <p className="mb-5 text-stone-500">Choose your role, then sign in.</p>
          <div className="mb-5 grid grid-cols-2 gap-1.5 rounded-2xl bg-stone-100 p-1.5">
            {LOGINS.map((l, i) => (
              <button type="button" key={l.role} onClick={() => pick(i)}
                className={cx('rounded-xl px-3 py-2.5 text-sm font-semibold transition', sel === i ? 'bg-white text-brand-700 shadow' : 'text-stone-600 hover:text-stone-900')}>{l.role}</button>
            ))}
          </div>
          <label className="lbl">Username</label>
          <div className="relative mb-4"><User size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input className="inp !pl-9" value={u} onChange={e => setU(e.target.value)} autoCapitalize="off" autoComplete="username" /></div>
          <label className="lbl">Password</label>
          <div className="relative mb-4"><Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input type={show ? 'text' : 'password'} className="inp !px-9" value={p} onChange={e => setP(e.target.value)} autoComplete="current-password" />
            <button type="button" onClick={() => setShow(!show)} className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400" aria-label="Show password">{show ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>
          {err && <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{err}</p>}
          <Button className="w-full" size="lg" disabled={busy || !u || !p} onClick={go as any}>Sign In</Button>
          <div className="mt-5 rounded-xl border border-stone-200 bg-stone-50 p-4 text-sm">
            <p className="font-bold text-stone-800">Default login ({LOGINS[sel].role})</p>
            <p className="text-stone-600">Username: <b className="text-stone-900">{LOGINS[sel].username}</b></p>
            <p className="text-stone-600">Password: <b className="text-stone-900">{LOGINS[sel].password}</b></p>
          </div>
        </form>
      </div>
    </div>
  )
}
