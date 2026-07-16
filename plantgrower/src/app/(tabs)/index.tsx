// My Plants — the home tab. Lists the user's plants with health
// status and watering state; empty state routes to Identify.

import { useCallback, useState } from "react";
import { FlatList, RefreshControl, StyleSheet, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { supabase } from "@/lib/supabase";
import { Button, EmptyState } from "@/components/ui";
import { PlantCard } from "@/components/PlantCard";
import type { Plant, Species } from "@/lib/types";
import { colors, spacing } from "@/theme/tokens";

type PlantWithSpecies = Plant & { species: Species | null };

export default function MyPlants() {
  const { t } = useTranslation();
  const router = useRouter();
  const [plants, setPlants] = useState<PlantWithSpecies[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("plants")
      .select("*, species(*)")
      .order("created_at", { ascending: false });
    if (!error && data) setPlants(data as unknown as PlantWithSpecies[]);
    setLoaded(true);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={plants}
        keyExtractor={(p) => p.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
        renderItem={({ item }) => (
          <PlantCard
            plant={item}
            species={item.species}
            onPress={() => router.push({ pathname: "/plant/[id]", params: { id: item.id } })}
          />
        )}
        ListEmptyComponent={
          loaded ? (
            <View style={styles.emptyWrap}>
              <EmptyState message={t("myPlants.empty")} />
              <Button
                label={t("myPlants.emptyCta")}
                onPress={() => router.push("/(tabs)/identify")}
              />
            </View>
          ) : null
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  list: { padding: spacing.md, flexGrow: 1 },
  emptyWrap: { flex: 1, justifyContent: "center", gap: spacing.md, padding: spacing.lg },
});
