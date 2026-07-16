// Diagnose tab — spec §9. Photo → optional link to one of the
// user's plants → diagnose-plant Edge Function → health report.
// When linked, the function also updates the plant's health_status
// and writes a journal entry server-side.

import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { useFocusEffect } from "expo-router";
import { useTranslation } from "react-i18next";
import { supabase } from "@/lib/supabase";
import { diagnosePlant, errorMessageKey } from "@/lib/api";
import { pickPhoto, takePhoto, uploadPhoto, type PickedPhoto } from "@/lib/photos";
import { useUserId } from "@/providers/AuthProvider";
import { speciesDisplayName } from "@/components/PlantCard";
import { Body, Button, Caption, Card, ErrorText, HealthBadge, Title } from "@/components/ui";
import type { DiagnoseResult, Plant, Species } from "@/lib/types";
import type { AppLocale } from "@/i18n";
import { colors, radii, spacing } from "@/theme/tokens";

type Phase = "idle" | "working" | "result";
type PlantWithSpecies = Plant & { species: Species | null };

export default function Diagnose() {
  const { t, i18n } = useTranslation();
  const userId = useUserId();

  const [phase, setPhase] = useState<Phase>("idle");
  const [plants, setPlants] = useState<PlantWithSpecies[]>([]);
  const [selectedPlantId, setSelectedPlantId] = useState<string | null>(null);
  const [photo, setPhoto] = useState<PickedPhoto | null>(null);
  const [result, setResult] = useState<DiagnoseResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      supabase
        .from("plants")
        .select("*, species(*)")
        .order("created_at", { ascending: false })
        .then(({ data }) => {
          if (data) setPlants(data as unknown as PlantWithSpecies[]);
        });
    }, []),
  );

  const run = async (source: "camera" | "library") => {
    setError(null);
    try {
      const picked = source === "camera" ? await takePhoto() : await pickPhoto();
      if (!picked) return;
      setPhoto(picked);
      setPhase("working");
      const path = await uploadPhoto(userId, picked);
      const res = await diagnosePlant(
        path,
        i18n.language as AppLocale,
        selectedPlantId ?? undefined,
      );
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
    setResult(null);
    setError(null);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {phase === "idle" && (
        <>
          <Body secondary>{t("diagnose.intro")}</Body>

          {plants.length > 0 && (
            <View style={styles.plantPicker}>
              <Caption>{t("diagnose.selectPlant")}</Caption>
              <Chip
                label={t("diagnose.noLinkedPlant")}
                selected={selectedPlantId === null}
                onPress={() => setSelectedPlantId(null)}
              />
              {plants.map((p) => (
                <Chip
                  key={p.id}
                  label={p.nickname ?? speciesDisplayName(p.species) ?? "—"}
                  selected={selectedPlantId === p.id}
                  onPress={() => setSelectedPlantId(p.id)}
                />
              ))}
            </View>
          )}

          <Button label={t("identify.takePhoto")} onPress={() => run("camera")} />
          <Button label={t("identify.choosePhoto")} variant="secondary" onPress={() => run("library")} />
          <ErrorText>{error}</ErrorText>
        </>
      )}

      {phase === "working" && (
        <>
          {photo && <Image source={{ uri: photo.uri }} style={styles.preview} contentFit="cover" />}
          <Button label={t("diagnose.diagnosing")} onPress={() => {}} loading />
        </>
      )}

      {phase === "result" && result && (
        <>
          {photo && <Image source={{ uri: photo.uri }} style={styles.preview} contentFit="cover" />}
          <Card style={styles.resultCard}>
            <HealthBadge status={result.healthStatus} />
            <Title>{t("diagnose.summary")}</Title>
            <Body>{result.summary}</Body>

            <Title>{result.issues.length > 0 ? t("diagnose.issues") : t("diagnose.noIssues")}</Title>
            {result.issues.map((issue, idx) => (
              <View key={idx} style={styles.issue}>
                <Body>
                  {`${t(`diagnose.issueType.${issue.type}`)} · ${issue.label} (${t(`diagnose.severity.${issue.severity}`)})`}
                </Body>
                <Caption>{issue.evidence}</Caption>
              </View>
            ))}

            {result.recommendedActions.length > 0 && (
              <>
                <Title>{t("diagnose.recommendedActions")}</Title>
                {result.recommendedActions.map((action, idx) => (
                  <Body key={idx}>{`• ${action}`}</Body>
                ))}
              </>
            )}
          </Card>
          <Button label={t("identify.tryAgain")} variant="secondary" onPress={reset} />
          <Caption>{t("diagnose.aiDisclosure")}</Caption>
        </>
      )}
    </ScrollView>
  );
}

function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      <Caption>{selected ? `✓ ${label}` : label}</Caption>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.md, gap: spacing.md },
  plantPicker: { gap: spacing.sm },
  chip: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    alignSelf: "flex-start",
  },
  chipSelected: { borderColor: colors.primary, borderWidth: 2 },
  preview: {
    width: "100%",
    aspectRatio: 4 / 3,
    borderRadius: radii.md,
    backgroundColor: colors.border,
  },
  resultCard: { gap: spacing.sm },
  issue: { gap: spacing.xs },
});
