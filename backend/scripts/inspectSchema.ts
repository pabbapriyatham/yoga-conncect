import "dotenv/config";
import { pool } from "../src/lib/prisma";

async function inspectColumns() {
    try {
        const client = await pool.connect();

        console.log("--- INSTRUCTORS COLUMNS ---");
        const instCols = await client.query(`
            SELECT column_name, data_type, is_nullable
            FROM information_schema.columns
            WHERE table_name = 'instructors'
            ORDER BY ordinal_position;
        `);
        console.table(instCols.rows);

        console.log("\n--- SESSIONS COLUMNS ---");
        const sessCols = await client.query(`
            SELECT column_name, data_type, is_nullable
            FROM information_schema.columns
            WHERE table_name = 'sessions'
            ORDER BY ordinal_position;
        `);
        console.table(sessCols.rows);

        console.log("\n--- USERS COLUMNS ---");
        const userCols = await client.query(`
            SELECT column_name, data_type, is_nullable
            FROM information_schema.columns
            WHERE table_name = 'users'
            ORDER BY ordinal_position;
        `);
        console.table(userCols.rows);

        client.release();
        process.exit(0);
    } catch (err: any) {
        console.error("Error:", err.message);
        process.exit(1);
    }
}

inspectColumns();
