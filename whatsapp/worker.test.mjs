import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.mjs';

const env = {
  OWNER:'919000000000', PHONE_NUMBER_ID:'123', TOKEN:'test', TURNSTILE_SECRET:'test',
  TEMPLATE:'vyomika_trip_enquiry', LANGUAGE:'en_US', GRAPH_VERSION:'v23.0',
  LIMIT:{limit:async () => ({success:true})}
};
const origin = 'https://www.vyomikaenterprises.in';
async function submit(changes={}, settings={}, from=origin) {
  const body = JSON.stringify({pickup:'हिसार', destination:'Sikar', journey:'One way',
    vehicle:'Swift', day:'2099-01-01', hour:'10:00', phone:'9000000001', challenge:'test', ...changes});
  const request = new Request('https://example.org/enquiry',{method:'POST',body, headers:{
    Origin:from,'Content-Length':String(Buffer.byteLength(body)),
    'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1'
  }});
  return (await worker.fetch(request,{...env,...settings})).status;
}
test('rejects bad input and missing config before sending', async () => {
  assert.equal(await submit({phone:'123'}),400);
  assert.equal(await submit({day:'2099-02-30'}),400);
  assert.equal(await submit({pickup:'sikar'}),400);
  assert.equal(await submit({}, {}, 'https://example.org'),403);
  assert.equal(await submit({}, {TOKEN:''}),503);
  assert.equal(await submit({}, {LIMIT:{limit:async()=>({success:false})}}),429);
});
test('only accepts a verified request with a Meta message ID',async t => {
  let verified=false, result={}, payload;
  t.mock.method(globalThis,'fetch',async (url,opts)=>{
    if(url.includes('siteverify')) return Response.json({
      success:verified, hostname:'www.vyomikaenterprises.in',action:'trip'
    });
    payload=JSON.parse(opts.body);
    return Response.json(result);
  });
  assert.equal(await submit(),403);
  assert.equal(payload,undefined);
  verified=true;
  assert.equal(await submit(),502);
  result={messages:[{id:'test'}]};
  assert.equal(await submit({to:'wrong'}),202);
  assert.equal(payload.to,env.OWNER);
  assert.equal(payload.template.components[0].parameters[5].text,'+919000000001');
});
