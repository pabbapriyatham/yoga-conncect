const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
process.env.NODE_ENV='test';
process.env.JWT_SECRET='isolated-http-test-secret';
const prisma={$queryRaw:async()=>[{ready:1}]};
const db=require.resolve('../dist/src/lib/prisma');
require.cache[db]={id:db,filename:db,loaded:true,exports:{prisma,pool:{end:async()=>{}}}};
const storage=require.resolve('../dist/src/lib/supabase');
require.cache[storage]={id:storage,filename:storage,loaded:true,exports:{supabase:{}}};
const app=require('../dist/src/server').default;
let server,base;
before(async()=>{server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));base=`http://127.0.0.1:${server.address().port}`});
after(async()=>{server.closeAllConnections();await new Promise(r=>server.close(r))});
test('liveness stays available while database readiness fails safely',async()=>{
  prisma.$queryRaw=async()=>{throw new Error('private connection details')};
  assert.equal((await fetch(base+'/api/health')).status,200);
  const ready=await fetch(base+'/api/ready');assert.equal(ready.status,503);const body=await ready.json();assert.equal(body.message,'Database is unavailable');
});
test('readiness succeeds when database query succeeds',async()=>{
  prisma.$queryRaw=async()=>[{ready:1}];assert.equal((await fetch(base+'/api/ready')).status,200);
});
test('allowed browser receives CORS header, untrusted browser receives 403',async()=>{
  const allowed=await fetch(base+'/api/health',{headers:{Origin:'http://localhost:5173'}});assert.equal(allowed.headers.get('access-control-allow-origin'),'http://localhost:5173');
  const denied=await fetch(base+'/api/health',{headers:{Origin:'https://untrusted.example'}});assert.equal(denied.status,403);assert.equal(denied.headers.get('access-control-allow-origin'),null);
});
test('protected routes reject absent bearer token before database access',async()=>{
  assert.equal((await fetch(base+'/api/clients/me')).status,401);
  assert.equal((await fetch(base+'/api/admin/users')).status,401);
});
test('malformed JSON is a 400 and empty registration is a 400',async()=>{
  const bad=await fetch(base+'/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:'{invalid'});assert.equal(bad.status,400);
  const empty=await fetch(base+'/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});assert.equal(empty.status,400);
});
test('authentication abuse is throttled by actual HTTP middleware',async()=>{
  let res;for(let n=0;n<31;n++)res=await fetch(base+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
  assert.equal(res.status,429);assert.ok(Number(res.headers.get('Retry-After'))>0);
});
