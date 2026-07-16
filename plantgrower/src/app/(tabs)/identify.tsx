// Identify tab — spec §8. Photo → upload to private Storage →
// identify-plant Edge Function → result card → optional "Add to
// My Plants" which creates the plants row.

import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { supabase } from "@/lib/supabase";
import { identifyPlant, errorMessageKey } from "@/lib/api";
import { pickPhoto, takePhoto, uploadPhoto, type PickedPhoto } from "@/lib/photos";
import { useUserId } from "@/providers/AuthProvider";
import { Body, Button, Caption, Card, ErrorText, Title } from "@/components/ui";
import type { CareGuide, IdentifyResult } from "@/lib/types";
import type { AppLocale } from "@/i18n";
import { colors, radii, spacing } from "@/theme/tokens";

type Phase = "idle" | "working" | "result";

export default function Identify() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const userId = useUserId();

  const [phase, setPhase] = useState<Phase>("idle");
  const [photo, setPhoto] = useState<PickedPhoto | null>(null);
  const [imagePath, setImagePath] = useState<string | null>(null);
  const [result, setResult] = useState<IdentifyResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);

  const run = async (source: "camera" | "library") => {
    setError(null);
    try {
      const picked = source === "camera" ? await takePhoto() : await pickPhoto();
      if (!picked) return;
      setPhoto(picked);
      setPhase("working");
      const path = await uploadPhoto(userId, picked);
      setImagePath(path);
      const res = await identifyPlant(path, i18n.language as AppLocale);
      setResult(res);
      setPhase("result");
    } catch (err) {
      if (err instanceof Error && err.message === "photoPermission") {
        setError(t("errors.photoPermission"));
      } else {
        setError(t(errorMessageKey(err)));
      }
      setPhase("idle");
    }
  };

  const reset = () => {
    setPhase("idle");
    setPhoto(null);
    setImagePath(null);
    setResult(null);
    setError(null);
    setAdded(false);
  };

  const addToMyPlants = async () => {
    if (!result?.speciesId) return;
    setAdding(true);
    setError(null);
    try {
      // Pull the watering interval from the (freshly generated) care
      // guide when available, so reminders have a sensible default.
      const { data: guide } = await supabase
        .from("care_guides")
        .select("data")
        .eq("species_id", result.speciesId)
        .eq("language", i18n.language)
        .maybeSingle();
      const intervalDays = (guide?.data as CareGuide | undefined)?.wateringIntervalDays ?? null;

      const { error: insertErr } = await supabase.from("plants").insert({
        user_id: userId,
        species_id: result.speciesId,
        photo_url: imagePath,
        watering_interval_days: intervalDays,
        next_water_at: intervalDays
          ? new Date(Date.now() + intervalDays * 86_400_000).toISOString()
          : null,
      });
      if (insertErr) throw insertErr;
      setAdded(true);
      router.push("/(tabs)");
    } catch (err) {
      setError(t(errorMessageKey(err)));
    } finally {
      setAdding(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {phase === "idle" && (
        <>
          <Body secondary>{t("identify.intro")}</Body>
          <Button label={t("identify.takePhoto")} onPress={() => run("camera")} />
          <Button label={t("identify.choosePhoto")} variant="secondary" onPress={() => run("library")} />
          <ErrorText>{error}</ErrorText>
        </>
      )}

      {phase === "working" && (
        <>
          {photo && <Image source={{ uri: photo.uri }} style={styles.preview} contentFit="cover" />}
          <Button label={t("identify.identifying")} onPress={() => {}} loading />
        </>
      )}

      {phase === "result" && result && (
        <>
          {photo && <Image source={{ uri: photo.uri }} style={styles.preview} contentFit="cover" />}
          {!result.isPlant || !result.primary ? (
            <Card>
              <Body>{t("identify.notAPlant")}</Body>
            </Card>
          ) : (
            <Card style={styles.resultCard}>
              <Title>{result.primary.commonName}</Title>
              <Caption>{result.primary.scientificName}</Caption>
              <Body secondary>{result.primary.shortDescription}</Body>
              <Caption>
                {`${t("identify.confidence")}: ${Math.round(result.confidence * 100)}%`}
              </Caption>
              {result.alternatives.length > 0 && (
                <View style={styles.alternatives}>
                  <Caption>{t("identify.alternatives")}</Caption>
                  {result.alternatives.map((alt) => (
                    <Caption key={alt.scientificName}>
                      {`• ${alt.commonName} (${alt.scientificName}) — ${Math.round(alt.confidence * 100)}%`}
                    </Caption>
                  ))}
                </View>
              )}
            </Card>
          )}
          <ErrorText>{error}</ErrorText>
          {result.isPlant && result.speciesId && (
            <Button
              label={added ? t("identify.added") : t("identify.addToMyPlants")}
              onPress={addToMyPlants}
              loading={adding}
              disabled={added}
            />
          )}
          <Button label={t("identify.tryAgain")} variant="secondary" onPress={reset} />
          <Caption>{t("identify.aiDisclosure")}</Caption>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.md, gap: spacing.md },
  preview: {
    width: "100%",
    aspectRatio: 4 / 3,
    borderRadius: radii.md,
    backgroundColor: colors.border,
  },
  resultCard: { gap: spacing.sm },
  alternatives: { gap: spacing.xs, marginTop: spacing.sm },
});
