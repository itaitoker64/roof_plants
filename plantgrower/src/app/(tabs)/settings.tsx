// Settings — spec §11 (language), §7 (subscription), §18 (account
// deletion). Per the spec review note, sign out / restore / delete
// account must stay reachable even for a churned user, so nothing
// here is behind the paywall gate.

import { useCallback, useState } from "react";
import { Alert, ScrollView, StyleSheet, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { supabase } from "@/lib/supabase";
import { deleteAccount, errorMessageKey } from "@/lib/api";
import { setAppLanguage, type AppLocale } from "@/i18n";
import { useAuth, useUserId } from "@/providers/AuthProvider";
import { Body, Button, Caption, Card, ErrorText, Title } from "@/components/ui";
import type { Subscription } from "@/lib/types";
import { colors, spacing } from "@/theme/tokens";

export default function Settings() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { signOut } = useAuth();
  const userId = useUserId();

  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useFocusEffect(
    useCallback(() => {
      supabase
        .from("subscriptions")
        .select("*")
        .eq("user_id", userId)
        .maybeSingle()
        .then(({ data }) => setSubscription(data));
    }, [userId]),
  );

  const changeLanguage = async (locale: AppLocale) => {
    if (locale === i18n.language) return;
    await setAppLanguage(locale, async (l) => {
      await supabase.from("profiles").upsert({ id: userId, locale: l });
    });
  };

  const confirmDelete = () => {
    Alert.alert(t("settings.deleteAccount"), t("settings.deleteAccountConfirm"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("common.delete"),
        style: "destructive",
        onPress: async () => {
          setDeleting(true);
          setError(null);
          try {
            await deleteAccount();
            await signOut();
          } catch (err) {
            setError(t(errorMessageKey(err)));
          } finally {
            setDeleting(false);
          }
        },
      },
    ]);
  };

  const subscriptionActive =
    subscription?.status === "active" || subscription?.status === "trial";

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Card style={styles.section}>
        <Title>{t("settings.language")}</Title>
        <View style={styles.row}>
          <Button
            label={t("settings.english")}
            variant={i18n.language === "en" ? "primary" : "secondary"}
            onPress={() => changeLanguage("en")}
          />
          <Button
            label={t("settings.hebrew")}
            variant={i18n.language === "he" ? "primary" : "secondary"}
            onPress={() => changeLanguage("he")}
          />
        </View>
        <Caption>{t("settings.languageReloadNote")}</Caption>
      </Card>

      <Card style={styles.section}>
        <Title>{t("settings.subscription")}</Title>
        <Body secondary>
          {subscriptionActive
            ? t("settings.subscriptionActive")
            : t("settings.subscriptionInactive")}
        </Body>
        <Button
          label={t("settings.manageSubscription")}
          variant="secondary"
          onPress={() => router.push("/paywall")}
        />
      </Card>

      <Card style={styles.section}>
        <Title>{t("settings.account")}</Title>
        <Button label={t("settings.signOut")} variant="secondary" onPress={() => signOut()} />
        <Button
          label={t("settings.deleteAccount")}
          variant="destructive"
          onPress={confirmDelete}
          loading={deleting}
        />
        <ErrorText>{error}</ErrorText>
      </Card>

      <Caption>{t("paywall.aiDisclosure")}</Caption>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.md, gap: spacing.md },
  section: { gap: spacing.md },
  row: { flexDirection: "row", gap: spacing.sm },
});
