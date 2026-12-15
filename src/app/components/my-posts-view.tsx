"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CalendarDays,
  LoaderCircle,
  RefreshCw,
  Trash2,
} from "lucide-react";
import PlatformLogo, { type SocialPlatform } from "./platform-logo";
import { fetchForSelectedClient } from "../lib/client-profile-api";

type PostStatus =
  | "draft"
  | "scheduled"
  | "publishing"
  | "published"
  | "failed";
type StatusFilter = "all" | PostStatus;

interface PlatformPostContent {
  platform: SocialPlatform;
  format: string;
  caption: string;
  mediaUrl?: string;
  mediaType?: "image" | "video";
  accountIds?: string[];
}

interface PublishResult {
  platform: SocialPlatform;
  status: "published" | "failed";
  error?: string;
}

interface PlatformDeleteResult {
  platform: SocialPlatform;
  status: "deleted" | "failed";
  error?: string;
}

interface SocialPost {
  id: string;
  status: PostStatus;
  createdAt: string;
  scheduledAt: string | null;
  platformContent: PlatformPostContent[];
  publishResults: PublishResult[];
}

type LoadState = "loading" | "loaded" | "unauthenticated" | "error";
type DeleteNotice = {
  type: "success" | "warning";
  message: string;
  postId?: string;
};
interface DeleteResponse {
  deleted: boolean;
  platformResults: PlatformDeleteResult[];
}

const backendUrl =
  process.env.NEXT_PUBLIC_BACKEND_URL ??
  "https://socialsync-backend-lza0.onrender.com";

const statusFilters: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All posts" },
  { value: "published", label: "Published" },
  { value: "draft", label: "Drafts" },
  { value: "scheduled", label: "Scheduled" },
  { value: "failed", label: "Failed" },
];

const statusStyles: Record<PostStatus, string> = {
  draft: "bg-slate-100 text-slate-700",
  scheduled: "bg-violet-50 text-violet-700",
  publishing: "bg-blue-50 text-blue-700",
  published: "bg-emerald-50 text-emerald-700",
  failed: "bg-rose-50 text-rose-700",
};

function isSocialPlatform(value: unknown): value is SocialPlatform {
  return (
    value === "Facebook" ||
    value === "Instagram" ||
    value === "Threads" ||
    value === "LinkedIn"
  );
}

function isPostStatus(value: unknown): value is PostStatus {
  return (
    value === "draft" ||
    value === "scheduled" ||
    value === "publishing" ||
    value === "published" ||
    value === "failed"
  );
}

function isValidDate(value: unknown): value is string {
  return (
    typeof value === "string" &&
    Number.isFinite(new Date(value).getTime())
  );
}

function parsePlatformContent(value: unknown): PlatformPostContent | null {
  if (
    typeof value !== "object" ||
    value === null ||
    !("platform" in value) ||
    !isSocialPlatform(value.platform) ||
    !("format" in value) ||
    typeof value.format !== "string" ||
    !("caption" in value) ||
    typeof value.caption !== "string"
  ) {
    return null;
  }

  const mediaUrl =
    "mediaUrl" in value && typeof value.mediaUrl === "string"
      ? value.mediaUrl
      : undefined;
  const mediaType =
    "mediaType" in value &&
    (value.mediaType === "image" || value.mediaType === "video")
      ? value.mediaType
      : undefined;
  const accountIds =
    "accountIds" in value &&
    Array.isArray(value.accountIds) &&
    value.accountIds.every((id) => typeof id === "string")
      ? value.accountIds
      : undefined;

  return {
    platform: value.platform,
    format: value.format,
    caption: value.caption,
    mediaUrl,
    mediaType,
    accountIds,
  };
}

function parsePublishResults(value: unknown): PublishResult[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value)) return null;

  const results: PublishResult[] = [];
  for (const result of value) {
    if (
      typeof result !== "object" ||
      result === null ||
      !("platform" in result) ||
      !isSocialPlatform(result.platform) ||
      !("status" in result) ||
      (result.status !== "published" && result.status !== "failed")
    ) {
      return null;
    }
    results.push({
      platform: result.platform,
      status: result.status,
      error:
        "error" in result && typeof result.error === "string"
          ? result.error
          : undefined,
    });
  }
  return results;
}

function parsePosts(value: unknown): SocialPost[] | null {
  if (
    typeof value !== "object" ||
    value === null ||
    !("posts" in value) ||
    !Array.isArray(value.posts)
  ) {
    return null;
  }

  const posts: SocialPost[] = [];
  for (const post of value.posts) {
    if (
      typeof post !== "object" ||
      post === null ||
      !("_id" in post) ||
      typeof post._id !== "string" ||
      !("status" in post) ||
      !isPostStatus(post.status) ||
      !("createdAt" in post) ||
      !isValidDate(post.createdAt) ||
      !("scheduledAt" in post) ||
      (post.scheduledAt !== null && !isValidDate(post.scheduledAt)) ||
      !("platformContent" in post) ||
      !Array.isArray(post.platformContent)
    ) {
      return null;
    }

    const rawPlatformContent: unknown[] = post.platformContent;
    const platformContent = rawPlatformContent.map(parsePlatformContent);
    const publishResults = parsePublishResults(
      "publishResults" in post ? post.publishResults : undefined,
    );
    if (
      platformContent.some((content) => content === null) ||
      publishResults === null
    ) {
      return null;
    }
    posts.push({
      id: post._id,
      status: post.status,
      createdAt: post.createdAt,
      scheduledAt: post.scheduledAt,
      platformContent: platformContent.filter(
        (content): content is PlatformPostContent => content !== null,
      ),
      publishResults,
    });
  }
  return posts;
}

function parseDeleteResponse(value: unknown): DeleteResponse | null {
  if (
    typeof value !== "object" ||
    value === null ||
    !("deleted" in value) ||
    typeof value.deleted !== "boolean" ||
    !("platformResults" in value) ||
    !Array.isArray(value.platformResults)
  ) {
    return null;
  }

  const results: PlatformDeleteResult[] = [];
  for (const result of value.platformResults) {
    if (
      typeof result !== "object" ||
      result === null ||
      !("platform" in result) ||
      !isSocialPlatform(result.platform) ||
      !("status" in result) ||
      (result.status !== "deleted" && result.status !== "failed")
    ) {
      return null;
    }
    results.push({
      platform: result.platform,
      status: result.status,
      error:
        "error" in result && typeof result.error === "string"
          ? result.error
          : undefined,
    });
  }
  return { deleted: value.deleted, platformResults: results };
}

async function getErrorMessage(response: Response) {
  try {
    const payload: unknown = await response.json();
    if (
      typeof payload === "object" &&
      payload !== null &&
      "error" in payload &&
      typeof payload.error === "string"
    ) {
      return payload.error;
    }
  } catch {
    // Keep a useful status message for an empty or non-JSON response.
  }
  return `Request failed (${response.status}).`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function MyPostsView() {
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [error, setError] = useState("");
  const [deletingPostId, setDeletingPostId] = useState<string | null>(null);
  const [deleteNotice, setDeleteNotice] = useState<DeleteNotice | null>(null);

  const loadPosts = useCallback(async () => {
    setLoadState("loading");
    setError("");
    try {
      const url = new URL(
        `${backendUrl.replace(/\/+$/, "")}/api/posts`,
      );
      url.searchParams.set("limit", "100");
      if (filter !== "all") url.searchParams.set("status", filter);

      const response = await fetchForSelectedClient(url, {
        credentials: "include",
        cache: "no-store",
      });
      if (response.status === 401) {
        setLoadState("unauthenticated");
        return;
      }
      if (!response.ok) throw new Error(await getErrorMessage(response));

      const parsed = parsePosts(await response.json());
      if (!parsed) {
        throw new Error("The backend returned an invalid posts list.");
      }
      setPosts(parsed);
      setLoadState("loaded");
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load your posts.",
      );
      setLoadState("error");
    }
  }, [filter]);

  useEffect(() => {
    queueMicrotask(() => void loadPosts());
  }, [loadPosts]);

  const deletePost = async (
    post: SocialPost,
    deleteFromPlatforms = true,
  ) => {
    const confirmed = window.confirm(
      deleteFromPlatforms
        ? "Delete this post from SocialSync and attempt to remove published copies from connected Facebook or Instagram accounts? If platform deletion fails, the post will stay in My Posts so you can retry."
        : "Remove this post from SocialSync only? Its published copy will remain on the social platform.",
    );
    if (!confirmed) return;

    setDeletingPostId(post.id);
    setDeleteNotice(null);
    try {
      const response = await fetchForSelectedClient(
        `${backendUrl.replace(/\/+$/, "")}/api/posts/${encodeURIComponent(post.id)}`,
        {
          method: "DELETE",
          credentials: "include",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ deleteFromPlatforms }),
        },
      );

      if (!response.ok && response.status !== 207) {
        throw new Error(await getErrorMessage(response));
      }
      const deleteResponse = parseDeleteResponse(await response.json());
      if (!deleteResponse) {
        throw new Error("The backend returned an invalid delete result.");
      }

      const failures = deleteResponse.platformResults.filter(
        (result) => result.status === "failed",
      );
      if (!deleteResponse.deleted) {
        if (failures.length === 0) {
          throw new Error("The post was not deleted. Refresh and try again.");
        }
        const details = failures
          .map(
            (result) =>
              `${result.platform}: ${result.error ?? "Could not delete the platform post."}`,
          )
          .join(" ");
        setDeleteNotice({
          type: "warning",
          postId: post.id,
          message: `Platform deletion failed, so the post was kept in My Posts for retry. Reconnect the affected account and grant its required permission, then retry. ${details}`,
        });
        return;
      }

      setPosts((current) => current.filter((item) => item.id !== post.id));
      if (failures.length > 0) {
        const details = failures
          .map(
            (result) =>
              `${result.platform}: ${result.error ?? "Could not delete the platform post."}`,
          )
          .join(" ");
        setDeleteNotice({
          type: "warning",
          message: `Removed from SocialSync, but some platform copies could not be deleted. ${details}`,
        });
      } else {
        const deletedPlatforms = [
          ...new Set(
            deleteResponse.platformResults.map((result) => result.platform),
          ),
        ];
        setDeleteNotice({
          type: "success",
          message:
            deletedPlatforms.length > 0
              ? `Deleted from SocialSync and ${deletedPlatforms.join(" and ")}.`
              : "Post deleted from SocialSync.",
        });
      }
    } catch (deleteError) {
      setDeleteNotice({
        type: "warning",
        message:
          deleteError instanceof Error
            ? deleteError.message
            : "Unable to delete this post.",
      });
    } finally {
      setDeletingPostId(null);
    }
  };

  return (
    <div className="mx-auto max-w-[1320px]">
      <div className="flex flex-wrap gap-2">
        {statusFilters.map((item) => (
          <button
            key={item.value}
            type="button"
            aria-pressed={filter === item.value}
            onClick={() => setFilter(item.value)}
            className={`rounded-lg border px-3 py-2 text-sm font-medium transition ${
              filter === item.value
                ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            {item.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => void loadPosts()}
          disabled={loadState === "loading"}
          aria-label="Refresh posts"
          className="ml-auto inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw
            size={15}
            className={loadState === "loading" ? "animate-spin" : ""}
          />
          Refresh
        </button>
      </div>

      {deleteNotice && (
        <div
          role={deleteNotice.type === "warning" ? "alert" : "status"}
          className={`mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${
            deleteNotice.type === "warning"
              ? "border-amber-200 bg-amber-50 text-amber-900"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          <span>{deleteNotice.message}</span>
          {deleteNotice.postId &&
            posts.find((post) => post.id === deleteNotice.postId) && (
              <button
                type="button"
                onClick={() => {
                  const post = posts.find(
                    (item) => item.id === deleteNotice.postId,
                  );
                  if (post) void deletePost(post, false);
                }}
                disabled={deletingPostId !== null}
                className="shrink-0 font-semibold underline underline-offset-2 disabled:opacity-50"
              >
                Remove from SocialSync only
              </button>
            )}
        </div>
      )}

      {loadState === "loading" ? (
        <div className="mt-5 flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-14 text-sm text-slate-500">
          <LoaderCircle size={17} className="animate-spin" />
          Loading your posts…
        </div>
      ) : loadState === "unauthenticated" ? (
        <div className="mt-5 rounded-xl border border-indigo-100 bg-indigo-50 p-5 text-sm text-indigo-800">
          Sign in to view your posts.{" "}
          <Link href="/login?next=%2Fmy-posts" className="font-semibold underline">
            Sign in
          </Link>
        </div>
      ) : loadState === "error" ? (
        <div
          role="alert"
          className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadPosts()}
            className="shrink-0 font-semibold underline"
          >
            Retry
          </button>
        </div>
      ) : posts.length === 0 ? (
        <div className="mt-5 rounded-xl border border-slate-200 bg-white px-5 py-14 text-center shadow-sm">
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
            <AlertCircle size={20} />
          </span>
          <h2 className="mt-3 text-base font-semibold text-slate-900">
            No {filter === "all" ? "" : `${filter} `}posts yet
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Create a post and it will appear here with its publishing status.
          </p>
          <Link
            href="/create-post"
            className="mt-4 inline-flex rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Create your first post
          </Link>
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          {posts.map((post) => {
            const firstMedia = post.platformContent.find(
              (content) => content.mediaUrl && content.mediaType,
            );
            const totalTargets = post.platformContent.reduce(
              (total, content) => total + (content.accountIds?.length ?? 0),
              0,
            );
            const publishedTargets = post.publishResults.filter(
              (result) => result.status === "published",
            ).length;

            return (
              <article
                key={post.id}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
              >
                <div className="flex flex-col sm:flex-row">
                  {firstMedia?.mediaUrl && firstMedia.mediaType === "image" ? (
                    <div className="relative h-48 shrink-0 bg-slate-100 sm:h-auto sm:w-52">
                      <Image
                        src={firstMedia.mediaUrl}
                        alt="Post media"
                        fill
                        unoptimized
                        sizes="(max-width: 640px) 100vw, 208px"
                        className="object-cover"
                      />
                    </div>
                  ) : firstMedia?.mediaUrl && firstMedia.mediaType === "video" ? (
                    <div className="flex h-48 shrink-0 items-center justify-center bg-slate-950 sm:h-auto sm:w-52">
                      <video
                        src={firstMedia.mediaUrl}
                        controls
                        className="max-h-64 w-full object-contain"
                      />
                    </div>
                  ) : null}
                  <div className="min-w-0 flex-1 p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${statusStyles[post.status]}`}
                        >
                          {post.status}
                        </span>
                        {post.status === "published" &&
                          post.publishResults.length > 0 && (
                            <span className="text-xs text-slate-500">
                              Published to {publishedTargets} of {totalTargets}{" "}
                              selected account(s)
                            </span>
                          )}
                      </div>
                      <time
                        dateTime={post.createdAt}
                        className="text-xs text-slate-400"
                      >
                        {post.status === "scheduled" && post.scheduledAt
                          ? `Scheduled ${formatDate(post.scheduledAt)}`
                          : `Created ${formatDate(post.createdAt)}`}
                      </time>
                      <button
                        type="button"
                        onClick={() => void deletePost(post)}
                        disabled={
                          deletingPostId !== null || post.status === "publishing"
                        }
                        aria-label={`Delete ${post.status} post`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {deletingPostId === post.id ? (
                          <LoaderCircle size={14} className="animate-spin" />
                        ) : (
                          <Trash2 size={14} />
                        )}
                        Delete
                      </button>
                    </div>

                    <div className="mt-3 space-y-3">
                      {post.platformContent.map((content, index) => (
                        <div
                          key={`${post.id}-${content.platform}-${index}`}
                          className="rounded-lg bg-slate-50 p-3"
                        >
                          <div className="flex items-center gap-2">
                            <PlatformLogo platform={content.platform} size={16} />
                            <span className="text-xs font-semibold text-slate-700">
                              {content.platform} · {content.format}
                            </span>
                            {content.accountIds?.length ? (
                              <span className="text-xs text-slate-400">
                                {content.accountIds.length} account(s)
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">
                            {content.caption}
                          </p>
                        </div>
                      ))}
                    </div>

                    {post.publishResults.some(
                      (result) => result.status === "failed" && result.error,
                    ) && (
                      <div className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs leading-5 text-rose-700">
                        {post.publishResults
                          .filter(
                            (result) =>
                              result.status === "failed" && result.error,
                          )
                          .map((result) => result.error)
                          .join(" ")}
                      </div>
                    )}
                    {post.status === "scheduled" && (
                      <p className="mt-3 flex items-center gap-1.5 text-xs text-amber-700">
                        <CalendarDays size={14} />
                        Saved in SocialSync; automatic publishing is not enabled.
                      </p>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
