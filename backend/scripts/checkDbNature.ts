import "dotenv/config";
import { prisma } from "../src/lib/prisma";

async function check() {
    try {
        const userCount = await prisma.users.count();
        const instructorCount = await prisma.instructors.count();
        const bookingCount = await prisma.sessions.count();
        const instructorsWithoutTimezone = await prisma.instructors.count({ where: { timezone: null } });
        const historicalBookingsWithoutCanonicalInstants = await prisma.sessions.count({
            where: { start_at: null, end_at: null, timezone: null },
        });
        const blockedDateCount = await prisma.instructor_blocked_dates.count();

        console.log("Database record counts:");
        console.log(`- Users: ${userCount}`);
        console.log(`- Instructors: ${instructorCount}`);
        console.log(`- Sessions/Bookings: ${bookingCount}`);
        console.log(`- Instructors requiring timezone confirmation: ${instructorsWithoutTimezone}`);
        console.log(`- Preserved historical bookings without inferred timezone: ${historicalBookingsWithoutCanonicalInstants}`);
        console.log(`- Blocked dates: ${blockedDateCount}`);

        if (userCount === 0) {
            console.log("\n✓ Database appears to be empty (safe for testing)");
        } else {
            console.log("\n⚠ Database contains records (may be production or development data)");
        }

        await prisma.$disconnect();
    } catch (err: any) {
        console.error("Error:", err.message);
        process.exit(1);
    }
}

check();
