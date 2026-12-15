import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { apiRequest, responseError } from "./api";
import type { DashboardPost, DashboardStats, Platform } from "./types";
import {
  Card,
  colors,
  Notice,
  ScreenTitle,
  SectionHeading,
  uiStyles,
} from "./ui";

const emptyStats: DashboardStats = {
  totalPosts: 0,
  publishedPosts: 0,
  scheduledPosts: 0,
  failedPosts: 0,
  connectedAccounts: 0,
};

const statLabels: { key: keyof DashboardStats; label: string }[] = [
  { key: "totalPosts", label: "Total posts" },
  { key: "publishedPosts", label: "Published" },
  { key: "scheduledPosts", label: "Scheduled" },
  { key: "failedPosts", label: "Needs attention" },
  { key: "connectedAccounts", label: "Connected accounts" },
];

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parsePlatform(value: unknown): Platform | null {
  if (
    value === "Instagram" ||
    value === "Facebook" ||
    value === "LinkedIn" ||
    value === "Threads"
  ) {
    return value;
  }
  return null;
}

function parseStatus(value: unknown): DashboardPost["status"] | null {
  return value === "draft" ||
    value === "scheduled" ||
    value === "publishing" ||
    value === "published" ||
    value === "failed"
    ? value
    : null;
}

function parseDashboard(payload: unknown) {
  if (
    !isRecord(payload) ||
    !isRecord(payload.stats) ||
    !Array.isArray(payload.recentPosts)
  ) {
    return null;
  }

  const rawStats = payload.stats;
  const totalPosts = rawStats.totalPosts;
  const publishedPosts = rawStats.publishedPosts;
  const scheduledPosts = rawStats.scheduledPosts;
  const failedPosts = rawStats.failedPosts;
  const connectedAccounts = rawStats.connectedAccounts;
  if (
    !isCount(totalPosts) ||
    !isCount(publishedPosts) ||
    !isCount(scheduledPosts) ||
    !isCount(failedPosts) ||
    !isCount(connectedAccounts)
  ) {
    return null;
  }
  const stats: DashboardStats = {
    totalPosts,
    publishedPosts,
    scheduledPosts,
    failedPosts,
    connectedAccounts,
  };

  const recentPosts: DashboardPost[] = [];
  for (const post of payload.recentPosts) {
    if (
      !isRecord(post) ||
      typeof post.id !== "string" ||
      typeof post.caption !== "string" ||
      !Array.isArray(post.platforms) ||
      typeof post.createdAt !== "string"
    ) {
      return null;
    }

    const platforms: Platform[] = [];
    for (const value of post.platforms) {
      const platform = parsePlatform(value);
      if (!platform) return null;
      platforms.push(platform);
    }
    const status = parseStatus(post.status);
    if (!status) {
      return null;
    }

    recentPosts.push({
      id: post.id,
      caption: post.caption,
      platforms,
      status,
      createdAt: post.createdAt,
      scheduledAt:
        "scheduledAt" in post && typeof post.scheduledAt === "string"
          ? post.scheduledAt
          : null,
    });
  }

  return {
    stats,
    recentPosts,
  };
}

export default function DashboardScreen({
  profileId,
  onCreatePost,
  onViewPosts,
}: {
  profileId: string | null;
  onCreatePost: () => void;
  onViewPosts: () => void;
}) {
  const [stats, setStats] = useState(emptyStats);
  const [recentPosts, setRecentPosts] = useState<DashboardPost[]>([]);
  const [busy, setBusy] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setBusy(true);
    setError("");
    try {
      const response = await apiRequest(
        "/api/dashboard",
        { cache: "no-store" },
        profileId,
      );
      if (!response.ok) throw new Error(await responseError(response));
      const parsed = parseDashboard(await response.json());
      if (!parsed) throw new Error("SocialSync returned an invalid dashboard response.");
      setStats(parsed.stats);
      setRecentPosts(parsed.recentPosts.slice(0, 4));
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load your dashboard.",
      );
    } finally {
      setBusy(false);
      setRefreshing(false);
    }
  }, [profileId]);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  return (
    <ScrollView
      contentContainerStyle={uiStyles.page}
      refreshControl={
        <RefreshControl
          onRefresh={() => void load(true)}
          refreshing={refreshing}
          tintColor={colors.purple}
        />
      }
    >
      <ScreenTitle
        eyebrow="Your workspace"
        title="Overview"
        detail="A clear view of your content and connected channels."
      />
      {error ? <Notice tone="error">{error}</Notice> : null}
      {busy && !refreshing ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.purple} />
          <Text style={uiStyles.muted}>Loading your workspace…</Text>
        </View>
      ) : (
        <>
          <View style={styles.statsGrid}>
            {statLabels.map((item) => (
              <Card key={item.key} style={styles.statCard}>
                <Text style={styles.statNumber}>{stats[item.key]}</Text>
                <Text style={styles.statLabel}>{item.label}</Text>
              </Card>
            ))}
          </View>
          <Card>
            <SectionHeading
              title="Recent posts"
              action={
                <Pressable
                  accessibilityRole="button"
                  hitSlop={8}
                  onPress={onViewPosts}
                >
                  <Text style={styles.link}>View all</Text>
                </Pressable>
              }
            />
            {recentPosts.length === 0 ? (
              <Text style={uiStyles.muted}>
                Your recent posts will show here after you publish or save one.
              </Text>
            ) : (
              recentPosts.map((post) => (
                <View key={post.id} style={styles.postRow}>
                  <View style={styles.postText}>
                    <Text numberOfLines={2} style={styles.postCaption}>
                      {post.caption.trim() || "Untitled post"}
                    </Text>
                    <Text style={styles.postMeta}>
                      {post.platforms.join(" · ") || "No channel"} ·{" "}
                      {post.status}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </Card>
          <Card style={styles.createCard}>
            <Text style={styles.createTitle}>Ready to make something?</Text>
            <Text style={styles.createDetail}>
              Choose a photo or video and let AI help with the captions.
            </Text>
            <Text onPress={onCreatePost} style={styles.createAction}>
              Create a post  →
            </Text>
          </Card>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loading: {
    minHeight: 160,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  statCard: { flexGrow: 1, flexBasis: "30%", minWidth: "30%", padding: 14, gap: 5 },
  statNumber: { color: colors.ink, fontSize: 22, fontWeight: "800" },
  statLabel: { color: colors.muted, fontSize: 11, lineHeight: 15 },
  link: { color: colors.purple, fontSize: 12, fontWeight: "700" },
  postRow: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 },
  postText: { gap: 5 },
  postCaption: { color: colors.ink, fontSize: 13, fontWeight: "600", lineHeight: 18 },
  postMeta: { color: colors.muted, fontSize: 11, textTransform: "capitalize" },
  createCard: { backgroundColor: "#F1EEFF", borderColor: "#E8E3FF" },
  createTitle: { color: colors.ink, fontSize: 16, fontWeight: "700" },
  createDetail: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  createAction: { color: colors.purple, fontSize: 14, fontWeight: "700", paddingTop: 2 },
});
