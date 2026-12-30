export type Health = 'healthy' | 'warning' | 'critical'
export type TaskStatus = 'open' | 'in-progress' | 'done'
export type Priority = 'low' | 'medium' | 'high'
export type Client = { id: string; name: string; contact: string; email: string; plan: string }
export type Site = { id: string; clientId: string; name: string; domain: string; stack: string; health: Health; nextReview: string; notes: string }
export type Task = { id: string; siteId: string; title: string; category: string; status: TaskStatus; priority: Priority; due: string; minutes: number; notes: string }
export type State = { clients: Client[]; sites: Site[]; tasks: Task[] }
export type Snapshot = { revision: number; state: State }
export const healthNames: Record<Health, string> = { healthy: 'Stabil', warning: 'Prüfung nötig', critical: 'Kritisch' }
export const statusNames: Record<TaskStatus, string> = { open: 'Offen', 'in-progress': 'In Arbeit', done: 'Erledigt' }
export const priorityNames: Record<Priority, string> = { low: 'Niedrig', medium: 'Mittel', high: 'Hoch' }
export const categories = ['Wartung', 'Bugfix', 'Performance', 'SEO', 'Barrierefreiheit', 'Feature', 'Sicherheit']
const validId = (v: unknown): v is string => typeof v === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(v)
const validText = (v: unknown, max = 300): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= max
const text = (v: unknown, max = 2000): v is string => typeof v === 'string' && v.length <= max
const date = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v
function object(v: unknown): v is Record<string, unknown> { return typeof v === 'object' && v !== null && !Array.isArray(v) }
function unique<T extends { id: string }>(items: T[]) { return new Set(items.map(item => item.id)).size === items.length }
export function validateState(input: unknown): State {
  if (!object(input) || !Array.isArray(input.clients) || !Array.isArray(input.sites) || !Array.isArray(input.tasks)) throw new Error('Ungültiges Datenformat.')
  const { clients, sites, tasks } = input
  if (clients.length > 1000 || sites.length > 2000 || tasks.length > 10000) throw new Error('Datenlimit überschritten.')
  for (const c of clients) {
    if (!object(c) || !validId(c.id) || !validText(c.name) || !text(c.contact, 150) || !text(c.email, 250) || (c.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)) || !validText(c.plan, 100)) throw new Error('Ungültige Kundendaten.')
  }
  for (const s of sites) {
    if (!object(s) || !validId(s.id) || !validId(s.clientId) || !validText(s.name) || !validText(s.domain, 250) || !validText(s.stack, 100) || !Object.hasOwn(healthNames, String(s.health)) || !date(s.nextReview) || !text(s.notes) || !clients.some(c => c.id === s.clientId)) throw new Error('Ungültige Website oder Kundenzuordnung.')
    try { const u = new URL(s.domain); if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error() } catch { throw new Error('Website benötigt eine gültige HTTP-/HTTPS-Adresse.') }
  }
  for (const t of tasks) {
    if (!object(t) || !validId(t.id) || !validId(t.siteId) || !validText(t.title) || !categories.includes(String(t.category)) || !Object.hasOwn(statusNames, String(t.status)) || !Object.hasOwn(priorityNames, String(t.priority)) || !date(t.due) || !Number.isInteger(t.minutes) || Number(t.minutes) < 0 || Number(t.minutes) > 60000 || !text(t.notes) || !sites.some(s => s.id === t.siteId)) throw new Error('Ungültige Aufgabe oder Website-Zuordnung.')
  }
  if (![clients, sites, tasks].every(unique)) throw new Error('Doppelte IDs.')
  return structuredClone({ clients, sites, tasks }) as State
}
export function localDate(offset = 0) { const d = new Date(); d.setDate(d.getDate() + offset); return new Intl.DateTimeFormat('sv-SE', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(d) }
export function seedState(): State {
  return {
    clients: [
      { id: 'c1', name: 'Nordlicht Studio', contact: 'Demo-Kontakt', email: 'studio@example.com', plan: 'Wartung Plus' },
      { id: 'c2', name: 'Bergwerk Digital', contact: 'Demo-Kontakt', email: 'agentur@example.com', plan: 'Projektpartner' },
      { id: 'c3', name: 'Hafenblick Handel', contact: 'Demo-Kontakt', email: 'handel@example.com', plan: 'Wartung Basis' }
    ],
    sites: [
      { id: 's1', clientId: 'c1', name: 'Studio-Website', domain: 'https://studio.example.com', stack: 'WordPress / PHP', health: 'healthy', nextReview: localDate(5), notes: 'Demo: planmäßige Wartung.' },
      { id: 's2', clientId: 'c2', name: 'Kundenportal', domain: 'https://portal.example.com', stack: 'React / TypeScript', health: 'warning', nextReview: localDate(2), notes: 'Demo: Ladeverhalten der Übersichtsseite prüfen.' },
      { id: 's3', clientId: 'c3', name: 'Online-Shop', domain: 'https://shop.example.com', stack: 'WordPress / WooCommerce', health: 'critical', nextReview: localDate(0), notes: 'Demo: Checkout-Fehler reproduzieren.' },
      { id: 's4', clientId: 'c2', name: 'Marketing-Plattform', domain: 'https://marketing.example.com', stack: 'Astro / TypeScript', health: 'healthy', nextReview: localDate(10), notes: 'Demo: neue Landingpage geplant.' }
    ],
    tasks: [
      { id: 't1', siteId: 's3', title: 'Checkout-Fehler analysieren', category: 'Bugfix', status: 'in-progress', priority: 'high', due: localDate(0), minutes: 45, notes: 'Demo: Reproduktion in Staging; noch keine Produktivänderung.' },
      { id: 't2', siteId: 's2', title: 'Bundle-Größe und Ladezeit prüfen', category: 'Performance', status: 'open', priority: 'high', due: localDate(2), minutes: 0, notes: 'Demo: Analyse der schwersten Komponenten.' },
      { id: 't3', siteId: 's1', title: 'Plugin-Updates und Backup', category: 'Wartung', status: 'done', priority: 'medium', due: localDate(-3), minutes: 90, notes: 'Demo: Update-Prüfliste abgeschlossen.' },
      { id: 't4', siteId: 's4', title: 'Semantische Überschriften prüfen', category: 'Barrierefreiheit', status: 'open', priority: 'medium', due: localDate(6), minutes: 0, notes: 'Demo: Tastatur und Screenreader prüfen.' },
      { id: 't5', siteId: 's2', title: 'API-Fehlerzustände vereinheitlichen', category: 'Feature', status: 'in-progress', priority: 'medium', due: localDate(5), minutes: 120, notes: 'Demo: typisierte Fehlerantworten.' },
      { id: 't6', siteId: 's1', title: 'Sitemap und Metadaten kontrollieren', category: 'SEO', status: 'done', priority: 'low', due: localDate(-1), minutes: 60, notes: 'Demo: technische SEO-Checkliste.' }
    ]
  }
}
export function upsert<T extends { id: string }>(items: T[], item: T): T[] { return items.some(i => i.id === item.id) ? items.map(i => i.id === item.id ? item : i) : [...items, item] }
export function metrics(state: State) {
  return { clients: state.clients.length, sites: state.sites.length, healthy: state.sites.filter(s => s.health === 'healthy').length, attention: state.sites.filter(s => s.health !== 'healthy').length, open: state.tasks.filter(t => t.status !== 'done').length, done: state.tasks.filter(t => t.status === 'done').length, minutes: state.tasks.reduce((n, t) => n + t.minutes, 0), overdue: state.tasks.filter(t => t.status !== 'done' && t.due < localDate()).length }
}
export function csv(rows: string[][]) {
  return rows.map(row => row.map(cell => '"' + (/^[=+\-@\t\r]/.test(cell) ? "'" + cell : cell).replaceAll('"','""') + '"').join(';')).join('\r\n')
}
export function clientReport(state: State, clientId: string): string {
  const sites = state.sites.filter(s => s.clientId === clientId)
  const rows = state.tasks.filter(t => sites.some(s => s.id === t.siteId)).map(t => [sites.find(s => s.id === t.siteId)!.name, t.title, t.category, statusNames[t.status], priorityNames[t.priority], t.due, String(t.minutes)])
  return csv([['Website','Aufgabe','Kategorie','Status','Priorität','Fällig','Minuten'], ...rows])
}
