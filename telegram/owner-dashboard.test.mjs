import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.mjs';
const secret='a'.repeat(64);
const endpoint='https://example.test/owner/booking-list';
let queries=[];
function env(overrides={}) {return {OWNER_DASHBOARD_READ_KEY:secret,DB:{prepare(sql){queries.push(sql);return {bind(...args){assert.deepEqual(args,[100,0]);return this;}, async all(){return {results:[{reference:'12345678',details:'TEST',pickup:1,created:1,decision:null,owner_notified:1}]};},async first(){return {total:1};}}}},...overrides};}
const req=(init={})=>new Request(endpoint,{headers:{Authorization:'Bearer '+secret},...init});
test('valid server-only key lists records without full receipt token or writes',async()=>{queries=[];const r=await worker.fetch(req(),env());assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store, private');assert.equal(r.headers.has('access-control-allow-origin'),false);const body=await r.json();assert.equal(body.total,1);assert.deepEqual(body.rows.map(x=>x.reference),['12345678']);assert.ok(queries.every(q=>q.startsWith('SELECT')));assert.ok(queries[0].includes('substr(id,1,8)'));});
test('invalid, missing, origin-bearing, or unconfigured credential fails before db',async()=>{queries=[];for(const [q,e] of [[new Request(endpoint),env()],[req({headers:{Authorization:'Bearer '+'b'.repeat(64)}}),env()],[req({headers:{Authorization:'Bearer '+secret,Origin:'https://evil.test'}}),env()],[req(),env({OWNER_DASHBOARD_READ_KEY:undefined})]])assert.equal((await worker.fetch(q,e)).status,403);assert.equal(queries.length,0);});
test('write methods denied',async()=>{queries=[];assert.equal((await worker.fetch(req({method:'POST'}),env())).status,405);assert.equal(queries.length,0);});
