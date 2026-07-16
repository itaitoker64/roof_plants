// identify-plant — spec §8
// Input:  { imagePath: string, language: "en" | "he" }
// Output: §8.3 identification result
// Side effects: ensures species + care guide exist; writes
//               identifications row + usage_log row.

import { z } from "npm:zod@3";
import { requireActiveUser, GuardError } from "../_shared/guard.ts";
import { callLLM } from "../_shared/llmClient.ts";

const inputSchema = z.object({
  imagePath: z.string(),
  language: z.enum(["en", "he"]),
});

const resultSchema = z.object({
  isPlant: z.boolean(),
  confidence: z.number().min(0).max(1),
  primary: z
    .object({
      scientificName: z.string(),
      commonName: z.string(),
      shortDescription: z.string(),
    })
    .nullable(),
  alternatives: z.array(
    z.object({
      scientificName: z.string(),
      commonName: z.string(),
      confidence: z.number(),
    }),
  ),
});

Deno.serve(async (req) => {
  try {
    const { userId, supabase } = await requireActiveUser(req);
    const body = inputSchema.parse(await req.json());

    // Load the image from private Storage.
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
        "You are a botanist. Identify the plant in the image. " +
        "If no plant is visible, set isPlant=false and primary=null. " +
        "Return up to 3 alternatives ranked by confidence.",
      userPrompt: "Identify this plant.",
      jsonSchema: resultSchema,
      language: body.language,
    });

    let speciesId: string | null = null;

    if (llmResult.isPlant && llmResult.primary) {
      // Ensure species row exists (upsert by scientific_name).
      const { data: species, error: speciesErr } = await supabase
        .from("species")
        .upsert(
          {
            scientific_name: llmResult.primary.scientificName,
            [`common_name_${body.language}`]: llmResult.primary.commonName,
          },
          { onConflict: "scientific_name", ignoreDuplicates: false },
        )
        .select("id")
        .single();
      if (speciesErr) throw speciesErr;
      speciesId = species.id;

      // Ensure a care guide exists for this language — fire and forget
      // is NOT safe here (spec says "ensures... generating it if missing"),
      // so we call the generator function inline and await it.
      const { data: existingGuide } = await supabase
        .from("care_guides")
        .select("id")
        .eq("species_id", speciesId)
        .eq("language", body.language)
        .maybeSingle();

      if (!existingGuide) {
        await supabase.functions.invoke("generate-care-guide", {
          body: { speciesId, language: body.language },
        });
      }
    }

    // Log the identification.
    const { error: insertErr } = await supabase.from("identifications").insert({
      user_id: userId,
      photo_url: body.imagePath,
      result: llmResult,
      chosen_species_id: speciesId,
      confidence: llmResult.confidence,
    });
    if (insertErr) throw insertErr;

    await supabase.from("usage_log").insert({ user_id: userId, kind: "identify" });

    return Response.json({ ...llmResult, speciesId });
  } catch (err) {
    if (err instanceof GuardError) {
      return Response.json({ error: err.message }, { status: err.status });
    }
    console.error("identify-plant error:", err);
    return Response.json(
      { error: "Something went wrong identifying this plant. Please try again." },
      { status: 500 },
    );
  }
});
