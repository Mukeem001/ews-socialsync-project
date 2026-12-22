import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Constants from "expo-constants";
import { router, useLocalSearchParams } from "expo-router";
import {
  apiRequest,
  responseError,
  storeAuthenticated,
} from "./api";
import { useWorkspace } from "./WorkspaceContext";
import type { ClientProfile } from "./types";
import {
  Card,
  Notice,
  PrimaryButton,
  ScreenTitle,
} from "./ui";
import { useTheme } from "./ThemeContext";
import type { ThemeColors, ThemeMode } from "./theme";

interface UserDetails {
  id: string;
  name: string;
  email: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseUser(payload: unknown): UserDetails | null {
  if (
    !isRecord(payload) ||
    !isRecord(payload.user) ||
    typeof payload.user.id !== "string" ||
    typeof payload.user.name !== "string" ||
    typeof payload.user.email !== "string"
  ) {
    return null;
  }
  return {
    id: payload.user.id,
    name: payload.user.name,
    email: payload.user.email,
  };
}

function parseCreatedProfile(payload: unknown): ClientProfile | null {
  if (
    !isRecord(payload) ||
    !isRecord(payload.profile) ||
    typeof payload.profile.id !== "string" ||
    typeof payload.profile.name !== "string" ||
    typeof payload.profile.accountCount !== "number"
  ) {
    return null;
  }
  return {
    id: payload.profile.id,
    name: payload.profile.name,
    accountCount: payload.profile.accountCount,
  };
}

function initials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0] ?? "")
      .join("")
      .toUpperCase() || "S"
  );
}

export default function ProfileScreen() {
  const { colors, mode } = useTheme();
  const styles = useMemo(() => createStyles(colors, mode), [colors, mode]);
  const routeParams = useLocalSearchParams<{
    createWorkspace?: string | string[];
  }>();
  const createWorkspaceParam = Array.isArray(routeParams.createWorkspace)
    ? routeParams.createWorkspace[0]
    : routeParams.createWorkspace;
  const {
    profileId,
    profiles,
    personalAccountCount,
    selectProfile,
    addProfile,
  } = useWorkspace();
  const [user, setUser] = useState<UserDetails | null>(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [busy, setBusy] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [profileModalVisible, setProfileModalVisible] = useState(false);
  const [workspaceName, setWorkspaceName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const workspaceModalVisible =
    profileModalVisible || createWorkspaceParam === "true";
  const activeProfile = profiles.find((profile) => profile.id === profileId);
  const activeWorkspace = activeProfile?.name ?? "Personal account";
  const accountCount =
    activeProfile?.accountCount ?? personalAccountCount;
  const version = Constants.expoConfig?.version ?? "1.0.0";

  const loadUser = useCallback(async () => {
    setLoadingUser(true);
    setError("");
    try {
      const response = await apiRequest("/api/auth/me", {
        cache: "no-store",
      });
      if (!response.ok) throw new Error(await responseError(response));
      const parsed = parseUser(await response.json());
      if (!parsed) throw new Error("SocialSync returned an invalid profile.");
      setUser(parsed);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load your profile.",
      );
    } finally {
      setLoadingUser(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => void loadUser());
  }, [loadUser]);

  function closeWorkspaceModal() {
    setProfileModalVisible(false);
    setError("");
    if (createWorkspaceParam === "true") {
      router.setParams({ createWorkspace: undefined });
    }
  }

  const workspaceRows = useMemo(
    () => [
      ...profiles.map((profile) => ({
        id: profile.id,
        name: profile.name,
        accountCount: profile.accountCount,
        personal: false,
      })),
      {
        id: "personal",
        name: "Personal account",
        accountCount: personalAccountCount,
        personal: true,
      },
    ],
    [personalAccountCount, profiles],
  );

  async function logout() {
    setBusy(true);
    setError("");
    try {
      const response = await apiRequest("/api/auth/logout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!response.ok) throw new Error(await responseError(response));
      await storeAuthenticated(false);
      router.replace("/login");
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to log out.",
      );
    } finally {
      setBusy(false);
    }
  }

  function confirmLogout() {
    Alert.alert(
      "Log out of SocialSync?",
      "You will need to sign in again to manage your content.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Log out",
          style: "destructive",
          onPress: () => void logout(),
        },
      ],
    );
  }

  async function createWorkspace() {
    const name = workspaceName.trim();
    const email = contactEmail.trim();
    if (!name || name.length > 80) {
      setError("Enter a workspace name up to 80 characters.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Enter a valid contact email address.");
      return;
    }

    setCreating(true);
    setError("");
    try {
      const response = await apiRequest("/api/client-profiles", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, contactEmail: email }),
      });
      if (!response.ok) throw new Error(await responseError(response));
      const profile = parseCreatedProfile(await response.json());
      if (!profile) {
        throw new Error("SocialSync returned an invalid new workspace.");
      }
      addProfile(profile);
      await selectProfile(profile.id);
      setWorkspaceName("");
      setContactEmail("");
      closeWorkspaceModal();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to create the workspace.",
      );
    } finally {
      setCreating(false);
    }
  }

  async function changeWorkspace(id: string | null) {
    setError("");
    try {
      await selectProfile(id);
      closeWorkspaceModal();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to switch workspace.",
      );
    }
  }

  return (
    <>
      <ScrollView
        contentContainerStyle={styles.page}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heading}>
          <ScreenTitle
            eyebrow="ACCOUNT"
            title="Profile"
            detail="Your account and workspace settings."
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Refresh profile"
            disabled={loadingUser}
            onPress={() => void loadUser()}
            style={styles.refreshButton}
          >
            {loadingUser ? (
              <ActivityIndicator size="small" color={colors.purple} />
            ) : (
              <Text style={styles.refreshGlyph}>↻</Text>
            )}
          </Pressable>
        </View>

        {error ? <Notice tone="error">{error}</Notice> : null}

        <LinearGradient
          colors={["#332567", "#241844"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <View style={styles.heroDecoration} />
          <View style={styles.heroTop}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {user ? initials(user.name) : "S"}
              </Text>
            </View>
            <View style={styles.avatarBadge}>
              <Text style={styles.avatarBadgeText}>✦</Text>
            </View>
          </View>
          {loadingUser ? (
            <View style={styles.userLoading}>
              <ActivityIndicator color="#FFFFFF" />
              <Text style={styles.heroSecondary}>Loading account…</Text>
            </View>
          ) : (
            <>
              <Text numberOfLines={1} style={styles.heroName}>
                {user?.name ?? "SocialSync user"}
              </Text>
              <Text numberOfLines={1} style={styles.heroEmail}>
                {user?.email ?? "Account details unavailable"}
              </Text>
            </>
          )}
          <View style={styles.heroDivider} />
          <View style={styles.heroFooter}>
            <View>
              <Text style={styles.heroCaption}>SIGNED IN</Text>
              <Text style={styles.heroSecondary}>SocialSync account</Text>
            </View>
            <View style={styles.secureBadge}>
              <Text style={styles.secureGlyph}>●</Text>
              <Text style={styles.secureText}>Secure</Text>
            </View>
          </View>
        </LinearGradient>

        <View style={styles.statsRow}>
          <View style={styles.statTile}>
            <Text style={styles.statValue}>{accountCount}</Text>
            <Text style={styles.statLabel}>Connected channels</Text>
          </View>
          <View style={styles.statTile}>
            <Text style={styles.statValue}>{workspaceRows.length}</Text>
            <Text style={styles.statLabel}>Workspaces</Text>
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Active workspace</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => setProfileModalVisible(true)}
            style={styles.sectionAction}
          >
            <Text style={styles.sectionActionText}>Switch</Text>
          </Pressable>
        </View>
        <Card style={styles.workspaceCard}>
          <View style={styles.workspaceAvatar}>
            <Text style={styles.workspaceAvatarText}>
              {initials(activeWorkspace)}
            </Text>
          </View>
          <View style={styles.workspaceInfo}>
            <Text numberOfLines={1} style={styles.workspaceName}>
              {activeWorkspace}
            </Text>
            <Text style={styles.workspaceMeta}>
              {accountCount} connected channel{accountCount === 1 ? "" : "s"}
            </Text>
          </View>
          <View style={styles.activePill}>
            <Text style={styles.activePillText}>ACTIVE</Text>
          </View>
        </Card>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Manage</Text>
        </View>
        <View style={styles.actionGroup}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/(tabs)/accounts")}
            style={({ pressed }) => [
              styles.actionRow,
              pressed && styles.actionPressed,
            ]}
          >
            <View style={[styles.actionIcon, styles.channelsIcon]}>
              <Text style={styles.actionIconText}>◎</Text>
            </View>
            <View style={styles.actionCopy}>
              <Text style={styles.actionTitle}>Social accounts</Text>
              <Text style={styles.actionDetail}>
                Connect or manage your channels
              </Text>
            </View>
            <Text style={styles.actionChevron}>›</Text>
          </Pressable>
          <View style={styles.actionDivider} />
          <Pressable
            accessibilityRole="button"
            onPress={() => setProfileModalVisible(true)}
            style={({ pressed }) => [
              styles.actionRow,
              pressed && styles.actionPressed,
            ]}
          >
            <View style={[styles.actionIcon, styles.workspaceIcon]}>
              <Text style={styles.actionIconText}>▦</Text>
            </View>
            <View style={styles.actionCopy}>
              <Text style={styles.actionTitle}>Workspaces</Text>
              <Text style={styles.actionDetail}>
                Switch or create a client workspace
              </Text>
            </View>
            <Text style={styles.actionChevron}>›</Text>
          </Pressable>
        </View>

        <View style={styles.appInfo}>
          <View style={styles.appMark}>
            <Text style={styles.appMarkText}>S</Text>
          </View>
          <View style={styles.appCopy}>
            <Text style={styles.appName}>SocialSync</Text>
            <Text style={styles.appVersion}>Version {version}</Text>
          </View>
          <Text style={styles.appStatus}>MOBILE APP</Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: busy }}
          disabled={busy}
          onPress={confirmLogout}
          style={({ pressed }) => [
            styles.logoutButton,
            pressed && !busy && styles.logoutPressed,
          ]}
        >
          {busy ? (
            <ActivityIndicator size="small" color={colors.red} />
          ) : (
            <>
              <Text style={styles.logoutGlyph}>↪</Text>
              <Text style={styles.logoutText}>Log out</Text>
            </>
          )}
        </Pressable>
        <Text style={styles.footerNote}>
          Your social account passwords are never stored by SocialSync.
        </Text>
      </ScrollView>

      <Modal
        animationType="slide"
        onRequestClose={closeWorkspaceModal}
        transparent
        visible={workspaceModalVisible}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close workspace settings"
            onPress={closeWorkspaceModal}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeading}>
              <View style={styles.sheetTitleGroup}>
                <Text style={styles.sheetTitle}>Your workspaces</Text>
                <Text style={styles.sheetSubtitle}>
                  Keep every brand and client separate.
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={closeWorkspaceModal}
                style={styles.sheetClose}
              >
                <Text style={styles.sheetCloseText}>×</Text>
              </Pressable>
            </View>
            {error ? <Notice tone="error">{error}</Notice> : null}
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              style={styles.workspaceList}
            >
              {workspaceRows.map((workspace) => {
                const selected = workspace.personal
                  ? profileId === null
                  : profileId === workspace.id;
                return (
                  <Pressable
                    key={workspace.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() =>
                      void changeWorkspace(
                        workspace.personal ? null : workspace.id,
                      )
                    }
                    style={[
                      styles.workspaceOption,
                      selected && styles.workspaceOptionSelected,
                    ]}
                  >
                    <View style={styles.workspaceAvatar}>
                      <Text style={styles.workspaceAvatarText}>
                        {initials(workspace.name)}
                      </Text>
                    </View>
                    <View style={styles.workspaceInfo}>
                      <Text numberOfLines={1} style={styles.workspaceName}>
                        {workspace.name}
                      </Text>
                      <Text style={styles.workspaceMeta}>
                        {workspace.accountCount} connected channel
                        {workspace.accountCount === 1 ? "" : "s"}
                      </Text>
                    </View>
                    {selected ? (
                      <Text style={styles.selectedCheck}>✓</Text>
                    ) : null}
                  </Pressable>
                );
              })}

              <View style={styles.createWorkspace}>
                <Text style={styles.createTitle}>Create a workspace</Text>
                <TextInput
                  accessibilityLabel="Workspace name"
                  autoCapitalize="words"
                  maxLength={80}
                  onChangeText={setWorkspaceName}
                  placeholder="Workspace name"
                  placeholderTextColor={colors.muted}
                  style={styles.input}
                  value={workspaceName}
                />
                <TextInput
                  accessibilityLabel="Workspace contact email"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  onChangeText={setContactEmail}
                  placeholder="Contact email"
                  placeholderTextColor={colors.muted}
                  style={styles.input}
                  value={contactEmail}
                />
                <Text style={styles.formNote}>
                  Contact email is workspace information only; it does not send an invitation.
                </Text>
                <PrimaryButton
                  busy={creating}
                  label="Create workspace"
                  onPress={() => void createWorkspace()}
                />
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

function createStyles(colors: ThemeColors, mode: ThemeMode) {
  return StyleSheet.create({
  page: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 36,
    gap: 16,
  },
  heading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  refreshButton: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 15,
    backgroundColor: colors.surface,
  },
  refreshGlyph: { color: colors.purple, fontSize: 22, lineHeight: 25 },
  hero: {
    overflow: "hidden",
    borderRadius: 25,
    padding: 20,
    shadowColor: "#30245E",
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 9 },
    elevation: 4,
  },
  heroDecoration: {
    position: "absolute",
    top: -65,
    right: -40,
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: "rgba(130, 105, 255, 0.18)",
  },
  heroTop: { position: "relative", alignSelf: "center", marginBottom: 13 },
  avatar: {
    width: 66,
    height: 66,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.28)",
    borderRadius: 23,
    backgroundColor: "#8066FF",
  },
  avatarText: { color: "#FFFFFF", fontSize: 21, fontWeight: "800" },
  avatarBadge: {
    position: "absolute",
    right: -4,
    bottom: -3,
    width: 19,
    height: 19,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#30245E",
    borderRadius: 10,
    backgroundColor: colors.purple,
  },
  avatarBadgeText: { color: "#FFFFFF", fontSize: 10, fontWeight: "800" },
  heroName: { color: "#FFFFFF", fontSize: 21, fontWeight: "800", letterSpacing: -0.3, textAlign: "center" },
  heroEmail: { color: "#D4CFFF", fontSize: 13, marginTop: 4, textAlign: "center" },
  userLoading: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9 },
  heroDivider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.14)",
    marginTop: 15,
    marginBottom: 12,
  },
  heroFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  heroCaption: {
    color: "#B7AEDF",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  heroSecondary: { color: "#FFFFFF", fontSize: 11, marginTop: 3 },
  secureBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.17)",
    borderRadius: 99,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  secureGlyph: { color: "#61D6A9", fontSize: 8 },
  secureText: { color: "#FFFFFF", fontSize: 10, fontWeight: "600" },
  statsRow: {
    flexDirection: "row",
    gap: 6,
    borderRadius: 20,
    backgroundColor: colors.primaryDark,
    padding: 7,
  },
  statTile: {
    flex: 1,
    minHeight: 68,
    justifyContent: "center",
    gap: 3,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.20)",
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.08)",
    paddingHorizontal: 12,
  },
  statValue: { color: "#FFFFFF", fontSize: 21, fontWeight: "800" },
  statLabel: { color: "#DDD6FF", fontSize: 11 },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 2,
  },
  sectionTitle: { color: colors.ink, fontSize: 15, fontWeight: "800" },
  sectionAction: { paddingHorizontal: 6, paddingVertical: 4 },
  sectionActionText: { color: colors.purple, fontSize: 11, fontWeight: "700" },
  workspaceCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: 18,
  },
  workspaceAvatar: {
    width: 39,
    height: 39,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13,
    backgroundColor: colors.purpleLight,
  },
  workspaceAvatarText: { color: colors.purple, fontSize: 12, fontWeight: "800" },
  workspaceInfo: { flex: 1, gap: 3 },
  workspaceName: { color: colors.ink, fontSize: 12, fontWeight: "700" },
  workspaceMeta: { color: colors.muted, fontSize: 10 },
  activePill: {
    borderRadius: 99,
    backgroundColor: colors.greenLight,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  activePillText: { color: colors.green, fontSize: 8, fontWeight: "800" },
  actionGroup: {
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 15,
    backgroundColor: colors.surface,
  },
  actionRow: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
  },
  actionPressed: { backgroundColor: mode === "dark" ? "#282538" : "#F8F7FC" },
  actionIcon: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
  },
  channelsIcon: { backgroundColor: colors.primarySoft },
  workspaceIcon: { backgroundColor: colors.infoSoft },
  actionIconText: { color: colors.purple, fontSize: 17, fontWeight: "700" },
  actionCopy: { flex: 1, gap: 3 },
  actionTitle: { color: colors.ink, fontSize: 13, fontWeight: "800" },
  actionDetail: { color: colors.mutedStrong, fontSize: 11 },
  actionChevron: { color: colors.muted, fontSize: 23, lineHeight: 25 },
  actionDivider: { height: 1, backgroundColor: colors.line, marginLeft: 57 },
  appInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    paddingHorizontal: 3,
    paddingTop: 3,
  },
  appMark: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
    backgroundColor: colors.purple,
  },
  appMarkText: { color: "#FFFFFF", fontSize: 15, fontWeight: "800" },
  appCopy: { flex: 1, gap: 2 },
  appName: { color: colors.ink, fontSize: 11, fontWeight: "700" },
  appVersion: { color: colors.muted, fontSize: 10 },
  appStatus: { color: colors.green, fontSize: 8, fontWeight: "800" },
  logoutButton: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    borderWidth: 1,
    borderColor: mode === "dark" ? "#5A313C" : "#F1DADD",
    borderRadius: 13,
    backgroundColor: colors.dangerSoft,
  },
  logoutPressed: { backgroundColor: colors.redLight },
  logoutGlyph: { color: colors.red, fontSize: 16 },
  logoutText: { color: colors.red, fontSize: 12, fontWeight: "700" },
  footerNote: { color: colors.muted, fontSize: 10, textAlign: "center" },
  modalBackdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(25, 23, 42, 0.45)",
  },
  sheet: {
    maxHeight: "88%",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: colors.background,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 26,
  },
  sheetHandle: {
    alignSelf: "center",
    width: 38,
    height: 4,
    borderRadius: 99,
    backgroundColor: colors.line,
    marginBottom: 15,
  },
  sheetHeading: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 14,
  },
  sheetTitleGroup: { flex: 1, gap: 3 },
  sheetTitle: { color: colors.ink, fontSize: 18, fontWeight: "800" },
  sheetSubtitle: { color: colors.muted, fontSize: 11, lineHeight: 16 },
  sheetClose: {
    width: 30,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: colors.background,
  },
  sheetCloseText: { color: colors.muted, fontSize: 20, lineHeight: 23 },
  workspaceList: { flexGrow: 0 },
  workspaceOption: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 13,
    backgroundColor: colors.surface,
    paddingHorizontal: 10,
    marginBottom: 8,
  },
  workspaceOptionSelected: {
    borderColor: mode === "dark" ? "#7562B8" : "#C9BFFF",
    backgroundColor: colors.purpleLight,
  },
  selectedCheck: { color: colors.purple, fontSize: 16, fontWeight: "800" },
  createWorkspace: {
    gap: 9,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 15,
    marginTop: 5,
  },
  createTitle: { color: colors.ink, fontSize: 13, fontWeight: "700" },
  input: {
    minHeight: 43,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 11,
    backgroundColor: colors.surface,
    color: colors.ink,
    paddingHorizontal: 12,
    fontSize: 13,
  },
  formNote: { color: colors.muted, fontSize: 10, lineHeight: 15 },
  });
}
