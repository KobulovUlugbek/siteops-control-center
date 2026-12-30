import { useEffect, useMemo, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { categories, clientReport, healthNames, localDate, metrics, priorityNames, seedState, statusNames, upsert, validateState } from '../lib/domain'
import type { Client, Health, Priority, Site, Snapshot, State, Task, TaskStatus } from '../lib/domain'

type View = 'overview' | 'sites' | 'tasks' | 'clients' | 'reports'
type Editor = { kind: 'site'; value?: Site } | { kind: 'task'; value?: Task } | { kind: 'client'; value?: Client }
const menu: { id: View; text: string; icon: string }[] = [
  { id: 'overview', text: 'Übersicht', icon: '▦' }, { id: 'sites', text: 'Websites', icon: '◎' }, { id: 'tasks', text: 'Aufgaben', icon: '✓' }, { id: 'clients', text: 'Kunden', icon: '◉' }, { id: 'reports', text: 'Berichte', icon: '▤' }
]
const headings: Record<View, [string, string]> = {
  overview: ['Operations-Übersicht', 'Deine Websites, Kunden und laufenden Aufgaben auf einen Blick.'],
  sites: ['Websites', 'Verwalte technische Zustände, Technologie und nächste Wartung.'],
  tasks: ['Aufgaben', 'Priorisiere Wartung, Bugs und neue Features.'],
  clients: ['Kunden', 'Organisiere Ansprechpartner und Zusammenarbeit.'],
  reports: ['Berichte', 'Dokumentiere erledigte Arbeiten und erfassten Zeitaufwand.']
}
const load = (): State => { try { const result = localStorage.getItem('siteops:v1'); return result ? validateState(JSON.parse(result)) : seedState() } catch { return seedState() } }
const fmtDate = (d: string) => new Intl.DateTimeFormat('de-DE',{day:'2-digit',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(d))
const duration = (m: number) => [Math.floor(m/60) + ' h', (m % 60) + ' min'].join(' ')
const id = () => crypto.randomUUID()
const inputValue = (f: FormData,k:string) => String(f.get(k)??'').trim()
function Pill({ value, label }: { value: string; label: string }) { return <span className={'pill '+value}><span aria-hidden="true" className="dot"/> {label}</span> }
function Empty({ children }: { children: ReactNode }) { return <div className="empty">{children}</div> }
function Field({ label, children }: { label: string; children: ReactNode }) { return <label className="field"><span>{label}</span>{children}</label> }
function Select({ name, value, options, required=true }: { name: string; value?: string; options: { value:string; text:string }[]; required?:boolean }) { return <select name={name} defaultValue={value??''} required={required}><option value="" disabled>Bitte wählen</option>{options.map(o=><option key={o.value} value={o.value}>{o.text}</option>)}</select> }
const options = (record: Record<string,string>) => Object.entries(record).map(([value,text])=>({value,text}))
function EditorDialog({ editor, state, onClose, onSave }: {editor:Editor;state:State;onClose:()=>void;onSave:(e:Editor,f:FormData)=>Promise<boolean>}) {
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  useEffect(()=>{const active=document.activeElement as HTMLElement | null;const el=document.querySelector<HTMLDialogElement>('#record-editor');el?.showModal();return()=>{el?.close();active?.focus()}},[])
  async function submit(e:FormEvent<HTMLFormElement>) {e.preventDefault();setBusy(true);setError('');try{if(await onSave(editor,new FormData(e.currentTarget)))onClose();else setError('Änderung nicht gespeichert. Bitte Statusmeldung prüfen.')}catch(err){setError(err instanceof Error?err.message:'Speichern fehlgeschlagen.')}finally{setBusy(false)}}
  const current=editor.value
  return <dialog id="record-editor" onCancel={onClose} className="editor"><form onSubmit={submit}>
    <div className="modal-head"><div><p className="eyebrow">{editor.kind==='site'?'Website':editor.kind==='task'?'Aufgabe':'Kunde'}</p><h2>{current?'Eintrag bearbeiten':'Neuen Eintrag anlegen'}</h2></div><button type="button" className="icon-btn" onClick={onClose} aria-label="Schließen">×</button></div>
    {editor.kind==='client'&&<><Field label="Kundenname"><input required name="name" maxLength={300} defaultValue={editor.value?.name}/></Field><Field label="Kontaktperson"><input name="contact" maxLength={150} defaultValue={editor.value?.contact}/></Field><Field label="E-Mail"><input type="email" name="email" defaultValue={editor.value?.email}/></Field><Field label="Zusammenarbeit"><input required name="plan" maxLength={100} defaultValue={editor.value?.plan??'Projektpartner'}/></Field></>}
    {editor.kind==='site'&&<><Field label="Website-Name"><input name="name" required maxLength={300} defaultValue={editor.value?.name}/></Field><Field label="URL"><input type="url" required name="domain" placeholder="https://example.com" defaultValue={editor.value?.domain}/></Field><Field label="Kunde"><Select name="clientId" value={editor.value?.clientId??state.clients[0]?.id} options={state.clients.map(c=>({value:c.id,text:c.name}))}/></Field><div className="field-grid"><Field label="Technologie"><input name="stack" required defaultValue={editor.value?.stack??'WordPress / PHP'}/></Field><Field label="Zustand"><Select name="health" value={editor.value?.health??'healthy'} options={options(healthNames)}/></Field></div><Field label="Nächste Prüfung"><input required type="date" name="nextReview" defaultValue={editor.value?.nextReview??localDate(7)}/></Field><Field label="Notizen"><textarea name="notes" maxLength={2000} defaultValue={editor.value?.notes}/></Field></>}
    {editor.kind==='task'&&<><Field label="Aufgabe"><input name="title" required maxLength={300} defaultValue={editor.value?.title}/></Field><Field label="Website"><Select name="siteId" value={editor.value?.siteId??state.sites[0]?.id} options={state.sites.map(s=>({value:s.id,text:s.name}))}/></Field><div className="field-grid"><Field label="Kategorie"><Select name="category" value={editor.value?.category??'Wartung'} options={categories.map(text=>({value:text,text}))}/></Field><Field label="Priorität"><Select name="priority" value={editor.value?.priority??'medium'} options={options(priorityNames)}/></Field><Field label="Status"><Select name="status" value={editor.value?.status??'open'} options={options(statusNames)}/></Field><Field label="Fällig am"><input type="date" name="due" required defaultValue={editor.value?.due??localDate(7)}/></Field></div><Field label="Erfasste Minuten"><input name="minutes" type="number" min="0" max="60000" step="1" defaultValue={editor.value?.minutes??0} required/></Field><Field label="Notizen"><textarea name="notes" maxLength={2000} defaultValue={editor.value?.notes}/></Field></>}
    {error&&<p role="alert" className="error">{error}</p>}
    <div className="modal-foot"><button type="button" className="secondary" onClick={onClose}>Abbrechen</button><button type="submit" className="primary" disabled={busy}>{busy?'Speichern …':'Speichern'}</button></div>
  </form></dialog>
}

export default function Workspace() {
  const [state,setState]=useState<State>(seedState)
  const [ready,setReady]=useState(false)
  const [view,setView]=useState<View>('overview')
  const [query,setQuery]=useState('')
  const [filter,setFilter]=useState('all')
  const [editor,setEditor]=useState<Editor|null>(null)
  const [message,setMessage]=useState('')
  const [error,setError]=useState(false)
  const [api,setApi]=useState(false)
  const [local,setLocal]=useState(false)
  const [revision,setRevision]=useState(0)
  const [busy,setBusy]=useState(false)
  const [client,setClient]=useState('')
  useEffect(()=>{setState(load());setLocal(['localhost','127.0.0.1'].includes(location.hostname));setReady(true)},[])
  useEffect(()=>{setFilter('all');setQuery('')},[view])
  useEffect(()=>{if(ready&&!api)localStorage.setItem('siteops:v1',JSON.stringify(state))},[ready,state,api])
  const m=useMemo(()=>metrics(state),[state])
  const clientById=(c:string)=>state.clients.find(x=>x.id===c)
  const siteById=(s:string)=>state.sites.find(x=>x.id===s)
  function notify(s:string,failed=false){setMessage(s);setError(failed)}
  async function save(next:State) {
    try{
      const data=validateState(next)
      if(api){
        setBusy(true)
        const r=await fetch('http://127.0.0.1:8787/api/workspace',{method:'PUT',headers:{'Content-Type':'application/json','If-Match':String(revision)},body:JSON.stringify(data)})
        if(!r.ok){const e=await r.json();throw new Error(e.error??'API-Fehler.')}
        const response:Snapshot=await r.json();setRevision(response.revision);setState(validateState(response.state))
      }else setState(data)
      notify('Änderung gespeichert.');return true
    }catch(e){notify(e instanceof Error?e.message:'Speichern fehlgeschlagen.',true);return false}finally{setBusy(false)}
  }
  async function connect(){setBusy(true);try{const r=await fetch('http://127.0.0.1:8787/api/workspace');if(!r.ok)throw new Error('Lokale API nicht erreichbar.');const data:Snapshot=await r.json();setState(validateState(data.state));setRevision(data.revision);setApi(true);notify('Mit lokaler SQLite-API verbunden.')}catch{notify('API nicht erreichbar. Starte npm run api auf deinem Rechner.',true)}finally{setBusy(false)}}
  async function saveEditor(e:Editor,f:FormData) {
    const recordId=e.value?.id??id()
    const v=(key:string)=>inputValue(f,key)
    if(e.kind==='client'){const c:Client={id:recordId,name:v('name'),contact:v('contact'),email:v('email'),plan:v('plan')};return save({...state,clients:upsert(state.clients,c)})}
    if(e.kind==='site'){const s:Site={id:recordId,clientId:v('clientId'),name:v('name'),domain:v('domain'),stack:v('stack'),health:v('health') as Health,nextReview:v('nextReview'),notes:v('notes')};return save({...state,sites:upsert(state.sites,s)})}
    const t:Task={id:recordId,siteId:v('siteId'),title:v('title'),category:v('category'),status:v('status') as TaskStatus,priority:v('priority') as Priority,due:v('due'),minutes:Number(v('minutes')),notes:v('notes')};return save({...state,tasks:upsert(state.tasks,t)})
  }
  function newRecord(kind:'client'|'site'|'task'){if(kind==='site'&&!state.clients.length){notify('Lege zuerst einen Kunden an.',true);return}if(kind==='task'&&!state.sites.length){notify('Lege zuerst eine Website an.',true);return}setEditor({kind})}
  function download(){const active=client||state.clients[0]?.id;if(!active){notify('Kein Kunde vorhanden.',true);return}const blob=new Blob(['\ufeff'+clientReport(state,active)],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='siteops-report-'+active+'.csv';a.click();URL.revokeObjectURL(url);notify('CSV-Bericht erstellt.')}
  const search=(...fields:string[])=>fields.join(' ').toLowerCase().includes(query.toLowerCase().trim())
  const sites=state.sites.filter(s=>search(s.name,s.domain,s.stack,clientById(s.clientId)?.name??'')&&(filter==='all'||filter===s.health))
  const tasks=state.tasks.filter(t=>search(t.title,t.category,siteById(t.siteId)?.name??'')&&(filter==='all'||t.status===filter)).sort((a,b)=>a.due.localeCompare(b.due))
  const clients=state.clients.filter(c=>search(c.name,c.plan,c.contact))
  const reportClient=client||state.clients[0]?.id||''
  const reportSites=state.sites.filter(s=>s.clientId===reportClient)
  const reportTasks=state.tasks.filter(t=>reportSites.some(s=>s.id===t.siteId))
  function taskTable(items:Task[]){return items.length?<div className="table-scroll"><table><thead><tr><th>Aufgabe</th><th>Priorität</th><th>Status</th><th>Fällig</th><th>Zeit</th><th><span className="sr-only">Aktion</span></th></tr></thead><tbody>{items.map(t=><tr key={t.id}><td><button className="text-button" onClick={()=>setEditor({kind:'task',value:t})}>{t.title}</button><small>{siteById(t.siteId)?.name} · {t.category}</small></td><td><Pill value={t.priority} label={priorityNames[t.priority]}/></td><td><select className="status-select" aria-label={'Status für '+t.title} value={t.status} disabled={busy} onChange={e=>void save({...state,tasks:upsert(state.tasks,{...t,status:e.target.value as TaskStatus})})}>{Object.entries(statusNames).map(([v,l])=><option value={v} key={v}>{l}</option>)}</select></td><td>{fmtDate(t.due)}</td><td>{duration(t.minutes)}</td><td><button className="icon-btn" aria-label={t.title+' bearbeiten'} onClick={()=>setEditor({kind:'task',value:t})}>↗</button></td></tr>)}</tbody></table></div>:<Empty>Keine passenden Aufgaben.</Empty>}
  return <div className="shell">
    <a className="skip" href="#main">Zum Inhalt springen</a>
    <aside className="sidebar"><div className="brand"><div className="brand-mark">S</div><div><strong>SiteOps</strong><small>CONTROL CENTER</small></div></div><div className="nav-label">WORKSPACE</div><nav aria-label="Hauptnavigation">{menu.map(item=><button key={item.id} className={view===item.id?'nav active':'nav'} aria-current={view===item.id?'page':undefined} onClick={()=>setView(item.id)}><span aria-hidden="true">{item.icon}</span>{item.text}{item.id==='tasks'&&<b>{m.open}</b>}</button>)}</nav><div className="side-bottom"><div className="demo-card"><div className="demo-indicator"/> <strong>{api?'Lokale API':'Demo-Workspace'}</strong><p>{api?'SQLite · lokal verbunden':'Fiktive Beispieldaten · lokal im Browser'}</p></div>{local&&<button className="side-link" onClick={()=>{if(api){setApi(false);setState(load());notify('Zur lokalen Demo gewechselt.')}else void connect()}} disabled={busy}>{api?'Zur Browser-Demo':'Lokale API verbinden'}</button>}{api&&<button className="side-link" onClick={()=>void connect()} disabled={busy}>API-Daten neu laden</button>}<a href="https://github.com/KobulovUlugbek/siteops-control-center" target="_blank" rel="noreferrer">Quellcode ansehen ↗</a></div></aside>
    <main id="main"><header className="top"><div><span className="crumb">Workspace <span>/</span> {menu.find(i=>i.id===view)?.text}</span></div><div className="top-right"><span className="live-tag"><i/>{api?'API verbunden':'Demo-Daten'}</span><div className="avatar" aria-label="Ulugbek Kobulov">UK</div></div></header>
      <section className="content"><div className="page-head"><div><p className="eyebrow">{new Intl.DateTimeFormat('de-DE',{dateStyle:'long'}).format(new Date())}</p><h1>{headings[view][0]}</h1><p className="muted">{headings[view][1]}</p></div><button className="primary" onClick={()=>newRecord(view==='sites'?'site':view==='clients'?'client':'task')}>＋ {view==='sites'?'Website':view==='clients'?'Kunde':'Aufgabe'}</button></div>
      {message&&<div className={'notice '+(error?'error':'')} role={error?'alert':'status'}><span>{message}</span><button className="icon-btn" aria-label="Meldung schließen" onClick={()=>setMessage('')}>×</button></div>}
      {view==='overview'&&<>
        <div className="metric-grid">{[['Websites',m.sites,m.healthy+' stabil','◎'],['Handlungsbedarf',m.attention,'Manuell gepflegter Zustand','!'],['Offene Aufgaben',m.open,m.overdue+' überfällig','✓'],['Erfasster Aufwand',duration(m.minutes),m.done+' Aufgaben erledigt','◷']].map(([label,v,detail,icon])=><article className="metric" key={label}><div className="metric-head">{label}<span aria-hidden="true">{icon}</span></div><div className="metric-val">{v}</div><small>{detail}</small></article>)}</div>
        <div className="dashboard-grid"><article className="panel"><div className="panel-head"><div><h2>Website-Zustand</h2><p>Manuell gepflegte Statusübersicht</p></div><button className="text-button" onClick={()=>setView('sites')}>Alle Websites ↗</button></div><div className="health-bar" role="img" aria-label={Object.entries(healthNames).map(([k,l])=>l+': '+state.sites.filter(s=>s.health===k).length).join(', ')}>{Object.keys(healthNames).map(k=><div key={k} className={k} style={{width:state.sites.length?state.sites.filter(s=>s.health===k).length/state.sites.length*100+'%':'0%'}}/>)}</div><div className="health-list">{Object.entries(healthNames).map(([k,l])=><div key={k}><Pill value={k} label={l}/><strong>{state.sites.filter(s=>s.health===k).length}</strong></div>)}</div></article><article className="panel"><div className="panel-head"><div><h2>Aufwand nach Kategorie</h2><p>Erfasste Minuten in Aufgaben</p></div></div><div className="bars">{categories.map(c=>{const v=state.tasks.filter(t=>t.category===c).reduce((n,t)=>n+t.minutes,0);return <div key={c} className="bar-row"><span>{c}</span><div className="bar-track"><div style={{width:(m.minutes?v/m.minutes*100:0)+'%'}}/></div><b>{v} min</b></div>})}</div></article></div>
        <article className="panel"><div className="panel-head"><div><h2>Nächste Aufgaben</h2><p>Offene und laufende Arbeiten, nach Fälligkeit</p></div><button className="text-button" onClick={()=>setView('tasks')}>Alle Aufgaben ↗</button></div>{taskTable([...state.tasks].filter(t=>t.status!=='done').sort((a,b)=>a.due.localeCompare(b.due)).slice(0,5))}</article>
      </>}
      {(view==='sites'||view==='tasks'||view==='clients')&&<><div className="toolbar"><label className="search"><span aria-hidden="true">⌕</span><input aria-label="Suche" placeholder={view==='sites'?'Websites suchen …':view==='tasks'?'Aufgaben suchen …':'Kunden suchen …'} value={query} onChange={e=>setQuery(e.target.value)}/></label>{view!=='clients'&&<select aria-label="Status filtern" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">Alle Status</option>{Object.entries(view==='sites'?healthNames:statusNames).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select>}<span className="count">{view==='sites'?sites.length:view==='tasks'?tasks.length:clients.length} Ergebnisse</span></div>
      {view==='sites'&&<div className="site-grid">{sites.length?sites.map(s=><article className="panel site-card" key={s.id}><div className="panel-head"><div className="site-symbol">◎</div><Pill value={s.health} label={healthNames[s.health]}/></div><h2>{s.name}</h2><p className="muted domain">{s.domain}</p><dl><div><dt>Kunde</dt><dd>{clientById(s.clientId)?.name}</dd></div><div><dt>Stack</dt><dd>{s.stack}</dd></div><div><dt>Prüfung</dt><dd>{fmtDate(s.nextReview)}</dd></div></dl><p className="note">{s.notes||'Keine Notizen.'}</p><button className="secondary" onClick={()=>setEditor({kind:'site',value:s})}>Website bearbeiten</button></article>):<Empty>Keine passenden Websites.</Empty>}</div>}
      {view==='tasks'&&<article className="panel">{taskTable(tasks)}</article>}
      {view==='clients'&&<div className="site-grid">{clients.length?clients.map(c=><article className="panel site-card" key={c.id}><div className="panel-head"><div className="site-symbol">◉</div><span className="plan-tag">{c.plan}</span></div><h2>{c.name}</h2><p className="muted">{c.contact||'Keine Kontaktperson'}</p><dl><div><dt>E-Mail</dt><dd>{c.email||'—'}</dd></div><div><dt>Websites</dt><dd>{state.sites.filter(s=>s.clientId===c.id).length}</dd></div></dl><div className="card-actions"><button className="secondary" onClick={()=>setEditor({kind:'client',value:c})}>Bearbeiten</button><button className="text-button" onClick={()=>{setClient(c.id);setView('reports')}}>Bericht ↗</button></div></article>):<Empty>Keine passenden Kunden.</Empty>}</div>}
      </>}
      {view==='reports'&&<><article className="panel"><div className="panel-head"><div><h2>Kundenbericht</h2><p>Aktueller Aufgabenstand und erfasster Aufwand als CSV.</p></div><button className="primary" onClick={download} disabled={!reportClient}>↓ CSV exportieren</button></div><Field label="Kunde"><select value={reportClient} onChange={e=>setClient(e.target.value)}>{state.clients.map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select></Field><div className="report-metrics"><div><span>Websites</span><strong>{reportSites.length}</strong></div><div><span>Erledigt</span><strong>{reportTasks.filter(t=>t.status==='done').length}</strong></div><div><span>Aufwand</span><strong>{duration(reportTasks.reduce((n,t)=>n+t.minutes,0))}</strong></div></div>{taskTable(reportTasks)}</article><p className="muted footer-note">Alle Kennzahlen stammen aus den erfassten Demo-Aufgaben, nicht aus Live-Monitoring.</p></>}
      <footer>SiteOps Control Center · Eigenprojekt von Ulugbek Kobulov · KI-gestützt entwickelt · Keine echten Kundendaten</footer>
      </section>
    </main>{editor&&<EditorDialog key={editor.kind+(editor.value?.id??'new')} editor={editor} state={state} onClose={()=>setEditor(null)} onSave={saveEditor}/>}
  </div>
}
