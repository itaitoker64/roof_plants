// Plant detail — care guide (spec §12), watering, journal (§13).
// The care guide is fetched from the shared cache; if the current
// language's guide doesn't exist yet it's generated lazily via the
// Edge Function, with a loading state per the spec's open decision
// ("skeleton loader recommended" — we show a lightweight one).

import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, ScrollView, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { supabase } from "@/lib/supabase";
import { generateCareGuide, errorMessageKey } from "@/lib/api";
import { photoUrl } from "@/lib/photos";
import { useUserId } from "@/providers/AuthProvider";
import { speciesDisplayName } from "@/components/PlantCard";
import { Body, Button, Caption, Card, ErrorText, HealthBadge, Title } from "@/components/ui";
import type { CareGuide, JournalEntry, Plant, Species } from "@/lib/types";
import type { AppLocale } from "@/i18n";
import { colors, radii, spacing } from "@/theme/tokens";

type PlantWithSpecies = Plant & { species: Species | null };

export default function PlantDetail() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const userId = useUserId();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [plant, setPlant] = useState<PlantWithSpecies | null>(null);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [guide, setGuide] = useState<CareGuide | null>(null);
  const [guideLoading, setGuideLoading] = useState(false);
  const [journal, setJournal] = useState<JournalEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [watering, setWatering] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("plants")
      .select("*, species(*)")
      .eq("id", id)
      .maybeSingle();
    if (data) {
      const p = data as unknown as PlantWithSpecies;
      setPlant(p);
      photoUrl(p.photo_url).then(setPhotoUri);
    }
    const { data: entries } = await supabase
      .from("journal_entries")
      .select("*")
      .eq("plant_id", id)
      .order("created_at", { ascending: false })
      .limit(50);
    if (entries) setJournal(entries as JournalEntry[]);
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  // Care guide: cached read first, lazy generation for this language.
  useEffect(() => {
    const speciesId = plant?.species_id;
    if (!speciesId) return;
    let cancelled = false;
    (async () => {
      setGuideLoading(true);
      try {
        const { data: cached } = await supabase
          .from("care_guides")
          .select("data")
          .eq("species_id", speciesId)
          .eq("language", i18n.language)
          .maybeSingle();
        if (cached) {
          if (!cancelled) setGuide(cached.data as CareGuide);
          return;
        }
        const generated = await generateCareGuide(speciesId, i18n.language as AppLocale);
        if (!cancelled) setGuide(generated);
      } catch (err) {
        if (!cancelled) setError(t(errorMessageKey(err)));
      } finally {
        if (!cancelled) setGuideLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [plant?.species_id, i18n.language, t]);

  const markWatered = async () => {
    if (!plant) return;
    setWatering(true);
    setError(null);
    try {
      const now = new Date();
      const interval = plant.watering_interval_days ?? guide?.wateringIntervalDays ?? null;
      const next = interval ? new Date(now.getTime() + interval * 86_400_000) : null;
      const { error: updErr } = await supabase
        .from("plants")
        .update({
          last_watered_at: now.toISOString(),
          next_water_at: next?.toISOString() ?? null,
        })
        .eq("id", plant.id);
      if (updErr) throw updErr;
      const { error: jErr } = await supabase.from("journal_entries").insert({
        user_id: userId,
        plant_id: plant.id,
        type: "watered",
      });
      if (jErr) throw jErr;
      await load();
    } catch (err) {
      setError(t(errorMessageKey(err)));
    } finally {
      setWatering(false);
    }
  };

  const confirmDelete = () => {
    Alert.alert(t("plantDetail.deletePlant"), t("plantDetail.deletePlantConfirm"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("common.delete"),
        style: "destructive",
        onPress: async () => {
          await supabase.from("plants").delete().eq("id", id);
          router.back();
        },
      },
    ]);
  };

  if (!plant) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  const name = plant.nickname ?? speciesDisplayName(plant.species) ?? "—";

  return (
    <>
      <Stack.Screen options={{ title: name }} />
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <View style={styles.photo}>
          {photoUri ? (
            <Image source={{ uri: photoUri }} style={styles.photoImage} contentFit="cover" />
          ) : null}
        </View>

        <View style={styles.header}>
          <Title>{name}</Title>
          {plant.species && <Caption>{plant.species.scientific_name}</Caption>}
          <HealthBadge status={plant.health_status} />
        </View>

        <Button label={t("plantDetail.markWatered")} onPress={markWatered} loading={watering} />
        {plant.last_watered_at && (
          <Caption>
            {`${t("plantDetail.lastWatered")}: ${new Date(plant.last_watered_at).toLocaleDateString(i18n.language)}`}
          </Caption>
        )}
        <ErrorText>{error}</ErrorText>

        <Title>{t("plantDetail.careGuide")}</Title>
        {guideLoading && (
          <Card style={styles.guideCard}>
            <ActivityIndicator color={colors.primary} />
            <Caption>{t("plantDetail.loadingGuide")}</Caption>
          </Card>
        )}
        {guide && (
          <Card style={styles.guideCard}>
            <GuideRow label={t("plantDetail.watering")}>
              {`${t("plantDetail.wateringEvery", { count: guide.wateringIntervalDays })}. ${guide.wateringNotes}`}
            </GuideRow>
            <GuideRow label={t("plantDetail.light")}>{guide.light}</GuideRow>
            <GuideRow label={t("plantDetail.soil")}>{guide.soil}</GuideRow>
            <GuideRow label={t("plantDetail.humidity")}>{guide.humidity}</GuideRow>
            <GuideRow label={t("plantDetail.temperature")}>{guide.temperatureRange}</GuideRow>
            <GuideRow label={t("plantDetail.fertilizing")}>{guide.fertilizing}</GuideRow>
            {/* Pet toxicity is surfaced here deliberately — flagged as an
                open gap in the spec review. */}
            <GuideRow label={t("plantDetail.petToxicity")}>{guide.petToxicity}</GuideRow>
            <GuideRow label={t("plantDetail.difficulty")}>
              {t(`plantDetail.difficultyLevel.${guide.difficulty}`)}
            </GuideRow>
            {guide.commonIssues.length > 0 && (
              <GuideRow label={t("plantDetail.commonIssues")}>
                {guide.commonIssues.map((issue) => `• ${issue}`).join("\n")}
              </GuideRow>
            )}
          </Card>
        )}

        <Title>{t("plantDetail.journal")}</Title>
        {journal.length === 0 ? (
          <Caption>{t("plantDetail.journalEmpty")}</Caption>
        ) : (
          journal.map((entry) => (
            <Card key={entry.id} style={styles.journalEntry}>
              <Caption>
                {`${t(`plantDetail.journalType.${entry.type}`)} · ${new Date(entry.created_at).toLocaleDateString(i18n.language)}`}
              </Caption>
              {entry.note && <Body>{entry.note}</Body>}
            </Card>
          ))
        )}

        <Button label={t("plantDetail.deletePlant")} variant="destructive" onPress={confirmDelete} />
      </ScrollView>
    </>
  );
}

function GuideRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.guideRow}>
      <Caption>{label}</Caption>
      <Body>{children}</Body>
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg },
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl },
  photo: {
    width: "100%",
    aspectRatio: 4 / 3,
    borderRadius: radii.md,
    backgroundColor: colors.border,
    overflow: "hidden",
  },
  photoImage: { width: "100%", height: "100%" },
  header: { gap: spacing.xs },
  guideCard: { gap: spacing.md },
  guideRow: { gap: spacing.xs },
  journalEntry: { gap: spacing.xs },
});
