import "dotenv/config";
import bcrypt from "bcrypt";
import { randomUUID } from "node:crypto";
import { assertDedicatedTestDatabase } from "../src/utils/testDatabaseSafety";
import { supabase } from "../src/lib/supabase";

assertDedicatedTestDatabase(process.env);
process.env.DATABASE_URL=process.env.TEST_DATABASE_URL;
const {prisma,pool}=require("../src/lib/prisma");
let BASE_URL = "";
let server: any;
const createdUserIds: string[] = [];
const createdStyleIds: number[] = [];
const createdServiceIds: number[] = [];
const createdConditionIds: number[] = [];
const createdLanguageIds: number[] = [];
const storageCleanup: Array<{bucket: string; path: string}> = [];

interface TestResult {
    name: string;
    passed: boolean;
    error?: string;
}

const results: TestResult[] = [];

async function runTest(name: string, fn: () => Promise<void>) {
    try {
        await fn();
        results.push({ name, passed: true });
        console.log(`✅ PASS: ${name}`);
    } catch (err: any) {
        results.push({ name, passed: false, error: err.message });
        console.error(`❌ FAIL: ${name} -> ${err.message}`);
    }
}

function assert(condition: boolean, msg: string) {
    if (!condition) throw new Error(msg);
}

async function main() {
    console.log("🚀 Starting Yogasphere Comprehensive Phase 3 Backend Test Suite...\n");

    const app=require('../src/server').default;
    server=app.listen(0,'127.0.0.1');
    await new Promise<void>(resolve=>server.once('listening',resolve));
    BASE_URL=`http://127.0.0.1:${server.address().port}`;
    const suffix=randomUUID();
    const styles=[],services=[],conditions=[],languages=[];
    for(let n=0;n<2;n++) {
        const style = await prisma.yoga_styles.create({data:{style_name:`test-style-${suffix}-${n}`}});
        styles.push(style); createdStyleIds.push(style.id);
        const service = await prisma.services.create({data:{service_name:`test-service-${suffix}-${n}`}});
        services.push(service); createdServiceIds.push(service.id);
    }
    const condition = await prisma.conditions.create({data:{condition_name:`test-condition-${suffix}`}});
    conditions.push(condition); createdConditionIds.push(condition.id);
    for(let n=0;n<3;n++) {
        const language = await prisma.languages.create({data:{language_name:`test-language-${suffix}-${n}`,language_code:randomUUID().slice(0,8)}});
        languages.push(language); createdLanguageIds.push(language.id);
    }
    async function login(email:string,password:string){const r=await fetch(`${BASE_URL}/api/auth/login`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password})});const j=await r.json() as any;assert(r.status===200,'Real login failed');return j.token;}
    async function extraClient(){const email=`extra-${randomUUID()}@example.test`;const r=await fetch(`${BASE_URL}/api/auth/register`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password:'SecurePassword123!',full_name:'Test Client',role:'CLIENT'})});const j=await r.json() as any;assert(r.status===201,'Test client registration failed');createdUserIds.push(j.user.id);return login(email,'SecurePassword123!');}

    // 1. Health & Welcome
    await runTest("GET /api/health", async () => {
        const res = await fetch(`${BASE_URL}/api/health`);
        const json = await res.json() as any;
        assert(res.status === 200, `Expected 200, got ${res.status}`);
        assert(json.success === true, "Expected success: true");
    });

    await runTest("GET /", async () => {
        const res = await fetch(`${BASE_URL}/`);
        const json = await res.json() as any;
        assert(res.status === 200, `Expected 200, got ${res.status}`);
        assert(json.success === true, "Expected success: true");
    });

    // 2. Catalog Endpoints
    await runTest("GET /api/catalog/yoga-styles", async () => {
        const res = await fetch(`${BASE_URL}/api/catalog/yoga-styles`);
        const json = await res.json() as any;
        assert(res.status === 200, `Expected 200, got ${res.status}`);
        assert(Array.isArray(json.data) && json.data.length > 0, "Expected array of styles");
    });

    await runTest("GET /api/catalog/services", async () => {
        const res = await fetch(`${BASE_URL}/api/catalog/services`);
        const json = await res.json() as any;
        assert(res.status === 200, `Expected 200, got ${res.status}`);
        assert(Array.isArray(json.data) && json.data.length > 0, "Expected array of services");
    });

    await runTest("GET /api/catalog/conditions", async () => {
        const res = await fetch(`${BASE_URL}/api/catalog/conditions`);
        const json = await res.json() as any;
        assert(res.status === 200, `Expected 200, got ${res.status}`);
        assert(Array.isArray(json.data) && json.data.length > 0, "Expected array of conditions");
    });

    await runTest("GET /api/catalog/languages", async () => {
        const res = await fetch(`${BASE_URL}/api/catalog/languages`);
        const json = await res.json() as any;
        assert(res.status === 200, `Expected 200, got ${res.status}`);
        assert(Array.isArray(json.data) && json.data.length > 0, "Expected array of languages");
    });

    // 3. Public Marketplace Search
    await runTest("GET /api/instructors (Public Discovery with pagination)", async () => {
        const res = await fetch(`${BASE_URL}/api/instructors?page=1&limit=10`);
        const json = await res.json() as any;
        assert(res.status === 200, `Expected 200, got ${res.status}`);
        assert(json.success === true, "Expected success: true");
        assert(json.pagination && json.pagination.page === 1, "Expected pagination object");
    });

    // 4. Admin Auth
    const admin=await prisma.users.create({data:{email:`admin-${suffix}@example.test`,full_name:'Test Admin',password_hash:await bcrypt.hash('SecurePassword123!',4),role:'ADMIN',account_status:'ACTIVE'}});
    createdUserIds.push(admin.id);
    const adminToken=await login(admin.email,'SecurePassword123!');

    // 5. Instructor Registration, Activation & Login
    const timestamp = Date.now();
    const instructorEmail = `test.instructor.${timestamp}@example.com`;
    const password = "SecurePassword123!";
    let instructorUserId = "";
    let instructorToken = "";
    let instructorProfileId = "";

    await runTest("POST /api/auth/register (Instructor)", async () => {
        const res = await fetch(`${BASE_URL}/api/auth/register`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                full_name: "Aarav Test Instructor",
                email: instructorEmail,
                phone: `+91${Math.floor(1000000000 + Math.random() * 9000000000)}`,
                password,
                role: "INSTRUCTOR",
            }),
        });
        const json = await res.json() as any;
        assert(res.status === 201, `Expected 201, got ${res.status}`);
        instructorUserId = json.user.id;
        createdUserIds.push(instructorUserId);
    });

    await runTest("POST /api/auth/login (Pending Instructor rejected 403)", async () => {
        const res = await fetch(`${BASE_URL}/api/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: instructorEmail, password }),
        });
        assert(res.status === 403, `Expected 403, got ${res.status}`);
    });

    await runTest("PATCH /api/admin/instructors/:id/status (Admin activates instructor)", async () => {
        const res = await fetch(`${BASE_URL}/api/admin/instructors/${instructorUserId}/status`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${adminToken}`,
            },
            body: JSON.stringify({
                account_status: "ACTIVE",
                profile_status: "PUBLISHED",
            }),
        });
        const json = await res.json() as any;
        assert(res.status === 200, `Expected 200, got ${res.status}`);
        assert(json.data.user.account_status === "ACTIVE", "Expected ACTIVE status");
    });

    await runTest("POST /api/auth/login (Activated Instructor login)", async () => {
        const res = await fetch(`${BASE_URL}/api/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: instructorEmail, password }),
        });
        const json = await res.json() as any;
        assert(res.status === 200, `Expected 200, got ${res.status}`);
        instructorToken = json.token;
    });

    // 6. Instructor Profile & Setup
    await runTest("PATCH /api/instructors/me (Profile allowlist & pricing)", async () => {
        const res = await fetch(`${BASE_URL}/api/instructors/me`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${instructorToken}`,
            },
            body: JSON.stringify({
                headline: "Master Ashtanga & Vinyasa Guru",
                bio: "Practicing yoga for over 10 years with extensive Rishikesh teacher training.",
                city: "Hyderabad",
                country: "India",
                teaching_mode: "HYBRID",
                hourly_rate: 1500,
                trial_session_price: 500,
                experience_years: 10,
                timezone: "Europe/Paris",
                session_duration_minutes: 60,
                minimum_booking_notice: 0,
                // Mass assignment attempt:
                verified: true,
                verification_level: "PREMIUM_VERIFIED",
            }),
        });
        const json = await res.json() as any;
        assert(res.status === 200, `Expected 200, got ${res.status}`);
        assert(json.data.verified === false, "Security breach: verified was modified!");
        assert(json.data.city === "Hyderabad", "Expected city to be updated");
        instructorProfileId = json.data.id;
    });

    await runTest("PUT /api/instructors/me/specializations & languages", async () => {
        const res1 = await fetch(`${BASE_URL}/api/instructors/me/specializations`, {
            method: "PUT",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${instructorToken}` },
            body: JSON.stringify({
                yoga_style_ids: styles.map(s=>s.id),
                service_ids: services.map(s=>s.id),
                condition_ids: [{ id: conditions[0].id, years_experience: 6 }],
            }),
        });
        assert(res1.status === 200, "Specializations update failed");

        const res2 = await fetch(`${BASE_URL}/api/instructors/me/languages`, {
            method: "PUT",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${instructorToken}` },
            body: JSON.stringify({ language_ids: languages.map(l=>l.id) }),
        });
        assert(res2.status === 200, "Languages update failed");
    });

    await runTest("PUT /api/instructors/me/availability (Overlap rejection & valid schedule)", async () => {
        // Overlapping slot rejection test
        const overlapRes = await fetch(`${BASE_URL}/api/instructors/me/availability`, {
            method: "PUT",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${instructorToken}` },
            body: JSON.stringify({
                slots: [
                    { day_of_week: 1, start_time: "09:00", end_time: "11:00" },
                    { day_of_week: 1, start_time: "10:00", end_time: "12:00" },
                ],
            }),
        });
        assert(overlapRes.status === 400, `Expected 400 for overlap, got ${overlapRes.status}`);

        // Valid slots
        const validRes = await fetch(`${BASE_URL}/api/instructors/me/availability`, {
            method: "PUT",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${instructorToken}` },
            body: JSON.stringify({
                slots: [
                    { day_of_week: 1, start_time: "06:00", end_time: "12:00" },
                    { day_of_week: 2, start_time: "06:00", end_time: "12:00" },
                    { day_of_week: 3, start_time: "06:00", end_time: "12:00" },
                    { day_of_week: 4, start_time: "06:00", end_time: "12:00" },
                    { day_of_week: 5, start_time: "06:00", end_time: "12:00" },
                    { day_of_week: 6, start_time: "06:00", end_time: "12:00" },
                    { day_of_week: 0, start_time: "06:00", end_time: "12:00" },
                ],
            }),
        });
        assert(validRes.status === 200, "Valid availability setup failed");
    });

    await runTest("PATCH /api/admin/instructors/:id/verification (Admin verifies instructor)", async () => {
        const res = await fetch(`${BASE_URL}/api/admin/instructors/${instructorProfileId}/verification`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${adminToken}` },
            body: JSON.stringify({ verified: true, verification_level: "VERIFIED" }),
        });
        const json = await res.json() as any;
        assert(res.status === 200, `Expected 200, got ${res.status}`);
        assert(json.data.verified === true, "Expected verified: true");
    });

    // 7. Client Registration, Activation & Profile Management
    const clientEmail = `test.client.${timestamp}@example.com`;
    let clientUserId = "";
    let clientToken = "";

    await runTest("POST /api/auth/register (Client)", async () => {
        const res = await fetch(`${BASE_URL}/api/auth/register`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                full_name: "Priya Test Client",
                email: clientEmail,
                phone: `+91${Math.floor(1000000000 + Math.random() * 9000000000)}`,
                password,
                role: "CLIENT",
            }),
        });
        const json = await res.json() as any;
        assert(res.status === 201, `Expected 201, got ${res.status}`);
        clientUserId = json.user.id;
        createdUserIds.push(clientUserId);
    });

    // Auto-activate client via admin or generate token
    await runTest("Client registration is active and Client logs in", async () => {
        clientToken = await login(clientEmail,password);
        assert(Boolean(clientToken), "Client token issued by login");
    });

    await runTest("GET & PATCH /api/clients/me (Client Profile)", async () => {
        const getRes = await fetch(`${BASE_URL}/api/clients/me`, {
            headers: { Authorization: `Bearer ${clientToken}` },
        });
        const getJson = await getRes.json() as any;
        assert(getRes.status === 200, `Expected 200, got ${getRes.status}`);
        assert(getJson.success === true, "Expected success: true");

        const patchRes = await fetch(`${BASE_URL}/api/clients/me`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${clientToken}` },
            body: JSON.stringify({
                gender: "Female",
                yoga_experience: "INTERMEDIATE",
                fitness_goals: "Flexibility and Stress Relief",
                emergency_contact: "+919876543210",
                emergency_contact_name: "Parent",
                preferred_session_type: "1-on-1 Online",
                // Mass assignment attempt:
                account_status: "SUSPENDED",
                role: "ADMIN",
            }),
        });
        const patchJson = await patchRes.json() as any;
        assert(patchRes.status === 200, `Expected 200, got ${patchRes.status}`);
        assert(patchJson.data.fitness_goals === "Flexibility and Stress Relief", "Fitness goals mismatch");
        assert(patchJson.data.users.role === "CLIENT", "Security breach: role modified!");
    });

    // 8. Favorites System
    await runTest("POST & GET & DELETE /api/favorites/:instructorId", async () => {
        // Add favorite
        const addRes = await fetch(`${BASE_URL}/api/favorites/${instructorProfileId}`, {
            method: "POST",
            headers: { Authorization: `Bearer ${clientToken}` },
        });
        assert(addRes.status === 201, `Expected 201, got ${addRes.status}`);

        // Check is_favorited
        const checkRes = await fetch(`${BASE_URL}/api/favorites/${instructorProfileId}`, {
            headers: { Authorization: `Bearer ${clientToken}` },
        });
        const checkJson = await checkRes.json() as any;
        assert(checkRes.status === 200, `Expected 200, got ${checkRes.status}`);
        assert(checkJson.data.is_favorited === true, "Expected is_favorited: true");

        // List favorites
        const listRes = await fetch(`${BASE_URL}/api/favorites`, {
            headers: { Authorization: `Bearer ${clientToken}` },
        });
        const listJson = await listRes.json() as any;
        assert(listRes.status === 200, `Expected 200, got ${listRes.status}`);
        assert(listJson.data.some((f: any) => f.id === instructorProfileId), "Expected instructor in favorites list");

        // Remove favorite
        const delRes = await fetch(`${BASE_URL}/api/favorites/${instructorProfileId}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${clientToken}` },
        });
        assert(delRes.status === 200, `Expected 200, got ${delRes.status}`);

        // Re-add for public search tests
        await fetch(`${BASE_URL}/api/favorites/${instructorProfileId}`, {
            method: "POST",
            headers: { Authorization: `Bearer ${clientToken}` },
        });
    });

    // 9. Public Search with is_favorited
    await runTest("GET /api/instructors with Client Token (Includes is_favorited: true)", async () => {
        const res = await fetch(`${BASE_URL}/api/instructors?city=Hyderabad`, {
            headers: { Authorization: `Bearer ${clientToken}` },
        });
        const json = await res.json() as any;
        assert(res.status === 200, `Expected 200, got ${res.status}`);
        const found = json.data.find((i: any) => i.id === instructorProfileId);
        assert(found && found.is_favorited === true, "Expected instructor to have is_favorited: true");
    });

    // 10. Booking Creation & Double Booking Conflict Prevention
    let bookingId = "";
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 3);
    const bookingDateStr = futureDate.toISOString().slice(0, 10);

    await runTest("POST /api/bookings (Create booking with server-calculated price)", async () => {
        const res = await fetch(`${BASE_URL}/api/bookings`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${clientToken}` },
            body: JSON.stringify({
                instructor_id: instructorProfileId,
                session_date: bookingDateStr,
                start_time: "09:00",
                end_time: "10:00",
                session_mode: "ONLINE",
                notes: "Looking forward to mindful breathwork session",
                // Attempt client-side price tampering:
                price: 1,
            }),
        });
        const json = await res.json() as any;
        assert(res.status === 201, `Expected 201, got ${res.status}: ${JSON.stringify(json)}`);
        assert(json.data.session_status === "PENDING", "Expected PENDING status");
        assert(Number(json.data.session_fee) === 1500, `Expected server-calculated fee 1500, got ${json.data.session_fee}`);
        bookingId = json.data.id;
    });

    await runTest("POST /api/bookings (Double Booking Conflict: Rejects overlapping slot)", async () => {
        // Create second client
        const client2Token = await extraClient();

        // Attempt overlapping slot (09:30 - 10:30)
        const res = await fetch(`${BASE_URL}/api/bookings`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${client2Token}` },
            body: JSON.stringify({
                instructor_id: instructorProfileId,
                session_date: bookingDateStr,
                start_time: "09:30",
                end_time: "10:30",
            }),
        });
        const json = await res.json() as any;
        assert(res.status === 409, `Expected 409 Conflict, got ${res.status}`);
        assert(json.message === "Selected time slot is no longer available.", `Unexpected message: ${json.message}`);
    });

    await runTest("POST /api/bookings (Simultaneous Concurrency: Exactly 1 of 2 parallel requests succeeds)", async () => {
        const clientA = await extraClient();
        const clientB = await extraClient();

        const concurrentDate = new Date();
        concurrentDate.setDate(concurrentDate.getDate() + 5);
        const concurrentDateStr = concurrentDate.toISOString().slice(0, 10);

        const payload = {
            instructor_id: instructorProfileId,
            session_date: concurrentDateStr,
            start_time: "07:00",
            end_time: "08:00",
            session_mode: "ONLINE",
        };

        const [resA, resB] = await Promise.all([
            fetch(`${BASE_URL}/api/bookings`, {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${clientA}` },
                body: JSON.stringify(payload),
            }),
            fetch(`${BASE_URL}/api/bookings`, {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${clientB}` },
                body: JSON.stringify(payload),
            }),
        ]);

        const statuses = [resA.status, resB.status].sort();
        assert(statuses[0] === 201 && statuses[1] === 409, `Expected [201, 409], got [${resA.status}, ${resB.status}]`);
        const finalCount = await prisma.sessions.count({where:{instructor_id:instructorProfileId,session_date:new Date(concurrentDateStr)}});
        console.log(`BOOKING_CONCURRENCY attempts=2 successes=${statuses.filter(s=>s===201).length} conflicts=${statuses.filter(s=>s===409).length} final_rows=${finalCount}`);
        assert(finalCount===1,"Expected exactly one persisted concurrent booking");
    });

    const storageAttackerUser = await prisma.users.create({
        data: { email: `storage-attacker-${suffix}@example.test`, full_name: "Storage Attacker", password_hash: await bcrypt.hash(password, 4), role: "INSTRUCTOR", account_status: "ACTIVE" },
    });
    createdUserIds.push(storageAttackerUser.id);
    await prisma.instructors.create({ data: { user_id: storageAttackerUser.id, profile_status: "DRAFT" } });
    const storageAttackerToken = await login(storageAttackerUser.email, password);
    const onePixelPng = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");

    await runTest("Certificate storage: authenticated upload, signed read, ownership denial, and cleanup", async () => {
        const form = new FormData();
        form.append("certificate_name", "Live Storage Certificate");
        form.append("issuing_organization", "YogaSphere Test Authority");
        form.append("certificate", new Blob([onePixelPng], { type: "image/png" }), "certificate.png");
        const upload = await fetch(`${BASE_URL}/api/instructors/me/certificates`, { method: "POST", headers: { Authorization: `Bearer ${instructorToken}` }, body: form });
        const uploaded = await upload.json() as any;
        assert(upload.status === 201, `Certificate upload failed: ${upload.status} ${uploaded.message}`);
        const raw = await prisma.instructor_certificates.findUnique({ where: { id: uploaded.data.id } });
        assert(Boolean(raw?.certificate_url), "Certificate storage path was not persisted");
        storageCleanup.push({ bucket: "certificates", path: raw!.certificate_url! });
        const list = await fetch(`${BASE_URL}/api/instructors/me/certificates`, { headers: { Authorization: `Bearer ${instructorToken}` } });
        const listed = await list.json() as any;
        assert(list.status === 200 && listed.data.some((item: any) => item.id === uploaded.data.id && /^https:\/\//.test(item.certificate_url)), "Private certificate did not return a signed URL");
        const denied = await fetch(`${BASE_URL}/api/instructors/me/certificates/${uploaded.data.id}`, { method: "DELETE", headers: { Authorization: `Bearer ${storageAttackerToken}` } });
        assert(denied.status === 404, `Cross-instructor certificate deletion returned ${denied.status}`);
        const removed = await fetch(`${BASE_URL}/api/instructors/me/certificates/${uploaded.data.id}`, { method: "DELETE", headers: { Authorization: `Bearer ${instructorToken}` } });
        assert(removed.status === 200, `Owner certificate deletion failed: ${removed.status}`);
    });

    await runTest("Gallery storage: authenticated upload, public URL, ownership denial, and cleanup", async () => {
        const form = new FormData();
        form.append("caption", "Live storage test");
        form.append("image", new Blob([onePixelPng], { type: "image/png" }), "gallery.png");
        const upload = await fetch(`${BASE_URL}/api/instructors/me/gallery`, { method: "POST", headers: { Authorization: `Bearer ${instructorToken}` }, body: form });
        const uploaded = await upload.json() as any;
        assert(upload.status === 201, `Gallery upload failed: ${upload.status} ${uploaded.message}`);
        const marker = "/gallery/";
        const path = String(uploaded.data.image_url).split(marker)[1];
        assert(/^https:\/\//.test(uploaded.data.image_url) && Boolean(path), "Gallery did not return a public URL");
        storageCleanup.push({ bucket: "gallery", path });
        const denied = await fetch(`${BASE_URL}/api/instructors/me/gallery/${uploaded.data.id}`, { method: "DELETE", headers: { Authorization: `Bearer ${storageAttackerToken}` } });
        assert(denied.status === 404, `Cross-instructor gallery deletion returned ${denied.status}`);
        const removed = await fetch(`${BASE_URL}/api/instructors/me/gallery/${uploaded.data.id}`, { method: "DELETE", headers: { Authorization: `Bearer ${instructorToken}` } });
        assert(removed.status === 200, `Owner gallery deletion failed: ${removed.status}`);
    });

    await runTest("POST /api/bookings (Trial Concurrency: Exactly 1 trial per client/instructor)", async () => {
        const trialClient = await extraClient();
        const trialDate = new Date();
        trialDate.setDate(trialDate.getDate() + 6);
        const trialDateStr = trialDate.toISOString().slice(0, 10);
        const payload = { instructor_id: instructorProfileId, session_date: trialDateStr, start_time: "10:00", end_time: "10:30", is_trial: true };
        const [resA, resB] = await Promise.all([
            fetch(`${BASE_URL}/api/bookings`, {method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${trialClient}`},body:JSON.stringify(payload)}),
            fetch(`${BASE_URL}/api/bookings`, {method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${trialClient}`},body:JSON.stringify(payload)}),
        ]);
        const statuses = [resA.status, resB.status];
        const finalCount = await prisma.instructor_trial_sessions.count({where:{instructor_id:instructorProfileId}});
        console.log(`TRIAL_CONCURRENCY attempts=2 successes=${statuses.filter(s=>s===201).length} rejections=${statuses.filter(s=>s!==201).length} final_rows=${finalCount}`);
        assert(statuses.filter(s=>s===201).length===1,`Expected one successful trial, got [${statuses.join(", ")}]`);
        assert(finalCount===1,"Expected exactly one persisted trial for the contested client/instructor pair");
    });

    // 11. Booking Lifecycle & Actions
    await runTest("GET /api/bookings/me & GET /api/instructors/me/bookings", async () => {
        const clientRes = await fetch(`${BASE_URL}/api/bookings/me`, {
            headers: { Authorization: `Bearer ${clientToken}` },
        });
        const clientJson = await clientRes.json() as any;
        assert(clientRes.status === 200, "Client bookings retrieval failed");
        assert(clientJson.data.some((b: any) => b.id === bookingId), "Booking not in client list");

        const instRes = await fetch(`${BASE_URL}/api/instructors/me/bookings`, {
            headers: { Authorization: `Bearer ${instructorToken}` },
        });
        const instJson = await instRes.json() as any;
        assert(instRes.status === 200, "Instructor bookings retrieval failed");
        assert(instJson.data.some((b: any) => b.id === bookingId), "Booking not in instructor list");
    });

    await runTest("GET /api/bookings/:id (Security & Detail Lookup)", async () => {
        // Authorized client lookup
        const res1 = await fetch(`${BASE_URL}/api/bookings/${bookingId}`, {
            headers: { Authorization: `Bearer ${clientToken}` },
        });
        assert(res1.status === 200, "Authorized client lookup failed");

        // Unauthorized random client lookup
        const randomToken = await extraClient();
        const res2 = await fetch(`${BASE_URL}/api/bookings/${bookingId}`, {
            headers: { Authorization: `Bearer ${randomToken}` },
        });
        assert(res2.status === 403, `Expected 403 for unauthorized viewer, got ${res2.status}`);
    });

    await runTest("PATCH /api/bookings/:id/accept (Instructor accepts booking)", async () => {
        const res = await fetch(`${BASE_URL}/api/bookings/${bookingId}/accept`, {
            method: "PATCH",
            headers: { Authorization: `Bearer ${instructorToken}` },
        });
        const json = await res.json() as any;
        assert(res.status === 200, `Expected 200, got ${res.status}`);
        assert(json.data.session_status === "CONFIRMED", "Expected CONFIRMED status");
    });

    await runTest("POST /api/bookings/:id/reschedule (Reschedule to new slot)", async () => {
        const res = await fetch(`${BASE_URL}/api/bookings/${bookingId}/reschedule`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${clientToken}` },
            body: JSON.stringify({
                new_session_date: bookingDateStr,
                new_start_time: "10:00",
                new_end_time: "11:00",
                reason: "Work meeting rescheduled",
            }),
        });
        const json = await res.json() as any;
        assert(res.status === 200, `Expected 200, got ${res.status}`);
        assert(json.data.session_status === "PENDING", "Rescheduled booking should be PENDING");

        // Re-confirm by instructor
        await fetch(`${BASE_URL}/api/bookings/${bookingId}/accept`, {
            method: "PATCH",
            headers: { Authorization: `Bearer ${instructorToken}` },
        });
    });

    await runTest("PATCH /api/bookings/:id/complete (Mark session completed)", async () => {
        const early=await fetch(`${BASE_URL}/api/bookings/${bookingId}/complete`,{method:'PATCH',headers:{Authorization:`Bearer ${instructorToken}`}});
        assert(early.status===400,'Future completion must be rejected');
        // Dedicated test fixture only: simulate a session whose scheduled time elapsed.
        await prisma.sessions.update({where:{id:bookingId},data:{session_date:new Date('2020-01-06'),start_time:new Date('1970-01-01T10:00Z'),end_time:new Date('1970-01-01T11:00Z'),start_at:new Date('2020-01-06T09:00:00Z'),end_at:new Date('2020-01-06T10:00:00Z'),timezone:'Europe/Paris'}});
        const res = await fetch(`${BASE_URL}/api/bookings/${bookingId}/complete`, {
            method: "PATCH",
            headers: { Authorization: `Bearer ${instructorToken}` },
        });
        const json = await res.json() as any;
        assert(res.status === 200, `Expected 200, got ${res.status}`);
        assert(json.data.session_status === "COMPLETED", "Expected COMPLETED status");
    });

    // 12. Cancellation Test on a secondary booking
    await runTest("POST /api/bookings/:id/cancel (Cancel flow)", async () => {
        // Create second booking to test cancel
        const createRes = await fetch(`${BASE_URL}/api/bookings`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${clientToken}` },
            body: JSON.stringify({
                instructor_id: instructorProfileId,
                session_date: bookingDateStr,
                start_time: "11:00",
                end_time: "12:00",
            }),
        });
        const createJson = await createRes.json() as any;
        const secondBookingId = createJson.data.id;

        const cancelRes = await fetch(`${BASE_URL}/api/bookings/${secondBookingId}/cancel`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${clientToken}` },
            body: JSON.stringify({ reason: "Conflict in personal schedule" }),
        });
        const cancelJson = await cancelRes.json() as any;
        assert(cancelRes.status === 200, `Expected 200, got ${cancelRes.status}`);
        assert(cancelJson.data.session_status === "CANCELLED", "Expected CANCELLED status");
    });

    // 13. Reviews & Atomic Rating Recalculation
    let reviewId = "";
    await runTest("POST /api/instructors/:id/reviews (Review completed booking)", async () => {
        const res = await fetch(`${BASE_URL}/api/reviews/instructors/${instructorProfileId}/reviews`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${clientToken}` },
            body: JSON.stringify({
                session_id: bookingId,
                rating: 5,
                review_title: "Exceptional yoga session!",
                review: "Aarav's alignment cues and pranayama pacing were transformative. Highly recommended!",
                would_recommend: true,
                anonymous: false,
            }),
        });
        const json = await res.json() as any;
        assert(res.status === 201, `Expected 201, got ${res.status}: ${JSON.stringify(json)}`);
        assert(json.data.rating === 5, "Rating mismatch");
        assert(json.instructor_stats.average_rating === 5, "Instructor average rating should be 5.0");
        assert(json.instructor_stats.total_reviews >= 1, "Expected total_reviews >= 1");
        reviewId = json.data.id;
    });

    await runTest("POST /api/instructors/:id/reviews (Rejects duplicate review on same session)", async () => {
        const res = await fetch(`${BASE_URL}/api/reviews/instructors/${instructorProfileId}/reviews`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${clientToken}` },
            body: JSON.stringify({
                session_id: bookingId,
                rating: 4,
            }),
        });
        assert(res.status === 409, `Expected 409 Conflict for duplicate review, got ${res.status}`);
    });

    await runTest("GET /api/reviews/instructors/:id/reviews (Public reviews list)", async () => {
        const res = await fetch(`${BASE_URL}/api/reviews/instructors/${instructorProfileId}/reviews`);
        const json = await res.json() as any;
        assert(res.status === 200, `Expected 200, got ${res.status}`);
        assert(json.summary.average_rating > 0, "Average rating missing");
        assert(json.data.some((r: any) => r.id === reviewId), "Review not found in list");
    });

    await runTest("PATCH /api/reviews/:id (Edit review & recalculate rating)", async () => {
        const res = await fetch(`${BASE_URL}/api/reviews/${reviewId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${clientToken}` },
            body: JSON.stringify({
                rating: 4,
                review_title: "Really great guidance!",
            }),
        });
        const json = await res.json() as any;
        assert(res.status === 200, `Expected 200, got ${res.status}`);
        assert(json.data.rating === 4, "Expected updated rating 4");
    });

    // 14. Notifications Foundation
    let notificationId = "";
    await runTest("GET /api/notifications & PATCH read-all", async () => {
        const getRes = await fetch(`${BASE_URL}/api/notifications`, {
            headers: { Authorization: `Bearer ${clientToken}` },
        });
        const getJson = await getRes.json() as any;
        assert(getRes.status === 200, `Expected 200, got ${getRes.status}`);
        assert(Array.isArray(getJson.data), "Expected array of notifications");

        if (getJson.data.length > 0) {
            notificationId = getJson.data[0].id;
            const readRes = await fetch(`${BASE_URL}/api/notifications/${notificationId}/read`, {
                method: "PATCH",
                headers: { Authorization: `Bearer ${clientToken}` },
            });
            assert(readRes.status === 200, "Mark single read failed");
        }

        const readAllRes = await fetch(`${BASE_URL}/api/notifications/read-all`, {
            method: "PATCH",
            headers: { Authorization: `Bearer ${clientToken}` },
        });
        assert(readAllRes.status === 200, "Mark all read failed");
    });

    // 15. Payment & Payout Foundation
    await runTest("POST & GET /api/payments (Payment intent & booking payment lookup)", async () => {
        const payable=await fetch(`${BASE_URL}/api/bookings`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${clientToken}`},body:JSON.stringify({instructor_id:instructorProfileId,session_date:bookingDateStr,start_time:'08:00',end_time:'09:00'})});
        assert(payable.status===201,'Payable fixture booking failed');const payableId=(await payable.json() as any).data.id;
        const intentRes = await fetch(`${BASE_URL}/api/payments/bookings/${payableId}/intent`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${clientToken}` },
            body: JSON.stringify({ payment_method: "UPI" }),
        });
        const intentJson = await intentRes.json() as any;
        assert(intentRes.status === 201, `Expected 201, got ${intentRes.status}`);
        assert(intentJson.data.amount === 1500, "Invoice amount mismatch");

        const getRes = await fetch(`${BASE_URL}/api/payments/bookings/${payableId}`, {
            headers: { Authorization: `Bearer ${clientToken}` },
        });
        const getJson = await getRes.json() as any;
        assert(getRes.status === 200, "Payment detail retrieval failed");
        assert(getJson.data.booking_id === payableId, "Booking ID mismatch");

        const payoutRes = await fetch(`${BASE_URL}/api/payments/instructor/payouts`, {
            headers: { Authorization: `Bearer ${instructorToken}` },
        });
        assert(payoutRes.status === 200, "Payouts retrieval failed");
    });

    // 16. Admin Marketplace Management
    await runTest("Admin Marketplace APIs (/api/admin/bookings, users, reviews)", async () => {
        const bRes = await fetch(`${BASE_URL}/api/admin/bookings`, {
            headers: { Authorization: `Bearer ${adminToken}` },
        });
        const bJson = await bRes.json() as any;
        assert(bRes.status === 200, `Expected 200, got ${bRes.status}`);
        assert(Array.isArray(bJson.data), "Expected bookings array");

        const uRes = await fetch(`${BASE_URL}/api/admin/users`, {
            headers: { Authorization: `Bearer ${adminToken}` },
        });
        const uJson = await uRes.json() as any;
        assert(uRes.status === 200, `Expected 200, got ${uRes.status}`);
        assert(Array.isArray(uJson.data), "Expected users array");

        const rRes = await fetch(`${BASE_URL}/api/admin/reviews`, {
            headers: { Authorization: `Bearer ${adminToken}` },
        });
        const rJson = await rRes.json() as any;
        assert(rRes.status === 200, `Expected 200, got ${rRes.status}`);
        assert(Array.isArray(rJson.data), "Expected reviews array");

        // Review moderation test
        const modRes = await fetch(`${BASE_URL}/api/admin/reviews/${reviewId}/moderate`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${adminToken}` },
            body: JSON.stringify({ review_status: "VISIBLE" }),
        });
        assert(modRes.status === 200, "Review moderation failed");
    });

    // 17. Security & Role Guards
    await runTest("Security: No JWT -> 401 on /api/clients/me", async () => {
        const res = await fetch(`${BASE_URL}/api/clients/me`);
        assert(res.status === 401, `Expected 401, got ${res.status}`);
    });

    await runTest("Security: Instructor token on Client-only endpoint -> 403", async () => {
        const res = await fetch(`${BASE_URL}/api/clients/me`, {
            headers: { Authorization: `Bearer ${instructorToken}` },
        });
        assert(res.status === 403, `Expected 403, got ${res.status}`);
    });

    await runTest("Security: Client token on Instructor-only endpoint -> 403", async () => {
        const res = await fetch(`${BASE_URL}/api/instructors/me`, {
            headers: { Authorization: `Bearer ${clientToken}` },
        });
        assert(res.status === 403, `Expected 403, got ${res.status}`);
    });

    await runTest("Security: Client token on Admin-only endpoint -> 403", async () => {
        const res = await fetch(`${BASE_URL}/api/admin/bookings`, {
            headers: { Authorization: `Bearer ${clientToken}` },
        });
        assert(res.status === 403, `Expected 403, got ${res.status}`);
    });

    // 18. Password Security Policy Validation
    const { validatePassword } = await import("../src/utils/passwordValidation");

    await runTest("Password Policy: Valid Password (Password123!) passes", async () => {
        const v = validatePassword("Password123!");
        assert(v.valid === true, "Expected valid: true");
        assert(v.errors.length === 0, "Expected 0 errors");
    });

    await runTest("Password Policy: Valid Password (Yoga@2026) passes", async () => {
        const v = validatePassword("Yoga@2026");
        assert(v.valid === true, "Expected valid: true");
        assert(v.errors.length === 0, "Expected 0 errors");
    });

    await runTest("Password Policy: Valid Password (Yogasphere@1) passes", async () => {
        const v = validatePassword("Yogasphere@1");
        assert(v.valid === true, "Expected valid: true");
    });

    await runTest("Password Policy: Valid Password exactly 8 characters (Pass123!) passes", async () => {
        const v = validatePassword("Pass123!");
        assert(v.valid === true, "Expected valid: true");
    });

    await runTest("Password Policy: Rejects under 8 characters (Pass1!)", async () => {
        const v = validatePassword("Pass1!");
        assert(v.valid === false, "Expected valid: false");
        assert(v.errors.includes("Password must be at least 8 characters"), "Expected min length error");
        assert(v.errors.length === 1, "Expected exactly 1 error for length");
    });

    await runTest("Password Policy: Rejects missing uppercase (password123!)", async () => {
        const v = validatePassword("password123!");
        assert(v.valid === false, "Expected valid: false");
        assert(v.errors.includes("Password must contain at least one uppercase letter"), "Expected uppercase error");
        assert(!v.errors.includes("Password must contain at least one lowercase letter"), "Should not report lowercase");
    });

    await runTest("Password Policy: Rejects missing lowercase (PASSWORD123!)", async () => {
        const v = validatePassword("PASSWORD123!");
        assert(v.valid === false, "Expected valid: false");
        assert(v.errors.includes("Password must contain at least one lowercase letter"), "Expected lowercase error");
    });

    await runTest("Password Policy: Rejects missing number (Password!)", async () => {
        const v = validatePassword("Password!");
        assert(v.valid === false, "Expected valid: false");
        assert(v.errors.includes("Password must contain at least one number"), "Expected number error");
    });

    await runTest("Password Policy: Rejects missing special character (Password123)", async () => {
        const v = validatePassword("Password123");
        assert(v.valid === false, "Expected valid: false");
        assert(v.errors.includes("Password must contain at least one special character"), "Expected special character error");
    });

    await runTest("Password Policy: Multiple Missing (12345678!) -> uppercase & lowercase missing", async () => {
        const v = validatePassword("12345678!");
        assert(v.valid === false, "Expected valid: false");
        assert(v.errors.includes("Password must contain at least one uppercase letter"), "Expected uppercase error");
        assert(v.errors.includes("Password must contain at least one lowercase letter"), "Expected lowercase error");
    });

    await runTest("Password Policy: Multiple Missing (PASSWORD!) -> lowercase & number missing", async () => {
        const v = validatePassword("PASSWORD!");
        assert(v.valid === false, "Expected valid: false");
        assert(v.errors.includes("Password must contain at least one lowercase letter"), "Expected lowercase error");
        assert(v.errors.includes("Password must contain at least one number"), "Expected number error");
    });

    await runTest("Password Policy: Multiple Missing (password!) -> uppercase & number missing", async () => {
        const v = validatePassword("password!");
        assert(v.valid === false, "Expected valid: false");
        assert(v.errors.includes("Password must contain at least one uppercase letter"), "Expected uppercase error");
        assert(v.errors.includes("Password must contain at least one number"), "Expected number error");
    });

    // API Integration Tests for Password Policy
    await runTest("Registration API: Rejects weak password missing special character (Password123)", async () => {
        const res = await fetch(`${BASE_URL}/api/auth/register`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                full_name: "Weak Pass User",
                email: `weak.pass.${Date.now()}@example.com`,
                password: "Password123",
                role: "CLIENT",
            }),
        });
        const json = await res.json() as any;
        assert(res.status === 400, `Expected 400, got ${res.status}`);
        assert(json.success === false, "Expected success: false");
        assert(json.message === "Password does not meet security requirements", "Expected security error message");
        assert(Array.isArray(json.errors?.password), "Expected structured errors.password array");
        assert(json.errors.password.includes("Password must contain at least one special character"), "Expected special char error in response");
    });

    await runTest("Registration API: Rejects weak password missing uppercase (password123!)", async () => {
        const res = await fetch(`${BASE_URL}/api/auth/register`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                full_name: "No Upper User",
                email: `no.upper.${Date.now()}@example.com`,
                password: "password123!",
                role: "CLIENT",
            }),
        });
        const json = await res.json() as any;
        assert(res.status === 400, `Expected 400, got ${res.status}`);
        assert(json.errors.password.includes("Password must contain at least one uppercase letter"), "Expected uppercase error");
    });

    await runTest("Registration API: Rejects short password (Pass1!)", async () => {
        const res = await fetch(`${BASE_URL}/api/auth/register`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                full_name: "Short Pass User",
                email: `short.pass.${Date.now()}@example.com`,
                password: "Pass1!",
                role: "CLIENT",
            }),
        });
        const json = await res.json() as any;
        assert(res.status === 400, `Expected 400, got ${res.status}`);
        assert(json.errors.password.includes("Password must be at least 8 characters"), "Expected length error");
    });

    await runTest("Registration API: Accepts compliant strong password (Yoga@2026)", async () => {
        const email = `strong.pass.${Date.now()}@example.com`;
        const res = await fetch(`${BASE_URL}/api/auth/register`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                full_name: "Strong Pass User",
                email,
                password: "Yoga@2026",
                role: "CLIENT",
            }),
        });
        const json = await res.json() as any;
        assert(res.status === 201, `Expected 201, got ${res.status}`);
        assert(json.success === true, "Expected success: true");
        assert(!json.user.password && !json.user.password_hash, "Password hash must never be exposed");
        createdUserIds.push(json.user.id);
    });

    await runTest("Login API: Successful authentication without complexity re-check on login", async () => {
        const res = await fetch(`${BASE_URL}/api/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                email: instructorEmail,
                password: "SecurePassword123!",
            }),
        });
        const json = await res.json() as any;
        assert(res.status === 200, `Expected 200, got ${res.status}`);
        assert(Boolean(json.token), "Expected JWT token");
    });

    // Summary
    console.log("\n==================================================");
    console.log(`TOTAL TESTS: ${results.length}`);
    console.log(`PASSED: ${results.filter((r) => r.passed).length}`);
    console.log(`FAILED: ${results.filter((r) => !r.passed).length}`);
    console.log("==================================================");

    if (results.some((r) => !r.passed)) {
        process.exitCode = 1;
    } else {
        console.log("🎉 ALL PHASE 3 MARKETPLACE & SECURITY TESTS PASSED!");
        process.exitCode = 0;
    }
}

main().catch((err) => {
    console.error("Fatal test runner error:", err.name);
    process.exitCode = 1;
}).finally(async()=>{
    if(server) await new Promise<void>(resolve=>server.close(()=>resolve()));
    try {
        for (const item of storageCleanup) await supabase.storage.from(item.bucket).remove([item.path]);
        if (createdUserIds.length) await prisma.users.deleteMany({where:{id:{in:createdUserIds}}});
        if (createdStyleIds.length) await prisma.yoga_styles.deleteMany({where:{id:{in:createdStyleIds}}});
        if (createdServiceIds.length) await prisma.services.deleteMany({where:{id:{in:createdServiceIds}}});
        if (createdConditionIds.length) await prisma.conditions.deleteMany({where:{id:{in:createdConditionIds}}});
        if (createdLanguageIds.length) await prisma.languages.deleteMany({where:{id:{in:createdLanguageIds}}});
    } catch {
        console.error("Integration fixture cleanup failed");
        process.exitCode = 1;
    }
    await prisma.$disconnect();
    await pool.end();
});
