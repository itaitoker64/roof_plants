import { useEffect, useState } from "react";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useFonts, Heebo_400Regular, Heebo_700Bold } from "@expo-google-fonts/heebo";
import { deviceDefaultLocale, initI18n, storedLocale } from "@/i18n";
import { AuthProvider, useAuth } from "@/providers/AuthProvider";
import { colors } from "@/theme/tokens";

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { session, loading } = useAuth();
  if (loading) return null; // splash screen still covers this

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="plant/[id]" options={{ headerShown: true, title: "" }} />
        <Stack.Screen name="paywall" options={{ presentation: "modal" }} />
      </Stack.Protected>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ Heebo_400Regular, Heebo_700Bold });
  const [i18nReady, setI18nReady] = useState(false);

  useEffect(() => {
    (async () => {
      const locale = (await storedLocale()) ?? deviceDefaultLocale();
      initI18n(locale);
      setI18nReady(true);
    })();
  }, []);

  const ready = fontsLoaded && i18nReady;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <RootNavigator />
    </AuthProvider>
  );
}
