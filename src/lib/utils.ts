export const uid = (p = 'id') => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`

export const n = (v: unknown): number => {
  const x = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/,/g, ''))
  return Number.isFinite(x) ? x : 0
}
export const round2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100

const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: 0 })
export const fmt = (v: number) => inr.format(round2(v))
export const money = (v: number) => `${v < 0 ? '-' : ''}₹${inr.format(Math.abs(round2(v)))}`
export const tonsFmt = (v: number) => `${inr.format(round2(v))} T`

export const pad = (x: number) => String(x).padStart(2, '0')
export const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const today = () => toISO(new Date())
export const addDays = (iso: string, days: number) => {
  const d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + days); return toISO(d)
}
export const monthOf = (iso: string) => iso.slice(0, 7)
export const fmtDate = (iso?: string) => {
  if (!iso) return '—'
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `${d}-${m}-${y}`
}
export const monthLabel = (ym: string) => {
  const [y, m] = ym.split('-').map(Number)
  return new Date(y, m - 1, 1).toLocaleString('en-IN', { month: 'long', year: 'numeric' })
}
export const daysBetween = (a: string, b: string) =>
  Math.round((new Date(b + 'T00:00:00').getTime() - new Date(a + 'T00:00:00').getTime()) / 86400000)

export type RangeKey = 'today' | 'yesterday' | 'week' | 'month' | 'year' | 'all' | 'custom'
export interface DateRange { key: RangeKey; from: string; to: string }
export function makeRange(key: RangeKey, from = '', to = ''): DateRange {
  const t = today()
  const d = new Date()
  switch (key) {
    case 'today': return { key, from: t, to: t }
    case 'yesterday': { const y = addDays(t, -1); return { key, from: y, to: y } }
    case 'week': {
      const dow = (d.getDay() + 6) % 7
      return { key, from: addDays(t, -dow), to: t }
    }
    case 'month': return { key, from: `${t.slice(0, 7)}-01`, to: t }
    case 'year': {
      const fy = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1
      return { key, from: `${fy}-04-01`, to: t }
    }
    case 'all': return { key, from: '0000-01-01', to: '9999-12-31' }
    default: return { key: 'custom', from: from || t, to: to || t }
  }
}
export const inRange = (date: string | undefined, r: DateRange) => !!date && date >= r.from && date <= r.to

export function financialYear(iso = today()) {
  const y = +iso.slice(0, 4), m = +iso.slice(5, 7)
  const s = m >= 4 ? y : y - 1
  return `${s}-${String(s + 1).slice(2)}`
}

export function sum<T>(rows: T[], f: (r: T) => number) {
  let s = 0; for (const r of rows) s += f(r); return round2(s)
}
export function groupSum<T>(rows: T[], key: (r: T) => string, f: (r: T) => number) {
  const m = new Map<string, number>()
  for (const r of rows) m.set(key(r), (m.get(key(r)) || 0) + f(r))
  return m
}

const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve',
  'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen']
const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']
function below1000(x: number): string {
  let s = ''
  if (x >= 100) { s += ones[Math.floor(x / 100)] + ' Hundred '; x %= 100 }
  if (x >= 20) { s += tens[Math.floor(x / 10)] + ' '; x %= 10 }
  if (x > 0) s += ones[x] + ' '
  return s
}
export function amountInWords(v: number): string {
  const total = Math.round(v * 100) / 100
  let rupees = Math.floor(total)
  const paise = Math.round((total - rupees) * 100)
  if (rupees === 0 && paise === 0) return 'Zero Rupees Only'
  let s = ''
  const crore = Math.floor(rupees / 10000000); rupees %= 10000000
  const lakh = Math.floor(rupees / 100000); rupees %= 100000
  const thou = Math.floor(rupees / 1000); rupees %= 1000
  if (crore) s += below1000(crore) + 'Crore '
  if (lakh) s += below1000(lakh) + 'Lakh '
  if (thou) s += below1000(thou) + 'Thousand '
  if (rupees) s += below1000(rupees)
  s = s.trim() + ' Rupees'
  if (paise) s += ' and ' + below1000(paise).trim() + ' Paise'
  return s + ' Only'
}

export function toCSV(headers: string[], rows: (string | number)[][]) {
  const esc = (c: string | number) => {
    const s = String(c ?? '')
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  return [headers, ...rows].map(r => r.map(esc).join(',')).join('\r\n')
}
export function download(filename: string, content: string, mime = 'text/csv;charset=utf-8') {
  const blob = new Blob(['﻿' + content], { type: mime })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob); a.download = filename
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
export function downloadExcel(filename: string, title: string, headers: string[], rows: (string | number)[][]) {
  const t = `<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"></head><body><h3>${title}</h3><table border="1"><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></body></html>`
  download(filename, t, 'application/vnd.ms-excel;charset=utf-8')
}
export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ')

export async function sha256(text: string) {
  try {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('')
  } catch {
    return btoa(unescape(encodeURIComponent(text)))
  }
}

export function printNode(node: HTMLElement | null, title = 'Print') {
  if (!node) return
  const w = window.open('', '_blank')
  if (!w) { alert('Please allow pop-ups to print.'); return }
  const styles = Array.from(document.querySelectorAll('link[rel=stylesheet], style')).map(n => n.outerHTML).join('')
  w.document.write(`<html><head><title>${title}</title>${styles}</head><body style="background:#fff;padding:16px">${node.outerHTML}</body></html>`)
  w.document.close()
  setTimeout(() => { w.focus(); w.print() }, 500)
}

export const lakh = (v: number) => {
  const a = Math.abs(v), sg = v < 0 ? '-' : ''
  if (a >= 1e7) return `${sg}₹${(a / 1e7).toFixed(2)} Cr`
  if (a >= 1e5) return `${sg}₹${(a / 1e5).toFixed(2)} L`
  return money(Math.round(v))
}
