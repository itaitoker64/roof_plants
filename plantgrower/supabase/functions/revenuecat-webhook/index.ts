// revenuecat-webhook — spec §7, §15
// NOT user-JWT authenticated — verified via a shared secret header
// configured in the RevenueCat dashboard. Upserts the subscriptions
// table so the backend can verify entitlement without trusting the
// client's local RevenueCat SDK state.

import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const WEBHOOK_SECRET = Deno.env.get("REVENUECAT_WEBHOOK_SECRET")!;

// RevenueCat event types that map to an active/trial/expired state.
// See RevenueCat webhook docs for the full event list — this covers
// the ones that matter for gating access.
const ACTIVE_EVENTS = new Set(["INITIAL_PURCHASE", "RENEWAL", "UNCANCELLATION"]);
const TRIAL_EVENTS = new Set(["TRIAL_STARTED"]);
const EXPIRED_EVENTS = new Set(["EXPIRATION"]);
const CANCELLED_EVENTS = new Set(["CANCELLATION"]);

Deno.serve(async (req) => {
  const authHeader = req.headers.get("Authorization");
  if (authHeader !== `Bearer ${WEBHOOK_SECRET}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  const payload = await req.json();
  const event = payload.event;
  if (!event?.app_user_id) {
    return new Response("Bad request", { status: 400 });
  }

  const userId = event.app_user_id; // set to the Supabase auth user id at SDK login
  const type = event.type as string;

  let status: "trial" | "active" | "expired" | "cancelled" | null = null;
  if (ACTIVE_EVENTS.has(type)) status = "active";
  else if (TRIAL_EVENTS.has(type)) status = "trial";
  else if (EXPIRED_EVENTS.has(type)) status = "expired";
  else if (CANCELLED_EVENTS.has(type)) status = "cancelled";

  if (!status) {
    // Event we don't need to act on (e.g. BILLING_ISSUE informational) —
    // acknowledge so RevenueCat doesn't retry.
    return new Response("OK", { status: 200 });
  }

  const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
  const { error } = await supabase.from("subscriptions").upsert({
    user_id: userId,
    entitlement: "premium",
    status,
    current_period_end: event.expiration_at_ms
      ? new Date(event.expiration_at_ms).toISOString()
      : null,
    updated_at: new Date().toISOString(),
  });

  if (error) {
    console.error("revenuecat-webhook upsert error:", error);
    return new Response("Internal error", { status: 500 });
  }

  return new Response("OK", { status: 200 });
});
