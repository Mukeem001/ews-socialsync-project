"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, LoaderCircle, LockKeyhole, Unlink } from "lucide-react";
import PlatformLogo, { type SocialPlatform } from "./platform-logo";
import { fetchForSelectedClient } from "../lib/client-profile-api";

type AccountStatus = "connected" | "expired" | "revoked";
type SupportedPlatform = Exclude<SocialPlatform, "LinkedIn">;
type OAuthStatus = "connected" | "cancelled" | "failed" | "select";

interface OAuthOutcome {
  status: OAuthStatus;
  platform?: SupportedPlatform;
  reason?: string;
  selectionId?: string;
}

interface OAuthMessage extends OAuthOutcome {
  type: "socialsync-oauth-result";
}

interface ConnectedAccount {
  id: string;
  providerAccountId: string;
  platform: SocialPlatform;
  displayName: string;
  username: string;
  status: AccountStatus;
}

interface FacebookPageOption {
  id: string;
  displayName: string;
  username: string;
}

type LoadState = "loading" | "loaded" | "unauthenticated" | "error";

const backendUrl =
  process.env.NEXT_PUBLIC_BACKEND_URL ??
  "https://socialsync-backend-lza0.onrender.com";

const platforms: readonly {
  name: SocialPlatform;
  background: string;
  brandShadow: string;
  oauth: boolean;
}[] = [
  {
    name: "Facebook",
    background: "bg-blue-50",
    brandShadow:
      "hover:shadow-[0_8px_24px_rgba(24,119,242,0.22)] focus-within:shadow-[0_8px_24px_rgba(24,119,242,0.28)]",
    oauth: true,
  },
  {
    name: "Instagram",
    background: "bg-gradient-to-br from-amber-50 via-pink-50 to-violet-50",
    brandShadow:
      "hover:shadow-[0_8px_24px_rgba(225,48,108,0.22)] focus-within:shadow-[0_8px_24px_rgba(225,48,108,0.28)]",
    oauth: true,
  },
  {
    name: "Threads",
    background: "bg-gray-100",
    brandShadow:
      "hover:shadow-[0_8px_24px_rgba(20,20,20,0.18)] focus-within:shadow-[0_8px_24px_rgba(20,20,20,0.24)]",
    oauth: true,
  },
  {
    name: "LinkedIn",
    background: "bg-sky-50",
    brandShadow:
      "hover:shadow-[0_8px_24px_rgba(10,102,194,0.22)] focus-within:shadow-[0_8px_24px_rgba(10,102,194,0.28)]",
    oauth: false,
  },
];

function isSocialPlatform(value: unknown): value is SocialPlatform {
  return (
    value === "Facebook" ||
    value === "Instagram" ||
    value === "Threads" ||
    value === "LinkedIn"
  );
}

function parseAccounts(value: unknown): ConnectedAccount[] | null {
  if (
    typeof value !== "object" ||
    value === null ||
    !("accounts" in value) ||
    !Array.isArray(value.accounts)
  ) {
    return null;
  }

  const accounts: ConnectedAccount[] = [];
  for (const account of value.accounts) {
    if (
      typeof account !== "object" ||
      account === null ||
      !("id" in account) ||
      typeof account.id !== "string" ||
      !("platform" in account) ||
      !isSocialPlatform(account.platform) ||
      !("providerAccountId" in account) ||
      typeof account.providerAccountId !== "string" ||
      !("displayName" in account) ||
      typeof account.displayName !== "string" ||
      !("username" in account) ||
      typeof account.username !== "string" ||
      !("status" in account) ||
      (account.status !== "connected" &&
        account.status !== "expired" &&
        account.status !== "revoked")
    ) {
      return null;
    }

    accounts.push({
      id: account.id,
      providerAccountId: account.providerAccountId,
      platform: account.platform,
      displayName: account.displayName,
      username: account.username,
      status: account.status,
    });
  }

  return accounts;
}

function parseFacebookPages(value: unknown): FacebookPageOption[] | null {
  if (
    typeof value !== "object" ||
    value === null ||
    !("pages" in value) ||
    !Array.isArray(value.pages)
  ) {
    return null;
  }

  const pages: FacebookPageOption[] = [];
  for (const page of value.pages) {
    if (
      typeof page !== "object" ||
      page === null ||
      !("id" in page) ||
      typeof page.id !== "string" ||
      !("displayName" in page) ||
      typeof page.displayName !== "string" ||
      !("username" in page) ||
      typeof page.username !== "string"
    ) {
      return null;
    }
    pages.push({
      id: page.id,
      displayName: page.displayName,
      username: page.username,
    });
  }
  return pages;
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
  return "The request could not be completed.";
}

function isSupportedPlatform(
  platform: SocialPlatform,
): platform is SupportedPlatform {
  return platform !== "LinkedIn";
}

function isOAuthPlatform(value: unknown): value is SupportedPlatform {
  return value === "Facebook" || value === "Instagram" || value === "Threads";
}

function parseOAuthMessage(value: unknown): OAuthOutcome | null {
  if (
    typeof value !== "object" ||
    value === null ||
    !("type" in value) ||
    value.type !== "socialsync-oauth-result" ||
    !("status" in value) ||
    (value.status !== "connected" &&
      value.status !== "cancelled" &&
      value.status !== "failed" &&
      value.status !== "select")
  ) {
    return null;
  }

  const platform = "platform" in value ? value.platform : undefined;
  const reason = "reason" in value ? value.reason : undefined;
  const selectionId =
    "selectionId" in value ? value.selectionId : undefined;
  if (
    (platform !== undefined && !isOAuthPlatform(platform)) ||
    (reason !== undefined && typeof reason !== "string") ||
    (selectionId !== undefined &&
      (typeof selectionId !== "string" ||
        !/^[A-Za-z0-9_-]{43}$/.test(selectionId))) ||
    (value.status === "select" &&
      (platform !== "Facebook" || typeof selectionId !== "string"))
  ) {
    return null;
  }

  return { status: value.status, platform, reason, selectionId };
}

export default function SocialAccountCards() {
  const router = useRouter();
  const oauthPopupRef = useRef<Window | null>(null);
  const popupMonitorRef = useRef<number | null>(null);
  const [accounts, setAccounts] = useState<ConnectedAccount[]>([]);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [loadingError, setLoadingError] = useState("");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [noticeTone, setNoticeTone] = useState<"success" | "info">("success");
  const [facebookPageSelectionId, setFacebookPageSelectionId] = useState<
    string | null
  >(null);
  const [facebookPages, setFacebookPages] = useState<FacebookPageOption[]>([]);
  const [selectedFacebookPageIds, setSelectedFacebookPageIds] = useState<
    string[]
  >([]);
  const [loadingFacebookPages, setLoadingFacebookPages] = useState(false);
  const [savingFacebookPages, setSavingFacebookPages] = useState(false);
  const [disconnectingAccountId, setDisconnectingAccountId] = useState<
    string | null
  >(null);
  const [connectingPlatform, setConnectingPlatform] =
    useState<SupportedPlatform | null>(null);

  const stopPopupMonitor = useCallback((closePopup = false) => {
    if (popupMonitorRef.current !== null) {
      window.clearInterval(popupMonitorRef.current);
      popupMonitorRef.current = null;
    }

    const popup = oauthPopupRef.current;
    oauthPopupRef.current = null;
    if (closePopup && popup && !popup.closed) {
      popup.close();
    }
    setConnectingPlatform(null);
  }, []);

  const loadAccounts = useCallback(async () => {
    try {
      const response = await fetchForSelectedClient(
        `${backendUrl.replace(/\/+$/, "")}/api/social-accounts`,
        { credentials: "include", cache: "no-store" },
      );
      if (response.status === 401) {
        setAccounts([]);
        setLoadState("unauthenticated");
        return;
      }
      if (!response.ok) {
        setLoadingError(await responseError(response));
        setLoadState("error");
        return;
      }

      const payload: unknown = await response.json();
      const parsedAccounts = parseAccounts(payload);
      if (!parsedAccounts) {
        setLoadingError("The backend returned an unexpected account response.");
        setLoadState("error");
        return;
      }
      setAccounts(parsedAccounts);
      setLoadState("loaded");
    } catch (error) {
      setLoadingError(
        error instanceof Error ? error.message : "Unable to load social accounts.",
      );
      setLoadState("error");
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => void loadAccounts());
  }, [loadAccounts]);

  const loadFacebookPageSelection = useCallback(
    async (selectionId: string) => {
      setFacebookPageSelectionId(selectionId);
      setFacebookPages([]);
      setSelectedFacebookPageIds([]);
      setLoadingFacebookPages(true);
      setActionError("");

      try {
        const response = await fetchForSelectedClient(
          `${backendUrl.replace(/\/+$/, "")}/api/oauth/facebook-pages/${encodeURIComponent(selectionId)}`,
          { credentials: "include", cache: "no-store" },
        );
        if (response.status === 401) {
          setFacebookPageSelectionId(null);
          router.push("/login?next=%2Fdashboard");
          return;
        }
        if (!response.ok) {
          setFacebookPageSelectionId(null);
          setActionError(await responseError(response));
          return;
        }

        const pages = parseFacebookPages(await response.json());
        if (!pages || pages.length === 0) {
          setFacebookPageSelectionId(null);
          setActionError("The backend returned an invalid Facebook Page list.");
          return;
        }
        setFacebookPages(pages);
      } catch (error) {
        setFacebookPageSelectionId(null);
        setActionError(
          error instanceof Error
            ? error.message
            : "Unable to load Facebook Pages for selection.",
        );
      } finally {
        setLoadingFacebookPages(false);
      }
    },
    [router],
  );

  const handleOAuthOutcome = useCallback(
    ({ status, platform, reason, selectionId }: OAuthOutcome) => {
      if (status === "select" && selectionId) {
        void loadFacebookPageSelection(selectionId);
        return;
      }
      if (status === "connected") {
        setNotice(`${platform ?? "Social account"} connected successfully.`);
        setNoticeTone("success");
        void loadAccounts();
        window.dispatchEvent(new Event("socialsync:accounts-changed"));
      } else if (status === "cancelled") {
        setNotice("The account connection was cancelled.");
        setNoticeTone("info");
      } else {
        setActionError(
          reason === "no_facebook_pages"
            ? "No Facebook Pages were found for this account."
            : reason === "no_instagram_professional_account"
              ? "No linked Instagram Professional account was found. Connect an Instagram Business or Creator account to a Facebook Page."
              : reason === "account_assigned_to_profile"
                ? "This account is already assigned to another client profile. Disconnect it from that profile before connecting it here."
              : reason === "threads_token_exchange_failed"
                ? "Threads login was accepted, but the authorization-code exchange failed. Check the Threads app ID, app secret, and exact callback URL in the backend settings."
                : reason === "threads_long_token_exchange_failed"
                  ? "Threads login succeeded, but exchanging the short-lived token failed. Recheck the Threads app secret and try connecting again."
                  : reason === "threads_profile_lookup_failed"
                    ? "Threads authorized the app, but SocialSync could not load the profile. Check the Threads account permissions and retry."
              : "Connection could not be completed. Check the platform setup and account permissions, then try again.",
        );
      }
    },
    [loadAccounts, loadFacebookPageSelection],
  );

  useEffect(() => {
    const url = new URL(window.location.href);
    const connectStatus = url.searchParams.get("socialConnect");
    const platform = url.searchParams.get("platform");
    const reason = url.searchParams.get("reason");
    const selectionId = url.searchParams.get("selectionId");
    if (!connectStatus) {
      return;
    }

    const outcome: OAuthOutcome = {
      status:
        connectStatus === "connected" ||
        connectStatus === "cancelled" ||
        (connectStatus === "select" &&
          platform === "Facebook" &&
          selectionId &&
          /^[A-Za-z0-9_-]{43}$/.test(selectionId))
          ? connectStatus
          : "failed",
      platform: isOAuthPlatform(platform) ? platform : undefined,
      reason: reason ?? undefined,
      selectionId: selectionId ?? undefined,
    };

    if (window.opener) {
      const message: OAuthMessage = {
        type: "socialsync-oauth-result",
        ...outcome,
      };
      window.opener.postMessage(message, window.location.origin);
      window.close();
      return;
    }

    queueMicrotask(() => handleOAuthOutcome(outcome));
    url.searchParams.delete("socialConnect");
    url.searchParams.delete("platform");
    url.searchParams.delete("reason");
    url.searchParams.delete("selectionId");
    window.history.replaceState(null, "", url.toString());
  }, [handleOAuthOutcome]);

  useEffect(() => {
    function handlePopupMessage(event: MessageEvent<unknown>) {
      if (
        event.origin !== window.location.origin ||
        event.source !== oauthPopupRef.current
      ) {
        return;
      }

      const outcome = parseOAuthMessage(event.data);
      if (!outcome) {
        return;
      }

      stopPopupMonitor();
      handleOAuthOutcome(outcome);
    }

    window.addEventListener("message", handlePopupMessage);
    return () => window.removeEventListener("message", handlePopupMessage);
  }, [handleOAuthOutcome, stopPopupMonitor]);

  useEffect(
    () => () => {
      if (popupMonitorRef.current !== null) {
        window.clearInterval(popupMonitorRef.current);
      }
      if (oauthPopupRef.current && !oauthPopupRef.current.closed) {
        oauthPopupRef.current.close();
      }
    },
    [],
  );

  async function connectAccount(platform: SupportedPlatform) {
    setConnectingPlatform(platform);
    setActionError("");
    setNotice("");

    const popupWidth = 600;
    const popupHeight = 720;
    const popupLeft = Math.max(
      0,
      window.screenX + (window.outerWidth - popupWidth) / 2,
    );
    const popupTop = Math.max(
      0,
      window.screenY + (window.outerHeight - popupHeight) / 2,
    );
    const popup = window.open(
      "about:blank",
      "_blank",
      `popup=yes,width=${popupWidth},height=${popupHeight},left=${Math.round(popupLeft)},top=${Math.round(popupTop)},resizable=yes,scrollbars=yes`,
    );

    if (!popup) {
      setConnectingPlatform(null);
      setActionError(
        "Your browser blocked the connection popup. Allow pop-ups for this site and try again.",
      );
      return;
    }

    oauthPopupRef.current = popup;
    popup.focus();
    popupMonitorRef.current = window.setInterval(() => {
      if (popup.closed) {
        stopPopupMonitor();
        setNotice("The connection window was closed before setup finished.");
        setNoticeTone("info");
      }
    }, 500);

    try {
      const response = await fetchForSelectedClient(
        `${backendUrl.replace(/\/+$/, "")}/api/oauth/start`,
        {
          method: "POST",
          credentials: "include",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ platform }),
        },
      );

      if (response.status === 401) {
        stopPopupMonitor(true);
        router.push("/login?next=%2Fdashboard");
        return;
      }
      if (!response.ok) {
        setActionError(await responseError(response));
        stopPopupMonitor(true);
        return;
      }

      const payload: unknown = await response.json();
      if (
        typeof payload !== "object" ||
        payload === null ||
        !("authorizationUrl" in payload) ||
        typeof payload.authorizationUrl !== "string"
      ) {
        setActionError("The backend returned an invalid authorization URL.");
        stopPopupMonitor(true);
        return;
      }

      const authorizationUrl = new URL(payload.authorizationUrl);
      const expectedHost =
        platform === "Threads" ? "threads.com" : "www.facebook.com";
      if (
        authorizationUrl.protocol !== "https:" ||
        authorizationUrl.hostname !== expectedHost
      ) {
        setActionError("The backend returned an untrusted authorization URL.");
        stopPopupMonitor(true);
        return;
      }

      if (popup.closed) {
        stopPopupMonitor();
        setNotice("The connection window was closed before setup finished.");
        setNoticeTone("info");
        return;
      }
      popup.location.href = authorizationUrl.toString();
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : "Unable to start the account connection.",
      );
      stopPopupMonitor(true);
    }
  }

  async function connectSelectedFacebookPages() {
    if (!facebookPageSelectionId || selectedFacebookPageIds.length === 0) {
      return;
    }

    setSavingFacebookPages(true);
    setActionError("");
    try {
      const response = await fetchForSelectedClient(
        `${backendUrl.replace(/\/+$/, "")}/api/oauth/facebook-pages/${encodeURIComponent(facebookPageSelectionId)}/connect`,
        {
          method: "POST",
          credentials: "include",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ pageIds: selectedFacebookPageIds }),
        },
      );
      if (response.status === 401) {
        setFacebookPageSelectionId(null);
        router.push("/login?next=%2Fdashboard");
        return;
      }
      if (!response.ok) {
        setActionError(await responseError(response));
        return;
      }

      const payload: unknown = await response.json();
      if (
        typeof payload !== "object" ||
        payload === null ||
        !("connected" in payload) ||
        typeof payload.connected !== "number"
      ) {
        setActionError("The backend returned an invalid Page connection result.");
        return;
      }

      setFacebookPageSelectionId(null);
      setFacebookPages([]);
      setSelectedFacebookPageIds([]);
      setNotice(
        `${payload.connected} Facebook ${payload.connected === 1 ? "Page" : "Pages"} connected successfully.`,
      );
      setNoticeTone("success");
      await loadAccounts();
      window.dispatchEvent(new Event("socialsync:accounts-changed"));
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : "Unable to connect the selected Facebook Pages.",
      );
    } finally {
      setSavingFacebookPages(false);
    }
  }

  async function disconnectAccount(account: ConnectedAccount) {
    const accountLabel =
      account.platform === "Instagram" || account.platform === "Threads"
        ? `@${account.username.replace(/^@/, "")}`
        : account.displayName;
    const confirmed = window.confirm(
      `Disconnect ${accountLabel} from SocialSync? This removes its saved token from SocialSync but does not revoke the app permission in Meta.`,
    );
    if (!confirmed) return;

    setDisconnectingAccountId(account.id);
    setActionError("");
    setNotice("");
    try {
      const response = await fetchForSelectedClient(
        `${backendUrl.replace(/\/+$/, "")}/api/social-accounts/${encodeURIComponent(account.id)}`,
        {
          method: "DELETE",
          credentials: "include",
        },
      );
      if (response.status === 401) {
        setLoadState("unauthenticated");
        router.push("/login?next=%2Fdashboard");
        return;
      }
      if (!response.ok) {
        throw new Error(await responseError(response));
      }

      setAccounts((current) =>
        current.filter((connectedAccount) => connectedAccount.id !== account.id),
      );
      setNotice(`${accountLabel} disconnected from SocialSync.`);
      setNoticeTone("success");
      window.dispatchEvent(new Event("socialsync:accounts-changed"));
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : "Unable to disconnect this social account.",
      );
    } finally {
      setDisconnectingAccountId(null);
    }
  }

  return (
    <section className="rounded-2xl border border-[#E6E3EF] bg-white p-4 shadow-[0_12px_34px_-28px_rgba(45,34,94,0.4)] sm:p-5 xl:col-span-2 max-sm:p-3">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 max-sm:mb-3 max-sm:flex-nowrap max-sm:items-start max-sm:gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-bold tracking-tight text-[#19172A]">
            Social accounts
          </h2>
          <p className="mt-1 text-xs text-[#77748A] max-sm:leading-4">
            Manage the platforms connected to your workspace
          </p>
        </div>
        <Link
          href="/social-accounts"
          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-2 text-xs font-semibold text-[#4B2FD6] transition hover:bg-[#F4F1FF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6547F5] max-sm:px-1.5 max-sm:py-1.5 max-sm:text-[11px]"
        >
          View all
          <ArrowUpRight size={14} aria-hidden="true" />
        </Link>
      </div>

      {notice && (
        <p
          role="status"
          className={`mb-3 rounded-lg border px-3 py-2 text-xs ${
            noticeTone === "success"
              ? "border-green-100 bg-green-50 text-green-800"
              : "border-blue-100 bg-blue-50 text-blue-800"
          }`}
        >
          {notice}
        </p>
      )}
      {actionError && (
        <p
          role="alert"
          className="mb-3 rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-xs text-red-700"
        >
          {actionError}
        </p>
      )}

      {loadState === "error" && (
        <div
          role="alert"
          className="mb-3 flex items-center justify-between gap-3 rounded-lg border border-amber-100 bg-amber-50 px-3 py-2 text-xs text-amber-800"
        >
          <span>{loadingError}</span>
          <button
            type="button"
            onClick={() => {
              setLoadState("loading");
              setLoadingError("");
              void loadAccounts();
            }}
            className="shrink-0 font-semibold underline"
          >
            Retry
          </button>
        </div>
      )}

      {loadState === "unauthenticated" && (
        <div className="mb-3 flex items-center justify-between gap-3 rounded-lg border border-indigo-100 bg-indigo-50 px-3 py-2.5">
          <div className="flex items-center gap-2 text-xs text-indigo-800">
            <LockKeyhole size={15} aria-hidden="true" />
            Sign in before connecting your social accounts.
          </div>
          <Link
            href="/login?next=%2Fdashboard"
            className="shrink-0 rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            Sign in
          </Link>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4 max-sm:gap-2">
        {platforms.map(({ name, background, brandShadow, oauth }) => {
          const platformAccounts = accounts.filter(
            (account) => account.platform === name,
          );
          const connectedAccounts = platformAccounts.filter(
            (account) => account.status === "connected",
          );
          const busy = connectingPlatform === name;

          return (
            <div key={name} className="min-w-0">
              <div
                className={`group relative flex min-h-40 min-w-0 flex-col items-center rounded-xl border border-[#ECEAF3] bg-gradient-to-br from-white to-[#FBFAFF] p-3 text-center transition duration-200 hover:-translate-y-0.5 hover:border-[#C9BFFF] focus-within:-translate-y-0.5 ${brandShadow} sm:p-3.5 max-sm:min-h-0 max-sm:p-2`}
              >
                <div className="flex w-full items-center justify-center">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${background} shadow-sm ring-1 ring-black/[0.03] max-sm:h-8 max-sm:w-8`}
                  >
                    <PlatformLogo platform={name} size={22} />
                  </div>
                  {connectedAccounts.length > 0 && (
                    <span className="absolute right-2 top-2 rounded-full border border-emerald-100 bg-emerald-50 px-2 py-1 text-[9px] font-semibold text-emerald-700">
                      Active
                    </span>
                  )}
                </div>
                <div className="mt-3 min-w-0 text-center max-sm:mt-2">
                  <h3 className="truncate text-sm font-bold text-[#252238] max-sm:text-xs">
                    {name}
                  </h3>
                  {loadState === "loading" ? (
                    <p className="mt-0.5 text-xs text-[#9692A5] max-sm:truncate max-sm:text-[10px]">
                      Checking connection…
                    </p>
                  ) : connectedAccounts.length > 0 ? (
                    <p className="mt-0.5 text-xs font-medium text-[#477A68] max-sm:truncate max-sm:text-[10px]">
                      {connectedAccounts.length} connected
                    </p>
                  ) : (
                    <p
                      className={`mt-0.5 text-xs max-sm:truncate max-sm:text-[10px] ${
                        platformAccounts.some(
                          (account) => account.status !== "connected",
                        )
                          ? "font-medium text-amber-700"
                          : "text-[#9692A5]"
                      }`}
                    >
                      {platformAccounts.some(
                        (account) => account.status !== "connected",
                      )
                        ? "Reconnect required"
                        : oauth
                          ? "Not connected"
                          : "Available soon"}
                    </p>
                  )}
                </div>
                <div className="mt-auto pt-3 max-sm:pt-2">
                  {connectedAccounts.length > 0 ? (
                    isSupportedPlatform(name) && (
                      <button
                        type="button"
                        disabled={busy || connectingPlatform !== null}
                        onClick={() => void connectAccount(name)}
                        className="inline-flex h-9 w-full items-center justify-center gap-1 rounded-lg border border-[#E6E1F5] bg-white px-2 text-[11px] font-semibold text-[#4B2FD6] shadow-sm transition hover:border-[#C9BFFF] hover:bg-[#F7F5FF] disabled:cursor-not-allowed disabled:opacity-50 max-sm:h-8 max-sm:px-1.5 max-sm:text-[10px]"
                      >
                        {busy && (
                          <LoaderCircle
                            size={13}
                            className="animate-spin"
                            aria-hidden="true"
                          />
                        )}
                        {busy
                          ? "Connecting"
                          : name === "Facebook"
                            ? "Add / refresh"
                            : "Reconnect"}
                      </button>
                    )
                  ) : loadState === "unauthenticated" && oauth ? (
                    <Link
                      href="/login?next=%2Fdashboard"
                      className="inline-flex h-9 w-full items-center justify-center rounded-lg border border-[#DAD3F2] bg-white px-2 text-xs font-semibold text-[#4B2FD6] shadow-sm transition hover:bg-[#F7F5FF] max-sm:h-8 max-sm:px-1.5 max-sm:text-[10px]"
                    >
                      Sign in
                    </Link>
                  ) : oauth && isSupportedPlatform(name) ? (
                    <button
                      type="button"
                      disabled={
                        busy ||
                        connectingPlatform !== null ||
                        loadState === "loading" ||
                        loadState === "error"
                      }
                      onClick={() => void connectAccount(name)}
                      className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[#6547F5] px-2 text-xs font-semibold text-white shadow-sm shadow-indigo-200 transition hover:bg-[#5535E0] disabled:cursor-not-allowed disabled:opacity-50 max-sm:h-8 max-sm:px-1.5 max-sm:text-[10px]"
                    >
                      {busy && (
                        <LoaderCircle
                          size={13}
                          className="animate-spin"
                          aria-hidden="true"
                        />
                      )}
                      {busy
                        ? "Connecting"
                        : platformAccounts.some(
                              (account) => account.status !== "connected",
                            )
                          ? "Reconnect"
                          : "Connect"}
                    </button>
                  ) : (
                    <span className="inline-flex h-9 w-full items-center justify-center rounded-lg border border-[#E8E6EF] bg-white px-2 text-[10px] font-semibold text-[#858096] max-sm:h-8 max-sm:px-1.5">
                      Available soon
                    </span>
                  )}
                </div>
              </div>

              {platformAccounts.length > 0 && (
                <div className="mt-2 space-y-1.5 rounded-xl border border-[#ECEAF3] bg-white p-2.5">
                  {platformAccounts.map((account) => {
                    const accountLabel =
                      account.platform === "Instagram" ||
                      account.platform === "Threads"
                        ? `@${account.username.replace(/^@/, "")}`
                        : account.displayName;
                    const disconnecting =
                      disconnectingAccountId === account.id;

                    return (
                      <div
                        key={account.id}
                        className="flex min-w-0 items-center gap-2 rounded-lg px-1 py-1"
                      >
                        <PlatformLogo
                          platform={account.platform}
                          size={16}
                          className="shrink-0"
                        />
                        <span className="min-w-0 flex-1 truncate text-xs text-gray-600">
                          {accountLabel}
                          {account.status !== "connected" && (
                            <span className="ml-1.5 text-amber-700">
                              ({account.status})
                            </span>
                          )}
                        </span>
                        <button
                          type="button"
                          aria-label={`Disconnect ${accountLabel}`}
                          title="Disconnect from SocialSync"
                          disabled={disconnecting || disconnectingAccountId !== null}
                          onClick={() => void disconnectAccount(account)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-gray-500 transition hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {disconnecting ? (
                            <LoaderCircle
                              size={13}
                              className="animate-spin"
                              aria-hidden="true"
                            />
                          ) : (
                            <Unlink size={13} aria-hidden="true" />
                          )}
                          Disconnect
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {facebookPageSelectionId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/45 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="facebook-page-selection-title"
            className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <div className="border-b border-gray-100 px-5 py-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2
                    id="facebook-page-selection-title"
                    className="text-base font-semibold text-gray-900"
                  >
                    Select Facebook Pages
                  </h2>
                  <p className="mt-1 text-sm text-gray-500">
                    Choose which Pages you want to connect to SocialSync.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setFacebookPageSelectionId(null)}
                  disabled={savingFacebookPages}
                  className="rounded-md px-2 py-1 text-sm font-medium text-gray-500 hover:bg-gray-100 disabled:opacity-50"
                >
                  Close
                </button>
              </div>
            </div>

            {loadingFacebookPages ? (
              <div className="flex items-center justify-center gap-2 px-5 py-12 text-sm text-gray-500">
                <LoaderCircle
                  size={17}
                  className="animate-spin"
                  aria-hidden="true"
                />
                Loading your Pages…
              </div>
            ) : (
              <>
                <div className="max-h-80 space-y-2 overflow-y-auto p-5">
                  <div className="mb-3 flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedFacebookPageIds(
                          selectedFacebookPageIds.length === facebookPages.length
                            ? []
                            : facebookPages.map((page) => page.id),
                        )
                      }
                      className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                    >
                      {selectedFacebookPageIds.length === facebookPages.length
                        ? "Clear selection"
                        : "Select all"}
                    </button>
                  </div>
                  {facebookPages.map((page) => {
                    const isConnected = accounts.some(
                      (account) =>
                        account.platform === "Facebook" &&
                        account.providerAccountId === page.id &&
                        account.status === "connected",
                    );
                    const isSelected = selectedFacebookPageIds.includes(
                      page.id,
                    );

                    return (
                      <label
                        key={page.id}
                        className="flex cursor-pointer items-center gap-3 rounded-xl border border-gray-200 p-3 transition hover:border-indigo-200 hover:bg-indigo-50/40"
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() =>
                            setSelectedFacebookPageIds((current) =>
                              isSelected
                                ? current.filter((id) => id !== page.id)
                                : [...current, page.id],
                            )
                          }
                          className="h-4 w-4 rounded border-gray-300 accent-indigo-600"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-gray-900">
                            {page.displayName}
                          </span>
                          <span className="block text-xs text-gray-500">
                            Facebook Page
                          </span>
                        </span>
                        {isConnected && (
                          <span className="rounded-full bg-green-50 px-2 py-1 text-[10px] font-semibold text-green-700">
                            Connected
                          </span>
                        )}
                      </label>
                    );
                  })}
                </div>

                <div className="border-t border-gray-100 bg-gray-50 px-5 py-4">
                  <p className="mb-3 text-xs text-gray-500">
                    Unselected Pages that are already connected will stay connected.
                  </p>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setFacebookPageSelectionId(null)}
                      disabled={savingFacebookPages}
                      className="rounded-lg border border-gray-200 bg-white px-3.5 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => void connectSelectedFacebookPages()}
                      disabled={
                        savingFacebookPages ||
                        selectedFacebookPageIds.length === 0
                      }
                      className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {savingFacebookPages && (
                        <LoaderCircle
                          size={15}
                          className="animate-spin"
                          aria-hidden="true"
                        />
                      )}
                      Connect {selectedFacebookPageIds.length || ""}{" "}
                      {selectedFacebookPageIds.length === 1 ? "Page" : "Pages"}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
