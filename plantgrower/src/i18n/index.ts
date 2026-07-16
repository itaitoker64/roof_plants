// i18n setup — spec §11. Handles the RTL reload gotcha explicitly:
// I18nManager.forceRTL() requires a JS bundle reload to fully apply
// (a known Expo/RN pain point flagged in review). This module exposes
// setAppLanguage() as the single place that change happens, so it's
// never done ad hoc from a settings screen.

import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import * as Localization from "expo-localization";
import { I18nManager } from "react-native";
import * as Updates from "expo-updates";
import AsyncStorage from "@react-native-async-storage/async-storage";
import en from "./locales/en.json";
import he from "./locales/he.json";

export type AppLocale = "en" | "he";

const RTL_LANGUAGES = new Set<AppLocale>(["he"]);
const LOCALE_STORAGE_KEY = "plantgrower.locale";

export function initI18n(initialLocale: AppLocale) {
  i18n.use(initReactI18next).init({
    resources: {
      en: { translation: en },
      he: { translation: he },
    },
    lng: initialLocale,
    fallbackLng: "en",
    interpolation: { escapeValue: false },
  });

  // Apply RTL layout direction to match the initial locale on cold start
  // (e.g. after setAppLanguage triggered a reload last session).
  const shouldBeRTL = RTL_LANGUAGES.has(initialLocale);
  if (I18nManager.isRTL !== shouldBeRTL) {
    I18nManager.allowRTL(shouldBeRTL);
    I18nManager.forceRTL(shouldBeRTL);
    // Note: this branch should rarely hit — it means locale and layout
    // direction were out of sync at cold start, which setAppLanguage
    // below is designed to prevent by reloading immediately.
  }

  return i18n;
}

/**
 * The ONLY function that should ever change the app's language.
 * Persists the choice, updates layout direction, and reloads the JS
 * bundle so I18nManager's native-level RTL change fully applies.
 * Call this from the language switcher in Settings — never call
 * i18n.changeLanguage() or I18nManager.forceRTL() directly elsewhere.
 */
export async function setAppLanguage(
  locale: AppLocale,
  persist?: (locale: AppLocale) => Promise<void>,
) {
  const shouldBeRTL = RTL_LANGUAGES.has(locale);
  const needsReload = I18nManager.isRTL !== shouldBeRTL;

  await AsyncStorage.setItem(LOCALE_STORAGE_KEY, locale);
  await persist?.(locale); // e.g. write to profiles.locale
  await i18n.changeLanguage(locale);

  if (needsReload) {
    I18nManager.allowRTL(shouldBeRTL);
    I18nManager.forceRTL(shouldBeRTL);
    await Updates.reloadAsync(); // full JS bundle reload — required for RTL to take effect
  }
}

export async function storedLocale(): Promise<AppLocale | null> {
  const value = await AsyncStorage.getItem(LOCALE_STORAGE_KEY);
  return value === "en" || value === "he" ? value : null;
}

export function deviceDefaultLocale(): AppLocale {
  const tag = Localization.getLocales()[0]?.languageCode;
  return tag === "he" ? "he" : "en";
}

export default i18n;
