import { useMemo, type ComponentProps, type ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useLayout } from "./layout";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, shadow, type ThemeColors, type ThemeMode } from "./theme";
import { useTheme } from "./ThemeContext";

export { colors };
type IconName = ComponentProps<typeof Ionicons>["name"];
type NoticeTone = "info" | "error" | "success" | "warning";
type BadgeTone = "neutral" | "primary" | "success" | "danger" | "warning" | "info";

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors, mode } = useTheme();
  const styles = useMemo(() => createStyles(colors, mode), [colors, mode]);
  return <View style={[styles.card, style]}>{children}</View>;
}

export function PrimaryButton({
  label, onPress, disabled = false, busy = false, icon, style,
}: {
  label: string; onPress: () => void; disabled?: boolean; busy?: boolean;
  icon?: IconName; style?: StyleProp<ViewStyle>;
}) {
  const { colors, mode } = useTheme();
  const styles = useMemo(() => createStyles(colors, mode), [colors, mode]);
  const off = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: off, busy }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [styles.primary, off && styles.disabled, pressed && !off && styles.pressed, style]}
    >
      {busy ? (
        <ActivityIndicator size="small" color="#FFFFFF" />
      ) : icon ? (
        <Ionicons name={icon} size={18} color="#FFFFFF" />
      ) : null}
      <Text style={styles.primaryText}>{busy ? "Please wait" : label}</Text>
    </Pressable>
  );
}

export function SecondaryButton({
  label, onPress, disabled = false, icon, style,
}: {
  label: string; onPress: () => void; disabled?: boolean; icon?: IconName; style?: StyleProp<ViewStyle>;
}) {
  const { colors, mode } = useTheme();
  const styles = useMemo(() => createStyles(colors, mode), [colors, mode]);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.secondary, pressed && !disabled && styles.secondaryPressed, disabled && styles.disabled, style]}
    >
      {icon ? <Ionicons name={icon} size={17} color={colors.ink} /> : null}
      <Text style={styles.secondaryText}>{label}</Text>
    </Pressable>
  );
}

export function Notice({ children, tone = "info" }: { children: ReactNode; tone?: NoticeTone }) {
  const { colors, mode } = useTheme();
  const styles = useMemo(() => createStyles(colors, mode), [colors, mode]);
  const toneMap = {
    info: { bg: colors.primarySoft, fg: colors.primaryDark, icon: "information-circle" },
    error: { bg: colors.dangerSoft, fg: colors.danger, icon: "alert-circle" },
    success: { bg: colors.successSoft, fg: colors.success, icon: "checkmark-circle" },
    warning: { bg: colors.warningSoft, fg: colors.warning, icon: "warning" },
  } as const;
  const t = toneMap[tone];
  return (
    <View accessibilityRole={tone === "error" ? "alert" : "summary"} style={[styles.notice, { backgroundColor: t.bg }]}>
      <Ionicons name={t.icon} size={18} color={t.fg} style={{ marginTop: 1 }} />
      <Text style={[styles.noticeText, { color: t.fg }]}>{children}</Text>
    </View>
  );
}

export function Badge({ label, tone = "neutral" }: { label: string; tone?: BadgeTone }) {
  const { colors, mode } = useTheme();
  const styles = useMemo(() => createStyles(colors, mode), [colors, mode]);
  const badgeMap = {
    neutral: {
      bg: mode === "dark" ? "#302D40" : "#F0EFF4",
      fg: mode === "dark" ? colors.mutedStrong : "#4A4858",
    },
    primary: { bg: colors.primarySoft, fg: colors.primaryDark },
    success: { bg: colors.successSoft, fg: colors.success },
    danger: { bg: colors.dangerSoft, fg: colors.danger },
    warning: { bg: colors.warningSoft, fg: colors.warning },
    info: { bg: colors.infoSoft, fg: colors.info },
  } as const;
  const t = badgeMap[tone];
  return (
    <View style={[styles.badge, { backgroundColor: t.bg }]}>
      <Text style={[styles.badgeText, { color: t.fg }]}>{label}</Text>
    </View>
  );
}

export function StatCard({
  icon, tint, soft, value, label, style,
}: {
  icon: IconName; tint?: string; soft?: string; value: number | string; label: string; style?: StyleProp<ViewStyle>;
}) {
  const { colors, mode } = useTheme();
  const styles = useMemo(() => createStyles(colors, mode), [colors, mode]);
  const iconTint = tint ?? colors.primary;
  const iconSoft = soft ?? colors.primarySoft;
  return (
    <Card style={[styles.stat, style]}>
      <View style={[styles.statIcon, { backgroundColor: iconSoft }]}>
        <Ionicons name={icon} size={20} color={iconTint} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </Card>
  );
}

export function EmptyState({
  icon, title, detail, action,
}: { icon: IconName; title: string; detail: string; action?: ReactNode }) {
  const { colors, mode } = useTheme();
  const styles = useMemo(() => createStyles(colors, mode), [colors, mode]);
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={24} color={colors.primary} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyDetail}>{detail}</Text>
      {action}
    </View>
  );
}

export function ScreenTitle({ eyebrow, title, detail }: { eyebrow?: string; title: string; detail?: string }) {
  const { colors, mode } = useTheme();
  const styles = useMemo(() => createStyles(colors, mode), [colors, mode]);
  return (
    <View style={styles.screenTitle}>
      {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
      <Text accessibilityRole="header" style={styles.title}>{title}</Text>
      {detail ? <Text style={styles.subtitle}>{detail}</Text> : null}
    </View>
  );
}

export function SectionHeading({ title, action }: { title: string; action?: ReactNode }) {
  const { colors, mode } = useTheme();
  const styles = useMemo(() => createStyles(colors, mode), [colors, mode]);
  return (
    <View style={styles.sectionHeading}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>{title}</Text>
      {action}
    </View>
  );
}

function createUiStyles(
  colors: ThemeColors,
  gutter: number,
  device: "phone" | "tablet" | "desktop",
) {
  return StyleSheet.create({
  page: {
    flexGrow: 1,
    width: "100%",
    maxWidth: 960,
    alignSelf: "center",
    paddingHorizontal: gutter,
    paddingTop: device === "phone" ? 20 : 28,
    paddingBottom: device === "phone" ? 36 : 44,
    gap: 18,
  },
  fieldLabel: { color: colors.ink, fontSize: 13, fontWeight: "600", marginBottom: 7 },
  field: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    color: colors.ink,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  muted: { color: colors.mutedStrong, fontSize: 13, lineHeight: 19 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  chip: {
    alignSelf: "flex-start",
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  chipText: { color: colors.primaryDark, fontSize: 12, fontWeight: "700" },
  });
}

export function useUiStyles() {
  const { colors } = useTheme();
  const { gutter, device } = useLayout();
  return useMemo(
    () => createUiStyles(colors, gutter, device),
    [colors, device, gutter],
  );
}

function createStyles(colors: ThemeColors, mode: ThemeMode) {
  return StyleSheet.create({
  card: {
    padding: 18,
    gap: 14,
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 21,
    ...shadow.card,
  },
  primary: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.primary,
    borderRadius: 15,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  primaryText: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
  secondary: {
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  secondaryText: { color: colors.ink, fontSize: 13, fontWeight: "600" },
  disabled: { opacity: 0.55 },
  pressed: { opacity: 0.88, transform: [{ scale: 0.99 }] },
  secondaryPressed: { backgroundColor: mode === "dark" ? "#282538" : "#F6F4FC" },
  notice: { flexDirection: "row", gap: 9, padding: 12, borderRadius: radius.md },
  noticeText: { flex: 1, fontSize: 13, lineHeight: 19 },
  badge: { alignSelf: "flex-start", borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText: { fontSize: 12, fontWeight: "700", textTransform: "capitalize" },
  stat: { gap: 5, padding: 16, borderRadius: 19 },
  statIcon: { width: 40, height: 40, borderRadius: 14, alignItems: "center", justifyContent: "center", marginBottom: 7 },
  statValue: { color: colors.ink, fontSize: 29, fontWeight: "800", letterSpacing: -0.7 },
  statLabel: { color: colors.mutedStrong, fontSize: 12 },
  empty: { alignItems: "center", gap: 8, paddingVertical: 20, paddingHorizontal: 12 },
  emptyIcon: { width: 52, height: 52, borderRadius: 16, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center", marginBottom: 4 },
  emptyTitle: { color: colors.ink, fontSize: 16, fontWeight: "700" },
  emptyDetail: { color: colors.mutedStrong, fontSize: 13, lineHeight: 19, textAlign: "center", maxWidth: 280 },
  screenTitle: { gap: 5 },
  eyebrow: { color: colors.primary, fontSize: 11, fontWeight: "800", letterSpacing: 1.3, textTransform: "uppercase" },
  title: { color: colors.ink, fontSize: 30, fontWeight: "800", letterSpacing: -0.8 },
  subtitle: { color: colors.mutedStrong, fontSize: 14, lineHeight: 21 },
  sectionHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  sectionTitle: { color: colors.ink, fontSize: 17, fontWeight: "700" },
  });
}