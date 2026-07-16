import { useState } from "react";
import { View, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Link } from "expo-router";
import { useTranslation } from "react-i18next";
import { supabase } from "@/lib/supabase";
import i18n from "@/i18n";
import { Body, Button, ErrorText, Field, Title, Caption } from "@/components/ui";
import { colors, spacing } from "@/theme/tokens";

export default function SignUp() {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const signUp = async () => {
    setBusy(true);
    setError(null);
    const { data, error: err } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { locale: i18n.language } },
    });
    setBusy(false);
    if (err) {
      setError(err.message);
      return;
    }
    // If email confirmation is disabled the session is live immediately
    // and the route guard takes over; otherwise show the check-inbox note.
    if (!data.session) setDone(true);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <Title>{t("auth.signUp")}</Title>
        {done ? (
          <Body>{t("auth.signUpSuccess")}</Body>
        ) : (
          <>
            <Field
              placeholder={t("auth.email")}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              value={email}
              onChangeText={setEmail}
            />
            <Field
              placeholder={t("auth.password")}
              secureTextEntry
              autoComplete="new-password"
              value={password}
              onChangeText={setPassword}
            />
            <ErrorText>{error}</ErrorText>
            <Button
              label={t("auth.signUp")}
              onPress={signUp}
              loading={busy}
              disabled={!email || password.length < 6}
            />
          </>
        )}
        <Link href="/sign-in" style={styles.link}>
          <Caption>{t("auth.haveAccount")}</Caption>
        </Link>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  container: { flex: 1, padding: spacing.lg, gap: spacing.md, justifyContent: "center" },
  link: { alignSelf: "center", padding: spacing.sm },
});
