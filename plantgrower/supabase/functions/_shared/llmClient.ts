// Shared LLM client — provider-agnostic per spec §10.1.
// Reads LLM_PROVIDER / LLM_MODEL / LLM_API_KEY from env.
// Default provider: Gemini. Anthropic Claude as an alternate branch.
//
// Usage:
//   const result = await callLLM({
//     images: [imageBytes],
//     systemPrompt: "...",
//     userPrompt: "...",
//     jsonSchema: identifySchema,
//     language: "en",
//   });

import { z } from "npm:zod@3";

export interface LLMCallInput {
  images: Uint8Array[];
  systemPrompt: string;
  userPrompt: string;
  jsonSchema: z.ZodTypeAny;
  language: "en" | "he";
}

const PROVIDER = Deno.env.get("LLM_PROVIDER") ?? "gemini";
const MODEL = Deno.env.get("LLM_MODEL") ?? "gemini-2.5-flash";
const API_KEY = Deno.env.get("LLM_API_KEY");

if (!API_KEY) {
  throw new Error("LLM_API_KEY is not set in Edge Function secrets.");
}

/**
 * Calls the configured LLM provider, enforces strict-JSON output,
 * validates against the given Zod schema, and retries once with a
 * corrective instruction on parse/validation failure.
 */
export async function callLLM<T>(input: LLMCallInput): Promise<T> {
  const fullPrompt = [
    input.systemPrompt,
    input.userPrompt,
    `Respond in ${input.language === "he" ? "Hebrew" : "English"}.`,
    "Return strict JSON only. No prose, no markdown code fences, no commentary.",
  ].join("\n\n");

  const raw = await dispatch(fullPrompt, input.images);
  const parsed = tryParseJSON(raw);

  const first = input.jsonSchema.safeParse(parsed);
  if (first.success) return first.data as T;

  // One corrective retry
  const retryPrompt = [
    fullPrompt,
    "Your previous response did not match the required JSON schema.",
    "Return ONLY valid JSON matching the schema exactly.",
  ].join("\n\n");
  const rawRetry = await dispatch(retryPrompt, input.images);
  const parsedRetry = tryParseJSON(rawRetry);
  const second = input.jsonSchema.safeParse(parsedRetry);
  if (second.success) return second.data as T;

  throw new Error("LLM returned invalid JSON after retry.");
}

function tryParseJSON(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    // Strip stray markdown fences just in case, then retry parse once.
    const stripped = text.replace(/```json|```/g, "").trim();
    return JSON.parse(stripped);
  }
}

async function dispatch(prompt: string, images: Uint8Array[]): Promise<string> {
  switch (PROVIDER) {
    case "gemini":
      return callGemini(prompt, images);
    case "anthropic":
      return callAnthropic(prompt, images);
    default:
      throw new Error(`Unknown LLM_PROVIDER: ${PROVIDER}`);
  }
}

async function callGemini(prompt: string, images: Uint8Array[]): Promise<string> {
  const parts = [
    { text: prompt },
    ...images.map((img) => ({
      inline_data: {
        mime_type: "image/jpeg",
        data: base64Encode(img),
      },
    })),
  ];

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${API_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: { responseMimeType: "application/json" },
      }),
    },
  );

  if (!res.ok) {
    throw new Error(`Gemini API error: ${res.status} ${await res.text()}`);
  }
  const data = await res.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
}

async function callAnthropic(prompt: string, images: Uint8Array[]): Promise<string> {
  const content = [
    { type: "text", text: prompt },
    ...images.map((img) => ({
      type: "image",
      source: {
        type: "base64",
        media_type: "image/jpeg",
        data: base64Encode(img),
      },
    })),
  ];

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": API_KEY!,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 1024,
      messages: [{ role: "user", content }],
    }),
  });

  if (!res.ok) {
    throw new Error(`Anthropic API error: ${res.status} ${await res.text()}`);
  }
  const data = await res.json();
  return data.content?.[0]?.text ?? "";
}

function base64Encode(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}
