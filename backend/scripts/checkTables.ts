import "dotenv/config";
import { pool } from "../src/lib/prisma";

async function checkTables() {
    try {
        const client = await pool.connect();
        const res = await client.query(`
            SELECT table_name
            FROM information_schema.tables
            WHERE table_schema = 'public'
            ORDER BY table_name;
        `);
        console.log("Existing tables in public schema:");
        console.table(res.rows.map(r => r.table_name));
        client.release();
        process.exit(0);
    } catch (err: any) {
        console.error("Error:", err.message);
        process.exit(1);
    }
}

checkTables();
