import { ReactNode } from 'react'
import { BarChart3, BookOpen, Briefcase, Building2, Cog, DatabaseBackup, Factory, FileText, Fuel, HandCoins, ListChecks, Package, Pickaxe, Route, ShieldCheck, Truck, Users, Wallet } from 'lucide-react'

export const ITEM_ICON: Record<string, [ReactNode, string]> = {
  '/mining': [<Pickaxe size={18} />, 'bg-amber-100 text-amber-700'], '/plant': [<Cog size={18} />, 'bg-sky-100 text-sky-700'],
  '/vehicles': [<Truck size={18} />, 'bg-indigo-100 text-indigo-700'], '/diesel': [<Fuel size={18} />, 'bg-rose-100 text-rose-700'],
  '/transport': [<Route size={18} />, 'bg-teal-100 text-teal-700'], '/sales': [<FileText size={18} />, 'bg-violet-100 text-violet-700'],
  '/purchases': [<Package size={18} />, 'bg-orange-100 text-orange-700'], '/expenses': [<Wallet size={18} />, 'bg-emerald-100 text-emerald-700'],
  '/payments': [<HandCoins size={18} />, 'bg-blue-100 text-blue-700'], '/accounting': [<BookOpen size={18} />, 'bg-cyan-100 text-cyan-700'],
  '/staff': [<Users size={18} />, 'bg-pink-100 text-pink-700'], '/reports': [<BarChart3 size={18} />, 'bg-yellow-100 text-yellow-700'],
  '/units': [<Building2 size={18} />, 'bg-slate-200 text-slate-700'], '/users': [<ShieldCheck size={18} />, 'bg-lime-100 text-lime-700'],
  '/lists': [<ListChecks size={18} />, 'bg-teal-100 text-teal-700'],
  '/backup': [<DatabaseBackup size={18} />, 'bg-fuchsia-100 text-fuchsia-700'],
}

export const GROUP_LABEL: Record<string, string> = {
  '/mining': 'Operations', '/plant': 'Operations', '/vehicles': 'Operations', '/diesel': 'Operations', '/transport': 'Operations',
  '/sales': 'Sales & Purchase', '/purchases': 'Sales & Purchase',
  '/expenses': 'Money', '/payments': 'Money', '/accounting': 'Money',
  '/staff': 'People', '/reports': 'Reports', '/units': 'Settings', '/users': 'Settings', '/backup': 'Settings', '/lists': 'Settings',
}
