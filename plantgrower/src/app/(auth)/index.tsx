// Welcome / onboarding entry — spec §5.

import { View, Text, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { Button, Body } from "@/components/ui";
import { colors, spacing, typography } from "@/theme/tokens";

export default function Welcome() {
  const { t } = useTranslation();
  const router = useRouter();

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <View style={styles.hero}>
          <Text style={styles.logo}>🌱</Text>
          <Text style={styles.welcome}>{t("onboarding.welcome")}</Text>
          <Body secondary>{t("onboarding.tagline")}</Body>
        </View>
        <Button label={t("onboarding.getStarted")} onPress={() => router.push("/sign-in")} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  container: {
    flex: 1,
    padding: spacing.lg,
    justifyContent: "space-between",
    paddingBottom: spacing.xl,
  },
  hero: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
  },
  logo: { fontSize: 64 },
  welcome: {
    ...typography.display,
    fontFamily: typography.fontFamilyBold,
    color: colors.textPrimary,
    textAlign: "center",
  },
});
