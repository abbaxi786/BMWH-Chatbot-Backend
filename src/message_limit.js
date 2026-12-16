
import { getConnInfo } from "@hono/node-server/conninfo";

const deviceMessages = new Map();

const MESSAGE_LIMIT = parseInt(process.env.message_limit) || 5;
const TIME_WINDOW = Math.max(1, Number.parseInt(process.env.time_window, 10) || 1) * 60 * 1000;

function getClientIP(c) {
    const forwardedFor = c.req.header("x-forwarded-for");
    const connInfo = getConnInfo(c);

    return (
        forwardedFor?.split(",")[0]?.trim() ||
        c.req.header("x-real-ip") ||
        connInfo.remote.address ||
        "unknown"
    );
}

function formatTime(seconds) {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;

    if (minutes > 0) {
        return `${minutes} minute${minutes !== 1 ? "s" : ""} and ${remainingSeconds} second${remainingSeconds !== 1 ? "s" : ""}`;
    }

    return `${remainingSeconds} seconds`;
}

export async function messageLimit(c, next) {
    const ip = getClientIP(c);

    if (ip === "unknown") {
        return c.json({
            success: false,
            code: "IP_NOT_FOUND",
            message: "Unable to identify client IP."
        }, 400);
    }

    const now = Date.now();

    let device = deviceMessages.get(ip);

    if (!device || now - device.startTime >= TIME_WINDOW) {
        device = {
            count: 0,
            startTime: now
        };
    }

    if (device.count >= MESSAGE_LIMIT) {
        const remainingTime = Math.ceil(
            (TIME_WINDOW - (now - device.startTime)) / 1000
        );

        return c.json({
            success: false,
            code: "MESSAGE_LIMIT_EXCEEDED",
            message: `You have reached your message limit of ${MESSAGE_LIMIT} messages. Please try again in ${formatTime(remainingTime)}.`,
            retryAfter: remainingTime,
            remaining: 0
        }, 429);
    }

    device.count++;

    deviceMessages.set(ip, device);

    console.log(
        `IP: ${ip} | Messages: ${device.count}/${MESSAGE_LIMIT}`
    );

    await next();
}
