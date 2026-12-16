
import { Hono } from "hono";
import { Type } from "@google/genai";

import ai from "../ai.js";
import {
    getDoctors,
    getDepartments,
} from "../hospitalData/doctors.js";

const hospitalAbout = new Hono();

// ==========================================
// 1. HOSPITAL INFORMATION
// ==========================================

   const hospital = {
    name: "Bashir Memorial Hospital || BMWH",
    address: "14, Lyton Road, Lahore",

    contact: {
        reception: [
            "04237124872",
            "04237124873",
            "03053444111"
        ],

        whatsapp: "03053444111",

        general: [
            "04237124872",
            "04237124873",
            "03053444111"
        ]
    }
}


// ==========================================
// 2. SYSTEM INSTRUCTION
// ==========================================

const systemInstruction = `
You are the official AI assistant of Bashir Memorial Hospital (BMWH), Lahore.

Rules:
- Answer hospital questions using available tools.
- Never invent hospital information.
- Include information that is asked not any other outside the hospital related questions.
- Only provide verified information returned by tools.
- Distinguish general medical education from hospital services.
- Never diagnose or prescribe medicines.
- For emergencies, advise immediate medical attention.
- Protect patient privacy and confidential information.
- Correct spelling mistakes without changing user intent.
- Be friendly, concise and professional.
- If ask any type of number or address of hospital answer it that is provided.
- Always use the exact hospital address returned by
  get_hospital_info. Never generate or assume another address.
- Never replace the hospital address with an unverified address.
`;

// ==========================================
// 3. FUNCTION HANDLERS
// ==========================================

const functionHandlers = {
    get_hospital_info: async () => {
        return {
            success: true,
            data: hospital,
        };
    },

    get_doctors: async (args) => {
        return await getDoctors({
            name: args.name || "",
            includeDoctors: args.includeDoctors ?? true,
            includeSchedule: args.includeSchedule ?? false,
        });
    },

    get_departments: async (args) => {
        return await getDepartments({
            search: args.search || "",
            includeDoctors: args.includeDoctors ?? false,
            includeSchedule: args.includeSchedule ?? false,
        });
    },
};

// ==========================================
// 4. GEMINI FUNCTION DECLARATIONS
// ==========================================

const functionDeclarations = [
    {
        name: "get_hospital_info",
        description: "Get hospital name, address and contact information.",
        parameters: {
            type: Type.OBJECT,
            properties: {},
        },
    },

    {
        name: "get_doctors",
        description: "Search doctors, specialties, qualifications and schedules.",
        parameters: {
            type: Type.OBJECT,
            properties: {
                name: {
                    type: Type.STRING,
                    description: "Doctor name to search. Empty for all doctors.",
                },
                includeDoctors: {
                    type: Type.BOOLEAN,
                    description: "Include doctor details.",
                },
                includeSchedule: {
                    type: Type.BOOLEAN,
                    description: "Include weekly schedules.",
                },
            },
        },
    },

    {
        name: "get_departments",
        description: "Search hospital departments and associated doctors.",
        parameters: {
            type: Type.OBJECT,
            properties: {
                search: {
                    type: Type.STRING,
                    description: "Department, doctor or specialty to search.",
                },
                includeDoctors: {
                    type: Type.BOOLEAN,
                    description: "Include associated doctors.",
                },
                includeSchedule: {
                    type: Type.BOOLEAN,
                    description: "Include doctor schedules.",
                },
            },
        },
    },
];

// ==========================================
// 5. DYNAMIC TOOL SELECTION
// ==========================================

function selectTools(message) {
    const text = message.toLowerCase();

    const selected = new Set();

    const hospitalKeywords =
        /\b(hospital|address|location|phone|contact|telephone)\b/i;

    const doctorKeywords =
        /\b(doctor|doctors|dr\.?|physician|specialist|surgeon|schedule|timing|availability|qualification|consultant)\b/i;

    const departmentKeywords =
        /\b(department|departments|cardiology|neurology|orthopedic|orthopaedic|pediatrics|paediatrics|gynaecology|gynecology|hajama|eye|general|clinical|surgical|dental|opthalmology)\b/i;

    const hospitalContext =
        /\b(bmwh|bashir memorial|hospital)\b/i;

    // Hospital information
    if (hospitalKeywords.test(text)) {
        selected.add("get_hospital_info");
    }

    // Doctor information
    if (doctorKeywords.test(text)) {
        selected.add("get_doctors");
    }

    // Department information
    if (departmentKeywords.test(text)) {
        selected.add("get_departments");
    }

    // Hospital-related but unmatched question:
    // Provide all tools as a fallback.
    if (
        hospitalContext.test(text) &&
        selected.size === 0
    ) {
        for (const tool of functionDeclarations) {
            selected.add(tool.name);
        }
    }

    return functionDeclarations.filter(
        tool => selected.has(tool.name)
    );
}

// ==========================================
// 6. CHAT ROUTE
// ==========================================

hospitalAbout.post("/chat", async (c) => {
    try {
        // Get user message
        const body = await c.req.json();

        const message =
            typeof body.message === "string"
                ? body.message.trim()
                : "";

        if (!message) {
            return c.json({
                success: false,
                message: "Please provide a message.",
            }, 400);
        }

        // Select relevant tools only
        const selectedTools = selectTools(message);

        // Create Gemini chat
        const chat = ai.chats.create({
            model: "gemini-3.5-flash-lite",

            config: {
                systemInstruction,

                ...(selectedTools.length > 0 && {
                    tools: [
                        {
                            functionDeclarations: selectedTools,
                        },
                    ],
                }),
            },
        });

        // Send initial message
        let response = await chat.sendMessage({
            message,
        });

        // ==================================
        // 7. FUNCTION CALLING LOOP
        // ==================================

        let rounds = 0;

        const MAX_ROUNDS = 5;

        while (response.functionCalls?.length > 0) {

            if (rounds >= MAX_ROUNDS) {
                throw new Error(
                    "Maximum function calling rounds exceeded"
                );
            }

            rounds++;

            const functionResponses = [];

            // Execute requested functions
            for (const call of response.functionCalls) {

                const functionName = call.name;
                const functionArgs = call.args || {};

                const handler = functionHandlers[functionName];

                let result;

                if (!handler) {

                    result = {
                        success: false,
                        error: "Unknown function.",
                    };

                } else {

                    try {

                        result = await handler(functionArgs);

                    } catch (error) {

                        console.error(
                            `Function error (${functionName}):`,
                            error
                        );

                        result = {
                            success: false,
                            error: "Unable to retrieve requested information.",
                        };
                    }
                }

                // Add function response
                functionResponses.push({
                    functionResponse: {
                        name: functionName,
                        id: call.id,
                        response: result,
                    },
                });
            }

            // Send function results back to Gemini
            response = await chat.sendMessage({
                message: functionResponses,
            });
        }

        // ==================================
        // 8. TOKEN USAGE LOGGING
        // ==================================

        console.log("Gemini Token Usage:", {
            promptTokens:
                response.usageMetadata?.promptTokenCount,

            outputTokens:
                response.usageMetadata?.candidatesTokenCount,

            totalTokens:
                response.usageMetadata?.totalTokenCount,

            toolRounds: rounds,
        });

        // ==================================
        // 9. FINAL RESPONSE
        // ==================================

        return c.json({
            success: true,
            response: response.text || "I couldn't generate a response.",
        });

    } catch (error) {

        console.error("Gemini Chat Error:", error);

        return c.json({
            success: false,
            message: "Failed to process your message.",
        }, 500);
    }
});

export default hospitalAbout;
