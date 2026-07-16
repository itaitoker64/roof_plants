// Shared request guards for paid Edge Functions:
// 1. Extracts + verifies the caller's Supabase user from the JWT.
// 2. Verifies an active subscription server-side (defense in depth —
//    never trust the client's RevenueCat state alone, per spec §7).
// 3. Enforces a per-user rate limit on paid LLM calls (§10.5).
//
// Every identify-plant / diagnose-plant / generate-care-guide call
// should run requireActiveUser() before doing any LLM work.

import { createClient, SupabaseClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

// Configurable rate limit — tune per spec §10.5.
const RATE_LIMIT_PER_MINUTE = 5;
const RATE_LIMIT_PER_DAY = 100;

export class GuardError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export interface GuardResult {
  userId: string;
  supabase: SupabaseClient; // service-role client, bypasses RLS
}

/**
 * Call at the top of every paid Edge Function.
 * Throws GuardError (with an HTTP status) on any failure — callers
 * should catch and return a clean, localized error response.
 */
export async function requireActiveUser(req: Request): Promise<GuardResult> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    throw new GuardError(401, "Missing bearer token.");
  }
  const jwt = authHeader.replace("Bearer ", "");

  // Client scoped to the caller's JWT, used only to identify the user.
  const userClient = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: userErr } = await userClient.auth.getUser(jwt);
  if (userErr || !userData?.user) {
    throw new GuardError(401, "Invalid or expired session.");
  }
  const userId = userData.user.id;

  // Service-role client for all subsequent DB work (bypasses RLS —
  // safe here because every query below is explicitly scoped to userId).
  const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

  // Verify subscription server-side — never trust client entitlement state.
  const { data: sub } = await supabase
    .from("subscriptions")
    .select("status, current_period_end")
    .eq("user_id", userId)
    .maybeSingle();

  const active =
    sub &&
    (sub.status === "trial" || sub.status === "active") &&
    (!sub.current_period_end || new Date(sub.current_period_end) > new Date());

  if (!active) {
    throw new GuardError(402, "No active subscription.");
  }

  await enforceRateLimit(supabase, userId);

  return { userId, supabase };
}

async function enforceRateLimit(supabase: SupabaseClient, userId: string) {
  const oneMinuteAgo = new Date(Date.now() - 60_000).toISOString();
  const oneDayAgo = new Date(Date.now() - 86_400_000).toISOString();

  const { count: minuteCount } = await supabase
    .from("usage_log")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .gte("created_at", oneMinuteAgo);

  if ((minuteCount ?? 0) >= RATE_LIMIT_PER_MINUTE) {
    throw new GuardError(429, "Rate limit exceeded. Try again in a minute.");
  }

  const { count: dayCount } = await supabase
    .from("usage_log")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .gte("created_at", oneDayAgo);

  if ((dayCount ?? 0) >= RATE_LIMIT_PER_DAY) {
    throw new GuardError(429, "Daily limit reached. Try again tomorrow.");
  }
}
