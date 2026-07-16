import { Tabs } from "expo-router";
import { Text } from "react-native";
import { useTranslation } from "react-i18next";
import { colors, typography } from "@/theme/tokens";

function TabIcon({ glyph }: { glyph: string }) {
  return <Text style={{ fontSize: 22 }}>{glyph}</Text>;
}

export default function TabsLayout() {
  const { t } = useTranslation();

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerShadowVisible: false,
        headerTitleStyle: {
          fontFamily: typography.fontFamilyBold,
          color: colors.textPrimary,
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarLabelStyle: { fontFamily: typography.fontFamily },
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t("tabs.myPlants"),
          tabBarIcon: () => <TabIcon glyph="🪴" />,
        }}
      />
      <Tabs.Screen
        name="identify"
        options={{
          title: t("tabs.identify"),
          tabBarIcon: () => <TabIcon glyph="🔍" />,
        }}
      />
      <Tabs.Screen
        name="diagnose"
        options={{
          title: t("tabs.diagnose"),
          tabBarIcon: () => <TabIcon glyph="🩺" />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: t("tabs.settings"),
          tabBarIcon: () => <TabIcon glyph="⚙️" />,
        }}
      />
    </Tabs>
  );
}
