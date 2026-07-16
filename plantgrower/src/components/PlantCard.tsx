import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { useTranslation } from "react-i18next";
import { Body, Caption, Card, HealthBadge } from "@/components/ui";
import { photoUrl } from "@/lib/photos";
import type { Plant, Species } from "@/lib/types";
import { colors, radii, spacing } from "@/theme/tokens";
import i18n from "@/i18n";

export function speciesDisplayName(species: Species | null | undefined): string | null {
  if (!species) return null;
  const common = i18n.language === "he" ? species.common_name_he : species.common_name_en;
  return common ?? species.scientific_name;
}

export function PlantCard({
  plant,
  species,
  onPress,
}: {
  plant: Plant;
  species: Species | null;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const [uri, setUri] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    photoUrl(plant.photo_url).then((u) => {
      if (!cancelled) setUri(u);
    });
    return () => {
      cancelled = true;
    };
  }, [plant.photo_url]);

  const name = plant.nickname ?? speciesDisplayName(species) ?? "—";
  const waterDue =
    plant.next_water_at != null && new Date(plant.next_water_at) <= new Date();

  return (
    <Pressable onPress={onPress}>
      <Card style={styles.card}>
        <View style={styles.photo}>
          {uri ? <Image source={{ uri }} style={styles.photoImage} contentFit="cover" /> : null}
        </View>
        <View style={styles.info}>
          <Body>{name}</Body>
          {plant.nickname && species ? (
            <Caption>{speciesDisplayName(species)}</Caption>
          ) : null}
          <HealthBadge status={plant.health_status} />
          {waterDue ? <Caption>{`💧 ${t("myPlants.waterDue")}`}</Caption> : null}
        </View>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  photo: {
    width: 72,
    height: 72,
    borderRadius: radii.sm,
    backgroundColor: colors.border,
    overflow: "hidden",
  },
  photoImage: { width: "100%", height: "100%" },
  info: { flex: 1, gap: spacing.xs },
});
