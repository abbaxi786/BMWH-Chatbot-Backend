
import "dotenv/config";

import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { cors } from "hono/cors";

import hospitalAbout from "./chat/chat.js";
import test from "./test.js";
import { messageLimit } from "./message_limit.js";

const app = new Hono();

// CORS middleware
app.use(
    "/api/*",
    cors({
        origin: process.env.allowed_origins
            ? process.env.allowed_origins.split(",").map(origin => origin.trim())
            : "*",
        allowMethods: ["GET", "POST", "OPTIONS"],
        allowHeaders: [
            "Content-Type",
            "Authorization"
        ],
    })
);

// Root route
app.get("/", (c) => c.text("Hono!"));

// Apply IP-based rate limit to POST requests
app.use("/api/*", async (c, next) => {
    if (c.req.method === "POST") {
        return messageLimit(c, next);
    }

    await next();
});

// Routes
app.route("/api", hospitalAbout);
app.route("/test", test);

// Start server
serve({
    fetch: app.fetch,
    port: Number(process.env.PORT) || 8000,
    hostname: "0.0.0.0",
});

console.log(
    "The server is running on port " +
    (Number(process.env.PORT) || 8000)
);

export default app;
