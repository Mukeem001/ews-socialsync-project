import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AppState,
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import * as WebBrowser from "expo-web-browser";
import { useLayout } from "./layout";
import { apiRequest, getBackendUrl, responseError } from "./api";
import { PlatformLogo } from "./PlatformLogo";
import type { Platform } from "./types";
import {
  Card,
  Notice,
  PrimaryButton,
  useUiStyles,
} from "./ui";
import { useTheme } from "./ThemeContext";
import type { ThemeColors, ThemeMode } from "./theme";

const mobileOAuthRedirectUrl = "socialsync:///oauth";
const accountCards = [
  {
    platform: "Facebook",
    description: "Connect pages & group communities",
  },
  {
    platform: "Instagram",
    description: "Business & Creator accounts",
  },
  {
    platform: "Threads",
    description: "Share posts & text threads instantly",
  },
  {
    platform: "LinkedIn",
    description: "Not available yet · Company & Personal",
  },
] as const;
type OAuthPlatform = "Facebook" | "Instagram" | "Threads";
type OAuthStatus = "connected" | "cancelled" | "failed" | "select";
type AccountStatus = "connected" | "expired" | "revoked";

interface ConnectedAccount {
  id: string;
  platform: Platform;
  displayName: string;
  username: string;
  status: AccountStatus;
}

interface FacebookPage {
  id: string;
  displayName: string;
  username: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isPlatform(value: unknown): value is Platform {
  return (
    value === "Facebook" ||
    value === "Instagram" ||
    value === "Threads" ||
    value === "LinkedIn"
  );
}

function isOAuthPlatform(value: unknown): value is OAuthPlatform {
  return (
    value === "Facebook" || value === "Instagram" || value === "Threads"
  );
}

function parseAccounts(payload: unknown): ConnectedAccount[] | null {
  if (!isRecord(payload) || !Array.isArray(payload.accounts)) return null;
  const accounts: ConnectedAccount[] = [];
  for (const account of payload.accounts) {
    if (
      !isRecord(account) ||
      typeof account.id !== "string" ||
      !isPlatform(account.platform) ||
      typeof account.displayName !== "string" ||
      typeof account.username !== "string" ||
      (account.status !== "connected" &&
        account.status !== "expired" &&
        account.status !== "revoked")
    ) {
      return null;
    }
    accounts.push({
      id: account.id,
      platform: account.platform,
      displayName: account.displayName,
      username: account.username,
      status: account.status,
    });
  }
  return accounts;
}

function parseFacebookPages(payload: unknown): FacebookPage[] | null {
  if (!isRecord(payload) || !Array.isArray(payload.pages)) return null;
  const pages: FacebookPage[] = [];
  for (const page of payload.pages) {
    if (
      !isRecord(page) ||
      typeof page.id !== "string" ||
      typeof page.displayName !== "string" ||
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

function singleParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function oauthFailureMessage(reason: string | null) {
  switch (reason) {
    case "no_facebook_pages":
      return "No Facebook Pages were found for this account.";
    case "no_instagram_professional_account":
      return "Link an Instagram Business or Creator account to a Facebook Page, then try again.";
    case "account_assigned_to_profile":
      return "This account is already connected to another SocialSync profile.";
    case "threads_token_exchange_failed":
    case "threads_long_token_exchange_failed":
      return "Threads authorization could not be completed. Check the Threads app configuration and try again.";
    case "threads_profile_lookup_failed":
      return "SocialSync could not load the Threads profile. Check the account permissions and try again.";
    default:
      return "Connection could not be completed. Check the platform permissions and try again.";
  }
}

export default function SocialAccountsScreen({
  profileId,
}: {
  profileId: string | null;
}) {
  const { colors, mode } = useTheme();
  const styles = useMemo(() => createStyles(colors, mode), [colors, mode]);
  const uiStyles = useUiStyles();
  const { width } = useLayout();
  const params = useLocalSearchParams<{
    socialConnect?: string | string[];
    platform?: string | string[];
    reason?: string | string[];
    selectionId?: string | string[];
  }>();
  const [accounts, setAccounts] = useState<ConnectedAccount[]>([]);
  const [busy, setBusy] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [connectingPlatform, setConnectingPlatform] =
    useState<OAuthPlatform | null>(null);
  const [disconnectingId, setDisconnectingId] = useState<string | null>(null);
  const [savingPages, setSavingPages] = useState(false);
  const [pagesLoading, setPagesLoading] = useState(false);
  const [selectionId, setSelectionId] = useState<string | null>(null);
  const [facebookPages, setFacebookPages] = useState<FacebookPage[]>([]);
  const [selectedPageIds, setSelectedPageIds] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [noticeTone, setNoticeTone] = useState<"info" | "success" | "warning">(
    "info",
  );
  const processedOutcome = useRef("");

  const loadAccounts = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setBusy(true);
    setError("");
    try {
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
      setAccounts(parsed);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load connected accounts.",
      );
    } finally {
      setBusy(false);
      setRefreshing(false);
    }
  }, [profileId]);

  const loadFacebookPages = useCallback(async (nextSelectionId: string) => {
    setSelectionId(nextSelectionId);
    setFacebookPages([]);
    setSelectedPageIds([]);
    setPagesLoading(true);
    setError("");
    try {
      const response = await apiRequest(
        `/api/oauth/facebook-pages/${encodeURIComponent(nextSelectionId)}`,
        { cache: "no-store" },
        profileId,
      );
      if (!response.ok) throw new Error(await responseError(response));
      const parsed = parseFacebookPages(await response.json());
      if (!parsed || parsed.length === 0) {
        throw new Error("No Facebook Pages are available for this connection.");
      }
      setFacebookPages(parsed);
    } catch (requestError) {
      setSelectionId(null);
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load Facebook Pages.",
      );
    } finally {
      setPagesLoading(false);
    }
  }, [profileId]);

  const handleOAuthOutcome = useCallback(async ({
    status,
    platform,
    reason,
    selectionId: nextSelectionId,
  }: {
    status: OAuthStatus;
    platform: OAuthPlatform | null;
    reason: string | null;
    selectionId: string | null;
  }) => {
    const outcomeKey = [
      status,
      platform ?? "",
      reason ?? "",
      nextSelectionId ?? "",
    ].join(":");
    if (processedOutcome.current === outcomeKey) return;
    processedOutcome.current = outcomeKey;
    setError("");
    setNotice("");

    if (status === "select") {
      if (
        platform !== "Facebook" ||
        !nextSelectionId ||
        !/^[A-Za-z0-9_-]{43}$/.test(nextSelectionId)
      ) {
        setError("SocialSync returned an invalid Facebook Page selection.");
        return;
      }
      await loadFacebookPages(nextSelectionId);
      return;
    }
    if (status === "connected") {
      setNotice(`${platform ?? "Social"} account connected.`);
      setNoticeTone("success");
      await loadAccounts(true);
      return;
    }
    if (status === "cancelled") {
      setNotice("Account connection was cancelled.");
      setNoticeTone("info");
      return;
    }
    setError(oauthFailureMessage(reason));
  }, [loadAccounts, loadFacebookPages]);

  const handleOAuthUrl = useCallback(async (value: string) => {
    let callbackUrl: URL;
    try {
      callbackUrl = new URL(value);
    } catch {
      setError("The account provider returned an invalid callback URL.");
      return;
    }
    if (
      callbackUrl.protocol !== "socialsync:" ||
      !(
        (callbackUrl.hostname === "oauth" && callbackUrl.pathname === "") ||
        (callbackUrl.hostname === "" && callbackUrl.pathname === "/oauth")
      )
    ) {
      setError("The account provider returned an untrusted callback URL.");
      return;
    }
    const rawStatus = callbackUrl.searchParams.get("socialConnect");
    if (
      rawStatus !== "connected" &&
      rawStatus !== "cancelled" &&
      rawStatus !== "failed" &&
      rawStatus !== "select"
    ) {
      setError("SocialSync returned an invalid account connection result.");
      return;
    }
    const rawPlatform = callbackUrl.searchParams.get("platform");
    await handleOAuthOutcome({
      status: rawStatus,
      platform: isOAuthPlatform(rawPlatform) ? rawPlatform : null,
      reason: callbackUrl.searchParams.get("reason"),
      selectionId: callbackUrl.searchParams.get("selectionId"),
    });
  }, [handleOAuthOutcome]);

  useEffect(() => {
    queueMicrotask(() => void loadAccounts());
  }, [loadAccounts]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void loadAccounts(true);
    });
    return () => subscription.remove();
  }, [loadAccounts]);

  const socialConnect = singleParam(params.socialConnect);
  const callbackPlatform = singleParam(params.platform);
  const callbackReason = singleParam(params.reason);
  const callbackSelectionId = singleParam(params.selectionId);

  useEffect(() => {
    if (
      socialConnect !== "connected" &&
      socialConnect !== "cancelled" &&
      socialConnect !== "failed" &&
      socialConnect !== "select"
    ) {
      return;
    }
    queueMicrotask(() =>
      void handleOAuthOutcome({
        status: socialConnect,
        platform: isOAuthPlatform(callbackPlatform) ? callbackPlatform : null,
        reason: callbackReason ?? null,
        selectionId: callbackSelectionId ?? null,
      }),
    );
  }, [
    callbackPlatform,
    callbackReason,
    callbackSelectionId,
    handleOAuthOutcome,
    socialConnect,
  ]);

  const connectAccount = useCallback(async (platform: OAuthPlatform) => {
    setConnectingPlatform(platform);
    setError("");
    setNotice("");
    processedOutcome.current = "";
    try {
      const response = await apiRequest(
        "/api/oauth/start",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ platform, client: "mobile" }),
        },
        profileId,
      );
      if (!response.ok) throw new Error(await responseError(response));
      const payload: unknown = await response.json();
      if (!isRecord(payload) || typeof payload.authorizationUrl !== "string") {
        throw new Error("SocialSync returned an invalid authorization URL.");
      }
      let authorizationUrl: URL;
      try {
        authorizationUrl = new URL(payload.authorizationUrl);
      } catch {
        throw new Error("SocialSync returned an invalid authorization URL.");
      }
      const expectedHost =
        platform === "Threads" ? "threads.com" : "www.facebook.com";
      if (
        authorizationUrl.protocol !== "https:" ||
        authorizationUrl.hostname !== expectedHost
      ) {
        throw new Error("SocialSync returned an untrusted authorization URL.");
      }
      const callbackPath =
        platform === "Threads"
          ? "/api/oauth/threads/callback"
          : "/api/oauth/meta/callback";
      const expectedCallback = new URL(callbackPath, getBackendUrl("/"));
      const callbackValue = authorizationUrl.searchParams.get("redirect_uri");
      let callbackUrl: URL;
      try {
        if (!callbackValue) throw new Error("Missing callback URL.");
        callbackUrl = new URL(callbackValue);
      } catch {
        throw new Error("SocialSync returned an invalid OAuth callback URL.");
      }
      if (
        callbackUrl.origin !== expectedCallback.origin ||
        callbackUrl.pathname !== expectedCallback.pathname
      ) {
        const redirectSetting =
          platform === "Threads" ? "THREADS_REDIRECT_URI" : "META_REDIRECT_URI";
        const providerSettings =
          platform === "Threads" ? "Threads app settings" : "Meta app settings";
        throw new Error(
          `Social login is using ${callbackUrl.host}, but this app is connected to ${expectedCallback.host}. Set ${redirectSetting} to ${expectedCallback.toString()} in Render and allow that callback in the matching ${providerSettings}.`,
        );
      }

      const result = await WebBrowser.openAuthSessionAsync(
        authorizationUrl.toString(),
        mobileOAuthRedirectUrl,
      );
      if (result.type === "success") {
        await handleOAuthUrl(result.url);
      } else if (result.type === "cancel") {
        setNotice("Account connection was cancelled.");
        setNoticeTone("info");
      }
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to start the account connection.",
      );
    } finally {
      setConnectingPlatform(null);
    }
  }, [handleOAuthUrl, profileId]);

  const connectSelectedPages = useCallback(async () => {
    if (!selectionId || selectedPageIds.length === 0) return;
    setSavingPages(true);
    setError("");
    try {
      const response = await apiRequest(
        `/api/oauth/facebook-pages/${encodeURIComponent(selectionId)}/connect`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pageIds: selectedPageIds }),
        },
        profileId,
      );
      if (!response.ok) throw new Error(await responseError(response));
      const payload: unknown = await response.json();
      if (!isRecord(payload) || typeof payload.connected !== "number") {
        throw new Error("SocialSync returned an invalid Facebook connection response.");
      }
      setSelectionId(null);
      setFacebookPages([]);
      setSelectedPageIds([]);
      setNotice(
        `${payload.connected} Facebook Page${payload.connected === 1 ? "" : "s"} connected.`,
      );
      setNoticeTone("success");
      await loadAccounts(true);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to connect the selected Facebook Pages.",
      );
    } finally {
      setSavingPages(false);
    }
  }, [loadAccounts, profileId, selectedPageIds, selectionId]);

  const disconnectAccount = useCallback((account: ConnectedAccount) => {
    const label =
      account.platform === "Instagram" || account.platform === "Threads"
        ? account.username
          ? `@${account.username.replace(/^@/, "")}`
          : account.displayName
        : account.displayName;
    Alert.alert(
      "Disconnect account?",
      `Remove ${label || account.platform} from SocialSync? This does not revoke the app permission on the platform.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Disconnect",
          style: "destructive",
          onPress: () => void (async () => {
            setDisconnectingId(account.id);
            setError("");
            try {
              const response = await apiRequest(
                `/api/social-accounts/${encodeURIComponent(account.id)}`,
                { method: "DELETE" },
                profileId,
              );
              if (!response.ok) {
                throw new Error(await responseError(response));
              }
              setAccounts((current) =>
                current.filter((item) => item.id !== account.id),
              );
              setNotice("Account disconnected from SocialSync.");
              setNoticeTone("success");
            } catch (requestError) {
              setError(
                requestError instanceof Error
                  ? requestError.message
                  : "Unable to disconnect this account.",
              );
            } finally {
              setDisconnectingId(null);
            }
          })(),
        },
      ],
    );
  }, [profileId]);

  const togglePage = (pageId: string) => {
    setSelectedPageIds((current) =>
      current.includes(pageId)
        ? current.filter((id) => id !== pageId)
        : [...current, pageId],
    );
  };

  const connectedCount = accounts.filter(
    (account) => account.status === "connected",
  ).length;
  const activePlatformCount = new Set(
    accounts
      .filter((account) => account.status === "connected")
      .map((account) => account.platform),
  ).size;
  const setupProgress = Math.round(
    (activePlatformCount / accountCards.length) * 100,
  );

  return (
    <ScrollView
      contentContainerStyle={uiStyles.page}
      refreshControl={
        <RefreshControl
          onRefresh={() => void loadAccounts(true)}
          refreshing={refreshing}
          tintColor={colors.purple}
        />
      }
    >
      <LinearGradient
        colors={["#FFFFFF", "#FBFAFF"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.summaryCard}
      >
        <View style={styles.summaryTopline}>
          <Text style={styles.summaryEyebrow}>ACCOUNT OVERVIEW</Text>
          <View style={styles.progressBadge}>
            <Text style={styles.progressText}>{setupProgress}% setup</Text>
          </View>
        </View>
        <View style={styles.summaryMain}>
          <View style={styles.summaryCountBadge}>
            <Text style={styles.summaryCount}>{connectedCount}</Text>
          </View>
          <View style={styles.summaryCopy}>
            <Text style={styles.summaryTitle}>
              Connected {connectedCount === 1 ? "account" : "accounts"}
            </Text>
            <Text style={styles.summaryDetail}>
              {activePlatformCount} of {accountCards.length} platforms active
            </Text>
          </View>
        </View>
      </LinearGradient>
      {error ? <Notice tone="error">{error}</Notice> : null}
      {notice ? <Notice tone={noticeTone}>{notice}</Notice> : null}

      {selectionId ? (
        <Card style={styles.selectionCard}>
          <View style={styles.selectionHeader}>
            <View style={styles.selectionText}>
              <Text style={styles.sectionTitle}>Choose Facebook Pages</Text>
              <Text style={styles.mutedSmall}>
                Select the Pages you want to manage in SocialSync.
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setSelectionId(null);
                setFacebookPages([]);
                setSelectedPageIds([]);
              }}
              style={styles.closeButton}
            >
              <Text style={styles.closeText}>×</Text>
            </Pressable>
          </View>
          {pagesLoading ? (
            <View style={styles.inlineLoading}>
              <ActivityIndicator color={colors.purple} />
              <Text style={styles.mutedSmall}>Loading Pages…</Text>
            </View>
          ) : (
            <>
              {facebookPages.map((page) => {
                const selected = selectedPageIds.includes(page.id);
                return (
                  <Pressable
                    key={page.id}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: selected }}
                    onPress={() => togglePage(page.id)}
                    style={[
                      styles.pageOption,
                      selected && styles.pageOptionSelected,
                    ]}
                  >
                    <View
                      style={[
                        styles.checkbox,
                        selected && styles.checkboxSelected,
                      ]}
                    >
                      {selected ? <Text style={styles.checkmark}>✓</Text> : null}
                    </View>
                    <View style={styles.pageNameWrap}>
                      <Text numberOfLines={1} style={styles.pageName}>
                        {page.displayName}
                      </Text>
                      {page.username ? (
                        <Text numberOfLines={1} style={styles.mutedSmall}>
                          {page.username}
                        </Text>
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
              <PrimaryButton
                busy={savingPages}
                disabled={selectedPageIds.length === 0}
                label={
                  selectedPageIds.length > 0
                    ? `Connect ${selectedPageIds.length} selected`
                    : "Select Pages to connect"
                }
                onPress={() => void connectSelectedPages()}
              />
            </>
          )}
        </Card>
      ) : null}

      <View style={styles.accountsGroup}>
        <View style={styles.refreshToolbar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Refresh connected account status"
            disabled={busy || refreshing}
            onPress={() => void loadAccounts(true)}
            style={styles.refreshButton}
          >
            <Ionicons name="sync-outline" size={16} color={colors.mutedStrong} />
            {width >= 340 ? (
              <Text style={styles.refreshText}>
                {width < 420 ? "Refresh" : "Refresh Status"}
              </Text>
            ) : null}
          </Pressable>
        </View>
        <Card
          style={[
            styles.accountsCard,
            width < 360 && styles.accountsCardCompact,
          ]}
        >
          <View style={styles.headingTitleGroup}>
            <View style={styles.headingDot} />
            <Text style={styles.sectionTitle}>Connected Accounts</Text>
          </View>
        {busy && accounts.length === 0 ? (
          <View style={styles.inlineLoading}>
            <ActivityIndicator color={colors.purple} />
            <Text style={styles.mutedSmall}>Loading accounts…</Text>
          </View>
        ) : null}
        {!busy && accounts.length === 0 ? (
          <View
            style={[
              styles.emptyConnected,
              width < 380 && styles.emptyConnectedCompact,
            ]}
          >
            <View
              style={[
                styles.constellation,
                width < 380 && styles.constellationCompact,
              ]}
            >
              <View style={styles.constellationOrbit} />
              <View style={styles.constellationOrbitSmall} />
              <View style={styles.constellationCore} />
              <View style={[styles.constellationLogo, styles.constellationFacebook]}>
                <PlatformLogo platform="Facebook" size={24} />
              </View>
              <View style={[styles.constellationLogo, styles.constellationInstagram]}>
                <PlatformLogo platform="Instagram" size={24} />
              </View>
              <View style={[styles.constellationLogo, styles.constellationThreads]}>
                <PlatformLogo platform="Threads" size={24} />
              </View>
              <View style={[styles.constellationLogo, styles.constellationLinkedIn]}>
                <PlatformLogo platform="LinkedIn" size={24} />
              </View>
            </View>
            <View style={styles.emptyCopy}>
              <Text style={styles.emptyTitle}>No accounts connected yet</Text>
              <Text style={styles.emptyText}>
                Connect an account here to unlock publishing &amp; unified analytics.
              </Text>
            </View>
          </View>
        ) : null}
        {accountCards.map(({ platform, description }, index) => {
          const canConnect = platform !== "LinkedIn";
          const platformAccounts = accounts.filter(
            (account) => account.platform === platform,
          );
          const compactLayout = width < 350;
          const isConnecting =
            canConnect && connectingPlatform === platform;
          const actionLabel =
            isConnecting
              ? "Connecting…"
              : platformAccounts.length > 0
                ? platform === "Facebook"
                  ? "Add / refresh"
                  : "Reconnect"
                : "Connect";
          const actionControl = canConnect ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${actionLabel} ${platform}`}
              accessibilityState={{
                disabled: connectingPlatform !== null || busy,
              }}
              disabled={connectingPlatform !== null || busy}
              onPress={() => void connectAccount(platform)}
              style={({ pressed }) => [
                styles.connectActionPill,
                compactLayout && styles.connectActionPillCompact,
                pressed && styles.pressedButton,
                (connectingPlatform !== null || busy) && styles.disabled,
              ]}
            >
              {isConnecting ? (
                <>
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text style={styles.connectActionText}>Connecting…</Text>
                </>
              ) : (
                <Text
                  numberOfLines={1}
                  style={[
                    styles.connectActionText,
                    compactLayout && styles.connectActionTextCompact,
                  ]}
                >
                  {actionLabel}
                </Text>
              )}
            </Pressable>
          ) : (
            <View style={styles.soonBadge}>
              <Text style={styles.soonText}>Soon</Text>
            </View>
          );
          return (
            <View
              key={platform}
              style={[
                styles.platformSection,
                index > 0 && styles.platformDivider,
              ]}
            >
              <View style={styles.connectCardHeader}>
                <PlatformLogo platform={platform} size={width < 350 ? 38 : 42} />
                <View style={styles.connectInfo}>
                  <Text style={styles.connectTitle}>{platform}</Text>
                  <Text style={styles.channelDescription}>{description}</Text>
                </View>
                <View
                  style={[
                    styles.channelActions,
                    compactLayout && styles.channelActionsCompact,
                  ]}
                >
                  {actionControl}
                </View>
              </View>
              {platformAccounts.map((account) => {
                const label =
                  account.platform === "Instagram" ||
                  account.platform === "Threads"
                    ? account.username
                      ? `@${account.username.replace(/^@/, "")}`
                      : account.displayName
                    : account.displayName;
                return (
                  <View
                    key={account.id}
                    style={[
                      styles.connectedAccountRow,
                      compactLayout && styles.connectedAccountRowCompact,
                    ]}
                  >
                    <View style={styles.connectedAccountInfo}>
                      <Text numberOfLines={1} style={styles.accountName}>
                        {label || account.platform}
                      </Text>
                      <Text
                        style={[
                          styles.accountStatus,
                          account.status === "connected"
                            ? styles.connected
                            : styles.needsAction,
                        ]}
                      >
                        {account.status === "connected"
                          ? "Connected"
                          : account.status}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.accountActionColumn,
                        compactLayout && styles.accountActionColumnCompact,
                      ]}
                    >
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Disconnect ${label || account.platform}`}
                        accessibilityState={{
                          disabled: disconnectingId === account.id,
                        }}
                        disabled={disconnectingId === account.id}
                        hitSlop={6}
                        onPress={() => disconnectAccount(account)}
                        style={({ pressed }) => [
                          styles.disconnectButton,
                          pressed && styles.pressedButton,
                        ]}
                      >
                        {disconnectingId === account.id ? (
                          <ActivityIndicator size="small" color={colors.red} />
                        ) : (
                          <Ionicons
                            name="trash-outline"
                            size={16}
                            color={colors.red}
                          />
                        )}
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          );
        })}
        <View style={styles.securityNotice}>
          <Ionicons name="lock-closed" size={14} color={colors.mutedStrong} />
          <Text style={styles.securityNote}>
            Secure OAuth Connection · SocialSync never stores your passwords
          </Text>
        </View>
        </Card>
      </View>
    </ScrollView>
  );
}

function createStyles(colors: ThemeColors, mode: ThemeMode) {
  return StyleSheet.create({
  summaryCard: {
    overflow: "hidden",
    gap: 9,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    shadowColor: "#4933A4",
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  summaryTopline: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  summaryEyebrow: {
    color: colors.mutedStrong,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.8,
  },
  summaryMain: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  summaryCountBadge: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13,
    backgroundColor: colors.primarySoft,
  },
  summaryCount: {
    color: colors.primaryDark,
    fontSize: 17,
    fontWeight: "800",
  },
  summaryCopy: { flex: 1, minWidth: 0, gap: 2 },
  summaryTitle: {
    color: colors.ink,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "800",
  },
  summaryDetail: { color: colors.mutedStrong, fontSize: 10, lineHeight: 14 },
  progressBadge: {
    minHeight: 24,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.primarySoft,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 8,
  },
  progressText: { color: colors.primaryDark, fontSize: 9, fontWeight: "700" },
  selectionCard: { gap: 10 },
  selectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 10,
  },
  selectionText: { flex: 1, gap: 4 },
  sectionTitle: { color: colors.ink, fontSize: 16, fontWeight: "800" },
  mutedSmall: { color: colors.muted, fontSize: 11, lineHeight: 16 },
  closeButton: {
    width: 30,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: colors.background,
  },
  closeText: { color: colors.muted, fontSize: 21, lineHeight: 24 },
  inlineLoading: {
    minHeight: 60,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },
  pageOption: {
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    paddingHorizontal: 10,
  },
  pageOptionSelected: {
    borderColor: mode === "dark" ? "#7562B8" : colors.purple,
    backgroundColor: colors.purpleLight,
  },
  checkbox: {
    width: 20,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 6,
    backgroundColor: colors.surface,
  },
  checkboxSelected: { borderColor: colors.purple, backgroundColor: colors.purple },
  checkmark: { color: "#FFFFFF", fontSize: 12, fontWeight: "800" },
  pageNameWrap: { flex: 1, gap: 1 },
  pageName: { color: colors.ink, fontSize: 12, fontWeight: "600" },
  accountsCard: {
    gap: 0,
    padding: 16,
    borderRadius: 22,
    backgroundColor: colors.surface,
    borderColor: colors.line,
  },
  accountsCardCompact: { padding: 12 },
  accountsGroup: { gap: 8 },
  refreshToolbar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
  },
  headingTitleGroup: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8 },
  headingDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: colors.primary,
    shadowColor: colors.primary,
    shadowOpacity: 0.6,
    shadowRadius: 5,
    elevation: 2,
  },
  refreshButton: {
    minHeight: 34,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    backgroundColor: colors.background,
    paddingHorizontal: 9,
  },
  refreshText: { color: colors.ink, fontSize: 10, fontWeight: "600" },
  emptyText: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  emptyConnected: {
    minHeight: 82,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingTop: 1,
  },
  emptyConnectedCompact: { gap: 8 },
  constellation: {
    position: "relative",
    width: 118,
    height: 90,
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  constellationCompact: { width: 94, height: 78 },
  constellationOrbit: {
    position: "absolute",
    width: 94,
    height: 54,
    borderWidth: 1,
    borderColor: "#C9B8FF",
    borderRadius: 50,
    transform: [{ rotate: "-23deg" }],
  },
  constellationOrbitSmall: {
    position: "absolute",
    width: 64,
    height: 34,
    borderWidth: 1,
    borderColor: "#DDD2FF",
    borderRadius: 36,
    transform: [{ rotate: "22deg" }],
  },
  constellationCore: {
    width: 30,
    height: 30,
    borderWidth: 1,
    borderColor: "#B7A1FF",
    borderRadius: 10,
    backgroundColor: "#F5F0FF",
  },
  constellationLogo: {
    position: "absolute",
    padding: 3,
    borderRadius: 8,
    backgroundColor: colors.surface,
    shadowColor: "#41317A",
    shadowOpacity: 0.15,
    shadowRadius: 5,
    elevation: 2,
  },
  constellationFacebook: { top: 0, right: 20 },
  constellationInstagram: { top: 31, right: 1 },
  constellationThreads: { bottom: 0, left: 34 },
  constellationLinkedIn: { top: 33, left: 0 },
  emptyCopy: { flex: 1, minWidth: 0, gap: 4 },
  emptyTitle: { color: colors.ink, fontSize: 15, fontWeight: "700" },
  accountName: { color: colors.ink, fontSize: 13, fontWeight: "700" },
  accountStatus: { fontSize: 10, fontWeight: "600", textTransform: "capitalize" },
  connected: { color: colors.green },
  needsAction: { color: colors.amber },
  disconnectButton: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
    backgroundColor: colors.dangerSoft,
  },
  platformSection: {
    gap: 5,
    paddingVertical: 13,
  },
  platformDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  connectCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  connectInfo: { flex: 1, minWidth: 0, gap: 3 },
  connectTitle: { color: colors.ink, fontSize: 15, fontWeight: "800" },
  channelDescription: { color: colors.mutedStrong, fontSize: 12, lineHeight: 17 },
  channelActions: {
    width: 100,
    flexDirection: "row",
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  channelActionsCompact: { width: 86 },
  connectActionPill: {
    width: "100%",
    minHeight: 34,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    borderWidth: 1,
    borderColor: colors.primarySoft,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 9,
  },
  connectActionPillCompact: {
    minHeight: 32,
    paddingHorizontal: 7,
  },
  connectActionText: {
    flexShrink: 1,
    textAlign: "center",
    color: colors.primaryDark,
    fontSize: 10,
    fontWeight: "700",
  },
  connectActionTextCompact: { fontSize: 9 },
  pressedButton: { opacity: 0.76 },
  connectedAccountRow: {
    minHeight: 36,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingLeft: 52,
    paddingVertical: 4,
  },
  connectedAccountRowCompact: { paddingLeft: 48 },
  connectedAccountInfo: { flex: 1, minWidth: 0, gap: 3 },
  accountActionColumn: {
    width: 100,
    alignItems: "center",
    justifyContent: "center",
  },
  accountActionColumnCompact: { width: 86 },
  soonBadge: {
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.82)",
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  soonText: { color: "#6E51B6", fontSize: 10, fontWeight: "700" },
  securityNotice: {
    alignSelf: "center",
    maxWidth: "100%",
    minHeight: 34,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 20,
    backgroundColor: colors.surface,
    paddingHorizontal: 11,
    paddingVertical: 7,
    shadowColor: "#34256C",
    shadowOpacity: 0.07,
    shadowRadius: 7,
    elevation: 1,
  },
  securityNote: {
    flexShrink: 1,
    color: colors.mutedStrong,
    fontSize: 9,
    lineHeight: 14,
    textAlign: "center",
  },
  pressed: { opacity: 0.86 },
  disabled: { opacity: 0.55 },
  });
}
