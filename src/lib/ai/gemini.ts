import { GoogleGenAI } from "@google/genai";

if (typeof window !== "undefined") {
  throw new Error("Security violation: Gemini client must only run on the server.");
}

let cachedClient: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI {
  if (cachedClient) {
    return cachedClient;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing in environment configuration.");
  }

  cachedClient = new GoogleGenAI({ apiKey });
  return cachedClient;
}

export const ai = new Proxy({} as GoogleGenAI, {
  get(_target, prop, receiver) {
    const client = getGeminiClient();
    return Reflect.get(client, prop, receiver);
  },
});
