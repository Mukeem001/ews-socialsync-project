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
import type { Platform, PostItem, PostStatus } from "./types";
import {
  Card,
  colors,
  Notice,
  ScreenTitle,
  uiStyles,
} from "./ui";

const filters: { label: string; value: "all" | PostStatus }[] = [
  { label: "All", value: "all" },
  { label: "Published", value: "published" },
  { label: "Drafts", value: "draft" },
  { label: "Scheduled", value: "scheduled" },
  { label: "Failed", value: "failed" },
];

const platforms: Platform[] = ["Instagram", "Facebook", "LinkedIn", "Threads"];
const statuses: PostStatus[] = ["draft", "scheduled", "publishing", "published", "failed"];

function isPlatform(value: unknown): value is Platform {
  return typeof value === "string" && platforms.includes(value as Platform);
}

function isStatus(value: unknown): value is PostStatus {
  return typeof value === "string" && statuses.includes(value as PostStatus);
}

function parsePosts(payload: unknown): PostItem[] | null {
  if (
    typeof payload !== "object" ||
    payload === null ||
    !("posts" in payload) ||
    !Array.isArray(payload.posts)
  ) {
    return null;
  }
  const posts: PostItem[] = [];
  for (const post of payload.posts) {
    if (
      typeof post !== "object" ||
      post === null ||
      !("_id" in post) ||
      typeof post._id !== "string" ||
      !("status" in post) ||
      !isStatus(post.status) ||
      !("createdAt" in post) ||
      typeof post.createdAt !== "string" ||
      !("platformContent" in post) ||
      !Array.isArray(post.platformContent)
    ) {
      return null;
    }
    const platformContent: PostItem["platformContent"] = [];
    for (const item of post.platformContent) {
      if (
        typeof item !== "object" ||
        item === null ||
        !("platform" in item) ||
        !isPlatform(item.platform) ||
        !("caption" in item) ||
        typeof item.caption !== "string"
      ) {
        return null;
      }
      platformContent.push({
        platform: item.platform,
        caption: item.caption,
        mediaUrl:
          "mediaUrl" in item && typeof item.mediaUrl === "string"
            ? item.mediaUrl
            : undefined,
      });
    }
    posts.push({
      id: post._id,
      status: post.status,
      createdAt: post.createdAt,
      scheduledAt:
        "scheduledAt" in post && typeof post.scheduledAt === "string"
          ? post.scheduledAt
          : null,
      platformContent,
    });
  }
  return posts;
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

export default function PostsScreen({
  profileId,
}: {
  profileId: string | null;
}) {
  const [filter, setFilter] = useState<"all" | PostStatus>("all");
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [busy, setBusy] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setBusy(true);
    setError("");
    try {
      const query = filter === "all" ? "" : `&status=${filter}`;
      const response = await apiRequest(
        `/api/posts?limit=50${query}`,
        { cache: "no-store" },
        profileId,
      );
      if (!response.ok) throw new Error(await responseError(response));
      const result = parsePosts(await response.json());
      if (!result) throw new Error("SocialSync returned an invalid posts list.");
      setPosts(result);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load your posts.",
      );
    } finally {
      setBusy(false);
      setRefreshing(false);
    }
  }, [filter, profileId]);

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
        eyebrow="Content library"
        title="My posts"
        detail="Browse your drafts, scheduled posts, and publishing history."
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {filters.map((item) => {
          const active = filter === item.value;
          return (
            <Pressable
              key={item.value}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setFilter(item.value)}
              style={[styles.filter, active && styles.filterActive]}
            >
              <Text style={[styles.filterText, active && styles.filterTextActive]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {error ? <Notice tone="error">{error}</Notice> : null}
      {busy && !refreshing ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.purple} />
          <Text style={uiStyles.muted}>Loading posts…</Text>
        </View>
      ) : posts.length === 0 ? (
        <Card>
          <Text style={styles.emptyTitle}>Nothing here yet</Text>
          <Text style={uiStyles.muted}>
            Posts matching this filter will appear here.
          </Text>
        </Card>
      ) : (
        posts.map((post) => {
          const firstContent = post.platformContent[0];
          return (
            <Card key={post.id}>
              <View style={styles.postTop}>
                <Text style={[styles.status, statusColors[post.status]]}>
                  {post.status}
                </Text>
                <Text style={styles.date}>
                  {formatDate(post.scheduledAt ?? post.createdAt)}
                </Text>
              </View>
              <Text numberOfLines={4} style={styles.caption}>
                {firstContent?.caption.trim() || "Untitled post"}
              </Text>
              <View style={styles.platforms}>
                {post.platformContent.map((item, index) => (
                  <Text key={`${item.platform}-${index}`} style={styles.platform}>
                    {item.platform}
                  </Text>
                ))}
              </View>
            </Card>
          );
        })
      )}
    </ScrollView>
  );
}

const statusColors = StyleSheet.create({
  draft: { color: "#5B5A68", backgroundColor: "#F0EFF4" },
  scheduled: { color: "#6744C2", backgroundColor: "#F1ECFF" },
  publishing: { color: "#28638E", backgroundColor: "#EAF5FF" },
  published: { color: colors.green, backgroundColor: colors.greenLight },
  failed: { color: colors.red, backgroundColor: colors.redLight },
});

const styles = StyleSheet.create({
  filterRow: { gap: 8, paddingRight: 20 },
  filter: {
    borderRadius: 99,
    borderColor: colors.line,
    borderWidth: 1,
    backgroundColor: colors.surface,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  filterActive: { backgroundColor: colors.purple, borderColor: colors.purple },
  filterText: { color: colors.muted, fontSize: 12, fontWeight: "600" },
  filterTextActive: { color: "#FFFFFF" },
  loading: { minHeight: 150, alignItems: "center", justifyContent: "center", gap: 10 },
  emptyTitle: { color: colors.ink, fontSize: 15, fontWeight: "700" },
  postTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  status: {
    overflow: "hidden",
    borderRadius: 99,
    paddingHorizontal: 9,
    paddingVertical: 5,
    fontSize: 10,
    fontWeight: "700",
    textTransform: "capitalize",
  },
  date: { color: colors.muted, fontSize: 11 },
  caption: { color: colors.ink, fontSize: 14, lineHeight: 21 },
  platforms: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  platform: {
    color: colors.purple,
    backgroundColor: colors.purpleLight,
    borderRadius: 7,
    overflow: "hidden",
    paddingHorizontal: 8,
    paddingVertical: 5,
    fontSize: 10,
    fontWeight: "700",
  },
});
