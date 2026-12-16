import pg from "pg";
import "dotenv/config";

const { Pool } = pg;

const pool = new Pool({
    connectionString: process.env.neon_db,
    ssl: {
        rejectUnauthorized: false,
    },
});

pool.on("error", (err) => {
    console.error("Database pool error:", err);
});

export default pool;