import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  ActivityIndicator,
  Image as NativeImage,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { apiRequest, responseError } from "./api";
import { PlatformLogo } from "./PlatformLogo";
import type { Platform, PostItem, PostStatus } from "./types";
import {
  Card,
  colors,
  Notice,
  SecondaryButton,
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parsePosts(payload: unknown): PostItem[] | null {
  if (
    !isRecord(payload) ||
    !Array.isArray(payload.posts)
  ) {
    return null;
  }
  const posts: PostItem[] = [];
  for (const post of payload.posts) {
    if (
      !isRecord(post) ||
      typeof post._id !== "string" ||
      !isStatus(post.status) ||
      typeof post.createdAt !== "string" ||
      !Array.isArray(post.platformContent)
    ) {
      return null;
    }
    const platformContent: PostItem["platformContent"] = [];
    for (const item of post.platformContent) {
      if (
        !isRecord(item) ||
        !isPlatform(item.platform) ||
        typeof item.caption !== "string" ||
        (item.format !== undefined && typeof item.format !== "string") ||
        (item.mediaUrl !== undefined && typeof item.mediaUrl !== "string") ||
        (item.mediaType !== undefined &&
          item.mediaType !== "image" &&
          item.mediaType !== "video") ||
        (item.coverImageUrl !== undefined &&
          typeof item.coverImageUrl !== "string")
      ) {
        return null;
      }
      platformContent.push({
        platform: item.platform,
        caption: item.caption,
        format: item.format,
        mediaUrl: item.mediaUrl,
        mediaType: item.mediaType,
        coverImageUrl: item.coverImageUrl,
      });
    }
    const publishResults: PostItem["publishResults"] = [];
    if (post.publishResults !== undefined && !Array.isArray(post.publishResults)) {
      return null;
    }
    for (const result of post.publishResults ?? []) {
      if (
        !isRecord(result) ||
        !isPlatform(result.platform) ||
        (result.status !== "published" && result.status !== "failed") ||
        (result.error !== undefined && typeof result.error !== "string")
      ) {
        return null;
      }
      publishResults.push({
        platform: result.platform,
        status: result.status,
        error: result.error,
      });
    }
    posts.push({
      id: post._id,
      status: post.status,
      createdAt: post.createdAt,
      scheduledAt:
        typeof post.scheduledAt === "string" ? post.scheduledAt : null,
      publishResults,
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
  onCreatePost,
}: {
  profileId: string | null;
  onCreatePost: () => void;
}) {
  const [filter, setFilter] = useState<"all" | PostStatus>("all");
  const [search, setSearch] = useState("");
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [expandedCaptions, setExpandedCaptions] = useState<string[]>([]);
  const [busy, setBusy] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteIssue, setDeleteIssue] = useState<{
    postId: string;
    message: string;
    allowLocalOnly: boolean;
  } | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setBusy(true);
    setError("");
    try {
      const query = filter === "all" ? "" : `&status=${filter}`;
      const response = await apiRequest(
        `/api/posts?limit=100${query}`,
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

  const deletePost = useCallback(async (
    post: PostItem,
    deleteFromPlatforms: boolean,
  ) => {
    setDeletingId(post.id);
    setDeleteIssue(null);
    try {
      const response = await apiRequest(
        `/api/posts/${encodeURIComponent(post.id)}`,
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ deleteFromPlatforms }),
        },
        profileId,
      );
      const result: unknown = await response.json().catch(() => null);
      if (
        isRecord(result) &&
        result.deleted === false &&
        Array.isArray(result.platformResults)
      ) {
        const failures = result.platformResults
          .filter(
            (item): item is Record<string, unknown> =>
              isRecord(item) && item.status === "failed",
          )
          .map((item) => {
            const platform = isPlatform(item.platform) ? item.platform : "Platform";
            const message =
              typeof item.error === "string" ? item.error : "Removal failed.";
            return `${platform}: ${message}`;
          });
        setDeleteIssue({
          postId: post.id,
          message:
            failures.length > 0
              ? failures.join("\n")
              : "Published copies could not be removed.",
          allowLocalOnly: true,
        });
        return;
      }
      if (!response.ok) {
        const message =
          isRecord(result) && typeof result.error === "string"
            ? result.error
            : `Unable to delete this post (HTTP ${response.status}).`;
        throw new Error(message);
      }
      if (!isRecord(result) || result.deleted !== true) {
        throw new Error("SocialSync returned an invalid delete response.");
      }
      setPosts((current) => current.filter((item) => item.id !== post.id));
    } catch (requestError) {
      setDeleteIssue({
        postId: post.id,
        message:
          requestError instanceof Error
            ? requestError.message
            : "Unable to delete this post.",
        allowLocalOnly: false,
      });
    } finally {
      setDeletingId(null);
    }
  }, [profileId]);

  const confirmDelete = useCallback((post: PostItem) => {
    if (post.status === "publishing") return;
    const hasPublishedCopy =
      post.status === "published" ||
      post.publishResults.some((result) => result.status === "published");
    if (!hasPublishedCopy) {
      Alert.alert(
        "Delete post?",
        "This will permanently remove the post from SocialSync.",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Delete",
            style: "destructive",
            onPress: () => void deletePost(post, false),
          },
        ],
      );
      return;
    }
    Alert.alert(
      "Delete published post?",
      "Choose whether SocialSync should also remove published copies. If platform removal fails, the post will stay in your list.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "SocialSync only",
          onPress: () => void deletePost(post, false),
        },
        {
          text: "Also remove copies",
          style: "destructive",
          onPress: () => void deletePost(post, true),
        },
      ],
    );
  }, [deletePost]);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  const filteredPosts = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return posts;
    return posts.filter((post) =>
      post.platformContent.some(
        (content) =>
          content.caption.toLocaleLowerCase().includes(query) ||
          content.platform.toLocaleLowerCase().includes(query),
      ),
    );
  }, [posts, search]);

  const toggleCaption = (captionId: string) => {
    setExpandedCaptions((current) =>
      current.includes(captionId)
        ? current.filter((id) => id !== captionId)
        : [...current, captionId],
    );
  };

  return (
    <ScrollView
      contentContainerStyle={styles.page}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          onRefresh={() => void load(true)}
          refreshing={refreshing}
          tintColor={colors.purple}
        />
      }
    >
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <Text style={styles.eyebrow}>CONTENT LIBRARY</Text>
          <Text style={styles.title}>My posts</Text>
          <Text style={styles.subtitle}>Your content, all in one place.</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={onCreatePost}
          style={({ pressed }) => [
            styles.createButton,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.createGlyph}>＋</Text>
          <Text style={styles.createText}>Create</Text>
        </Pressable>
      </View>
      <View style={styles.summaryRow}>
        <Text style={styles.summaryLabel}>POSTS</Text>
        <Text style={styles.summaryCount}>
          {filteredPosts.length} {filteredPosts.length === 1 ? "post" : "posts"}
        </Text>
      </View>
      <View style={styles.searchBox}>
        <View accessible={false} style={styles.searchIcon}>
          <View style={styles.searchLens} />
          <View style={styles.searchHandle} />
        </View>
        <TextInput
          accessibilityLabel="Search posts"
          onChangeText={setSearch}
          placeholder="Search captions or channels"
          placeholderTextColor={colors.muted}
          returnKeyType="search"
          style={styles.searchInput}
          value={search}
        />
        {search ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            hitSlop={8}
            onPress={() => setSearch("")}
            style={styles.clearSearch}
          >
            <Text style={styles.clearSearchText}>×</Text>
          </Pressable>
        ) : null}
      </View>
      <ScrollView
        horizontal
        style={styles.filterScroller}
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

      {error ? (
        <>
          <Notice tone="error">{error}</Notice>
          <SecondaryButton label="Try again" onPress={() => void load()} />
        </>
      ) : null}
      {busy && !refreshing ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.purple} />
          <Text style={uiStyles.muted}>Loading posts…</Text>
        </View>
      ) : filteredPosts.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>
            {search
              ? "No matching posts"
              : posts.length === 0
                ? "Your library is ready"
                : "No results in this view"}
          </Text>
          <Text style={styles.emptyDetail}>
            {search
              ? "Try another caption or channel name."
              : posts.length === 0
                ? "Create your first post and it will appear here."
                : "Try another search or choose a different filter."}
          </Text>
          {posts.length === 0 && !search ? (
            <Pressable
              accessibilityRole="button"
              onPress={onCreatePost}
              style={styles.emptyAction}
            >
              <Text style={styles.emptyActionText}>Create your first post</Text>
            </Pressable>
          ) : null}
        </View>
      ) : (
        <View style={styles.postList}>
          {filteredPosts.map((post) => {
            const firstContent = post.platformContent.find(
              (item) => item.mediaUrl || item.coverImageUrl,
            );
            const isVideo =
              firstContent?.mediaType === "video" ||
              firstContent?.format === "Video" ||
              firstContent?.format === "Reel";
            const channelCaptionsExpanded = expandedCaptions.includes(
              `${post.id}-channels`,
            );
            const visibleContent = channelCaptionsExpanded
              ? post.platformContent
              : post.platformContent.slice(0, 1);
            return (
              <Card key={post.id} style={styles.postCard}>
                <View style={styles.postTop}>
                  <Text style={[styles.status, statusColors[post.status]]}>
                    {post.status}
                  </Text>
                  <Text numberOfLines={1} style={styles.date}>
                    {post.status === "scheduled" ? "Scheduled · " : ""}
                    {formatDate(post.scheduledAt ?? post.createdAt)}
                  </Text>
                </View>
                <View style={styles.platforms}>
                  {post.platformContent.map((item, index) => (
                    <View
                      key={`${item.platform}-${index}`}
                      style={[
                        styles.platform,
                        platformColors[item.platform],
                      ]}
                    >
                      <PlatformLogo platform={item.platform} size={16} />
                      <Text
                        style={[
                          styles.platformText,
                          platformTextColors[item.platform],
                        ]}
                      >
                        {item.platform}
                      </Text>
                    </View>
                  ))}
                </View>
                {firstContent && (
                  <View style={styles.media}>
                    {isVideo ? (
                      firstContent.coverImageUrl ? (
                        <NativeImage
                          accessibilityLabel={`${firstContent.platform} video cover`}
                          resizeMode="cover"
                          source={{ uri: firstContent.coverImageUrl }}
                          style={styles.mediaImage}
                        />
                      ) : (
                        <View style={styles.videoPlaceholder}>
                          <Text style={styles.videoIcon}>▶</Text>
                          <Text style={styles.videoLabel}>VIDEO</Text>
                        </View>
                      )
                    ) : firstContent.mediaUrl ? (
                      <NativeImage
                        accessibilityLabel={`${firstContent.platform} post image`}
                        resizeMode="cover"
                        source={{ uri: firstContent.mediaUrl }}
                        style={styles.mediaImage}
                      />
                    ) : null}
                    {isVideo ? (
                      <View style={styles.videoBadge}>
                        <Text style={styles.videoBadgeText}>▶ VIDEO</Text>
                      </View>
                    ) : null}
                  </View>
                )}
                {visibleContent.map((item, index) => (
                  <View
                    key={`${item.platform}-caption-${index}`}
                    style={styles.contentBlock}
                  >
                    <Text style={styles.contentLabel}>
                      {item.platform} caption
                    </Text>
                    <Text
                      numberOfLines={
                        expandedCaptions.includes(`${post.id}-${index}`)
                          ? undefined
                          : 3
                      }
                      style={styles.caption}
                    >
                      {item.caption.trim() || "Untitled post"}
                    </Text>
                    {item.caption.length > 150 ? (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => toggleCaption(`${post.id}-${index}`)}
                        style={styles.moreButton}
                      >
                        <Text style={styles.moreText}>
                          {expandedCaptions.includes(`${post.id}-${index}`)
                            ? "Show less"
                            : "Read full caption"}
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                ))}
                {post.platformContent.length > 1 ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: channelCaptionsExpanded }}
                    onPress={() => toggleCaption(`${post.id}-channels`)}
                    style={styles.moreChannelsButton}
                  >
                    <Text style={styles.moreText}>
                      {channelCaptionsExpanded
                        ? "Hide other captions"
                        : `View ${post.platformContent.length - 1} more ${
                            post.platformContent.length === 2 ? "caption" : "captions"
                          }`}
                    </Text>
                  </Pressable>
                ) : null}
                {post.publishResults.length > 0 ? (
                  <View style={styles.resultBlock}>
                    <Text style={styles.contentLabel}>Publishing results</Text>
                    {post.publishResults.map((result, index) => (
                      <View
                        key={`${result.platform}-${index}`}
                        style={styles.resultRow}
                      >
                        <Text
                          style={[
                            styles.resultStatus,
                            result.status === "published"
                              ? styles.resultSuccess
                              : styles.resultFailed,
                          ]}
                        >
                          {result.platform} · {result.status}
                        </Text>
                        {result.error ? (
                          <Text style={styles.resultError}>{result.error}</Text>
                        ) : null}
                      </View>
                    ))}
                  </View>
                ) : null}
                {deleteIssue?.postId === post.id ? (
                  <>
                    <Notice tone={deleteIssue.allowLocalOnly ? "warning" : "error"}>
                      {deleteIssue.message}
                    </Notice>
                    {deleteIssue.allowLocalOnly ? (
                      <SecondaryButton
                        disabled={deletingId === post.id}
                        label="Remove from SocialSync only"
                        onPress={() => void deletePost(post, false)}
                      />
                    ) : null}
                  </>
                ) : null}
                {post.status === "publishing" ? (
                  <Text style={styles.deleteHint}>
                    Deletion is unavailable while publishing is in progress.
                  </Text>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ disabled: deletingId === post.id }}
                    disabled={deletingId === post.id}
                    onPress={() => confirmDelete(post)}
                    style={({ pressed }) => [
                      styles.deleteButton,
                      pressed && styles.pressed,
                    ]}
                  >
                    {deletingId === post.id ? (
                      <ActivityIndicator size="small" color={colors.red} />
                    ) : (
                      <Text style={styles.deleteText}>Delete post</Text>
                    )}
                  </Pressable>
                )}
              </Card>
            );
          })}
        </View>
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

const platformColors = StyleSheet.create({
  Facebook: { backgroundColor: "#EAF2FF" },
  Instagram: { backgroundColor: "#FFF0F6" },
  LinkedIn: { backgroundColor: "#EAF6FB" },
  Threads: { backgroundColor: "#F1F1F4" },
});

const platformTextColors = StyleSheet.create({
  Facebook: { color: "#2864C8" },
  Instagram: { color: "#B83270" },
  LinkedIn: { color: "#236B88" },
  Threads: { color: "#454450" },
});

const styles = StyleSheet.create({
  page: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 28,
    gap: 12,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  headerCopy: { flex: 1, gap: 3 },
  eyebrow: {
    color: colors.purple,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.1,
  },
  title: { color: colors.ink, fontSize: 26, fontWeight: "800", letterSpacing: -0.5 },
  subtitle: { color: colors.muted, fontSize: 12 },
  createButton: {
    minHeight: 38,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 12,
    backgroundColor: colors.purple,
    paddingHorizontal: 12,
  },
  createGlyph: { color: "#FFFFFF", fontSize: 17, fontWeight: "700" },
  createText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  summaryRow: {
    minHeight: 28,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 2,
  },
  summaryCount: { color: colors.muted, fontSize: 11, fontWeight: "600" },
  summaryLabel: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 0.1,
  },
  searchBox: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    backgroundColor: colors.surface,
    paddingHorizontal: 13,
  },
  searchInput: { flex: 1, minHeight: 42, color: colors.ink, fontSize: 13 },
  searchIcon: { width: 17, height: 17, justifyContent: "center" },
  searchLens: {
    width: 12,
    height: 12,
    borderWidth: 1.6,
    borderColor: colors.muted,
    borderRadius: 99,
  },
  searchHandle: {
    position: "absolute",
    width: 6,
    height: 1.6,
    right: 0,
    bottom: 1,
    backgroundColor: colors.muted,
    transform: [{ rotate: "45deg" }],
  },
  clearSearch: {
    width: 25,
    height: 25,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    backgroundColor: colors.background,
  },
  clearSearchText: { color: colors.muted, fontSize: 18, lineHeight: 21 },
  filterScroller: { height: 36, flexGrow: 0, flexShrink: 0 },
  filterRow: { gap: 7, paddingRight: 16, alignItems: "center" },
  filter: {
    borderRadius: 99,
    borderColor: colors.line,
    borderWidth: 1,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  filterActive: { backgroundColor: colors.purple, borderColor: colors.purple },
  filterText: { color: colors.muted, fontSize: 11, fontWeight: "600" },
  filterTextActive: { color: "#FFFFFF" },
  loading: {
    minHeight: 140,
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },
  loadingText: { color: colors.muted, fontSize: 12 },
  emptyCard: {
    alignItems: "center",
    gap: 9,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 18,
    backgroundColor: colors.surface,
    paddingHorizontal: 20,
    paddingVertical: 25,
  },
  emptyTitle: { color: colors.ink, fontSize: 15, fontWeight: "700" },
  emptyDetail: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
  },
  emptyAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    borderRadius: 11,
    backgroundColor: colors.purple,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginTop: 3,
  },
  emptyActionText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  postList: { gap: 12 },
  postCard: {
    gap: 10,
    padding: 14,
    borderRadius: 17,
    shadowColor: "#1C163A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.045,
    shadowRadius: 8,
    elevation: 1,
  },
  postTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  status: {
    overflow: "hidden",
    borderRadius: 99,
    paddingHorizontal: 9,
    paddingVertical: 5,
    fontSize: 10,
    fontWeight: "700",
    textTransform: "capitalize",
  },
  date: {
    flexShrink: 1,
    color: colors.muted,
    fontSize: 10,
    textAlign: "right",
  },
  media: {
    minHeight: 100,
    overflow: "hidden",
    borderRadius: 12,
    backgroundColor: "#F1EFF7",
  },
  mediaImage: { width: "100%", aspectRatio: 16 / 9 },
  videoPlaceholder: {
    minHeight: 145,
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    backgroundColor: "#242032",
  },
  videoIcon: { color: "#FFFFFF", fontSize: 30 },
  videoLabel: { color: "#FFFFFF", fontSize: 10, fontWeight: "800", letterSpacing: 1 },
  videoBadge: {
    position: "absolute",
    right: 9,
    bottom: 9,
    borderRadius: 8,
    backgroundColor: "rgba(25, 23, 42, 0.78)",
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  videoBadgeText: { color: "#FFFFFF", fontSize: 10, fontWeight: "700" },
  contentBlock: { gap: 5, paddingTop: 2 },
  contentLabel: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.1,
  },
  caption: { color: colors.ink, fontSize: 13, lineHeight: 18 },
  moreButton: { alignSelf: "flex-start", paddingVertical: 2 },
  moreChannelsButton: {
    alignSelf: "flex-start",
    minHeight: 30,
    justifyContent: "center",
    paddingRight: 8,
  },
  moreText: { color: colors.purple, fontSize: 11, fontWeight: "700" },
  platforms: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  platform: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  platformText: {
    fontSize: 10,
    fontWeight: "700",
  },
  resultBlock: {
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 11,
  },
  resultRow: { gap: 3 },
  resultStatus: { fontSize: 11, fontWeight: "700", textTransform: "capitalize" },
  resultSuccess: { color: colors.green },
  resultFailed: { color: colors.red },
  resultError: { color: colors.muted, fontSize: 11, lineHeight: 16 },
  deleteHint: { color: colors.muted, fontSize: 11, lineHeight: 16 },
  deleteButton: {
    minHeight: 28,
    alignSelf: "flex-end",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
  },
  deleteText: { color: colors.red, fontSize: 11, fontWeight: "600" },
  pressed: { opacity: 0.8 },
});
