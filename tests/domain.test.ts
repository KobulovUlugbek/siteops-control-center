import assert from 'node:assert/strict'
import { test } from 'node:test'
import { seedState, validateState, metrics, upsert, clientReport, csv } from '../src/lib/domain.ts'
test('demo and relationships validate', () => { const s=seedState(); assert.deepEqual(validateState(s),s); assert.equal(metrics(s).sites,4); assert.equal(metrics(s).open,4) })
test('invalid relationships and duplicate records are rejected',()=>{ const s=seedState(); s.sites[0].clientId='missing'; assert.throws(()=>validateState(s)); const d=seedState();d.tasks.push(d.tasks[0]);assert.throws(()=>validateState(d)) })
test('invalid status, URL and dates fail validation',()=>{const s=seedState();s.sites[0].domain='javascript:alert(1)';assert.throws(()=>validateState(s));const n=seedState();n.tasks[0].due='2026-02-31';assert.throws(()=>validateState(n))})
test('upsert updates and inserts without mutating original',()=>{const s=seedState();const t={...s.tasks[0],status:'done' as const};const result=upsert(s.tasks,t);assert.equal(result[0].status,'done');assert.equal(s.tasks[0].status,'in-progress');assert.equal(upsert(result,{...t,id:'new'}).length,7)})
test('report scopes tasks by customer and escapes spreadsheet formulas',()=>{const r=clientReport(seedState(),'c1');assert.match(r,/Plugin-Updates/);assert.doesNotMatch(r,/Checkout-Fehler/);assert.equal(csv([['=HYPERLINK("x")']]),'"\'=HYPERLINK(""x"")"')})
