"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  LoaderCircle,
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
    title: "Total Posts",
    key: "totalPosts",
    detail: "Posts in your workspace",
    icon: FileText,
    color: "bg-blue-50 text-blue-600",
  },
  {
    title: "Published",
    key: "publishedPosts",
    detail: "Marked as published",
    icon: CheckCircle2,
    color: "bg-green-50 text-green-600",
  },
  {
    title: "Scheduled",
    key: "scheduledPosts",
    detail: "Saved for publishing",
    icon: Clock,
    color: "bg-purple-50 text-purple-600",
  },
  {
    title: "Failed",
    key: "failedPosts",
    detail: "Posts needing attention",
    icon: AlertCircle,
    color: "bg-red-50 text-red-600",
  },
  {
    title: "Connected Accounts",
    key: "connectedAccounts",
    detail: "Active social accounts",
    icon: Share2,
    color: "bg-indigo-50 text-indigo-600",
  },
] as const;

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

function statusStyle(status: PostStatus) {
  switch (status) {
    case "published":
      return "bg-green-50 text-green-700";
    case "scheduled":
      return "bg-purple-50 text-purple-700";
    case "failed":
      return "bg-red-50 text-red-700";
    case "publishing":
      return "bg-blue-50 text-blue-700";
    case "draft":
      return "bg-gray-100 text-gray-700";
  }
}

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

  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.title}
              className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-gray-500">{stat.title}</p>
                <div className={`rounded-lg p-2 ${stat.color}`}>
                  <Icon size={18} />
                </div>
              </div>
              <div className="mt-3">
                <h3 className="text-2xl font-bold">
                  {loadState === "loaded" ? stats[stat.key] : "—"}
                </h3>
                <p className="mt-1 text-xs text-gray-400">{stat.detail}</p>
              </div>
            </div>
          );
        })}
      </div>

      {(loadState === "error" || loadState === "unauthenticated") && (
        <div
          role="alert"
          className="rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-800"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>
              {loadState === "unauthenticated"
                ? "Sign in to load your dashboard data."
                : error}
            </span>
            {loadState === "unauthenticated" ? (
              <Link
                href="/login?next=%2Fdashboard"
                className="font-semibold underline"
              >
                Sign in
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => void loadDashboardData()}
                className="font-semibold underline"
              >
                Retry
              </button>
            )}
          </div>
        </div>
      )}

      {children}

      <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-gray-100 p-4">
          <div>
            <h2 className="font-semibold">Recent posts</h2>
            <p className="mt-1 text-xs text-gray-400">
              Latest posts saved in your database
            </p>
          </div>
          <Link
            href="/my-posts"
            className="text-sm font-semibold text-indigo-600 hover:text-indigo-700"
          >
            View all
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[650px] text-left">
            <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-400">
              <tr>
                <th className="px-4 py-3 font-semibold">Caption</th>
                <th className="px-4 py-3 font-semibold">Platform</th>
                <th className="px-4 py-3 font-semibold">Date</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loadState === "loading" ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-4 py-10 text-center text-sm text-gray-400"
                  >
                    <span className="inline-flex items-center gap-2">
                      <LoaderCircle
                        size={16}
                        className="animate-spin"
                        aria-hidden="true"
                      />
                      Loading posts…
                    </span>
                  </td>
                </tr>
              ) : loadState !== "loaded" ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-4 py-10 text-center text-sm text-gray-400"
                  >
                    {loadState === "unauthenticated"
                      ? "Sign in to see your recent posts."
                      : "Recent posts could not be loaded."}
                  </td>
                </tr>
              ) : recentPosts.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-4 py-10 text-center text-sm text-gray-400"
                  >
                    No posts in your database yet.
                  </td>
                </tr>
              ) : (
                recentPosts.map((post) => (
                  <tr key={post.id} className="hover:bg-gray-50">
                    <td className="max-w-[360px] px-4 py-3">
                      <span className="block truncate text-sm font-medium text-gray-800">
                        {post.caption.trim() || "Untitled post"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {post.platforms.map((platform) => (
                          <span
                            key={platform}
                            className="inline-flex items-center gap-1.5 text-sm text-gray-600"
                          >
                            <PlatformLogo platform={platform} size={16} />
                            {platform}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-500">
                      {formatDate(post.scheduledAt ?? post.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyle(post.status)}`}
                      >
                        {post.status[0].toUpperCase() + post.status.slice(1)}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
