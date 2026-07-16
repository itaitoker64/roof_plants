// generate-care-guide — spec §12
// Input:  { speciesId: string, language: "en" | "he" } (mostly internal —
//          invoked from identify-plant, but usable standalone for the
//          lazy "other language" generation trigger)
// Output: §12.1 care guide
// Side effects: writes care_guides row, idempotent per (species, language)
//               via the unique constraint in schema.sql.

import { z } from "npm:zod@3";
import { requireActiveUser, GuardError } from "../_shared/guard.ts";
import { callLLM } from "../_shared/llmClient.ts";

const inputSchema = z.object({
  speciesId: z.string().uuid(),
  language: z.enum(["en", "he"]),
});

const careGuideSchema = z.object({
  wateringIntervalDays: z.number().int().positive(),
  wateringNotes: z.string(),
  light: z.string(),
  soil: z.string(),
  humidity: z.string(),
  temperatureRange: z.string(),
  fertilizing: z.string(),
  fertilizingIntervalDays: z.number().int().positive(),
  commonIssues: z.array(z.string()),
  petToxicity: z.string(),
  difficulty: z.enum(["easy", "moderate", "hard"]),
});

Deno.serve(async (req) => {
  try {
    const { supabase } = await requireActiveUser(req);
    const body = inputSchema.parse(await req.json());

    // Already cached? Return it — never regenerate (spec §12).
    const { data: existing } = await supabase
      .from("care_guides")
      .select("data")
      .eq("species_id", body.speciesId)
      .eq("language", body.language)
      .maybeSingle();
    if (existing) {
      return Response.json(existing.data);
    }

    const { data: species, error: speciesErr } = await supabase
      .from("species")
      .select("scientific_name, common_name_en, common_name_he")
      .eq("id", body.speciesId)
      .single();
    if (speciesErr || !species) {
      throw new GuardError(404, "Species not found.");
    }

    const commonName =
      body.language === "he" ? species.common_name_he : species.common_name_en;

    const guide = await callLLM<z.infer<typeof careGuideSchema>>({
      images: [],
      systemPrompt:
        "You are a horticulturist. Produce a complete, practical care " +
        "guide for the given plant species as structured JSON matching " +
        "the schema exactly, including pet toxicity information.",
      userPrompt: `Species: ${species.scientific_name} (${commonName ?? "unknown common name"})`,
      jsonSchema: careGuideSchema,
      language: body.language,
    });

    const { error: insertErr } = await supabase.from("care_guides").insert({
      species_id: body.speciesId,
      language: body.language,
      data: guide,
    });
    // Unique constraint may fire on a race between two concurrent
    // callers — treat as success and fetch what's there.
    if (insertErr && insertErr.code !== "23505") throw insertErr;

    return Response.json(guide);
  } catch (err) {
    if (err instanceof GuardError) {
      return Response.json({ error: err.message }, { status: err.status });
    }
    console.error("generate-care-guide error:", err);
    return Response.json(
      { error: "Could not generate a care guide right now." },
      { status: 500 },
    );
  }
});
