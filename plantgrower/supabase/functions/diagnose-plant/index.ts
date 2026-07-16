// diagnose-plant — spec §9
// Input:  { imagePath: string, plantId?: string, language: "en" | "he" }
// Output: §9.3 diagnosis result
// Side effects: writes diagnoses row; if plantId given, updates
//               plants.health_status + writes a journal_entries row
//               of type "diagnosis"; writes usage_log row.

import { z } from "npm:zod@3";
import { requireActiveUser, GuardError } from "../_shared/guard.ts";
import { callLLM } from "../_shared/llmClient.ts";

const inputSchema = z.object({
  imagePath: z.string(),
  plantId: z.string().uuid().optional(),
  language: z.enum(["en", "he"]),
});

const resultSchema = z.object({
  healthStatus: z.enum(["thriving", "needs_care", "dying"]),
  summary: z.string(),
  issues: z.array(
    z.object({
      type: z.enum([
        "underwatering",
        "overwatering",
        "pest",
        "disease",
        "light",
        "nutrient",
        "other",
      ]),
      label: z.string(),
      severity: z.enum(["low", "medium", "high"]),
      evidence: z.string(),
    }),
  ),
  recommendedActions: z.array(z.string()),
});

Deno.serve(async (req) => {
  try {
    const { userId, supabase } = await requireActiveUser(req);
    const body = inputSchema.parse(await req.json());

    // If plantId is given, confirm it belongs to this user before
    // touching anything (defense in depth beyond RLS).
    if (body.plantId) {
      const { data: plant, error: plantErr } = await supabase
        .from("plants")
        .select("id")
        .eq("id", body.plantId)
        .eq("user_id", userId)
        .maybeSingle();
      if (plantErr || !plant) {
        throw new GuardError(404, "Plant not found.");
      }
    }

    const { data: imageBlob, error: dlErr } = await supabase.storage
      .from("plant-photos")
      .download(body.imagePath);
    if (dlErr || !imageBlob) {
      throw new GuardError(400, "Could not load the uploaded photo.");
    }
    const imageBytes = new Uint8Array(await imageBlob.arrayBuffer());

    const llmResult = await callLLM<z.infer<typeof resultSchema>>({
      images: [imageBytes],
      systemPrompt:
        "Assess this plant's health from the image. Classify overall " +
        "status as thriving, needs_care, or dying. List concrete issues " +
        "with severity and specific corrective actions.",
      userPrompt: "Diagnose this plant's health.",
      jsonSchema: resultSchema,
      language: body.language,
    });

    const { error: insertErr } = await supabase.from("diagnoses").insert({
      user_id: userId,
      plant_id: body.plantId ?? null,
      photo_url: body.imagePath,
      result: llmResult,
      status_result: llmResult.healthStatus,
    });
    if (insertErr) throw insertErr;

    if (body.plantId) {
      const { error: updateErr } = await supabase
        .from("plants")
        .update({ health_status: llmResult.healthStatus })
        .eq("id", body.plantId)
        .eq("user_id", userId);
      if (updateErr) throw updateErr;

      const { error: journalErr } = await supabase.from("journal_entries").insert({
        user_id: userId,
        plant_id: body.plantId,
        type: "diagnosis",
        note: llmResult.summary,
        photo_url: body.imagePath,
      });
      if (journalErr) throw journalErr;
    }

    await supabase.from("usage_log").insert({ user_id: userId, kind: "diagnose" });

    return Response.json(llmResult);
  } catch (err) {
    if (err instanceof GuardError) {
      return Response.json({ error: err.message }, { status: err.status });
    }
    console.error("diagnose-plant error:", err);
    return Response.json(
      { error: "Something went wrong diagnosing this plant. Please try again." },
      { status: 500 },
    );
  }
});
