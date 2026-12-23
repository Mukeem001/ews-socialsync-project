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
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { apiRequest, responseError } from "./api";
import { PlatformLogo } from "./PlatformLogo";
import type { Platform, PostItem, PostStatus } from "./types";
import {
  Card,
  Notice,
  SecondaryButton,
  useUiStyles,
} from "./ui";
import { useTheme } from "./ThemeContext";
import { shadow, type ThemeColors, type ThemeMode } from "./theme";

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
  const { colors, mode } = useTheme();
  const styles = useMemo(() => createStyles(colors, mode), [colors, mode]);
  const statusColors = useMemo(() => createStatusColors(colors, mode), [colors, mode]);
  const platformColors = useMemo(() => createPlatformColors(mode), [mode]);
  const uiStyles = useUiStyles();
  const [filter, setFilter] = useState<"all" | PostStatus>("all");
  const [search, setSearch] = useState("");
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [postCounts, setPostCounts] = useState<Record<PostStatus, number>>({
    draft: 0,
    scheduled: 0,
    publishing: 0,
    published: 0,
    failed: 0,
  });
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
      if (filter === "all") {
        const nextCounts: Record<PostStatus, number> = {
          draft: 0,
          scheduled: 0,
          publishing: 0,
          published: 0,
          failed: 0,
        };
        for (const post of result) nextCounts[post.status] += 1;
        setPostCounts(nextCounts);
      }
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
      setPostCounts((current) => ({
        ...current,
        [post.status]: Math.max(0, current[post.status] - 1),
      }));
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
  const allCount = statuses.reduce((total, status) => total + postCounts[status], 0);
  const isEmptyLibrary = filter === "all" && posts.length === 0 && !search;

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
          style={({ pressed }) => [pressed && styles.pressed]}
        >
          <LinearGradient
            colors={[colors.purple, "#8A45E8"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.createButton}
          >
            <Ionicons name="add" size={19} color="#FFFFFF" />
            <Text style={styles.createText}>Create</Text>
            <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
          </LinearGradient>
        </Pressable>
      </View>
      <View style={styles.summaryRow}>
        <View style={styles.summaryLabelRow}>
          <Ionicons name="albums-outline" size={16} color={colors.primary} />
          <Text style={styles.summaryLabel}>YOUR POSTS</Text>
        </View>
        <Text style={styles.summaryCount}>
          {filteredPosts.length} {filteredPosts.length === 1 ? "post" : "posts"}
        </Text>
      </View>
      <View style={styles.searchBox}>
        <Ionicons name="search-outline" size={19} color={colors.muted} />
        <TextInput
          accessibilityLabel="Search posts"
          onChangeText={setSearch}
          placeholder="Search captions or channels..."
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
      <View style={styles.filterRow}>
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
              <View style={styles.filterContent}>
                <Text numberOfLines={1} style={[styles.filterText, active && styles.filterTextActive]}>
                  {item.label}
                </Text>
                <View style={[styles.filterCount, active && styles.filterCountActive]}>
                  <Text style={[styles.filterCountText, active && styles.filterCountTextActive]}>
                    {item.value === "all" ? allCount : postCounts[item.value]}
                  </Text>
                </View>
              </View>
            </Pressable>
          );
        })}
      </View>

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
          {isEmptyLibrary ? (
            <View style={styles.emptyIllustration}>
              <View style={styles.emptyOrbitOuter} />
              <View style={styles.emptyOrbitInner} />
              <View style={styles.emptyPlaneCircle}>
                <LinearGradient
                  colors={["#F8F5FF", "#E6DCFF"]}
                  style={styles.emptyPlaneGradient}
                >
                  <Ionicons name="paper-plane-outline" size={34} color={colors.purple} />
                </LinearGradient>
              </View>
            </View>
          ) : (
            <View style={styles.emptySearchIcon}>
              <Ionicons
                name="search-outline"
                size={24}
                color={colors.primary}
              />
            </View>
          )}
          <Text style={styles.emptyTitle}>
            {search
              ? "No matching posts"
              : isEmptyLibrary
                ? "Your library is ready"
                : "No results in this view"}
          </Text>
          <Text style={styles.emptyDetail}>
            {search
              ? "Try another caption or channel name."
              : isEmptyLibrary
                ? "Create your first post and it will appear here. Plan, schedule, and publish to your connected social channels."
                : "Try another search or choose a different filter."}
          </Text>
          {isEmptyLibrary ? (
            <Pressable
              accessibilityRole="button"
              onPress={onCreatePost}
              style={({ pressed }) => [pressed && styles.pressed]}
            >
              <LinearGradient
                colors={[colors.purple, "#8A45E8"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.emptyAction}
              >
                <Ionicons name="add" size={19} color="#FFFFFF" />
                <Text style={styles.emptyActionText}>Create your first post</Text>
                <Ionicons name="arrow-forward" size={17} color="#FFFFFF" />
              </LinearGradient>
            </Pressable>
          ) : null}
          {isEmptyLibrary ? (
            <View style={styles.emptyTip}>
              <Text style={styles.emptyTipText}>
                Tip: Use AI to generate captions and schedule posts in advance.
              </Text>
            </View>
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
              ? post.platformContent.slice(1)
              : [];
            const primaryContent = post.platformContent[0];
            return (
              <Card key={post.id} style={styles.postCard}>
                <View style={styles.postPreview}>
                  <View style={styles.media}>
                    {firstContent ? (
                      isVideo ? (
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
                      ) : (
                        <View style={styles.noMedia}>
                          <Ionicons name="image-outline" size={23} color={colors.muted} />
                        </View>
                      )
                    ) : (
                      <View style={styles.noMedia}>
                        <Ionicons name="image-outline" size={23} color={colors.muted} />
                      </View>
                    )}
                    {isVideo ? (
                      <View style={styles.videoBadge}>
                        <Text style={styles.videoBadgeText}>▶ VIDEO</Text>
                      </View>
                    ) : null}
                  </View>
                  <View style={styles.postInfo}>
                    <View style={styles.postMetaRow}>
                      <Text style={[styles.status, statusColors[post.status]]}>
                        {post.status}
                      </Text>
                      <Text numberOfLines={1} style={styles.date}>
                        {formatDate(post.scheduledAt ?? post.createdAt)}
                      </Text>
                    </View>
                    <View style={styles.platforms}>
                      {post.platformContent.map((item, index) => (
                        <View
                          key={`${item.platform}-${index}`}
                          style={[styles.platform, platformColors[item.platform]]}
                        >
                          <PlatformLogo platform={item.platform} size={14} />
                        </View>
                      ))}
                    </View>
                    <Text style={styles.contentLabel}>
                      {primaryContent?.platform ?? "Post"} caption
                    </Text>
                    <Text
                      numberOfLines={
                        expandedCaptions.includes(`${post.id}-0`)
                          ? undefined
                          : 2
                      }
                      style={styles.previewCaption}
                    >
                      {primaryContent?.caption.trim() || "Untitled post"}
                    </Text>
                    {(primaryContent?.caption.length ?? 0) > 150 ? (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => toggleCaption(`${post.id}-0`)}
                        style={styles.moreButton}
                      >
                        <Text style={styles.moreText}>
                          {expandedCaptions.includes(`${post.id}-0`)
                            ? "Show less"
                            : "Read full caption"}
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                </View>
                {visibleContent.map((item, index) => (
                  <View key={`${item.platform}-caption-${index}`} style={styles.contentBlock}>
                    <Text style={styles.contentLabel}>{item.platform} caption</Text>
                    <Text numberOfLines={3} style={styles.caption}>
                      {item.caption.trim() || "Untitled post"}
                    </Text>
                  </View>
                ))}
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
                  <Notice tone={deleteIssue.allowLocalOnly ? "warning" : "error"}>
                    {deleteIssue.message}
                  </Notice>
                ) : null}
                <View style={styles.postActions}>
                  {post.platformContent.length > 1 ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ expanded: channelCaptionsExpanded }}
                      onPress={() => toggleCaption(`${post.id}-channels`)}
                      style={({ pressed }) => [
                        styles.moreChannelsButton,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Ionicons
                        name={
                          channelCaptionsExpanded
                            ? "chevron-up"
                            : "chevron-down"
                        }
                        size={14}
                        color={colors.primary}
                      />
                      <Text style={styles.moreText}>
                        {channelCaptionsExpanded
                          ? "Hide captions"
                          : `View ${post.platformContent.length - 1} more ${
                              post.platformContent.length === 2
                                ? "caption"
                                : "captions"
                            }`}
                      </Text>
                    </Pressable>
                  ) : (
                    <View style={styles.postActionSpacer} />
                  )}
                  {deleteIssue?.postId === post.id &&
                  deleteIssue.allowLocalOnly ? (
                    <SecondaryButton
                      disabled={deletingId === post.id}
                      icon="remove-circle-outline"
                      label="Remove from SocialSync only"
                      onPress={() => void deletePost(post, false)}
                      style={styles.localDeleteButton}
                    />
                  ) : null}
                  {post.status === "publishing" ? (
                    <Text style={styles.deleteHint}>
                      Deletion unavailable while publishing.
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
                        <Ionicons
                          name="trash-outline"
                          size={15}
                          color={colors.red}
                        />
                      )}
                      <Text style={styles.deleteText}>
                        {deletingId === post.id ? "Deleting..." : "Delete post"}
                      </Text>
                    </Pressable>
                  )}
                </View>
              </Card>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

function createStatusColors(colors: ThemeColors, mode: ThemeMode) {
  return StyleSheet.create({
    draft: { color: colors.mutedStrong, backgroundColor: mode === "dark" ? "#302D40" : "#F0EFF4" },
    scheduled: { color: colors.primaryDark, backgroundColor: colors.primarySoft },
    publishing: { color: colors.info, backgroundColor: colors.infoSoft },
    published: { color: colors.green, backgroundColor: colors.greenLight },
    failed: { color: colors.red, backgroundColor: colors.redLight },
  });
}

function createPlatformColors(mode: ThemeMode) {
  return StyleSheet.create({
    Facebook: { backgroundColor: mode === "dark" ? "#213451" : "#EAF2FF" },
    Instagram: { backgroundColor: mode === "dark" ? "#41253C" : "#FFF0F6" },
    LinkedIn: { backgroundColor: mode === "dark" ? "#1D3541" : "#EAF6FB" },
    Threads: { backgroundColor: mode === "dark" ? "#302D40" : "#F1F1F4" },
  });
}

function createStyles(colors: ThemeColors, mode: ThemeMode) {
  return StyleSheet.create({
  page: {
    flexGrow: 1,
    paddingHorizontal: 18,
    paddingTop: 22,
    paddingBottom: 32,
    gap: 16,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  headerCopy: { flex: 1, gap: 4 },
  eyebrow: {
    color: colors.purple,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.1,
  },
  title: { color: colors.ink, fontSize: 32, fontWeight: "800", letterSpacing: -0.9 },
  subtitle: { color: colors.mutedStrong, fontSize: 14 },
  createButton: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 999,
    paddingHorizontal: 15,
  },
  createText: { color: "#FFFFFF", fontSize: 13, fontWeight: "800" },
  summaryRow: {
    minHeight: 28,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 2,
  },
  summaryLabelRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  summaryCount: { color: colors.mutedStrong, fontSize: 12, fontWeight: "700" },
  summaryLabel: {
    color: colors.ink,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.7,
  },
  searchBox: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    backgroundColor: colors.surface,
    paddingHorizontal: 15,
    ...shadow.card,
  },
  searchInput: { flex: 1, minHeight: 54, color: colors.ink, fontSize: 14 },
  clearSearch: {
    width: 25,
    height: 25,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    backgroundColor: colors.background,
  },
  clearSearchText: { color: colors.muted, fontSize: 18, lineHeight: 21 },
  filterRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 3,
  },
  filter: {
    borderRadius: 99,
    borderColor: colors.line,
    borderWidth: 1,
    backgroundColor: colors.surface,
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  filterActive: {
    backgroundColor: colors.purple,
    borderColor: colors.purple,
    shadowColor: colors.purple,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 7,
    elevation: 3,
  },
  filterContent: { flexDirection: "row", alignItems: "center", gap: 4, minWidth: 0 },
  filterText: { flexShrink: 1, color: colors.mutedStrong, fontSize: 10, fontWeight: "600" },
  filterTextActive: { color: "#FFFFFF" },
  filterCount: {
    minWidth: 15,
    height: 15,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 99,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 3,
  },
  filterCountActive: { backgroundColor: "rgba(255,255,255,0.22)" },
  filterCountText: { color: colors.mutedStrong, fontSize: 9, fontWeight: "700" },
  filterCountTextActive: { color: "#FFFFFF" },
  loading: {
    minHeight: 140,
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },
  loadingText: { color: colors.muted, fontSize: 12 },
  emptyCard: {
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 20,
    backgroundColor: colors.surface,
    paddingHorizontal: 20,
    paddingVertical: 20,
    ...shadow.card,
  },
  emptyIllustration: {
    position: "relative",
    width: 112,
    height: 100,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyOrbitOuter: {
    position: "absolute",
    width: 96,
    height: 82,
    borderRadius: 52,
    borderWidth: 1,
    borderColor: "rgba(103,68,245,0.18)",
    transform: [{ rotate: "-24deg" }],
  },
  emptyOrbitInner: {
    position: "absolute",
    width: 74,
    height: 68,
    borderRadius: 44,
    borderWidth: 1,
    borderColor: "rgba(167,139,250,0.22)",
    transform: [{ rotate: "22deg" }],
  },
  emptyPlaneCircle: {
    width: 62,
    height: 62,
    overflow: "hidden",
    borderRadius: 31,
    ...shadow.card,
  },
  emptyPlaneGradient: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  emptySearchIcon: {
    width: 46,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
    backgroundColor: colors.primarySoft,
  },
  emptyTitle: { color: colors.ink, fontSize: 19, lineHeight: 24, fontWeight: "700" },
  emptyDetail: {
    maxWidth: 520,
    color: colors.mutedStrong,
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
  },
  emptyAction: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    borderRadius: 999,
    paddingHorizontal: 19,
    marginTop: 4,
  },
  emptyActionText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  emptyTip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 2,
  },
  emptyTipText: { flexShrink: 1, color: colors.muted, fontSize: 11, lineHeight: 16 },
  postList: { gap: 12 },
  postCard: {
    gap: 12,
    padding: 14,
    borderRadius: 20,
    shadowColor: "#1C163A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 2,
  },
  postPreview: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  postInfo: { flex: 1, minWidth: 0, gap: 6 },
  postMetaRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 5 },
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
    width: 82,
    height: 82,
    overflow: "hidden",
    borderRadius: 16,
    backgroundColor: mode === "dark" ? "#262336" : "#F1EFF7",
  },
  mediaImage: { width: "100%", height: "100%" },
  videoPlaceholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    backgroundColor: "#242032",
  },
  noMedia: { flex: 1, alignItems: "center", justifyContent: "center" },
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
  contentBlock: { gap: 5, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10 },
  contentLabel: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.1,
  },
  caption: { color: colors.ink, fontSize: 13, lineHeight: 18 },
  previewCaption: { color: colors.ink, fontSize: 12, lineHeight: 16 },
  moreButton: { alignSelf: "flex-start", paddingVertical: 2 },
  moreChannelsButton: {
    minHeight: 36,
    maxWidth: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 11,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 10,
  },
  moreText: { color: colors.purple, fontSize: 11, fontWeight: "700" },
  platforms: { flexDirection: "row", flexWrap: "wrap", gap: 5 },
  platform: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 8,
    padding: 4,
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
  postActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 10,
  },
  postActionSpacer: { flex: 1, minWidth: 8 },
  deleteHint: {
    flexShrink: 1,
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
  },
  deleteButton: {
    minHeight: 36,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: colors.dangerSoft,
    borderRadius: 11,
    backgroundColor: colors.dangerSoft,
    paddingHorizontal: 12,
  },
  localDeleteButton: {
    flexGrow: 1,
    flexShrink: 1,
    minHeight: 36,
    paddingHorizontal: 10,
  },
  deleteText: { color: colors.red, fontSize: 11, fontWeight: "700" },
  pressed: { opacity: 0.8 },
  });
}
