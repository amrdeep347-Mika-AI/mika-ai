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

const FALLBACK_GEMINI_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
] as const;

function isModelCapacityError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("503") ||
    lower.includes("unavailable") ||
    lower.includes("high demand") ||
    lower.includes("overloaded") ||
    lower.includes("429") ||
    lower.includes("resource_exhausted")
  );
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
  const modelChain = [model, ...FALLBACK_GEMINI_MODELS].filter(
    (m, i, arr) => arr.indexOf(m) === i
  );
  let activeModelIndex = 0;
  const maxAttempts = Math.max(retries + 1, modelChain.length);

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const startedAt = Date.now();
    const activeModel =
      modelChain[Math.min(activeModelIndex, modelChain.length - 1)];
    telemetry.requestsTotal += 1;
    telemetry.lastUpdatedAt = new Date().toISOString();

    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model: activeModel,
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
        `[AI] task=${taskName} model=${activeModel} status=ok latencyMs=${Date.now() - startedAt} promptTokens=${usage?.promptTokenCount ?? 0} outputTokens=${usage?.candidatesTokenCount ?? 0}`
      );

      return validated.data;
    } catch (err) {
      telemetry.requestsFailed += 1;
      lastError = err instanceof Error ? err : new Error("Unknown AI generation error.");

      console.warn(
        `[AI] task=${taskName} model=${activeModel} attempt=${attempt + 1}/${maxAttempts} status=error latencyMs=${Date.now() - startedAt} message=${lastError.message}`
      );

      const capacityFailure = isModelCapacityError(lastError.message);
      if (capacityFailure && activeModelIndex + 1 < modelChain.length) {
        activeModelIndex += 1;
        await new Promise((r) => setTimeout(r, 350));
        continue;
      }

      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
      } else {
        break;
      }
    }
  }

  throw lastError ?? new Error(`Gemini[${taskName}] failed.`);
}
