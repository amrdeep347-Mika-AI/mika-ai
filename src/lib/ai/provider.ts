import { z } from "zod";
import { getGeminiClient } from "./gemini";
import { parseJson } from "./utils/parseJson";

if (typeof window !== "undefined") {
  throw new Error("Security violation: AI provider must only run on the server.");
}

export interface AiUsageTelemetry {
  requestsTotal: number;
  requestsFailed: number;
  cacheHits: number;
  totalPromptTokens: number;
  totalOutputTokens: number;
  lastUpdatedAt: string | null;
}

const globalForAiTelemetry = globalThis as typeof globalThis & {
  __mikaAiTelemetry?: AiUsageTelemetry;
};

const telemetry: AiUsageTelemetry =
  globalForAiTelemetry.__mikaAiTelemetry ?? {
    requestsTotal: 0,
    requestsFailed: 0,
    cacheHits: 0,
    totalPromptTokens: 0,
    totalOutputTokens: 0,
    lastUpdatedAt: null,
  };

if (!globalForAiTelemetry.__mikaAiTelemetry) {
  globalForAiTelemetry.__mikaAiTelemetry = telemetry;
}

export function recordLessonCacheHit(): void {
  telemetry.cacheHits += 1;
  telemetry.lastUpdatedAt = new Date().toISOString();
}

export function getAiUsageSnapshot(): AiUsageTelemetry {
  return { ...telemetry };
}

export interface GenerateStructuredOptions<T> {
  taskName: string;
  prompt: string;
  schema: z.ZodType<T>;
  model?: string;
  temperature?: number;
  timeoutMs?: number;
  retries?: number;
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`${label} timed out after ${timeoutMs}ms.`));
    }, timeoutMs);

    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export async function generateStructuredGeminiJson<T>({
  taskName,
  prompt,
  schema,
  model = "gemini-2.5-flash",
  temperature = 0.4,
  timeoutMs = 28_000,
  retries = 1,
}: GenerateStructuredOptions<T>): Promise<T> {
  const ai = getGeminiClient();
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= retries; attempt++) {
    const startedAt = Date.now();
    telemetry.requestsTotal += 1;
    telemetry.lastUpdatedAt = new Date().toISOString();

    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            temperature,
          },
        }),
        timeoutMs,
        `Gemini[${taskName}]`
      );

      const usage = (
        response as {
          usageMetadata?: {
            promptTokenCount?: number;
            candidatesTokenCount?: number;
          };
        }
      ).usageMetadata;

      if (usage?.promptTokenCount) {
        telemetry.totalPromptTokens += usage.promptTokenCount;
      }
      if (usage?.candidatesTokenCount) {
        telemetry.totalOutputTokens += usage.candidatesTokenCount;
      }

      const rawText = (response.text ?? "").trim();
      if (!rawText) {
        throw new Error(`Gemini[${taskName}] returned an empty response.`);
      }

      const parsed = parseJson<unknown>(rawText);
      const validated = schema.safeParse(parsed);
      if (!validated.success) {
        throw new Error(`Gemini[${taskName}] failed schema validation.`);
      }

      console.info(
        `[AI] task=${taskName} model=${model} status=ok latencyMs=${Date.now() - startedAt} promptTokens=${usage?.promptTokenCount ?? 0} outputTokens=${usage?.candidatesTokenCount ?? 0}`
      );

      return validated.data;
    } catch (err) {
      telemetry.requestsFailed += 1;
      lastError = err instanceof Error ? err : new Error("Unknown AI generation error.");

      console.warn(
        `[AI] task=${taskName} attempt=${attempt + 1}/${retries + 1} status=error latencyMs=${Date.now() - startedAt} message=${lastError.message}`
      );

      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
      }
    }
  }

  throw lastError ?? new Error(`Gemini[${taskName}] failed.`);
}
