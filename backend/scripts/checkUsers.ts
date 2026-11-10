import "dotenv/config";
import { prisma } from "../src/lib/prisma";

async function check() {
    try {
        const users = await prisma.users.findMany({
            select: {
                id: true,
                email: true,
                role: true,
                account_status: true,
                created_at: true
            }
        });

        console.log("Current users in database:");
        for (const u of users) {
            console.log(`- ${u.email} (${u.role}, ${u.account_status}) created: ${u.created_at}`);
        }

        await prisma.$disconnect();
    } catch (err: any) {
        console.error("Error:", err.message);
        process.exit(1);
    }
}

check();
