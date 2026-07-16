// Small shared UI kit built on the design tokens (spec §16).
// Every screen composes these instead of styling from scratch.

import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { colors, radii, shadow, spacing, typography, healthStatusColor } from "@/theme/tokens";
import type { HealthStatus } from "@/lib/types";
import { useTranslation } from "react-i18next";

export function Title({ children }: { children: React.ReactNode }) {
  return <Text style={styles.title}>{children}</Text>;
}

export function Body({ children, secondary }: { children: React.ReactNode; secondary?: boolean }) {
  return <Text style={[styles.body, secondary && { color: colors.textSecondary }]}>{children}</Text>;
}

export function Caption({ children }: { children: React.ReactNode }) {
  return <Text style={styles.caption}>{children}</Text>;
}

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Button({
  label,
  onPress,
  variant = "primary",
  disabled,
  loading,
}: {
  label: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "destructive";
  disabled?: boolean;
  loading?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        variant === "secondary" && styles.buttonSecondary,
        variant === "destructive" && styles.buttonDestructive,
        pressed && { backgroundColor: colors.primaryPressed },
        (disabled || loading) && { opacity: 0.5 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variant === "secondary" ? colors.primary : colors.surface} />
      ) : (
        <Text
          style={[
            styles.buttonLabel,
            variant === "secondary" && { color: colors.primary },
            variant === "destructive" && { color: colors.surface },
          ]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export function Field(props: TextInputProps) {
  return (
    <TextInput
      placeholderTextColor={colors.textSecondary}
      style={styles.field}
      {...props}
    />
  );
}

export function HealthBadge({ status }: { status: HealthStatus }) {
  const { t } = useTranslation();
  return (
    <View style={[styles.badge, { backgroundColor: healthStatusColor[status] }]}>
      <Text style={styles.badgeLabel}>{t(`health.${status}`)}</Text>
    </View>
  );
}

export function ErrorText({ children }: { children: React.ReactNode }) {
  if (!children) return null;
  return <Text style={styles.error}>{children}</Text>;
}

export function EmptyState({ message }: { message: string }) {
  return (
    <View style={styles.empty}>
      <Body secondary>{message}</Body>
    </View>
  );
}

const styles = StyleSheet.create({
  title: {
    ...typography.title,
    color: colors.textPrimary,
    fontFamily: typography.fontFamilyBold,
    textAlign: "left",
  },
  body: {
    ...typography.body,
    color: colors.textPrimary,
    fontFamily: typography.fontFamily,
    textAlign: "left",
  },
  caption: {
    ...typography.caption,
    color: colors.textSecondary,
    fontFamily: typography.fontFamily,
    textAlign: "left",
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.md,
    ...shadow.card,
  },
  button: {
    backgroundColor: colors.primary,
    borderRadius: radii.sm,
    paddingVertical: spacing.md - 2,
    paddingHorizontal: spacing.lg,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
  },
  buttonSecondary: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  buttonDestructive: {
    backgroundColor: colors.dying,
  },
  buttonLabel: {
    ...typography.body,
    fontFamily: typography.fontFamilyBold,
    fontWeight: "700",
    color: colors.surface,
  },
  field: {
    backgroundColor: colors.surface,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4,
    ...typography.body,
    fontFamily: typography.fontFamily,
    color: colors.textPrimary,
    textAlign: "left",
    minHeight: 48,
  },
  badge: {
    alignSelf: "flex-start",
    borderRadius: radii.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  badgeLabel: {
    ...typography.caption,
    fontFamily: typography.fontFamilyBold,
    color: colors.surface,
  },
  error: {
    ...typography.caption,
    fontFamily: typography.fontFamily,
    color: colors.dying,
    textAlign: "left",
  },
  empty: {
    alignItems: "center",
    padding: spacing.xl,
  },
});
