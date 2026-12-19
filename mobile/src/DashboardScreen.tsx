import { useCallback, useEffect, useState } from "react";
import {
  AppState,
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
  SecondaryButton,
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
];

interface DashboardAccount {
  id: string;
  platform: Platform;
  displayName: string;
  username: string;
  status: string;
}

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

function parseAccounts(payload: unknown): DashboardAccount[] | null {
  if (!isRecord(payload) || !Array.isArray(payload.accounts)) return null;
  const accounts: DashboardAccount[] = [];
  for (const account of payload.accounts) {
    const platform = isRecord(account) ? parsePlatform(account.platform) : null;
    if (
      !isRecord(account) ||
      typeof account.id !== "string" ||
      !platform ||
      typeof account.status !== "string"
    ) {
      return null;
    }
    accounts.push({
      id: account.id,
      platform,
      displayName:
        typeof account.displayName === "string" ? account.displayName : "",
      username: typeof account.username === "string" ? account.username : "",
      status: account.status,
    });
  }
  return accounts;
}

function formatDate(value: string) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Date unavailable";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function DashboardScreen({
  profileId,
  onCreatePost,
  onManageAccounts,
  onViewPosts,
}: {
  profileId: string | null;
  onCreatePost: () => void;
  onManageAccounts: () => void;
  onViewPosts: () => void;
}) {
  const [stats, setStats] = useState(emptyStats);
  const [recentPosts, setRecentPosts] = useState<DashboardPost[]>([]);
  const [accounts, setAccounts] = useState<DashboardAccount[]>([]);
  const [busy, setBusy] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [accountsError, setAccountsError] = useState("");

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setBusy(true);
    setError("");
    setAccountsError("");
    const [dashboardResult, accountsResult] = await Promise.allSettled([
      (async () => {
        const response = await apiRequest(
          "/api/dashboard",
          { cache: "no-store" },
          profileId,
        );
        if (!response.ok) throw new Error(await responseError(response));
        const parsed = parseDashboard(await response.json());
        if (!parsed) {
          throw new Error("SocialSync returned an invalid dashboard response.");
        }
        return parsed;
      })(),
      (async () => {
        const response = await apiRequest(
          "/api/social-accounts",
          { cache: "no-store" },
          profileId,
        );
        if (!response.ok) throw new Error(await responseError(response));
        const parsed = parseAccounts(await response.json());
        if (!parsed) {
          throw new Error("SocialSync returned an invalid accounts response.");
        }
        return parsed;
      })(),
    ]);

    if (dashboardResult.status === "fulfilled") {
      setStats(dashboardResult.value.stats);
      setRecentPosts(dashboardResult.value.recentPosts.slice(0, 4));
    } else {
      setError(
        dashboardResult.reason instanceof Error
          ? dashboardResult.reason.message
          : "Unable to load your dashboard.",
      );
    }
    if (accountsResult.status === "fulfilled") {
      setAccounts(accountsResult.value);
    } else {
      setAccountsError(
        accountsResult.reason instanceof Error
          ? accountsResult.reason.message
          : "Unable to load connected accounts.",
      );
    }
    setBusy(false);
    setRefreshing(false);
  }, [profileId]);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void load(true);
    });
    return () => subscription.remove();
  }, [load]);

  return (
    <ScrollView
      contentContainerStyle={styles.page}
      refreshControl={
        <RefreshControl
          onRefresh={() => void load(true)}
          refreshing={refreshing}
          tintColor={colors.purple}
        />
      }
    >
      <View style={styles.topRow}>
        <View style={styles.titleWrapper}>
          <ScreenTitle
            eyebrow="Your workspace"
            title="Dashboard"
            detail="Content and publishing at a glance."
          />
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={onCreatePost}
          style={({ pressed }) => [
            styles.createButton,
            pressed && styles.buttonPressed,
          ]}
        >
          <Text style={styles.createGlyph}>＋</Text>
          <Text style={styles.createLabel}>Create</Text>
        </Pressable>
      </View>
      {error ? (
        <>
          <Notice tone="error">{error}</Notice>
          <SecondaryButton label="Retry" onPress={() => void load()} />
        </>
      ) : null}
      {busy && !refreshing ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.purple} />
          <Text style={uiStyles.muted}>Loading your dashboard…</Text>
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
          <Card style={styles.accountsCard}>
            <View style={styles.accountsHeader}>
              <View style={styles.accountsHeading}>
                <Text style={styles.sectionTitle}>Social accounts</Text>
                <Text style={styles.accountsCount}>
                  {stats.connectedAccounts} connected
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={onManageAccounts}
                style={({ pressed }) => [
                  styles.accountAction,
                  pressed && styles.buttonPressed,
                ]}
              >
                <Text style={styles.accountActionText}>
                  {stats.connectedAccounts > 0 ? "Manage" : "Connect"}
                </Text>
              </Pressable>
            </View>
            {accountsError ? (
              <Notice tone="error">{accountsError}</Notice>
            ) : accounts.length === 0 ? (
              <Text style={styles.emptyAccounts}>
                Connect Facebook or Instagram to publish from SocialSync.
              </Text>
            ) : (
              <View style={styles.accountList}>
                {accounts.slice(0, 3).map((account) => {
                  const accountName =
                    account.platform === "Instagram" || account.platform === "Threads"
                      ? account.username
                        ? `@${account.username.replace(/^@/, "")}`
                        : account.displayName || account.platform
                      : account.displayName || account.platform;
                  const connected = account.status === "connected";
                  return (
                    <View key={account.id} style={styles.accountRow}>
                      <View style={[styles.accountMark, platformMarks[account.platform]]}>
                        <Text style={styles.accountMarkText}>
                          {account.platform.slice(0, 1)}
                        </Text>
                      </View>
                      <Text numberOfLines={1} style={styles.accountName}>
                        {accountName}
                      </Text>
                      <Text
                        style={[
                          styles.accountStatus,
                          connected ? styles.accountConnected : styles.accountNeedsAction,
                        ]}
                      >
                        {connected ? "Connected" : account.status}
                      </Text>
                    </View>
                  );
                })}
                {accounts.length > 3 ? (
                  <Text style={styles.moreAccounts}>
                    +{accounts.length - 3} more accounts
                  </Text>
                ) : null}
              </View>
            )}
          </Card>
          <Card style={styles.recentCard}>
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
              <View style={styles.emptyPosts}>
                <Text style={styles.emptyPostsText}>
                  Your recent posts will appear here.
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={onCreatePost}
                  style={styles.emptyPostsAction}
                >
                  <Text style={styles.link}>Create your first post</Text>
                </Pressable>
              </View>
            ) : (
              recentPosts.map((post) => (
                <View key={post.id} style={styles.postRow}>
                  <View style={styles.postContent}>
                    <Text numberOfLines={2} style={styles.postCaption}>
                      {post.caption.trim() || "Untitled post"}
                    </Text>
                    <View style={styles.postMetaRow}>
                      <Text numberOfLines={1} style={styles.postMeta}>
                        {post.platforms.join(" · ") || "No channel"}
                      </Text>
                      <Text style={styles.postDate}>
                        {formatDate(post.scheduledAt ?? post.createdAt)}
                      </Text>
                    </View>
                  </View>
                  <Text style={[styles.status, statusColors[post.status]]}>
                    {post.status}
                  </Text>
                </View>
              ))
            )}
          </Card>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    flexGrow: 1,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 16,
    gap: 10,
  },
  topRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  titleWrapper: { flex: 1, minWidth: 0 },
  createButton: {
    minHeight: 38,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 11,
    backgroundColor: colors.purple,
    paddingHorizontal: 11,
  },
  createGlyph: { color: "#FFFFFF", fontSize: 17, fontWeight: "700" },
  createLabel: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  buttonPressed: { opacity: 0.75 },
  loading: {
    minHeight: 140,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  statCard: {
    flexGrow: 1,
    flexBasis: "47%",
    padding: 10,
    gap: 3,
    borderRadius: 13,
  },
  statNumber: { color: colors.ink, fontSize: 20, fontWeight: "800" },
  statLabel: { color: colors.muted, fontSize: 10, lineHeight: 13 },
  accountsCard: { gap: 8, padding: 12, borderRadius: 15 },
  accountsHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  accountsHeading: { gap: 2 },
  sectionTitle: { color: colors.ink, fontSize: 14, fontWeight: "700" },
  accountsCount: { color: colors.muted, fontSize: 11 },
  accountAction: {
    minHeight: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: colors.purpleLight,
    paddingHorizontal: 12,
  },
  accountActionText: { color: colors.purple, fontSize: 12, fontWeight: "700" },
  emptyAccounts: { color: colors.muted, fontSize: 11, lineHeight: 16 },
  accountList: { gap: 7 },
  accountRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  accountMark: {
    width: 23,
    height: 23,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
  },
  accountMarkText: { color: colors.ink, fontSize: 11, fontWeight: "800" },
  accountName: { flex: 1, color: colors.ink, fontSize: 12, fontWeight: "600" },
  accountStatus: { fontSize: 10, fontWeight: "600", textTransform: "capitalize" },
  accountConnected: { color: colors.green },
  accountNeedsAction: { color: colors.amber },
  moreAccounts: { color: colors.muted, fontSize: 10, paddingLeft: 33 },
  recentCard: { gap: 8, padding: 12, borderRadius: 15 },
  link: { color: colors.purple, fontSize: 12, fontWeight: "700" },
  postRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 8,
  },
  postContent: { flex: 1, gap: 4 },
  postCaption: { color: colors.ink, fontSize: 12, fontWeight: "600", lineHeight: 17 },
  postMetaRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6 },
  postMeta: { flex: 1, color: colors.muted, fontSize: 10 },
  postDate: { color: colors.muted, fontSize: 10 },
  status: {
    overflow: "hidden",
    borderRadius: 99,
    paddingHorizontal: 7,
    paddingVertical: 4,
    fontSize: 9,
    fontWeight: "700",
    textTransform: "capitalize",
  },
  emptyPosts: { gap: 6, paddingVertical: 4 },
  emptyPostsText: { color: colors.muted, fontSize: 12 },
  emptyPostsAction: { alignSelf: "flex-start", paddingVertical: 2 },
});

const platformMarks = StyleSheet.create({
  Facebook: { backgroundColor: "#E8F0FE" },
  Instagram: { backgroundColor: "#FCE8F2" },
  LinkedIn: { backgroundColor: "#E7F3FA" },
  Threads: { backgroundColor: "#F0EFF4" },
});

const statusColors = StyleSheet.create({
  draft: { color: "#5B5A68", backgroundColor: "#F0EFF4" },
  scheduled: { color: "#6744C2", backgroundColor: "#F1ECFF" },
  publishing: { color: "#28638E", backgroundColor: "#EAF5FF" },
  published: { color: colors.green, backgroundColor: colors.greenLight },
  failed: { color: colors.red, backgroundColor: colors.redLight },
});
