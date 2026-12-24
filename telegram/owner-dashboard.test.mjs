import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
const testPublic=await crypto.subtle.exportKey('jwk',pair.publicKey);
const code=(await readFile(new URL('./worker.mjs',import.meta.url),'utf8')).replace("'./accounts.mjs'",JSON.stringify(new URL('./accounts.mjs',import.meta.url).href)).replace(/const dashboardVerificationKey=\{[^\n]+\};/,'const dashboardVerificationKey='+JSON.stringify(testPublic)+';');
const {default:worker}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const endpoint='https://example.test/owner/booking-list';
let queries=[];
function env(){return {DB:{prepare(sql){queries.push(sql);return {bind(...args){assert.deepEqual(args,[100,0]);return this;},async all(){return {results:[{reference:'12345678',details:'TEST',pickup:1,created:1,decision:null,owner_notified:1}]};},async first(){return {total:1};}}}}};}
async function sign(offset='0',time=String(Date.now())){const sig=new Uint8Array(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},pair.privateKey,new TextEncoder().encode('GET|/owner/booking-list|'+offset+'|'+time)));return 'VyomikaSig '+time+'.'+Array.from(sig,b=>b.toString(16).padStart(2,'0')).join('');}
test('server signature lists records with no private full receipt and no writes',async()=>{queries=[];const r=await worker.fetch(new Request(endpoint,{headers:{Authorization:await sign()}}),env());assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store, private');assert.equal(r.headers.has('access-control-allow-origin'),false);const body=await r.json();assert.equal(body.total,1);assert.deepEqual(body.rows.map(x=>x.reference),['12345678']);assert.ok(queries.every(q=>q.startsWith('SELECT')));assert.ok(queries[0].includes('substr(id,1,8)'));});
test('missing, old, mismatched, forged or browser-origin signature fails before db',async()=>{queries=[];for(const q of [new Request(endpoint),new Request(endpoint,{headers:{Authorization:await sign('0',String(Date.now()-120000))}}),new Request(endpoint+'?offset=1',{headers:{Authorization:await sign()}}),new Request(endpoint,{headers:{Authorization:'VyomikaSig '+Date.now()+'.'+'0'.repeat(128)}}),new Request(endpoint,{headers:{Authorization:await sign(),Origin:'https://evil.test'}})]) assert.equal((await worker.fetch(q,env())).status,403);assert.equal(queries.length,0);});
test('write methods denied',async()=>{queries=[];assert.equal((await worker.fetch(new Request(endpoint,{method:'POST',headers:{Authorization:await sign()}}),env())).status,405);assert.equal(queries.length,0);});
