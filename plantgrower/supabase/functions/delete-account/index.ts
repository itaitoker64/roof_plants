// delete-account — not enumerated in the spec's §15 table, but
// required by §18 ("account deletion removes the user's data,
// required by both app stores"). Added here to close a gap flagged
// in review: deleting auth.users cascades through Postgres rows
// (see schema.sql `on delete cascade`), but Storage objects are a
// separate system and must be cleaned up explicitly.
//
// Input: none (identity comes from the caller's JWT).
// Side effects: deletes all objects under plant-photos/{user_id}/,
//               then deletes the auth user (cascades all DB rows).

import { createClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

Deno.serve(async (req) => {
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return Response.json({ error: "Missing bearer token." }, { status: 401 });
    }
    const jwt = authHeader.replace("Bearer ", "");

    const userClient = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser(jwt);
    if (userErr || !userData?.user) {
      return Response.json({ error: "Invalid or expired session." }, { status: 401 });
    }
    const userId = userData.user.id;

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

    // 1. Delete all Storage objects under this user's folder.
    const { data: files, error: listErr } = await admin.storage
      .from("plant-photos")
      .list(userId, { limit: 1000 });
    if (listErr) throw listErr;

    if (files && files.length > 0) {
      const paths = files.map((f) => `${userId}/${f.name}`);
      const { error: removeErr } = await admin.storage.from("plant-photos").remove(paths);
      if (removeErr) throw removeErr;
    }

    // 2. Delete the auth user — cascades through profiles, plants,
    //    identifications, diagnoses, journal_entries, reminders,
    //    subscriptions, usage_log via `on delete cascade`.
    const { error: deleteErr } = await admin.auth.admin.deleteUser(userId);
    if (deleteErr) throw deleteErr;

    return Response.json({ success: true });
  } catch (err) {
    console.error("delete-account error:", err);
    return Response.json(
      { error: "Could not delete your account right now. Please try again." },
      { status: 500 },
    );
  }
});
