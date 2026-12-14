const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const jwt=require('jsonwebtoken');
process.env.NODE_ENV='test';
process.env.YOGASPHERE_MODE='marketplace';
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
test("marketplace mode advertises booking and payment availability", async () => {
  const res = await fetch(base + "/api/features");
  assert.equal(res.status, 200);
  assert.deepEqual((await res.json()).data, { mode: "marketplace" });
});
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
  assert.equal((await fetch(base+'/api/conversations')).status,401);
});

test('conversation history scopes participants, permits admin review, and blocks admin sends', async () => {
  const clientId = '11111111-1111-4111-8111-111111111111';
  const adminId = '22222222-2222-4222-8222-222222222222';
  const threadId = '33333333-3333-4333-8333-333333333333';
  prisma.users = { findUnique: async ({where}) => ({
    id: where.id, role: where.id === adminId ? 'ADMIN' : 'CLIENT', account_status: 'ACTIVE',
  }) };
  const observed = [];
  prisma.conversations = { findFirst: async ({where}) => {
    observed.push(where);
    return where.conversation_participants ? null : {messages: []};
  } };
  const headers = userId => ({ Authorization: `Bearer ${jwt.sign({userId}, process.env.JWT_SECRET)}` });
  const path = base + `/api/conversations/${threadId}/messages`;
  assert.equal((await fetch(path, {headers:headers(clientId)})).status, 404);
  const adminRead = await fetch(path, {headers:headers(adminId)});
  assert.equal(adminRead.status, 200);
  assert.equal(adminRead.headers.get('cache-control'), 'no-store');
  assert.deepEqual(observed, [
    {id:threadId, conversation_type:'CLIENT_INSTRUCTOR', conversation_participants:{some:{user_id:clientId}}},
    {id:threadId, conversation_type:'CLIENT_INSTRUCTOR'},
  ]);
  assert.equal((await fetch(path, {
    method:'POST', headers:{...headers(adminId), 'Content-Type':'application/json'}, body:'{"message":"Forbidden"}',
  })).status, 403);
});
test('route parameters reject malformed UUIDs before controller database access',async()=>{
  const user={id:'11111111-1111-4111-8111-111111111111',role:'CLIENT',account_status:'ACTIVE'};
  prisma.users={findUnique:async()=>user};
  const token=jwt.sign({userId:user.id,role:user.role},process.env.JWT_SECRET);
  const headers={Authorization:`Bearer ${token}`};
  for(const path of ['/api/bookings/not-a-uuid','/api/favorites/not-a-uuid','/api/notifications/not-a-uuid/read','/api/payments/bookings/not-a-uuid']){
    const method=path.includes('/read')?'PATCH':'GET';
    assert.equal((await fetch(base+path,{method,headers})).status,400);
  }
  assert.equal((await fetch(base+'/api/instructors/not-a-uuid')).status,400);
});
test('Phase D payment endpoints enforce authentication and webhook signatures',async()=>{
  const id='33333333-3333-4333-8333-333333333333';
  for(const path of ['/api/payments/verify',`/api/payments/bookings/${id}/order`,`/api/payments/${id}/refund`,`/api/payments/${id}/reconcile`]){
    assert.equal((await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status,401);
  }
  assert.equal((await fetch(base+'/api/payments/webhook',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status,400);
});
test('malformed JSON is a 400 and empty registration is a 400',async()=>{
  const bad=await fetch(base+'/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:'{invalid'});assert.equal(bad.status,400);
  const empty=await fetch(base+'/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});assert.equal(empty.status,400);
});
test('authentication abuse is throttled by actual HTTP middleware',async()=>{
  let res;for(let n=0;n<31;n++)res=await fetch(base+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
  assert.equal(res.status,429);assert.ok(Number(res.headers.get('Retry-After'))>0);
});
test('current-user endpoint requires a valid token and returns a safe user projection',async()=>{
  const id='11111111-1111-4111-8111-111111111111';
  const user={id,full_name:'Test Client',email:'client@example.test',phone:null,role:'CLIENT',account_status:'ACTIVE',password_hash:'must-not-leak'};
  prisma.users={findUnique:async({where,select})=>{assert.equal(where.id,id);assert.equal(select.password_hash,undefined);return user}};
  const token=jwt.sign({userId:id,role:'CLIENT'},process.env.JWT_SECRET);
  const res=await fetch(base+'/api/auth/me',{headers:{Authorization:`Bearer ${token}`}});
  assert.equal(res.status,200);const body=await res.json();assert.equal(body.user.id,id);assert.equal(body.user.password_hash,undefined);
});

test("admin profile review can read a draft while students and signed-out users cannot", async () => {
  const adminId = "11111111-1111-4111-8111-111111111111";
  const clientId = "22222222-2222-4222-8222-222222222222";
  const instructorId = "33333333-3333-4333-8333-333333333333";
  const reviewRoute = base + "/api/admin/instructors/" + instructorId;
  prisma.users = { findUnique: async ({ where }) => ({
    id: where.id, account_status: "ACTIVE", role: where.id === adminId ? "ADMIN" : "CLIENT",
  }) };
  const token = userId => ({ Authorization: "Bearer " + jwt.sign({ userId, role: "ADMIN" }, process.env.JWT_SECRET) });
  assert.equal((await fetch(reviewRoute)).status, 401);
  assert.equal((await fetch(reviewRoute, { headers: token(clientId) })).status, 403);
  assert.equal((await fetch(base + "/api/admin/instructors/not-a-uuid", { headers: token(adminId) })).status, 400);

  prisma.instructors = {
    async findUnique({ where, select }) {
      assert.deepEqual(where, { id: instructorId });
      assert.deepEqual(Object.keys(select.users_instructors_user_idTousers.select).sort(), ["account_status", "email", "full_name"]);
      return {
        id: instructorId, profile_status: "DRAFT", bio: "Draft biography",
        users_instructors_user_idTousers: { full_name: "Instructor", email: "instructor@example.test", account_status: "PENDING" },
        instructor_yoga_styles: [{ yoga_styles: { style_name: "Hatha" } }],
        instructor_languages: [], instructor_services: [], instructor_gallery: [],
      };
    },
  };
  const response = await fetch(reviewRoute, { headers: token(adminId) });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const { data } = await response.json();
  assert.equal(data.profile_status, "DRAFT");
  assert.equal(data.bio, "Draft biography");
  assert.deepEqual(data.styles, ["Hatha"]);
});
