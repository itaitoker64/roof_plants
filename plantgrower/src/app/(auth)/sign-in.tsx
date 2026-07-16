import { useState } from "react";
import { View, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Link } from "expo-router";
import { useTranslation } from "react-i18next";
import { supabase } from "@/lib/supabase";
import { Button, ErrorText, Field, Title, Caption } from "@/components/ui";
import { colors, spacing } from "@/theme/tokens";

export default function SignIn() {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const signIn = async () => {
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (err) setError(err.message);
    // Success: AuthProvider's listener flips the route guard.
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <Title>{t("auth.signIn")}</Title>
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
          autoComplete="password"
          value={password}
          onChangeText={setPassword}
        />
        <ErrorText>{error}</ErrorText>
        <Button label={t("auth.signIn")} onPress={signIn} loading={busy} disabled={!email || !password} />
        <Link href="/sign-up" style={styles.link}>
          <Caption>{t("auth.noAccount")}</Caption>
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
