import "dotenv/config";

import { GoogleGenAI } from "@google/genai";


const apiKey = process.env.gemini_key;
console.log(
  "Gemini API Key Loaded:",
  Boolean(process.env.gemini_key)
);

if (!apiKey) {
  throw new Error("GEMINI_API_KEY is missing from .env");
}

const ai = new GoogleGenAI({
  apiKey: apiKey,
});

export default ai;