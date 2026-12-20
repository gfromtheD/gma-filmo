import assert from 'node:assert/strict';
import test from 'node:test';
import {createHmac} from 'node:crypto';
import worker from './index.mjs';

const path = '/catalog/00000000-0000-4000-8000-000000000001.mp4';
const env = {SIGNING_KEY:'test-only',MEDIA:{
  head: async () => ({size:10}),
  get: async (_, {range:{offset,length}}) => ({body:'0123456789'.slice(offset,offset+length)})
}};
function request(range, time=Date.now()+60000, method='GET', target=path) {
  const sig=createHmac('sha256',env.SIGNING_KEY).update(path+'|'+time).digest('hex');
  return worker.fetch(new Request('https://example.test'+target+'?exp='+time+'&sig='+sig,
    {method,headers:range?{range}:{}}),env);
}
test('Only valid, unexpired URLs for the exact object are accepted',async()=>{
  assert.equal((await request(null,Date.now()-1)).status,403);
  assert.equal((await request(null,undefined,'GET',path.replace('1.mp4','2.mp4'))).status,403);
  assert.equal((await request(null,undefined,'PUT')).status,405);
});
test('Seeking, suffixes, HEAD and invalid ranges',async()=>{
  assert.equal((await request(null,undefined,'HEAD')).headers.get('Content-Length'),'10');
  const r=await request('bytes=3-5');
  assert.equal(r.status,206);
  assert.equal(r.headers.get('Content-Range'),'bytes 3-5/10');
  assert.equal(await r.text(),'345');
  assert.equal(await (await request('bytes=-2')).text(),'89');
  assert.equal(await (await request('bytes=7-')).text(),'789');
  assert.equal((await request('bytes=10-')).status,416);
});
