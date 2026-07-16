// Typed wrappers around the Supabase Edge Functions, with error
// mapping so screens can show the right localized message for
// rate limits (§10.5) and the subscription gate (§7) instead of a
// generic failure.

import { supabase } from "./supabase";
import type { AppLocale } from "@/i18n";
import type { CareGuide, DiagnoseResult, IdentifyResult } from "./types";

export type ApiErrorKind =
  | "rateLimited"
  | "subscriptionRequired"
  | "generic";

export class ApiError extends Error {
  constructor(
    public kind: ApiErrorKind,
    message: string,
  ) {
    super(message);
  }
}

async function invoke<T>(fn: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke<T>(fn, { body });
  if (error) {
    // supabase-js surfaces non-2xx as FunctionsHttpError with the
    // Response attached under `context`.
    const response: Response | undefined = (error as { context?: Response }).context;
    const status = response?.status;
    let serverMessage = "";
    try {
      const parsed = await response?.json();
      serverMessage = parsed?.error ?? "";
    } catch {
      // ignore — fall through to generic
    }
    if (status === 429) throw new ApiError("rateLimited", serverMessage);
    if (status === 402) throw new ApiError("subscriptionRequired", serverMessage);
    throw new ApiError("generic", serverMessage || error.message);
  }
  if (data == null) throw new ApiError("generic", "Empty response");
  return data;
}

export function identifyPlant(imagePath: string, language: AppLocale) {
  return invoke<IdentifyResult>("identify-plant", { imagePath, language });
}

export function diagnosePlant(
  imagePath: string,
  language: AppLocale,
  plantId?: string,
) {
  return invoke<DiagnoseResult>("diagnose-plant", {
    imagePath,
    language,
    ...(plantId ? { plantId } : {}),
  });
}

export function generateCareGuide(speciesId: string, language: AppLocale) {
  return invoke<CareGuide>("generate-care-guide", { speciesId, language });
}

export function deleteAccount() {
  return invoke<{ success: boolean }>("delete-account", {});
}

/** Maps an unknown error to the i18n key under `errors.` to show. */
export function errorMessageKey(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.kind === "rateLimited") {
      return err.message.toLowerCase().includes("daily")
        ? "errors.dailyLimitReached"
        : "errors.rateLimited";
    }
    if (err.kind === "subscriptionRequired") return "errors.subscriptionRequired";
  }
  return "errors.generic";
}
