import { prisma } from "../src/lib/prisma";
import bcrypt from "bcrypt";
import { calculateAndSaveProfileCompletion } from "../src/utils/profileCompletion";

export async function runSeed() {
    console.log("🌱 Starting safe demo seed script for Yogasphere...");

    // Fetch existing master data sequentially
    const styles = await prisma.yoga_styles.findMany();
    const services = await prisma.services.findMany();
    const conditions = await prisma.conditions.findMany();
    const languages = await prisma.languages.findMany();

    if (styles.length === 0 || services.length === 0 || conditions.length === 0 || languages.length === 0) {
        console.error("Master catalog data missing. Aborting seed.");
        return;
    }

    const demoPasswordHash = await bcrypt.hash("Password123!", 10);

    const demoInstructors = [
        {
            email: "aarav.sharma.yoga@example.com",
            full_name: "Aarav Sharma",
            phone: "+919876543210",
            headline: "Classical Hatha & Vinyasa Flow Master | 8+ Years Experience",
            bio: "Certified Ashtanga & Hatha Yoga instructor trained in Rishikesh. Dedicated to helping clients develop strength, flexibility, breath awareness, and mental clarity through mindful movement and pranayama.",
            city: "Hyderabad",
            state: "Telangana",
            country: "India",
            teaching_mode: "HYBRID",
            experience_years: 8,
            years_teaching: 6,
            years_practicing: 12,
            hourly_rate: 1200,
            trial_session_price: 499,
            group_session_price: 400,
            corporate_session_price: 3500,
            currency: "INR",
            offers_free_trial: false,
            trial_duration_minutes: 30,
            qualification: "RYT-500 Yoga Alliance Certified",
            certification_body: "Yoga Alliance International",
            profile_photo: "https://images.unsplash.com/photo-1545205597-3d9d02c29597?auto=format&fit=crop&w=400&q=80",
            profile_banner: "https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=1200&q=80",
            profile_status: "PUBLISHED",
            featured: true,
            styleNames: ["Hatha Yoga", "Vinyasa Yoga", "Ashtanga Yoga"],
            serviceNames: ["Personal 1-on-1 Training", "Group Yoga Sessions", "Online Live Classes"],
            conditionNames: ["Back Pain", "Stress & Anxiety", "Postural Alignment"],
            languageCodes: ["en", "hi", "te"],
            availability: [
                { day_of_week: 1, start_time: new Date(1970, 0, 1, 6, 0), end_time: new Date(1970, 0, 1, 9, 0) },
                { day_of_week: 1, start_time: new Date(1970, 0, 1, 17, 0), end_time: new Date(1970, 0, 1, 20, 0) },
                { day_of_week: 3, start_time: new Date(1970, 0, 1, 6, 0), end_time: new Date(1970, 0, 1, 9, 0) },
                { day_of_week: 5, start_time: new Date(1970, 0, 1, 6, 0), end_time: new Date(1970, 0, 1, 9, 0) },
            ],
            gallery: [
                { image_url: "https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=800&q=80", caption: "Morning outdoor flow session" },
            ],
        },
        {
            email: "priya.nair.yoga@example.com",
            full_name: "Priya Nair",
            phone: "+919876543211",
            headline: "Prenatal Yoga Specialist & Therapeutic Restorative Guide",
            bio: "Specializing in prenatal, postnatal, and restorative yoga therapy. Passionate about women's wellness, hormonal balance, gentle recovery, and somatic stress release.",
            city: "Bengaluru",
            state: "Karnataka",
            country: "India",
            teaching_mode: "ONLINE",
            experience_years: 6,
            years_teaching: 5,
            years_practicing: 9,
            hourly_rate: 1500,
            trial_session_price: 0,
            group_session_price: 600,
            corporate_session_price: 4000,
            currency: "INR",
            offers_free_trial: true,
            trial_duration_minutes: 30,
            qualification: "RPYT (Registered Prenatal Yoga Teacher), MSc Yoga Therapy",
            certification_body: "SVYASA Yoga University",
            profile_photo: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=400&q=80",
            profile_banner: "https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=1200&q=80",
            profile_status: "PUBLISHED",
            featured: true,
            styleNames: ["Prenatal Yoga", "Restorative Yoga", "Yin Yoga"],
            serviceNames: ["Personal 1-on-1 Training", "Prenatal & Postnatal Yoga", "Therapeutic Yoga Consultation"],
            conditionNames: ["Prenatal Care", "Insomnia / Sleep Disorders", "PCOS / PCOD"],
            languageCodes: ["en", "hi", "kn", "ml"],
            availability: [
                { day_of_week: 2, start_time: new Date(1970, 0, 1, 10, 0), end_time: new Date(1970, 0, 1, 13, 0) },
                { day_of_week: 4, start_time: new Date(1970, 0, 1, 10, 0), end_time: new Date(1970, 0, 1, 13, 0) },
            ],
            gallery: [
                { image_url: "https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=800&q=80", caption: "Gentle prenatal stretching" },
            ],
        },
        {
            email: "vikram.singh.yoga@example.com",
            full_name: "Vikram Singh",
            phone: "+919876543212",
            headline: "Traditional Ashtanga & Breathwork Coach | Rishikesh Lineage",
            bio: "Trained in the traditional Mysore style of Ashtanga Yoga with extensive training in Pranayama and Dharana (concentration). Helping practitioners build internal heat, core stamina, and deep meditative focus.",
            city: "Rishikesh",
            state: "Uttarakhand",
            country: "India",
            teaching_mode: "OFFLINE",
            experience_years: 11,
            years_teaching: 9,
            years_practicing: 16,
            hourly_rate: 1800,
            trial_session_price: 750,
            group_session_price: 500,
            corporate_session_price: 5000,
            currency: "INR",
            offers_free_trial: false,
            trial_duration_minutes: 45,
            qualification: "Master of Yogic Science, RYT-500",
            certification_body: "Kaivalyadhama Yoga Institute",
            profile_photo: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80",
            profile_banner: "https://images.unsplash.com/photo-1545205597-3d9d02c29597?auto=format&fit=crop&w=1200&q=80",
            profile_status: "PUBLISHED",
            featured: false,
            styleNames: ["Ashtanga Yoga", "Pranayama", "Power Yoga"],
            serviceNames: ["Personal 1-on-1 Training", "Workshops & Masterclasses", "Yoga Retreats & Intensives"],
            conditionNames: ["Hypertension / High BP", "Stress & Anxiety", "Weight Management"],
            languageCodes: ["en", "hi", "sa"],
            availability: [
                { day_of_week: 1, start_time: new Date(1970, 0, 1, 7, 0), end_time: new Date(1970, 0, 1, 11, 0) },
                { day_of_week: 3, start_time: new Date(1970, 0, 1, 7, 0), end_time: new Date(1970, 0, 1, 11, 0) },
            ],
            gallery: [],
        },
        {
            email: "ananya.deshmukh.yoga@example.com",
            full_name: "Ananya Deshmukh",
            phone: "+919876543213",
            headline: "Corporate Wellness & Desk Ergonomics Yoga Expert",
            bio: "Specializing in corporate wellness programs, desk yoga, cervical spine relief, and stress mitigation for tech professionals and desk workers.",
            city: "Mumbai",
            state: "Maharashtra",
            country: "India",
            teaching_mode: "HYBRID",
            experience_years: 5,
            years_teaching: 4,
            years_practicing: 8,
            hourly_rate: 1600,
            trial_session_price: 0,
            group_session_price: 550,
            corporate_session_price: 4500,
            currency: "INR",
            offers_free_trial: true,
            trial_duration_minutes: 30,
            qualification: "Diploma in Yoga & Corporate Wellness",
            certification_body: "The Yoga Institute, Mumbai",
            profile_photo: "https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=400&q=80",
            profile_banner: "https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=1200&q=80",
            profile_status: "PUBLISHED",
            featured: false,
            styleNames: ["Hatha Yoga", "Restorative Yoga", "Kundalini Yoga"],
            serviceNames: ["Corporate Wellness Programs", "Group Yoga Sessions", "Online Live Classes"],
            conditionNames: ["Neck & Shoulder Pain", "Stress & Anxiety", "Sciatica / Lower Back"],
            languageCodes: ["en", "hi", "mr"],
            availability: [
                { day_of_week: 1, start_time: new Date(1970, 0, 1, 12, 0), end_time: new Date(1970, 0, 1, 15, 0) },
                { day_of_week: 3, start_time: new Date(1970, 0, 1, 12, 0), end_time: new Date(1970, 0, 1, 15, 0) },
            ],
            gallery: [],
        },
        {
            email: "rohit.verma.yoga@example.com",
            full_name: "Rohit Verma",
            phone: "+919876543214",
            headline: "Iyengar Yoga Practitioner | Precision Alignment & Rehabilitation",
            bio: "Utilizing props and structural precision to correct postural imbalances, rehabilitate sports injuries, and deepen asana understanding safely.",
            city: "Delhi",
            state: "Delhi",
            country: "India",
            teaching_mode: "OFFLINE",
            experience_years: 10,
            years_teaching: 7,
            years_practicing: 14,
            hourly_rate: 2000,
            trial_session_price: 800,
            group_session_price: 700,
            corporate_session_price: 6000,
            currency: "INR",
            offers_free_trial: false,
            trial_duration_minutes: 45,
            qualification: "Certified Iyengar Yoga Teacher (CIYT)",
            certification_body: "Ramamani Iyengar Memorial Yoga Institute",
            profile_photo: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80",
            profile_banner: "https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=1200&q=80",
            profile_status: "PUBLISHED",
            featured: true,
            styleNames: ["Iyengar Yoga", "Hatha Yoga"],
            serviceNames: ["Personal 1-on-1 Training", "Therapeutic Yoga Consultation"],
            conditionNames: ["Knee Pain / Arthritis", "Back Pain", "Postural Alignment"],
            languageCodes: ["en", "hi", "pa"],
            availability: [
                { day_of_week: 2, start_time: new Date(1970, 0, 1, 6, 30), end_time: new Date(1970, 0, 1, 9, 30) },
                { day_of_week: 4, start_time: new Date(1970, 0, 1, 6, 30), end_time: new Date(1970, 0, 1, 9, 30) },
            ],
            gallery: [],
        },
        {
            email: "meera.patel.yoga@example.com",
            full_name: "Meera Patel",
            phone: "+919876543215",
            headline: "Yin & Sound Healing Yoga Practitioner | Goa Studio",
            bio: "Combining deep tissue Yin Yoga stretches with Tibetan sound bowl frequencies and breath-centered relaxation for profound nervous system rejuvenation.",
            city: "Panaji",
            state: "Goa",
            country: "India",
            teaching_mode: "HYBRID",
            experience_years: 7,
            years_teaching: 5,
            years_practicing: 10,
            hourly_rate: 1400,
            trial_session_price: 500,
            group_session_price: 450,
            corporate_session_price: 3800,
            currency: "INR",
            offers_free_trial: true,
            trial_duration_minutes: 30,
            qualification: "RYT-200, Certified Sound Healing Facilitator",
            certification_body: "International Yoga Alliance",
            profile_photo: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80",
            profile_banner: "https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&w=1200&q=80",
            profile_status: "PUBLISHED",
            featured: false,
            styleNames: ["Yin Yoga", "Restorative Yoga", "Meditation & Mindfulness"],
            serviceNames: ["Personal 1-on-1 Training", "Meditation & Pranayama Sessions", "Yoga Retreats & Intensives"],
            conditionNames: ["Stress & Anxiety", "Insomnia / Sleep Disorders", "Chronic Fatigue"],
            languageCodes: ["en", "hi", "gu"],
            availability: [
                { day_of_week: 1, start_time: new Date(1970, 0, 1, 16, 0), end_time: new Date(1970, 0, 1, 19, 0) },
                { day_of_week: 3, start_time: new Date(1970, 0, 1, 16, 0), end_time: new Date(1970, 0, 1, 19, 0) },
            ],
            gallery: [],
        },
    ];

    for (const demo of demoInstructors) {
        let user = await prisma.users.upsert({
            where: { email: demo.email },
            update: {
                full_name: demo.full_name,
                phone: demo.phone,
                account_status: "ACTIVE",
                profile_photo: demo.profile_photo,
            },
            create: {
                email: demo.email,
                full_name: demo.full_name,
                phone: demo.phone,
                password_hash: demoPasswordHash,
                role: "INSTRUCTOR",
                account_status: "ACTIVE",
                profile_photo: demo.profile_photo,
            },
        });

        let instructor = await prisma.instructors.upsert({
            where: { user_id: user.id },
            update: {
                headline: demo.headline,
                bio: demo.bio,
                city: demo.city,
                state: demo.state,
                country: demo.country,
                teaching_mode: demo.teaching_mode,
                experience_years: demo.experience_years,
                years_teaching: demo.years_teaching,
                years_practicing: demo.years_practicing,
                hourly_rate: demo.hourly_rate,
                trial_session_price: demo.trial_session_price,
                group_session_price: demo.group_session_price,
                corporate_session_price: demo.corporate_session_price,
                currency: demo.currency,
                offers_free_trial: demo.offers_free_trial,
                trial_duration_minutes: demo.trial_duration_minutes,
                qualification: demo.qualification,
                certification_body: demo.certification_body,
                profile_banner: demo.profile_banner,
                profile_status: demo.profile_status,
                featured: demo.featured,
            },
            create: {
                user_id: user.id,
                headline: demo.headline,
                bio: demo.bio,
                city: demo.city,
                state: demo.state,
                country: demo.country,
                teaching_mode: demo.teaching_mode,
                experience_years: demo.experience_years,
                years_teaching: demo.years_teaching,
                years_practicing: demo.years_practicing,
                hourly_rate: demo.hourly_rate,
                trial_session_price: demo.trial_session_price,
                group_session_price: demo.group_session_price,
                corporate_session_price: demo.corporate_session_price,
                currency: demo.currency,
                offers_free_trial: demo.offers_free_trial,
                trial_duration_minutes: demo.trial_duration_minutes,
                qualification: demo.qualification,
                certification_body: demo.certification_body,
                profile_banner: demo.profile_banner,
                profile_status: demo.profile_status,
                featured: demo.featured,
            },
        });

        const matchedStyles = styles.filter((s) => demo.styleNames.includes(s.style_name));
        for (const s of matchedStyles) {
            await prisma.instructor_yoga_styles.upsert({
                where: {
                    instructor_id_yoga_style_id: {
                        instructor_id: instructor.id,
                        yoga_style_id: s.id,
                    },
                },
                create: {
                    instructor_id: instructor.id,
                    yoga_style_id: s.id,
                },
                update: {},
            });
        }

        const matchedServices = services.filter((srv) => demo.serviceNames.includes(srv.service_name));
        for (const srv of matchedServices) {
            await prisma.instructor_services.upsert({
                where: {
                    instructor_id_service_id: {
                        instructor_id: instructor.id,
                        service_id: srv.id,
                    },
                },
                create: {
                    instructor_id: instructor.id,
                    service_id: srv.id,
                },
                update: {},
            });
        }

        const matchedConditions = conditions.filter((c) => demo.conditionNames.includes(c.condition_name));
        for (const c of matchedConditions) {
            await prisma.instructor_conditions.upsert({
                where: {
                    instructor_id_condition_id: {
                        instructor_id: instructor.id,
                        condition_id: c.id,
                    },
                },
                create: {
                    instructor_id: instructor.id,
                    condition_id: c.id,
                    years_experience: Math.floor(demo.experience_years * 0.7),
                },
                update: {},
            });
        }

        const matchedLanguages = languages.filter((l) => demo.languageCodes.includes(l.language_code));
        for (const l of matchedLanguages) {
            await prisma.instructor_languages.upsert({
                where: {
                    instructor_id_language_id: {
                        instructor_id: instructor.id,
                        language_id: l.id,
                    },
                },
                create: {
                    instructor_id: instructor.id,
                    language_id: l.id,
                },
                update: {},
            });
        }

        await prisma.availability.deleteMany({
            where: { instructor_id: instructor.id },
        });
        if (demo.availability.length > 0) {
            await prisma.availability.createMany({
                data: demo.availability.map((a) => ({
                    instructor_id: instructor.id,
                    day_of_week: a.day_of_week,
                    start_time: a.start_time,
                    end_time: a.end_time,
                    is_available: true,
                })),
            });
        }

        for (const g of demo.gallery) {
            const existingG = await prisma.instructor_gallery.findFirst({
                where: { instructor_id: instructor.id, image_url: g.image_url },
            });
            if (!existingG) {
                await prisma.instructor_gallery.create({
                    data: {
                        instructor_id: instructor.id,
                        image_url: g.image_url,
                        caption: g.caption,
                    },
                });
            }
        }

        const score = await calculateAndSaveProfileCompletion(instructor.id);
        console.log(`✅ Seeded ${demo.full_name} - Completion: ${score}%`);
    }

    console.log("🌟 Demo seed completed successfully!");
}

if (require.main === module) {
    runSeed()
        .then(() => process.exit(0))
        .catch((err) => {
            console.error("Seed error:", err);
            process.exit(1);
        });
}
