import { z } from "zod";
import { getGeminiClient } from "./gemini";
import { parseJson } from "./utils/parseJson";
import { sanitizeErrorMessageForLog } from "@/lib/security/logSanitizer";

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

export interface GeminiLikeClient {
  models: {
    generateContent: (params: {
      model: string;
      contents: string;
      config?: {
        responseMimeType?: string;
        temperature?: number;
      };
    }) => Promise<{
      text?: string | null;
      usageMetadata?: {
        promptTokenCount?: number;
        candidatesTokenCount?: number;
      };
    }>;
  };
}

export interface GenerateStructuredOptions<T> {
  taskName: string;
  prompt: string;
  schema: z.ZodType<T>;
  model?: string;
  temperature?: number;
  timeoutMs?: number;
  totalBudgetMs?: number;
  retries?: number;
  client?: GeminiLikeClient;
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
  "gemini-3.5-flash",
  "gemini-3.5-flash-lite",
  "gemini-3-flash-preview",
] as const;

function shouldAdvanceModel(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("503") ||
    lower.includes("404") ||
    lower.includes("not_found") ||
    lower.includes("no longer available") ||
    lower.includes("unavailable") ||
    lower.includes("high demand") ||
    lower.includes("overloaded") ||
    lower.includes("429") ||
    lower.includes("resource_exhausted") ||
    lower.includes("timed out")
  );
}

function isFatalAuthOrConfigError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("api_key_invalid") ||
    lower.includes("permission_denied") ||
    lower.includes("missing gemini_api_key")
  );
}

export async function generateStructuredGeminiJson<T>({
  taskName,
  prompt,
  schema,
  model = "gemini-2.5-flash",
  temperature = 0.4,
  timeoutMs = 15_000,
  totalBudgetMs = 34_000,
  retries = 1,
  client,
}: GenerateStructuredOptions<T>): Promise<T> {
  const ai = client ?? getGeminiClient();
  const budgetDeadline = Date.now() + totalBudgetMs;
  let lastError: Error | null = null;
  const modelChain = [model, ...FALLBACK_GEMINI_MODELS].filter(
    (m, i, arr) => arr.indexOf(m) === i
  );
  let activeModelIndex = 0;
  const maxAttempts = Math.max(retries + 1, modelChain.length + 1);

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const remainingBudgetMs = budgetDeadline - Date.now();
    if (remainingBudgetMs < 3_000) {
      lastError =
        lastError ??
        new Error(`Gemini[${taskName}] exhausted total time budget (${totalBudgetMs}ms).`);
      break;
    }

    const attemptTimeoutMs = Math.min(timeoutMs, Math.max(3_000, remainingBudgetMs - 500));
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
        attemptTimeoutMs,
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
        `[AI] task=${taskName} model=${activeModel} attempt=${attempt + 1}/${maxAttempts} status=error latencyMs=${Date.now() - startedAt} message=${sanitizeErrorMessageForLog(lastError)}`
      );

      if (isFatalAuthOrConfigError(lastError.message)) {
        break;
      }

      const advanceModel = shouldAdvanceModel(lastError.message);
      if (advanceModel && activeModelIndex + 1 < modelChain.length) {
        activeModelIndex += 1;
        await new Promise((r) => setTimeout(r, 250));
        continue;
      }

      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
      } else if (advanceModel && attempt + 1 < maxAttempts) {
        await new Promise((r) => setTimeout(r, 500));
      } else {
        break;
      }
    }
  }

  throw lastError ?? new Error(`Gemini[${taskName}] failed.`);
}
