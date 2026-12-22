import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AccessibilityInfo, ActivityIndicator, Animated, AppState, Easing, Pressable,
  RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { apiRequest, responseError } from "./api";
import { Container, useLayout } from "./layout";
import { PlatformLogo } from "./PlatformLogo";
import type { DashboardPost, DashboardStats, Platform } from "./types";
import { Badge, Card, Notice, SecondaryButton, SectionHeading } from "./ui";
import { useTheme } from "./ThemeContext";
import type { ThemeColors } from "./theme";

const emptyStats: DashboardStats = { totalPosts: 0, publishedPosts: 0, scheduledPosts: 0, failedPosts: 0, connectedAccounts: 0 };

interface DashboardAccount { id: string; platform: Platform; displayName: string; username: string; status: string }

const isCount = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0;
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const platformList = ["Instagram", "Facebook", "LinkedIn", "Threads"];
const accountPlatforms = ["Facebook", "Instagram", "LinkedIn", "Threads"] as const;
const statusList = ["draft", "scheduled", "publishing", "published", "failed"];
const parsePlatform = (v: unknown): Platform | null => (platformList.includes(v as string) ? (v as Platform) : null);
const parseStatus = (v: unknown): DashboardPost["status"] | null => (statusList.includes(v as string) ? (v as DashboardPost["status"]) : null);

function parseDashboard(payload: unknown) {
  if (!isRecord(payload) || !isRecord(payload.stats) || !Array.isArray(payload.recentPosts)) return null;
  const s = payload.stats;
  if (!isCount(s.totalPosts) || !isCount(s.publishedPosts) || !isCount(s.scheduledPosts) || !isCount(s.failedPosts) || !isCount(s.connectedAccounts)) return null;
  const stats: DashboardStats = {
    totalPosts: s.totalPosts, publishedPosts: s.publishedPosts, scheduledPosts: s.scheduledPosts,
    failedPosts: s.failedPosts, connectedAccounts: s.connectedAccounts,
  };
  const recentPosts: DashboardPost[] = [];
  for (const post of payload.recentPosts) {
    if (!isRecord(post) || typeof post.id !== "string" || typeof post.caption !== "string" || !Array.isArray(post.platforms) || typeof post.createdAt !== "string") return null;
    const platforms: Platform[] = [];
    for (const value of post.platforms) {
      const p = parsePlatform(value);
      if (!p) return null;
      platforms.push(p);
    }
    const status = parseStatus(post.status);
    if (!status) return null;
    recentPosts.push({
      id: post.id, caption: post.caption, platforms, status, createdAt: post.createdAt,
      scheduledAt: typeof post.scheduledAt === "string" ? post.scheduledAt : null,
    });
  }
  return { stats, recentPosts };
}

function parseAccounts(payload: unknown): DashboardAccount[] | null {
  if (!isRecord(payload) || !Array.isArray(payload.accounts)) return null;
  const out: DashboardAccount[] = [];
  for (const a of payload.accounts) {
    const platform = isRecord(a) ? parsePlatform(a.platform) : null;
    if (!isRecord(a) || typeof a.id !== "string" || !platform || typeof a.status !== "string") return null;
    out.push({
      id: a.id, platform, status: a.status,
      displayName: typeof a.displayName === "string" ? a.displayName : "",
      username: typeof a.username === "string" ? a.username : "",
    });
  }
  return out;
}

function formatDate(value: string) {
  const d = new Date(value);
  if (!Number.isFinite(d.getTime())) return "Date unavailable";
  return d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good Morning" : h < 17 ? "Good Afternoon" : "Good Evening";
}

function parseFirstName(payload: unknown) {
  if (!isRecord(payload) || !isRecord(payload.user) || typeof payload.user.name !== "string") {
    return null;
  }
  return payload.user.name.trim().split(/\s+/)[0] || null;
}

const postTone = { draft: "neutral", scheduled: "primary", publishing: "info", published: "success", failed: "danger" } as const;

function HeroPlatformGraphic({ styles }: { styles: ReturnType<typeof createStyles> }) {
  const { width } = useWindowDimensions();
  const compact = width < 400;
  const platformSize = compact ? 44 : 48;
  const floatValues = useMemo(
    () => accountPlatforms.map(() => new Animated.Value(0)),
    [],
  );
  const [reduceMotion, setReduceMotion] = useState(true);

  useEffect(() => {
    let active = true;
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduceMotion,
    );
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (active) setReduceMotion(enabled);
      })
      .catch((error: unknown) => {
        console.warn("Could not read the reduced-motion setting.", error);
      });
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (reduceMotion) return;
    const motions = floatValues.map((value, index) => {
      const duration = 2100 + index * 170;
      return Animated.loop(
        Animated.sequence([
          Animated.delay(index * 180),
          Animated.timing(value, {
            toValue: 1,
            duration,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(value, {
            toValue: 0,
            duration,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ]),
      );
    });
    motions.forEach((motion) => motion.start());
    return () => {
      motions.forEach((motion) => motion.stop());
      floatValues.forEach((value) => value.setValue(0));
    };
  }, [floatValues, reduceMotion]);

  return (
    <View pointerEvents="none" accessible={false} style={styles.heroMotionGraphic}>
      <View style={[styles.heroPlatformRow, compact && styles.heroPlatformRowCompact]}>
        {accountPlatforms.map((platform, index) => {
          return (
            <Animated.View
              key={platform}
              style={[
              styles.heroPlatformNode,
              compact && styles.heroPlatformNodeCompact,
                {
                  transform: [
                    {
                      translateX: floatValues[index].interpolate({
                        inputRange: [0, 1],
                        outputRange: [-3, 3],
                      }),
                    },
                    {
                      translateY: floatValues[index].interpolate({
                        inputRange: [0, 1],
                        outputRange: [2, -2],
                      }),
                    },
                    {
                      rotate: floatValues[index].interpolate({
                        inputRange: [0, 1],
                        outputRange: ["0deg", index % 2 === 0 ? "10deg" : "-10deg"],
                      }),
                    },
                  ],
                },
              ]}
            >
              <PlatformLogo platform={platform} size={platformSize} />
            </Animated.View>
          );
        })}
      </View>
    </View>
  );
}

export default function DashboardScreen({
  profileId, onCreatePost, onManageAccounts, onViewPosts,
}: {
  profileId: string | null; onCreatePost: () => void; onManageAccounts: () => void; onViewPosts: () => void;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { wide, width } = useLayout();
  const [stats, setStats] = useState(emptyStats);
  const [recentPosts, setRecentPosts] = useState<DashboardPost[]>([]);
  const [accounts, setAccounts] = useState<DashboardAccount[]>([]);
  const [firstName, setFirstName] = useState<string | null>(null);
  const [greetingText, setGreetingText] = useState(greeting);
  const [busy, setBusy] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [accountsError, setAccountsError] = useState("");

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true); else setBusy(true);
    setError(""); setAccountsError("");
    const [d, a, u] = await Promise.allSettled([
      (async () => {
        const r = await apiRequest("/api/dashboard", { cache: "no-store" }, profileId);
        if (!r.ok) throw new Error(await responseError(r));
        const p = parseDashboard(await r.json());
        if (!p) throw new Error("SocialSync returned an invalid dashboard response.");
        return p;
      })(),
      (async () => {
        const r = await apiRequest("/api/social-accounts", { cache: "no-store" }, profileId);
        if (!r.ok) throw new Error(await responseError(r));
        const p = parseAccounts(await r.json());
        if (!p) throw new Error("SocialSync returned an invalid accounts response.");
        return p;
      })(),
      (async () => {
        const r = await apiRequest("/api/auth/me", { cache: "no-store" });
        if (!r.ok) throw new Error(await responseError(r));
        const name = parseFirstName(await r.json());
        if (!name) throw new Error("SocialSync returned an invalid user profile.");
        return name;
      })(),
    ]);
    if (d.status === "fulfilled") { setStats(d.value.stats); setRecentPosts(d.value.recentPosts.slice(0, 5)); }
    else setError(d.reason instanceof Error ? d.reason.message : "Unable to load your dashboard.");
    if (a.status === "fulfilled") setAccounts(a.value);
    else setAccountsError(a.reason instanceof Error ? a.reason.message : "Unable to load connected accounts.");
    if (u.status === "fulfilled") setFirstName(u.value);
    else if (d.status === "fulfilled") setError(u.reason instanceof Error ? u.reason.message : "Unable to load your profile.");
    setBusy(false); setRefreshing(false);
  }, [profileId]);

  useEffect(() => { queueMicrotask(() => void load()); }, [load]);
  useEffect(() => {
    const updateGreeting = () => setGreetingText(greeting());
    const interval = setInterval(updateGreeting, 60_000);
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") {
        updateGreeting();
        void load(true);
      }
    });
    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, [load]);

  const cards = [
    { value: stats.publishedPosts, label: "Published", tint: colors.success },
    { value: stats.scheduledPosts, label: "Scheduled", tint: colors.info },
    { value: stats.failedPosts, label: "Needs attention", tint: colors.danger },
  ] as const;

  return (
    <ScrollView
      contentContainerStyle={{ paddingVertical: 16, paddingBottom: 32 }}
      refreshControl={<RefreshControl onRefresh={() => void load(true)} refreshing={refreshing} tintColor={colors.primary} />}
    >
      <Container>
        <LinearGradient
          colors={[
            "rgba(73,50,162,0.94)",
            "rgba(92,63,197,0.88)",
            "rgba(128,105,211,0.72)",
            "rgba(246,244,251,0.38)",
          ]}
          locations={[0, 0.46, 0.84, 1]}
          start={{ x: 0, y: 1 }}
          end={{ x: 1, y: 0 }}
          style={styles.hero}
        >
          <View style={styles.heroCopy}>
            <View style={styles.heroEyebrowRow}>
              <View style={styles.heroEyebrowDot} />
              <Text style={styles.heroEyebrow}>YOUR WORKSPACE</Text>
            </View>
            <Text style={[styles.heroTitle, width < 400 && { fontSize: 20, lineHeight: 24 }]}>
              {greetingText}{firstName ? "," : ""}
            </Text>
            {firstName ? (
              <View style={styles.heroNameRow}>
                <Text numberOfLines={1} style={styles.heroName}>{firstName}</Text>
                <HeroPlatformGraphic styles={styles} />
              </View>
            ) : null}
            <Text style={styles.heroDetail}>Your next post starts here.</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={onCreatePost}
            style={({ pressed }) => [
              styles.heroButtonPressable,
              pressed && styles.heroButtonPressed,
            ]}
          >
            <LinearGradient
              colors={["#FFFFFF", "#F5F1FF"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.heroButton}
            >
              <Ionicons name="add" size={19} color={colors.primaryDark} />
              <Text style={styles.heroButtonText}>Create a post</Text>
              <Ionicons name="arrow-forward" size={16} color={colors.primaryDark} />
            </LinearGradient>
          </Pressable>
        </LinearGradient>

        {error ? (
          <>
            <Notice tone="error">{error}</Notice>
            <SecondaryButton label="Retry" icon="refresh" onPress={() => void load()} />
          </>
        ) : null}

        {busy && !refreshing ? (
          <View style={styles.loading}>
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.loadingText}>Loading your dashboard</Text>
          </View>
        ) : (
          <>
            <View style={styles.statsGrid}>
              {cards.map((c, index) => (
                <View
                  key={c.label}
                  style={[
                    styles.metricCard,
                    index === 0
                      ? styles.metricCardGreen
                      : index === 1
                        ? styles.metricCardBlue
                        : styles.metricCardRed,
                  ]}
                >
                  <Text style={styles.metricValue}>{c.value}</Text>
                  <Text numberOfLines={1} style={styles.metricLabel}>{c.label}</Text>
                  <Text numberOfLines={1} style={[styles.metricCaption, { color: c.tint }]}>
                    {index === 0
                      ? "Published to channels"
                      : index === 1
                        ? c.value > 0 ? "Posts in queue" : "Ready to schedule"
                        : c.value > 0 ? "Review required" : "All clear"}
                  </Text>
                </View>
              ))}
            </View>

            <View style={[styles.columns, wide && styles.columnsWide]}>
              <Card style={[styles.dashboardCard, styles.accountsCard, wide && { flex: 1 }]}>
                <SectionHeading
                  title="Social accounts"
                  action={
                    <Pressable accessibilityRole="button" hitSlop={10} onPress={onManageAccounts}>
                      <Text style={styles.link}>{stats.connectedAccounts > 0 ? "Manage" : "Connect"}</Text>
                    </Pressable>
                  }
                />
                {accountsError ? (
                  <Notice tone="error">{accountsError}</Notice>
                ) : accounts.length === 0 ? (
                  <View style={styles.accountsEmpty}>
                    <View style={styles.platformsRow}>
                      <PlatformLogo platform="Facebook" size={24} />
                      <PlatformLogo platform="Instagram" size={24} />
                      <PlatformLogo platform="Threads" size={24} />
                      <PlatformLogo platform="LinkedIn" size={24} />
                    </View>
                    <Text style={styles.emptyTitle}>No accounts connected</Text>
                    <Text style={styles.emptyDetail}>
                      Connect Facebook, Instagram, or Threads to start publishing.
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      onPress={onManageAccounts}
                      style={({ pressed }) => [styles.connectButton, pressed && { opacity: 0.86 }]}
                    >
                      <Ionicons name="add" size={18} color="#FFFFFF" />
                      <Text style={styles.connectButtonText}>Connect your first channel</Text>
                    </Pressable>
                  </View>
                ) : (
                  <View style={styles.accountTiles}>
                    {accounts.slice(0, 3).map((a) => {
                    const name = a.platform === "Instagram" || a.platform === "Threads"
                      ? (a.username ? `@${a.username.replace(/^@/, "")}` : a.displayName || a.platform)
                      : a.displayName || a.platform;
                    const ok = a.status === "connected";
                    return (
                      <View key={a.id} style={styles.accountTile}>
                        <PlatformLogo platform={a.platform} size={42} />
                        <Text numberOfLines={1} style={styles.accountName}>{a.platform}</Text>
                        <Text numberOfLines={1} style={styles.accountHandle}>{name}</Text>
                        <View style={styles.accountStatus}>
                          <View style={[styles.accountStatusDot, !ok && styles.accountStatusDotOff]} />
                          <Text style={[styles.accountStatusText, !ok && styles.accountStatusTextOff]}>
                            {ok ? "Connected" : a.status}
                          </Text>
                        </View>
                      </View>
                    );
                    })}
                  </View>
                )}
                {accounts.length > 3 ? <Text style={styles.postMeta}>+{accounts.length - 3} more accounts</Text> : null}
              </Card>

              <Card style={[styles.dashboardCard, { flex: wide ? 1.4 : undefined }]}>
                <SectionHeading
                  title="Recent activity"
                  action={
                    <Pressable accessibilityRole="button" hitSlop={10} onPress={onViewPosts}>
                      <Text style={styles.link}>View all</Text>
                    </Pressable>
                  }
                />
                {recentPosts.length === 0 ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={onCreatePost}
                    style={({ pressed }) => [styles.recentEmpty, pressed && { opacity: 0.86 }]}
                  >
                    <View style={styles.recentPlaceholder}>
                      <Ionicons name="image-outline" size={24} color={colors.primary} />
                    </View>
                    <View style={styles.recentEmptyCopy}>
                      <Text style={styles.recentEmptyTitle}>Create your first post to see insights</Text>
                    </View>
                  </Pressable>
                ) : (
                  recentPosts.map((post) => (
                    <View key={post.id} style={styles.postRow}>
                      <View style={styles.logoStack}>
                        {post.platforms.slice(0, 2).map((p, i) => (
                          <View key={p} style={i > 0 && styles.logoOverlap}>
                            <PlatformLogo platform={p} size={34} />
                          </View>
                        ))}
                      </View>
                      <View style={styles.postBody}>
                        <Text numberOfLines={1} style={styles.postCaption}>{post.caption.trim() || "Untitled post"}</Text>
                        <Text numberOfLines={1} style={styles.postMeta}>
                          {post.platforms.join(" · ") || "No channel"} · {formatDate(post.scheduledAt ?? post.createdAt)}
                        </Text>
                      </View>
                      <Badge label={post.status} tone={postTone[post.status]} />
                    </View>
                  ))
                )}
              </Card>
            </View>
          </>
        )}
      </Container>
    </ScrollView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  hero: {
    position: "relative",
    minHeight: 208,
    borderRadius: 27,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.58)",
    padding: 18,
    gap: 15,
    overflow: "hidden",
    shadowColor: "#5543AA",
    shadowOpacity: 0.16,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  heroCopy: { width: "100%", gap: 4, zIndex: 1 },
  heroNameRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    minWidth: 0,
    marginTop: -2,
  },
  heroEyebrowRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  heroEyebrowDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#D8C8FF" },
  heroEyebrow: { color: "#E8E0FF", fontSize: 10, fontWeight: "700", letterSpacing: 1.1 },
  heroTitle: { color: "#FFFFFF", fontSize: 24, lineHeight: 30, fontWeight: "700", letterSpacing: -0.6 },
  heroName: {
    flexShrink: 1,
    color: "#D8C8FF",
    fontSize: 29,
    lineHeight: 32,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  heroDetail: { color: "rgba(255,255,255,0.84)", fontSize: 12, lineHeight: 17, maxWidth: 220 },
  heroButtonPressable: {
    alignSelf: "flex-start",
    borderRadius: 16,
    shadowColor: "#26145F",
    shadowOpacity: 0.24,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
    zIndex: 1,
  },
  heroButton: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.8)",
    borderRadius: 16,
    paddingHorizontal: 17,
  },
  heroButtonPressed: { opacity: 0.88, transform: [{ scale: 0.985 }] },
  heroButtonText: { color: colors.primaryDark, fontSize: 14, fontWeight: "700" },
  heroMotionGraphic: {
    flexShrink: 1,
    minWidth: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  heroPlatformRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  heroPlatformRowCompact: { gap: 4 },
  heroPlatformNode: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  heroPlatformNodeCompact: { width: 40, height: 40 },
  loading: { minHeight: 140, alignItems: "center", justifyContent: "center", gap: 10 },
  loadingText: { color: colors.mutedStrong, fontSize: 13 },
  statsGrid: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  metricCard: {
    flex: 1,
    minWidth: 0,
    maxWidth: 160,
    minHeight: 88,
    justifyContent: "center",
    gap: 3,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    paddingHorizontal: 11,
    paddingVertical: 10,
  },
  metricCardGreen: {
    backgroundColor: colors.successSoft,
    borderColor: "rgba(20,132,93,0.18)",
  },
  metricCardBlue: {
    backgroundColor: colors.infoSoft,
    borderColor: "rgba(40,99,142,0.18)",
  },
  metricCardRed: {
    backgroundColor: colors.dangerSoft,
    borderColor: "rgba(185,56,74,0.18)",
  },
  metricValue: { color: colors.ink, fontSize: 20, fontWeight: "700" },
  metricLabel: { color: colors.ink, fontSize: 11, fontWeight: "500" },
  metricCaption: { fontSize: 9, lineHeight: 13 },
  dashboardCard: {
    borderRadius: 16,
    padding: 16,
    shadowOpacity: 0,
    elevation: 0,
  },
  columns: { gap: 18 },
  columnsWide: { flexDirection: "row", alignItems: "flex-start" },
  link: { color: colors.primaryDark, fontSize: 13, fontWeight: "700" },
  postRow: { flexDirection: "row", alignItems: "center", gap: 12, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 13 },
  accountsCard: { gap: 15 },
  accountTiles: { flexDirection: "row", flexWrap: "wrap", gap: 9 },
  accountTile: {
    flexGrow: 1,
    flexBasis: "30%",
    minWidth: 90,
    alignItems: "center",
    gap: 7,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    backgroundColor: colors.surface,
    paddingHorizontal: 8,
    paddingVertical: 13,
  },
  accountName: { color: colors.ink, fontSize: 11, fontWeight: "800" },
  accountHandle: { maxWidth: "100%", color: colors.mutedStrong, fontSize: 9 },
  accountStatus: { flexDirection: "row", alignItems: "center", gap: 4 },
  accountStatusDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.success },
  accountStatusDotOff: { backgroundColor: colors.warning },
  accountStatusText: { color: colors.success, fontSize: 9, fontWeight: "700" },
  accountStatusTextOff: { color: colors.warning, textTransform: "capitalize" },
  accountsEmpty: { alignItems: "center", gap: 8, paddingTop: 2, paddingBottom: 3 },
  platformsRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 2 },
  emptyTitle: { color: colors.ink, fontSize: 14, fontWeight: "800" },
  emptyDetail: { color: colors.mutedStrong, fontSize: 11, lineHeight: 16, textAlign: "center" },
  connectButton: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 11,
    backgroundColor: colors.primary,
    paddingHorizontal: 15,
    marginTop: 4,
  },
  connectButtonText: { color: "#FFFFFF", fontSize: 11, fontWeight: "800" },
  recentEmpty: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 13,
    backgroundColor: colors.surface,
    padding: 9,
  },
  recentPlaceholder: {
    width: 60,
    height: 60,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: colors.primarySoft,
  },
  recentEmptyCopy: { flex: 1, gap: 6 },
  recentEmptyTitle: { color: colors.ink, fontSize: 11, fontWeight: "700" },
  logoStack: { flexDirection: "row" },
  logoOverlap: { marginLeft: -10, borderWidth: 2, borderColor: colors.surface, borderRadius: 12 },
  postBody: { flex: 1, minWidth: 0, gap: 2 },
  postCaption: { color: colors.ink, fontSize: 13, fontWeight: "700" },
  postMeta: { color: colors.mutedStrong, fontSize: 11 },
  });
}