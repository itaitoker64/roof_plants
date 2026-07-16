// Paywall — spec §7. Client-side purchase UX via RevenueCat; the
// authoritative entitlement check stays server-side (guard.ts +
// revenuecat-webhook). Includes the AI disclosure per App Store
// guidance (open decision flagged in the spec README).

import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import {
  purchasePremium,
  purchasesAvailable,
  restorePurchases,
} from "@/lib/purchases";
import { Body, Button, Caption, ErrorText } from "@/components/ui";
import { colors, spacing, typography } from "@/theme/tokens";

export default function Paywall() {
  const { t } = useTranslation();
  const router = useRouter();
  const [busy, setBusy] = useState<"purchase" | "restore" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const withBusy = async (kind: "purchase" | "restore", action: () => Promise<boolean>) => {
    setBusy(kind);
    setError(null);
    try {
      const ok = await action();
      if (ok) router.back();
      else if (!purchasesAvailable()) setError(t("paywall.unavailable"));
    } catch {
      setError(t("errors.generic"));
    } finally {
      setBusy(null);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>{t("paywall.title")}</Text>
      <Body secondary>{t("paywall.subtitle")}</Body>

      <View style={styles.features}>
        <Body>{`🔍 ${t("paywall.featureIdentify")}`}</Body>
        <Body>{`🩺 ${t("paywall.featureDiagnose")}`}</Body>
        <Body>{`🪴 ${t("paywall.featureCare")}`}</Body>
      </View>

      <ErrorText>{error}</ErrorText>
      <Button
        label={t("paywall.cta")}
        onPress={() => withBusy("purchase", purchasePremium)}
        loading={busy === "purchase"}
      />
      <Button
        label={t("paywall.restore")}
        variant="secondary"
        onPress={() => withBusy("restore", restorePurchases)}
        loading={busy === "restore"}
      />

      <Caption>{t("paywall.aiDisclosure")}</Caption>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: spacing.md, paddingTop: spacing.xl },
  title: {
    ...typography.display,
    fontFamily: typography.fontFamilyBold,
    color: colors.textPrimary,
    textAlign: "left",
  },
  features: { gap: spacing.sm, paddingVertical: spacing.md },
});
