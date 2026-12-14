const {test,beforeEach}=require('node:test');
const assert=require('node:assert/strict');
const jwt=require('jsonwebtoken');
const bcrypt=require('bcrypt');
const {parseClock,parseBookingDate,validateBookingWindow,slotContains}=require('../dist/src/utils/bookingValidation');
const {databaseConfig}=require('../dist/src/lib/databaseConfig');
const {originAllowed,createAuthLimiter}=require('../dist/src/middleware/security.middleware');
const {validatePassword}=require('../dist/src/utils/passwordValidation');
const {assertDedicatedTestDatabase}=require('../dist/src/utils/testDatabaseSafety');
const {validateTimeZone,localDateTimeToUtc,formatInstantInTimeZone}=require('../dist/src/utils/timezone');

// Controller regression tests inject the database boundary. They do not touch
// Supabase, seed records, or claim to test actual PostgreSQL lock semantics.
const prisma={};
const dbPath=require.resolve('../dist/src/lib/prisma');
require.cache[dbPath]={id:dbPath,filename:dbPath,loaded:true,exports:{prisma}};
const storagePath=require.resolve('../dist/src/lib/supabase');
require.cache[storagePath]={id:storagePath,filename:storagePath,loaded:true,exports:{supabase:{}}};
const completionPath=require.resolve('../dist/src/utils/profileCompletion');
require.cache[completionPath]={id:completionPath,filename:completionPath,loaded:true,exports:{calculateAndSaveProfileCompletion:async()=>50}};
const auth=require('../dist/src/controllers/auth.controller');
const {authenticate}=require('../dist/src/middleware/auth.middleware');
const bookings=require('../dist/src/controllers/booking.controller');
const payments=require('../dist/src/controllers/payment.controller');
const instructors=require('../dist/src/controllers/instructor.controller');
const publicProfiles=require('../dist/src/controllers/public.controller');
const clients=require('../dist/src/controllers/client.controller');
const adminController=require('../dist/src/controllers/admin.controller');
const uid='11111111-1111-4111-8111-111111111111';
const iid='22222222-2222-4222-8222-222222222222';
const bid='33333333-3333-4333-8333-333333333333';
const secret='test-only-secret-not-a-deployment-key';
function response(){return {statusCode:200,body:null,headers:{},status(n){this.statusCode=n;return this},json(body){this.body=body;return this},setHeader(k,v){this.headers[k]=v}}}
beforeEach(()=>{for(const key of Object.keys(prisma))delete prisma[key];process.env.JWT_SECRET=secret});

test('database config rejects missing and malformed URLs without credential fallback',()=>{
  for(const value of ['', 'not a URL','https://user:pass@example.com/db','postgres://user@example.com/db'])assert.throws(()=>databaseConfig({DATABASE_URL:value}));
});
test('database config decodes escaped credentials and verifies remote TLS',()=>{
  const cfg=databaseConfig({DATABASE_URL:'postgresql://app:p%2B%40%23@db.example.com:6543/yoga'});
  assert.equal(cfg.password,'p+@#');assert.equal(cfg.port,6543);assert.equal(cfg.ssl.rejectUnauthorized,true);
});
test('database config rejects disabled and unverified TLS in production',()=>{
  for(const mode of ['disable','no-verify'])assert.throws(()=>databaseConfig({DATABASE_URL:'postgres://u:p@example.com/db',NODE_ENV:'production',PGSSLMODE:mode}));
});
test('live suite refuses the current database even when credentials or options differ',()=>{
  assert.throws(()=>assertDedicatedTestDatabase({RUN_DATABASE_TESTS:'1',DATABASE_URL:'postgres://project:prod@db.example.com/yoga?sslmode=verify-full',TEST_DATABASE_URL:'postgres://project:test@db.example.com/yoga?application_name=tests'}),/different database/);
  assert.doesNotThrow(()=>assertDedicatedTestDatabase({RUN_DATABASE_TESTS:'1',DATABASE_URL:'postgres://project:prod@db.example.com/yoga',TEST_DATABASE_URL:'postgres://project:test@db-test.example.com/yoga'}));
});
const {assertRazorpayKeyMode}=require('../dist/src/lib/razorpay');
test('development payment adapter rejects live keys before contacting Razorpay',()=>{
  assert.doesNotThrow(()=>assertRazorpayKeyMode('rzp_test_example','development'));
  assert.throws(()=>assertRazorpayKeyMode('rzp_live_example','development'),/test key/);
  assert.doesNotThrow(()=>assertRazorpayKeyMode('rzp_live_example','production'));
});
test('production CORS accepts only configured origins and non-browser requests',()=>{
  const env={NODE_ENV:'production',FRONTEND_URL:'https://yoga.example'};
  assert.equal(originAllowed('https://yoga.example',env),true);
  assert.equal(originAllowed('https://attacker.example',env),false);
  assert.equal(originAllowed('http://localhost:5173',env),false);
  assert.equal(originAllowed(undefined,env),true);
});
test('development CORS rejects lookalike localhost origins',()=>{
  assert.equal(originAllowed('http://localhost:5173',{}),true);
  assert.equal(originAllowed('http://localhost.evil.example:5173',{}),false);
  assert.equal(originAllowed('null',{}),false);
});
test('authentication limiter emits 429 with Retry-After',()=>{
  const limiter=createAuthLimiter(2,60000);let next=0;
  const req={ip:'127.0.0.1',socket:{}};
  limiter(req,response(),()=>next++);limiter(req,response(),()=>next++);
  const res=response();limiter(req,res,()=>next++);
  assert.equal(next,2);assert.equal(res.statusCode,429);assert.ok(res.headers['Retry-After']>0);
});
test('password validation enforces bcrypt UTF-8 byte limit',()=>{
  assert.equal(validatePassword('Aa1!'+ 'é'.repeat(35)).valid,false);
  assert.equal(validatePassword('Aa1!'+ 'é'.repeat(34)).valid,true);
});

test('registration passwords require upper and lower case, digits, and an actual symbol', () => {
  for (const password of ['Aa1!xyz', 'aa1!xyzz', 'AA1!XYZZ', 'AaB!xyzz', 'Aa1 xyzz', 'Aa1éxyzz']) {
    assert.equal(validatePassword(password).valid, false);
  }
  assert.equal(validatePassword('Aa1!xyzz').valid, true);
  assert.equal(validatePassword('Aa1€xyzz').valid, true);
});
test('clock parser rejects overflow and coerced inputs',()=>{
  for(const value of ['24:00','12:60','-1:00','09:00junk','9:00',null,{},'12:00:99'])assert.throws(()=>parseClock(value));
  assert.equal(parseClock('09:30').toISOString(),'1970-01-01T09:30:00.000Z');
});
test('calendar dates are strict and canonical for advisory lock keys',()=>{
  for(const value of ['2099-02-29','2099-02-31','2099-1-01','2099-01-01T00:00:00Z',{}])assert.throws(()=>parseBookingDate(value));
  assert.equal(parseBookingDate('2028-02-29').toISOString().slice(0,10),'2028-02-29');
});
test('IANA timezone validation accepts regions and rejects abbreviations or offsets',()=>{
  for(const zone of ['Europe/Paris','Asia/Kolkata','America/New_York','Australia/Sydney'])assert.equal(validateTimeZone(zone),zone);
  for(const zone of ['Paris','IST','CET','GMT+5:30','Europe/InvalidCity','abc'])assert.throws(()=>validateTimeZone(zone));
});
test('local scheduling conversion respects winter and summer offsets',()=>{
  assert.equal(localDateTimeToUtc('2027-01-11','09:00','Europe/Paris').instant.toISOString(),'2027-01-11T08:00:00.000Z');
  assert.equal(localDateTimeToUtc('2027-07-12','09:00','Europe/Paris').instant.toISOString(),'2027-07-12T07:00:00.000Z');
  assert.equal(localDateTimeToUtc('2027-01-13','09:00','Asia/Kolkata').instant.toISOString(),'2027-01-13T03:30:00.000Z');
});
test('spring-forward nonexistent local time is rejected',()=>{
  assert.throws(()=>localDateTimeToUtc('2027-03-28','02:30','Europe/Paris'),/does not exist/);
});
test('fall-back ambiguous local time requires and honors explicit disambiguation',()=>{
  assert.throws(()=>localDateTimeToUtc('2027-10-31','02:30','Europe/Paris'),/ambiguous/);
  assert.equal(localDateTimeToUtc('2027-10-31','02:30','Europe/Paris','earlier').instant.toISOString(),'2027-10-31T00:30:00.000Z');
  assert.equal(localDateTimeToUtc('2027-10-31','02:30','Europe/Paris','later').instant.toISOString(),'2027-10-31T01:30:00.000Z');
});
test('UTC instants round-trip to instructor-local display parts',()=>{
  assert.deepEqual(formatInstantInTimeZone('2027-01-14T14:00:00.000Z','America/New_York'),{date:'2027-01-14',time:'09:00',offset:'-05:00',timezone:'America/New_York'});
});
test('booking windows reject reversed, oversized, and past sessions',()=>{
  for(const [day,start,end] of [['2000-01-01','09:00','10:00'],['2099-01-01','10:00','09:00'],['2099-01-01','09:00','09:10'],['2099-01-01','09:00','18:00']])assert.throws(()=>validateBookingWindow(day,start,end));
  assert.equal(validateBookingWindow('2099-01-01','09:00','10:00').duration,60);
});
test('availability requires a matching active weekday and full containment',()=>{
  const date=parseBookingDate('2099-01-01');
  const slot={day_of_week:date.getUTCDay(),start_time:parseClock('09:00'),end_time:parseClock('12:00'),is_available:true};
  assert.equal(slotContains([slot],date,parseClock('09:00'),parseClock('10:00')),true);
  assert.equal(slotContains([slot],date,parseClock('08:45'),parseClock('10:00')),false);
  assert.equal(slotContains([{...slot,is_available:false}],date,parseClock('09:00'),parseClock('10:00')),false);
});
test('register rejects non-string inputs before database access',async()=>{
  const res=response();await auth.register({body:{full_name:{},email:[],password:'Yoga@2026',role:'CLIENT'}},res);assert.equal(res.statusCode,400);
});
test('client registration and login form a real controller flow',async()=>{
  let user,profile,transactions=0;
  prisma.users={findUnique:async()=>user,create:async({data})=>(user={...data,id:uid}),update:async()=>user};
  prisma.clients={create:async({data})=>(profile=data)};
  prisma.$transaction=async fn=>{transactions++;return fn(prisma)};
  const res=response();await auth.register({body:{full_name:' Test Client ',email:'TEST@example.com',password:'Yoga@2026',role:'CLIENT'}},res);
  assert.equal(res.statusCode,201);assert.equal(transactions,1);assert.equal(user.account_status,'ACTIVE');assert.equal(profile.user_id,uid);assert.equal(res.body.user.password_hash,undefined);
  const login=response();await auth.login({body:{email:'test@example.com',password:'Yoga@2026'}},login);
  assert.equal(login.statusCode,200);assert.equal(jwt.verify(login.body.token,secret).userId,uid);
});
test('instructor registration retains pending administrator approval',async()=>{
  let user;prisma.users={findUnique:async()=>null,create:async({data})=>(user={...data,id:uid})};prisma.instructors={create:async()=>({})};prisma.$transaction=fn=>fn(prisma);
  const res=response();await auth.register({body:{full_name:'Teacher',email:'teacher@example.com',password:'Yoga@2026',role:'INSTRUCTOR'}},res);
  assert.equal(res.statusCode,201);assert.equal(user.account_status,'PENDING');
  prisma.users.findUnique=async()=>user;const login=response();await auth.login({body:{email:'teacher@example.com',password:'Yoga@2026'}},login);assert.equal(login.statusCode,403);
});
test('duplicate phone/email errors return 409, including concurrent registration conflicts',async()=>{
  prisma.users={findUnique:async()=>null};prisma.$transaction=async()=>{throw {code:'P2002'}};
  const res=response();await auth.register({body:{full_name:'Client',email:'client@example.com',password:'Yoga@2026',role:'CLIENT'}},res);assert.equal(res.statusCode,409);
});
test('middleware uses current database role instead of stale administrator claim',async()=>{
  prisma.users={findUnique:async()=>({id:uid,role:'CLIENT',account_status:'ACTIVE'})};
  const req={headers:{authorization:'Bearer '+jwt.sign({userId:uid,role:'ADMIN'},secret)}};let passed=false;
  await authenticate(req,response(),()=>passed=true);assert.equal(passed,true);assert.equal(req.user.role,'CLIENT');
});
test('middleware rejects suspended, pending, and deleted accounts',async()=>{
  for(const user of [null,{id:uid,role:'CLIENT',account_status:'SUSPENDED'},{id:uid,role:'CLIENT',account_status:'PENDING'}]){
    prisma.users={findUnique:async()=>user};const res=response();await authenticate({headers:{authorization:'Bearer '+jwt.sign({userId:uid,role:'CLIENT'},secret)}},res,()=>assert.fail('must not authorize'));assert.equal(res.statusCode,401);
  }
});
test('database outages produce 503, not an invalid-password response',async()=>{
  prisma.users={findUnique:async()=>{throw new Error('unavailable')}};const res=response();await authenticate({headers:{authorization:'Bearer '+jwt.sign({userId:uid,role:'CLIENT'},secret)}},res,()=>assert.fail());assert.equal(res.statusCode,503);
});
test('unsupported JWT algorithms and malformed claims are rejected',async()=>{
  for(const token of [jwt.sign({userId:uid},secret,{algorithm:'HS384'}),jwt.sign({userId:{}},secret),jwt.sign({userId:uid},secret,{expiresIn:-1})]){
    const res=response();await authenticate({headers:{authorization:'Bearer '+token}},res,()=>assert.fail());assert.equal(res.statusCode,401);
  }
});
test('instructor profile allowlist ignores lifecycle and verification fields',async()=>{
  let written;prisma.instructors={findUnique:async()=>({id:iid}),update:async({data})=>(written=data,{id:iid,...data})};
  const res=response();await instructors.updateMyInstructorProfile({user:{userId:iid},body:{headline:'Safe edit',profile_status:'PUBLISHED',verified:true,verification_level:'PREMIUM_VERIFIED',user_id:uid}},res);
  assert.equal(res.statusCode,200);assert.equal(written.headline,'Safe edit');
  for(const field of ['profile_status','verified','verification_level','user_id'])assert.equal(Object.hasOwn(written,field),false);
});
test('instructor profile and availability reject string booleans',async()=>{
  prisma.instructors={findUnique:async()=>({id:iid}),update:()=>assert.fail('must not update')};
  let res=response();await instructors.updateMyInstructorProfile({user:{userId:iid},body:{offers_free_trial:'false'}},res);assert.equal(res.statusCode,400);
  for(const body of [{hourly_rate:'1000'},{experience_years:false},{latitude:'10'},{minimum_booking_notice:'24'}]){res=response();await instructors.updateMyInstructorProfile({user:{userId:iid},body},res);assert.equal(res.statusCode,400)}
  res=response();await instructors.updateMyAvailability({user:{userId:iid},body:{slots:[{day_of_week:1,start_time:'09:00',end_time:'10:00',is_available:'false'}]}},res);assert.equal(res.statusCode,400);
  res=response();await instructors.updateMyAvailability({user:{userId:iid},body:{slots:[{day_of_week:'1',start_time:'09:00',end_time:'10:00'}]}},res);assert.equal(res.statusCode,400);
});
test('public instructor detail requires a published profile',async()=>{
  let where;prisma.instructors={findFirst:async query=>(where=query.where,null)};
  const res=response();await publicProfiles.getPublicInstructorById({params:{id:iid},headers:{}},res);assert.equal(res.statusCode,404);assert.equal(where.profile_status,'PUBLISHED');assert.equal(where.users_instructors_user_idTousers.account_status,'ACTIVE');
});
test('public marketplace rejects invalid enum, boolean, range, and ID filters',async()=>{
  for(const query of [{teaching_mode:'REMOTE'},{featured:'yes'},{min_price:'abc'},{min_price:'10',max_price:'5'},{style_id:'1.5'},{language_id:'0'}]){const res=response();await publicProfiles.getPublicInstructors({query,headers:{}},res);assert.equal(res.statusCode,400)}
});
test('public marketplace maps language filter to instructor language relation',async()=>{
  let where;prisma.instructors={count:async({where:w})=>(where=w,0),findMany:async({where:w})=>(where=w,[])};
  const res=response();await publicProfiles.getPublicInstructors({query:{language_id:'3'},headers:{}},res);
  assert.equal(res.statusCode,200);assert.deepEqual(where.instructor_languages,{some:{language_id:3}});assert.equal(res.body.pagination.total,0);
});
test('client profile rejects impossible calendar dates',async()=>{
  const res=response();await clients.updateMyClientProfile({user:{userId:uid},body:{date_of_birth:'2025-02-30'}},res);assert.equal(res.statusCode,400);
});
test('client profile rejects wrong field types instead of clearing data',async()=>{
  for(const body of [{gender:false},{phone:123},{full_name:{}},{profile_photo:[]}]){const res=response();await clients.updateMyClientProfile({user:{userId:uid},body},res);assert.equal(res.statusCode,400)}
});
test('specialization and language arrays reject coerced or malformed IDs',async()=>{
  prisma.instructors={findUnique:async()=>({id:iid})};
  let res=response();await instructors.updateMySpecializations({user:{userId:uid},body:{yoga_style_ids:['1'],service_ids:[],condition_ids:[]}},res);assert.equal(res.statusCode,400);
  res=response();await instructors.updateMyLanguages({user:{userId:uid},body:{language_ids:[true]}},res);assert.equal(res.statusCode,400);
});
test('certificate metadata rejects wrong types before storage access',async()=>{
  const res=response();await instructors.createMyCertificate({user:{userId:uid},body:{certificate_name:{},issuing_organization:'Issuer'},file:{originalname:'cert.pdf',mimetype:'application/pdf',buffer:Buffer.from('%PDF-1.7'),size:8}},res);assert.equal(res.statusCode,400);
});
test('admin user status rejects invalid states and prevents self-deactivation',async()=>{
  let res=response();await adminController.updateUserAccountStatus({user:{userId:uid},params:{id:uid},body:{account_status:'SUSPENDED'}},res);assert.equal(res.statusCode,400);
  res=response();await adminController.updateUserAccountStatus({user:{userId:uid},params:{id:uid},body:{account_status:'INVALID'}},res);assert.equal(res.statusCode,400);
});
test('admin verification rejects coerced and contradictory states',async()=>{
  for(const body of [{verified:'false'},{verified:false,verification_level:'VERIFIED'}]){
    const res=response();await adminController.updateInstructorVerification({user:{userId:uid},params:{id:iid},body},res);assert.equal(res.statusCode,400);
  }
});
test('admin certificate list validates status filter before database access',async()=>{
  const res=response();await adminController.getAdminCertificates({query:{verification_status:'NOT_A_STATUS'}},res);assert.equal(res.statusCode,400);
});

test("admin certificate review filters both list and count to the selected instructor", async () => {
    const query = { instructor_id: iid };
    const invalid = response();
    await adminController.getAdminCertificates({ query: { instructor_id: "not-a-uuid" } }, invalid);
    assert.equal(invalid.statusCode, 400);
    prisma.instructor_certificates = {
        async count({ where }) { assert.deepEqual(where, query); return 0; },
        async findMany({ where }) { assert.deepEqual(where, query); return []; },
    };
    const res = response();
    await adminController.getAdminCertificates({ query }, res);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body.data, []);
    assert.equal(res.body.pagination.total, 0);
});

test('admin list filters reject invalid enums and malformed UUIDs before database access',async()=>{
  let res=response();await adminController.getAdminBookings({query:{status:'not-a-status'}},res);assert.equal(res.statusCode,400);
  res=response();await adminController.getAdminReviews({query:{instructor_id:'not-a-uuid'}},res);assert.equal(res.statusCode,400);
  res=response();await adminController.getAdminUsers({query:{role:'OWNER'}},res);assert.equal(res.statusCode,400);
});

function bookingFixture(){
  const date=parseBookingDate('2099-01-01');
  const instructor={id:iid,user_id:iid,profile_status:'PUBLISHED',hourly_rate:1500,offers_free_trial:true,trial_duration_minutes:30,session_duration_minutes:60,minimum_booking_notice:0,timezone:'Europe/Paris',availability_timezone_confirmed:true,accepting_new_clients:true,users_instructors_user_idTousers:{id:iid,account_status:'ACTIVE',full_name:'Teacher'},availability:[{day_of_week:date.getUTCDay(),start_time:parseClock('09:00'),end_time:parseClock('17:00'),is_available:true}],instructor_services:[]};
  prisma.clients={findUnique:async()=>({id:uid})};prisma.instructors={findUnique:async()=>instructor};
  prisma.sessions={findMany:async()=>[],create:async({data})=>({id:bid,...data})};
  prisma.notifications={create:async()=>({})};prisma.instructor_trial_sessions={findUnique:async()=>null,create:async()=>({})};prisma.instructor_blocked_dates={findUnique:async()=>null};
  prisma.$executeRaw=async()=>1;prisma.$transaction=fn=>fn(prisma);
  return {user:{userId:uid,role:'CLIENT'},body:{instructor_id:iid,session_date:'2099-01-01',start_time:'09:00',end_time:'10:00',session_mode:'ONLINE'}};
}

function mockSlotInstructor(date, {
    timezone = "UTC",
    duration = 30,
    start = "09:00",
    end = "12:00",
    blocked = false,
    sessions = [],
} = {}) {
    const day = new Date(date + "T00:00:00Z").getUTCDay();
    prisma.instructors = {
        async findFirst({ where }) {
            assert.equal(where.profile_status, "PUBLISHED");
            assert.equal(where.users_instructors_user_idTousers.account_status, "ACTIVE");
            return {
                id: iid, timezone, availability_timezone_confirmed: true, accepting_new_clients: true,
                session_duration_minutes: duration, minimum_booking_notice: 0,
                availability: [{ day_of_week: day, start_time: parseClock(start), end_time: parseClock(end), is_available: true }],
            };
        },
    };
    prisma.instructor_blocked_dates = { findUnique: async () => blocked ? { date } : null };
    prisma.sessions = {
        async findMany({ where }) {
            assert.equal(blocked, false);
            assert.deepEqual(where.session_status.in, ["PENDING", "CONFIRMED", "IN_PROGRESS"]);
            return sessions;
        },
    };
}

test("date-specific slots exclude canonical and historical conflicts and fit the session duration", async () => {
    const date = "2099-01-05";
    mockSlotInstructor(date, {
        sessions: [
            { start_at: new Date(date + "T09:30:00Z"), end_at: new Date(date + "T10:30:00Z") },
            { start_at: null, end_at: null, start_time: parseClock("11:00"), end_time: parseClock("11:30") },
        ],
    });
    const res = response();
    await bookings.getBookableSlots({ params: { id: iid }, query: { date } }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.headers["Cache-Control"], "no-store");
    assert.deepEqual(res.body.data.slots.map(slot => slot.start_time), ["09:00:00", "10:30:00", "11:30:00"]);
});

test("date-specific slots are empty on an instructor's blocked date", async () => {
    const date = "2099-01-05";
    mockSlotInstructor(date, { blocked: true });
    const res = response();
    await bookings.getBookableSlots({ params: { id: iid }, query: { date } }, res);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body.data.slots, []);
});

test("date-specific slots distinguish both repeated clocks at the fall-back transition", async () => {
    const novemberFirst = new Date("2099-11-01T00:00:00Z");
    const day = 1 + (7 - novemberFirst.getUTCDay()) % 7;
    const date = "2099-11-0" + day;
    mockSlotInstructor(date, { timezone: "America/New_York", duration: 15, start: "01:00", end: "02:00" });
    const res = response();
    await bookings.getBookableSlots({ params: { id: iid }, query: { date } }, res);
    assert.equal(res.statusCode, 200);
    const repeated = res.body.data.slots.filter(slot => slot.start_time === "01:00:00");
    assert.deepEqual(repeated.map(slot => [slot.disambiguation, slot.offset]), [
        ["earlier", "-04:00"], ["later", "-05:00"],
    ]);
    assert.notEqual(repeated[0].start_at, repeated[1].start_at);
});

test('booking rejects invalid clocks before any database query',async()=>{
  const res=response();await bookings.createBooking({user:{userId:uid},body:{instructor_id:iid,session_date:'2099-01-01',start_time:'25:00',end_time:'26:00'}},res);assert.equal(res.statusCode,400);
});
test('booking rejects malformed instructor UUIDs before database access',async()=>{
  const res=response();await bookings.createBooking({user:{userId:uid},body:{instructor_id:'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',session_date:'2099-01-01',start_time:'09:00',end_time:'10:00'}},res);assert.equal(res.statusCode,400);
});
test('booking ignores client price and uses the instructor rate',async()=>{
  const req=bookingFixture();req.body.price=1;const res=response();await bookings.createBooking(req,res);assert.equal(res.statusCode,201);assert.equal(res.body.data.session_fee,1500);
});
test('booking rejects unsupported services and out-of-schedule requests',async()=>{
  for(const body of [{service_id:99},{service_id:'1'},{start_time:'08:00',end_time:'09:00'},{is_trial:'false'},{notes:{}},{location:false}]){const req=bookingFixture();Object.assign(req.body,body);const res=response();await bookings.createBooking(req,res);assert.equal(res.statusCode,400)}
});
test('trial bookings have the configured duration and are persisted atomically',async()=>{
  let recorded;const req=bookingFixture();req.body.is_trial=true;const tooLong=response();await bookings.createBooking(req,tooLong);assert.equal(tooLong.statusCode,400);
  req.body.end_time='09:30';prisma.instructor_trial_sessions.create=async({data})=>recorded=data;
  const res=response();await bookings.createBooking(req,res);assert.equal(res.statusCode,201);assert.equal(res.body.data.session_fee,0);assert.equal(recorded.session_id,bid);
});
test('a previously used trial is rejected',async()=>{
  const req=bookingFixture();Object.assign(req.body,{is_trial:true,end_time:'09:30'});prisma.instructor_trial_sessions.findUnique=async()=>({id:'used'});const res=response();await bookings.createBooking(req,res);assert.equal(res.statusCode,400);
});
test('overlapping bookings return actionable conflict response',async()=>{
  const req=bookingFixture();prisma.sessions.findMany=async()=>[{start_time:parseClock('08:30'),end_time:parseClock('09:30')}];const res=response();await bookings.createBooking(req,res);assert.equal(res.statusCode,409);
});
test('stale completion cannot increment totals or send notifications',async()=>{
  let counters=0;const booking={id:bid,instructor_id:iid,session_status:'CONFIRMED',updated_at:new Date(),session_date:parseBookingDate('2020-01-01'),start_time:parseClock('09:00'),end_time:parseClock('10:00'),instructors:{id:iid,user_id:iid},clients:{user_id:uid}};
  prisma.sessions={findUnique:async()=>booking,update:async({where})=>{assert.equal(where.session_status,'CONFIRMED');assert.equal(where.updated_at,booking.updated_at);throw {code:'P2025'}}};prisma.instructors={update:async()=>counters++};prisma.$transaction=fn=>fn(prisma);
  const res=response();await bookings.completeBooking({user:{userId:iid,role:'INSTRUCTOR'},params:{id:bid}},res);assert.equal(res.statusCode,409);assert.equal(counters,0);
});
test('future sessions cannot be marked complete',async()=>{
  const booking={id:bid,instructor_id:iid,session_status:'CONFIRMED',updated_at:new Date(),session_date:parseBookingDate('2099-01-01'),start_time:parseClock('09:00'),end_time:parseClock('10:00'),instructors:{id:iid,user_id:iid},clients:{user_id:uid}};
  prisma.sessions={findUnique:async()=>booking,update:()=>assert.fail('must not update')};
  const res=response();await bookings.completeBooking({user:{userId:iid,role:'INSTRUCTOR'},params:{id:bid}},res);assert.equal(res.statusCode,400);
});
test('rescheduling cannot increase duration while retaining a cheaper price',async()=>{
  bookingFixture();
  prisma.sessions={findUnique:async()=>({instructor_id:iid,session_date:parseBookingDate('2098-01-01'),start_time:parseClock('09:00'),end_time:parseClock('09:30'),session_status:'CONFIRMED',duration_minutes:30,instructors:{id:iid,user_id:iid,timezone:'Europe/Paris',availability_timezone_confirmed:true,minimum_booking_notice:0,availability:[{day_of_week:5,start_time:parseClock('09:00'),end_time:parseClock('17:00'),is_available:true}]},clients:{user_id:uid}})};
  const res=response();await bookings.rescheduleBooking({user:{userId:uid,role:'CLIENT'},params:{id:bid},body:{new_session_date:'2099-01-01',new_start_time:'09:00',new_end_time:'11:00'}},res);assert.equal(res.statusCode,400);
});
function paymentFixture(){
  prisma.$transaction=fn=>fn(prisma);prisma.$queryRaw=async()=>[];
  prisma.sessions={findUnique:async()=>({id:bid,client_id:uid,instructor_id:iid,clients:{user_id:uid},instructors:{currency:'INR'},session_status:'CONFIRMED',payment_status:'PENDING',session_fee:1000,platform_fee:0,instructor_amount:1000})};
  prisma.payments={findFirst:async()=>null,create:async({data})=>({id:'payment',...data})};return {user:{userId:uid},params:{bookingId:bid},body:{payment_method:'RAZORPAY',amount:1}};
}
test('payment ignores submitted amount and preserves explicit zero commission',async()=>{
  const req=paymentFixture();const res=response();await payments.createPaymentIntent(req,res);assert.equal(res.statusCode,201);assert.equal(res.body.data.amount,1000);assert.equal(res.body.data.processing_available,false);
});
test('repeated payment intent reuses pending record instead of creating a duplicate',async()=>{
  const req=paymentFixture();prisma.payments.findFirst=async()=>({id:'existing',amount:1000,transaction_status:'PENDING'});prisma.payments.create=()=>assert.fail('duplicate');const res=response();await payments.createPaymentIntent(req,res);assert.equal(res.statusCode,200);assert.equal(res.body.data.payment_id,'existing');
});
test('payment rejects cancelled sessions and non-owners',async()=>{
  for(const [patch,status] of [[{session_status:'CANCELLED'},409],[{clients:{user_id:iid}},403]]){const req=paymentFixture();const base=await prisma.sessions.findUnique();prisma.sessions.findUnique=async()=>({...base,...patch});const res=response();await payments.createPaymentIntent(req,res);assert.equal(res.statusCode,status)}
});

test('upload signatures reject HTML disguised as an image',()=>{
  const {matchesFileSignature}=require('../dist/src/utils/uploadValidation');
  assert.equal(matchesFileSignature(Buffer.from('<html>malicious</html>'),'image/jpeg'),false);
  assert.equal(matchesFileSignature(Buffer.from([137,80,78,71,13,10,26,10,0,0,0,0]),'image/png'),true);
  assert.equal(matchesFileSignature(Buffer.from('%PDF-1.7\nexample'),'application/pdf'),true);
  assert.equal(matchesFileSignature(Buffer.from('RIFF0000WEBPexample'),'image/webp'),true);
  assert.equal(matchesFileSignature(Buffer.from('%PDF-1.7\nexample'),'image/png'),false);
});
test('reviews reject fractional or partially numeric ratings',async()=>{
  const {createReview}=require('../dist/src/controllers/review.controller');
  for(const rating of [4.5,'4','5garbage',true]){const res=response();await createReview({user:{userId:uid},params:{instructorId:iid},body:{session_id:bid,rating}},res);assert.equal(res.statusCode,400)}
});
test('reviews reject future sessions even if their status is completed',async()=>{
  const {createReview}=require('../dist/src/controllers/review.controller');
  prisma.clients={findUnique:async()=>({id:uid})};
  prisma.sessions={findUnique:async()=>({client_id:uid,instructor_id:iid,session_status:'COMPLETED',session_date:parseBookingDate('2099-01-01'),end_time:parseClock('10:00'),instructors:{user_id:iid}})};
  const res=response();await createReview({user:{userId:uid},params:{instructorId:iid},body:{session_id:bid,rating:5}},res);assert.equal(res.statusCode,400);assert.match(res.body.message,/before it has ended/);
});
test('rating recalculation acquires shared lock before reading the aggregate',async()=>{
  const {recalculateInstructorRating}=require('../dist/src/controllers/review.controller');const events=[];
  const tx={$executeRaw:async()=>events.push('lock'),reviews:{aggregate:async()=>{events.push('aggregate');return {_avg:{rating:4.5},_count:{id:2}}}},instructors:{update:async()=>events.push('update')}};
  assert.deepEqual(await recalculateInstructorRating(tx,iid),{average_rating:4.5,total_reviews:2});assert.deepEqual(events,['lock','aggregate','update']);
});
