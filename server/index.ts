import { createServer } from 'node:http'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { pathToFileURL } from 'node:url'
import { seedState, validateState } from '../src/lib/domain.ts'
import type { Snapshot } from '../src/lib/domain.ts'

export function createStore(path = ':memory:') {
  const db = new DatabaseSync(path)
  db.exec('CREATE TABLE IF NOT EXISTS workspace (id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL, payload TEXT NOT NULL)')
  db.prepare('INSERT OR IGNORE INTO workspace VALUES (1, 0, ?)').run(JSON.stringify(seedState()))
  function read(): Snapshot {
    const row = db.prepare('SELECT revision, payload FROM workspace WHERE id = 1').get() as {revision: number; payload: string}
    return { revision: row.revision, state: validateState(JSON.parse(row.payload)) }
  }
  function update(expected: number, input: unknown): Snapshot | null {
    const state = validateState(input)
    const result = db.prepare('UPDATE workspace SET revision=revision+1,payload=? WHERE id=1 AND revision=?').run(JSON.stringify(state),expected)
    return result.changes === 1 ? read() : null
  }
  return { read, update, close: () => db.close() }
}
async function body(req: IncomingMessage) {
  let size = 0; const chunks: Buffer[] = []
  for await (const chunk of req) { const b=Buffer.from(chunk); size+=b.length; if(size>1_000_000) throw new Error('Anfrage zu groß.'); chunks.push(b) }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}
export function makeServer(store = createStore()) {
  return createServer(async (req: IncomingMessage, res: ServerResponse) => {
    const origin = req.headers.origin
    if (origin && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) { res.writeHead(403); res.end(); return }
    res.setHeader('content-type','application/json; charset=utf-8')
    res.setHeader('cache-control','no-store')
    if(origin) { res.setHeader('access-control-allow-origin',origin); res.setHeader('vary','Origin'); res.setHeader('access-control-allow-methods','GET,PUT,OPTIONS'); res.setHeader('access-control-allow-headers','content-type,if-match') }
    const send=(code:number,data:unknown)=>{res.writeHead(code);res.end(JSON.stringify(data))}
    if(req.method==='OPTIONS'){res.writeHead(204);res.end();return}
    if(req.url==='/health' && req.method==='GET'){send(200,{ok:true});return}
    if(req.url!=='/api/workspace'){send(404,{error:'Nicht gefunden.'});return}
    try {
      if(req.method==='GET'){send(200,store.read());return}
      if(req.method==='PUT'){
        const rev = req.headers['if-match']
        if(typeof rev!=='string' || !/^\d+$/.test(rev)){send(428,{error:'Versionsnummer erforderlich.'});return}
        if(!req.headers['content-type']?.startsWith('application/json')){send(415,{error:'JSON erforderlich.'});return}
        const next=store.update(Number(rev),await body(req))
        if(!next){send(409,{error:'Daten wurden geändert. Neu laden und erneut versuchen.'});return}
        send(200,next);return
      }
      send(405,{error:'Methode nicht erlaubt.'})
    } catch (e) {send(400,{error:e instanceof Error ? e.message:'Ungültige Anfrage.'})}
  })
}
if(process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href){
  const store=createStore(process.env.SITEOPS_DB || 'siteops.sqlite')
  const server=makeServer(store)
  server.listen(8787,'127.0.0.1',()=>console.log('SiteOps API: http://127.0.0.1:8787'))
  process.on('SIGINT',()=>server.close(()=>{store.close();process.exit(0)}))
}
