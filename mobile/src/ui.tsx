import type { ReactNode } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";

export const colors = {
  background: "#F7F7FC",
  surface: "#FFFFFF",
  ink: "#19172A",
  muted: "#77758A",
  purple: "#6547F5",
  purpleLight: "#F0EDFF",
  line: "#E9E7F1",
  green: "#14845D",
  greenLight: "#E8F7F0",
  red: "#B9384A",
  redLight: "#FFF0F1",
  amber: "#8C6412",
  amberLight: "#FFF7E5",
};

export function Card({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function PrimaryButton({
  label,
  onPress,
  disabled = false,
  busy = false,
  style,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.primaryButton,
        (disabled || busy) && styles.buttonDisabled,
        pressed && !disabled && !busy && styles.buttonPressed,
        style,
      ]}
    >
      <Text style={styles.primaryButtonText}>
        {busy ? "Please wait…" : label}
      </Text>
    </Pressable>
  );
}

export function SecondaryButton({
  label,
  onPress,
  disabled = false,
  style,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.secondaryButton,
        pressed && !disabled && styles.secondaryPressed,
        disabled && styles.buttonDisabled,
        style,
      ]}
    >
      <Text style={styles.secondaryButtonText}>{label}</Text>
    </Pressable>
  );
}

export function Notice({
  children,
  tone = "info",
}: {
  children: ReactNode;
  tone?: "info" | "error" | "success" | "warning";
}) {
  return (
    <View
      accessibilityRole={tone === "error" ? "alert" : "summary"}
      style={[
        styles.notice,
        tone === "error" && styles.noticeError,
        tone === "success" && styles.noticeSuccess,
        tone === "warning" && styles.noticeWarning,
      ]}
    >
      <Text
        style={[
          styles.noticeText,
          tone === "error" && { color: colors.red },
          tone === "success" && { color: colors.green },
          tone === "warning" && { color: colors.amber },
        ]}
      >
        {children}
      </Text>
    </View>
  );
}

export function ScreenTitle({
  eyebrow,
  title,
  detail,
}: {
  eyebrow?: string;
  title: string;
  detail?: string;
}) {
  return (
    <View style={styles.screenTitle}>
      {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
      <Text style={styles.title}>{title}</Text>
      {detail ? <Text style={styles.subtitle}>{detail}</Text> : null}
    </View>
  );
}

export function SectionHeading({
  title,
  action,
}: {
  title: string;
  action?: ReactNode;
}) {
  return (
    <View style={styles.sectionHeading}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {action}
    </View>
  );
}

export const uiStyles = StyleSheet.create({
  page: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 28,
    gap: 16,
  },
  fieldLabel: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 7,
  },
  field: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 13,
    backgroundColor: colors.surface,
    color: colors.ink,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  muted: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  chip: {
    alignSelf: "flex-start",
    borderRadius: 99,
    backgroundColor: colors.purpleLight,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  chipText: { color: colors.purple, fontSize: 11, fontWeight: "700" },
});

const styles = StyleSheet.create({
  card: {
    padding: 16,
    gap: 12,
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 19,
  },
  primaryButton: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.purple,
    borderRadius: 13,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  primaryButtonText: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
  secondaryButton: {
    minHeight: 42,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  secondaryButtonText: { color: colors.ink, fontSize: 13, fontWeight: "600" },
  buttonDisabled: { opacity: 0.55 },
  buttonPressed: { opacity: 0.86, transform: [{ scale: 0.99 }] },
  secondaryPressed: { backgroundColor: "#F6F4FC" },
  notice: {
    padding: 12,
    backgroundColor: colors.purpleLight,
    borderRadius: 12,
  },
  noticeError: { backgroundColor: colors.redLight },
  noticeSuccess: { backgroundColor: colors.greenLight },
  noticeWarning: { backgroundColor: colors.amberLight },
  noticeText: { color: colors.ink, fontSize: 13, lineHeight: 19 },
  screenTitle: { gap: 5, marginBottom: 1 },
  eyebrow: {
    color: colors.purple,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.1,
    textTransform: "uppercase",
  },
  title: { color: colors.ink, fontSize: 26, fontWeight: "800", letterSpacing: -0.5 },
  subtitle: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  sectionTitle: { color: colors.ink, fontSize: 16, fontWeight: "700" },
});
