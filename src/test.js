import { Hono } from "hono";
import db from "./db.js";

const test = new Hono();

test.get("/", async (c) => {
    try {
        const result = await db.query(
            "SELECT NOW() AS current_time, current_database() AS database"
        );

        return c.json({
            success: true,
            message: "Database connected successfully",
            data: result.rows[0],
        });

    } catch (error) {
        console.error("Database Error:", error);

        return c.json({
            success: false,
            message: "Database query failed",
            error: error.message,
        }, 500);
    }
});

export default test;