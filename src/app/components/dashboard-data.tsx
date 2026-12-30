"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  ArrowUpRight,
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  Inbox,
  Plus,
  RefreshCw,
  Share2,
} from "lucide-react";
import PlatformLogo, { type SocialPlatform } from "./platform-logo";
import { fetchForSelectedClient } from "../lib/client-profile-api";

type PostStatus = "draft" | "scheduled" | "publishing" | "published" | "failed";

interface DashboardStats {
  totalPosts: number;
  publishedPosts: number;
  scheduledPosts: number;
  failedPosts: number;
  connectedAccounts: number;
}

interface DashboardPost {
  id: string;
  caption: string;
  platforms: SocialPlatform[];
  status: PostStatus;
  createdAt: string;
  scheduledAt: string | null;
}

interface DashboardDataResponse {
  stats: DashboardStats;
  recentPosts: DashboardPost[];
}

type LoadState = "loading" | "loaded" | "unauthenticated" | "error";

const backendUrl =
  process.env.NEXT_PUBLIC_BACKEND_URL ??
  "https://socialsync-backend-lza0.onrender.com";

const zeroStats: DashboardStats = {
  totalPosts: 0,
  publishedPosts: 0,
  scheduledPosts: 0,
  failedPosts: 0,
  connectedAccounts: 0,
};

const statCards = [
  {
    title: "Total posts",
    key: "totalPosts",
    icon: FileText,
    tint: "bg-[#F0EDFF] text-[#4B2FD6]",
    accent: "bg-[#6547F5]",
    brandShadow:
      "hover:shadow-[0_8px_24px_rgba(101,71,245,0.2)]",
  },
  {
    title: "Published",
    key: "publishedPosts",
    icon: CheckCircle2,
    tint: "bg-emerald-50 text-emerald-700",
    accent: "bg-emerald-500",
    brandShadow:
      "hover:shadow-[0_8px_24px_rgba(16,185,129,0.18)]",
  },
  {
    title: "Scheduled",
    key: "scheduledPosts",
    icon: Clock,
    tint: "bg-sky-50 text-sky-700",
    accent: "bg-sky-500",
    brandShadow:
      "hover:shadow-[0_8px_24px_rgba(14,165,233,0.18)]",
  },
  {
    title: "Needs attention",
    key: "failedPosts",
    icon: AlertCircle,
    tint: "bg-rose-50 text-rose-700",
    accent: "bg-rose-500",
    brandShadow:
      "hover:shadow-[0_8px_24px_rgba(244,63,94,0.18)]",
  },
  {
    title: "Connected accounts",
    key: "connectedAccounts",
    icon: Share2,
    tint: "bg-violet-50 text-violet-700",
    accent: "bg-violet-500",
    brandShadow:
      "hover:shadow-[0_8px_24px_rgba(139,92,246,0.18)]",
  },
] as const;

const statusMeta: Record<PostStatus, { label: string; badge: string; dot: string }> = {
  published: { label: "Published", badge: "bg-emerald-50 text-emerald-800", dot: "bg-emerald-500" },
  scheduled: { label: "Scheduled", badge: "bg-[#F0EDFF] text-[#4B2FD6]", dot: "bg-[#6547F5]" },
  failed: { label: "Failed", badge: "bg-rose-50 text-rose-800", dot: "bg-rose-500" },
  publishing: { label: "Publishing", badge: "bg-sky-50 text-sky-800", dot: "bg-sky-500" },
  draft: { label: "Draft", badge: "bg-slate-100 text-slate-700", dot: "bg-slate-400" },
};

function isSocialPlatform(value: unknown): value is SocialPlatform {
  return (
    value === "Instagram" ||
    value === "Facebook" ||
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
    value.length > 0 &&
    Number.isFinite(new Date(value).getTime())
  );
}

function isDashboardStats(value: unknown): value is DashboardStats {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const isCount = (count: unknown) =>
    typeof count === "number" && Number.isInteger(count) && count >= 0;

  return (
    "totalPosts" in value &&
    isCount(value.totalPosts) &&
    "publishedPosts" in value &&
    isCount(value.publishedPosts) &&
    "scheduledPosts" in value &&
    isCount(value.scheduledPosts) &&
    "failedPosts" in value &&
    isCount(value.failedPosts) &&
    "connectedAccounts" in value &&
    isCount(value.connectedAccounts)
  );
}

function parseDashboardData(value: unknown): DashboardDataResponse | null {
  if (
    typeof value !== "object" ||
    value === null ||
    !("stats" in value) ||
    !isDashboardStats(value.stats) ||
    !("recentPosts" in value) ||
    !Array.isArray(value.recentPosts)
  ) {
    return null;
  }

  const stats = value.stats;
  const recentPosts: DashboardPost[] = [];
  for (const post of value.recentPosts) {
    if (
      typeof post !== "object" ||
      post === null ||
      !("id" in post) ||
      typeof post.id !== "string" ||
      !("caption" in post) ||
      typeof post.caption !== "string" ||
      !("platforms" in post) ||
      !Array.isArray(post.platforms) ||
      !post.platforms.every(isSocialPlatform) ||
      !("status" in post) ||
      !isPostStatus(post.status) ||
      !("createdAt" in post) ||
      !isValidDate(post.createdAt) ||
      !("scheduledAt" in post) ||
      (post.scheduledAt !== null && !isValidDate(post.scheduledAt))
    ) {
      return null;
    }

    recentPosts.push({
      id: post.id,
      caption: post.caption,
      platforms: post.platforms,
      status: post.status,
      createdAt: post.createdAt,
      scheduledAt: post.scheduledAt,
    });
  }

  return { stats, recentPosts };
}

async function responseError(response: Response) {
  const payload: unknown = await response.json().catch(() => null);
  if (
    typeof payload === "object" &&
    payload !== null &&
    "error" in payload &&
    typeof payload.error === "string"
  ) {
    return payload.error;
  }
  return "Unable to load dashboard data.";
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function StatusBadge({ status }: { status: PostStatus }) {
  const meta = statusMeta[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${meta.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} aria-hidden="true" />
      {meta.label}
    </span>
  );
}

function PlatformList({ platforms }: { platforms: SocialPlatform[] }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {platforms.map((platform) => (
        <span
          key={platform}
          className="inline-flex items-center gap-1.5 text-sm text-[#4A4858]"
        >
          <PlatformLogo platform={platform} size={18} />
          {platform}
        </span>
      ))}
    </div>
  );
}

const cardClass =
  "rounded-2xl border border-[#E9E7F1] bg-white shadow-[0_4px_12px_rgba(25,23,42,0.05)]";

export default function DashboardData({ children }: { children: ReactNode }) {
  const [stats, setStats] = useState(zeroStats);
  const [recentPosts, setRecentPosts] = useState<DashboardPost[]>([]);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [error, setError] = useState("");

  const loadDashboardData = useCallback(async () => {
    setLoadState("loading");
    setError("");
    try {
      const response = await fetchForSelectedClient(
        `${backendUrl.replace(/\/+$/, "")}/api/dashboard`,
        { credentials: "include", cache: "no-store" },
      );
      if (response.status === 401) {
        setLoadState("unauthenticated");
        return;
      }
      if (!response.ok) {
        setError(await responseError(response));
        setLoadState("error");
        return;
      }

      const dashboard = parseDashboardData(await response.json());
      if (!dashboard) {
        setError("The backend returned an unexpected dashboard response.");
        setLoadState("error");
        return;
      }
      setStats(dashboard.stats);
      setRecentPosts(dashboard.recentPosts);
      setLoadState("loaded");
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load dashboard data.",
      );
      setLoadState("error");
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => void loadDashboardData());
  }, [loadDashboardData]);

  useEffect(() => {
    function handleAccountsChanged() {
      void loadDashboardData();
    }

    window.addEventListener("socialsync:accounts-changed", handleAccountsChanged);
    return () =>
      window.removeEventListener(
        "socialsync:accounts-changed",
        handleAccountsChanged,
      );
  }, [loadDashboardData]);

  const loading = loadState === "loading";

  return (
    <>
      <section
        aria-label="Workspace summary"
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-5 lg:grid-cols-3 xl:grid-cols-5 max-sm:grid-cols-5 max-sm:gap-1">
          {statCards.map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.title}
                className={`group relative flex aspect-square min-w-0 flex-col justify-between overflow-hidden ${cardClass} p-2 transition duration-200 hover:-translate-y-0.5 hover:border-[#C9BFFF] sm:p-3 lg:aspect-auto lg:min-h-[88px] lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:grid-rows-[auto_auto] lg:items-center lg:gap-x-2 lg:gap-y-1 lg:p-3.5 ${stat.brandShadow} last:col-span-2 last:mx-auto last:w-[calc(50%-0.375rem)] max-sm:last:col-span-1 max-sm:last:mx-0 max-sm:last:w-full sm:last:col-span-1 sm:last:mx-0 sm:last:w-full max-sm:items-center max-sm:justify-center max-sm:gap-1 max-sm:p-1`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 top-0 hidden h-[3px] lg:block ${stat.accent}`}
                />
                <div className="flex items-start justify-between gap-2 max-lg:flex-col-reverse max-lg:gap-1 max-sm:items-center max-sm:gap-0.5 lg:contents">
                  <p className="flex min-w-0 items-start gap-1.5 text-xs font-semibold leading-4 text-[#625F78] max-lg:w-full max-lg:text-[11px] max-lg:leading-3 max-sm:sr-only">
                    <span
                      aria-hidden="true"
                      className={`mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full max-sm:hidden ${stat.accent}`}
                    />
                    <span className="min-w-0">{stat.title}</span>
                  </p>
                  <div
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl sm:h-9 sm:w-9 max-sm:h-5 max-sm:w-5 ${stat.tint}`}
                  >
                    <Icon size={17} aria-hidden="true" />
                  </div>
                </div>
                {loading ? (
                  <div
                    className="h-7 w-12 animate-pulse rounded-md bg-[#EFEDF6] max-sm:h-4 max-sm:w-4"
                    aria-hidden="true"
                  />
                ) : (
                  <p className="text-xl font-extrabold leading-none tracking-tight text-[#19172A] sm:text-2xl max-sm:text-sm">
                    {loadState === "loaded" ? stats[stat.key] : "–"}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {(loadState === "error" || loadState === "unauthenticated") && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900"
        >
          <span className="flex items-center gap-2">
            <AlertCircle size={18} aria-hidden="true" />
            {loadState === "unauthenticated"
              ? "Sign in to load your dashboard."
              : error}
          </span>
          {loadState === "unauthenticated" ? (
            <Link
              href="/login?next=%2Fdashboard"
              className="rounded-lg bg-amber-900 px-3.5 py-2 text-sm font-semibold text-white hover:bg-amber-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-900"
            >
              Sign in
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => void loadDashboardData()}
              className="rounded-lg bg-amber-900 px-3.5 py-2 text-sm font-semibold text-white hover:bg-amber-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-900"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {children}

      <section
        className={`${cardClass} overflow-hidden`}
        aria-labelledby="recent-posts"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E9E7F1] bg-[#FCFBFE] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F0EDFF] text-[#6547F5]">
              <FileText size={18} aria-hidden="true" />
            </div>
            <div>
              <h2 id="recent-posts" className="text-base font-bold text-[#19172A]">
                Recent posts
              </h2>
              <p className="mt-0.5 text-xs text-[#625F78]">
                Your latest five, newest first
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadDashboardData()}
              disabled={loading}
              aria-label="Refresh dashboard"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E9E7F1] bg-white text-[#4A4858] transition hover:border-[#6547F5] hover:bg-[#6547F5] hover:text-white hover:shadow-[0_6px_18px_-10px_rgba(101,71,245,0.6)] disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6547F5]"
            >
              <RefreshCw
                size={16}
                className={loading ? "animate-spin" : ""}
                aria-hidden="true"
              />
            </button>
            <Link
              href="/my-posts"
              className="inline-flex h-10 items-center rounded-xl border border-[#E9E7F1] bg-white px-4 text-sm font-semibold text-[#4B2FD6] transition hover:border-[#6547F5] hover:bg-[#6547F5] hover:text-white hover:shadow-[0_6px_18px_-10px_rgba(101,71,245,0.6)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6547F5]"
            >
              View all
              <ArrowUpRight size={15} className="ml-1.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="space-y-3 p-5" aria-busy="true" aria-live="polite">
            {[0, 1, 2].map((row) => (
              <div
                key={row}
                className="h-12 animate-pulse rounded-xl bg-[#F3F2F8]"
              />
            ))}
            <span className="sr-only">Loading posts</span>
          </div>
        ) : loadState !== "loaded" ? (
          <p className="px-5 py-12 text-center text-sm text-[#625F78]">
            {loadState === "unauthenticated"
              ? "Sign in to see your recent posts."
              : "Recent posts could not be loaded."}
          </p>
        ) : recentPosts.length === 0 ? (
          <div className="relative m-4 overflow-hidden rounded-2xl border border-[#E7E1F7] bg-gradient-to-r from-[#FAF9FF] via-white to-[#F7F4FF] p-4 sm:m-5 sm:p-5">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-8 -top-14 h-40 w-40 rounded-full border-[20px] border-[#6547F5]/[0.04]"
            />
            <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-[#6547F5] shadow-[0_8px_20px_-14px_rgba(101,71,245,0.55)] ring-1 ring-[#E9E3F8]">
                  <Inbox size={22} aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#6547F5]">
                    Your content feed
                  </p>
                  <p className="mt-1 text-base font-bold text-[#19172A]">
                    No posts yet
                  </p>
                  <p className="mt-0.5 text-sm text-[#625F78]">
                    Your latest content will appear here once you publish or schedule a post.
                  </p>
                </div>
              </div>
              <Link
                href="/create-post"
                className="group inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-[#DCD5F1] bg-white px-4 text-sm font-semibold text-[#4B2FD6] shadow-sm transition hover:border-[#6547F5] hover:bg-[#6547F5] hover:text-white hover:shadow-[0_8px_20px_-12px_rgba(101,71,245,0.55)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6547F5]"
              >
                <Plus size={16} aria-hidden="true" />
                Create a post
                <ArrowUpRight
                  size={15}
                  className="transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </div>
        ) : (
          <>
            <ul className="divide-y divide-[#E9E7F1] md:hidden">
              {recentPosts.map((post) => (
                <li key={post.id} className="space-y-2.5 px-5 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <p className="line-clamp-2 text-sm font-semibold text-[#19172A]">
                      {post.caption.trim() || "Untitled post"}
                    </p>
                    <StatusBadge status={post.status} />
                  </div>
                  <PlatformList platforms={post.platforms} />
                  <p className="text-xs text-[#625F78]">
                    {formatDate(post.scheduledAt ?? post.createdAt)}
                  </p>
                </li>
              ))}
            </ul>

            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[680px] text-left">
                <thead className="bg-[#F7F7FC] text-xs font-semibold uppercase tracking-wide text-[#625F78]">
                  <tr>
                    <th scope="col" className="px-5 py-3">Caption</th>
                    <th scope="col" className="px-5 py-3">Platform</th>
                    <th scope="col" className="px-5 py-3">Date</th>
                    <th scope="col" className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9E7F1]">
                  {recentPosts.map((post) => (
                    <tr key={post.id} className="hover:bg-[#FAFAFE]">
                      <td className="max-w-[360px] px-5 py-4">
                        <span className="block truncate text-sm font-semibold text-[#19172A]">
                          {post.caption.trim() || "Untitled post"}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <PlatformList platforms={post.platforms} />
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-sm text-[#4A4858]">
                        {formatDate(post.scheduledAt ?? post.createdAt)}
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge status={post.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </>
  );
}