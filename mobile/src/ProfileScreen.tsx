import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { File, Paths } from "expo-file-system";
import { LinearGradient } from "expo-linear-gradient";
import Constants from "expo-constants";
import {
  ImageManipulator,
  SaveFormat,
} from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import * as SecureStore from "expo-secure-store";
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
} from "./ui";
import { useTheme } from "./ThemeContext";
import { useLayout } from "./layout";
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

function avatarStorageKey(userId: string) {
  return `socialsync-mobile-avatar-${userId}`;
}

export default function ProfileScreen() {
  const { colors, mode } = useTheme();
  const styles = useMemo(() => createStyles(colors, mode), [colors, mode]);
  const { gutter, width } = useLayout();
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
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [avatarBusy, setAvatarBusy] = useState(false);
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
      const savedAvatar = await SecureStore.getItemAsync(
        avatarStorageKey(parsed.id),
      );
      if (savedAvatar && new File(savedAvatar).exists) {
        setAvatarUri(savedAvatar);
      } else {
        setAvatarUri(null);
        if (savedAvatar) {
          await SecureStore.deleteItemAsync(avatarStorageKey(parsed.id));
        }
      }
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

  async function pickProfilePhoto() {
    if (!user || avatarBusy) return;
    setError("");
    setAvatarBusy(true);
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        throw new Error(
          "Allow photo library access in Settings to choose a profile photo.",
        );
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.9,
      });
      if (result.canceled || !result.assets[0]) return;

      const image = await ImageManipulator.manipulate(
        result.assets[0].uri,
        { maxWidth: 1024, maxHeight: 1024 },
      )
        .resize({ width: 320, height: 320 })
        .renderAsync();
      const resized = await image.saveAsync({
        format: SaveFormat.JPEG,
        compress: 0.85,
      });
      const safeUserId = user.id.replace(/[^a-zA-Z0-9_-]/g, "_");
      const destination = new File(
        Paths.document,
        `socialsync-profile-${safeUserId}-${Date.now()}.jpg`,
      );
      await new File(resized.uri).copy(destination);
      await SecureStore.setItemAsync(avatarStorageKey(user.id), destination.uri);
      setAvatarUri(destination.uri);

      if (avatarUri) {
        const previousAvatar = new File(avatarUri);
        if (
          previousAvatar.exists &&
          previousAvatar.uri.startsWith(Paths.document.uri)
        ) {
          try {
            await previousAvatar.delete();
          } catch {
            setError(
              "Your new photo is saved, but the previous photo could not be removed.",
            );
          }
        }
      }
    } catch (pickerError) {
      setError(
        pickerError instanceof Error
          ? pickerError.message
          : "Unable to update your profile photo.",
      );
    } finally {
      setAvatarBusy(false);
    }
  }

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
        contentContainerStyle={[
          styles.page,
          {
            width: "100%",
            maxWidth: 960,
            alignSelf: "center",
            paddingHorizontal: gutter,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heading}>
          <View style={styles.headingCopy}>
            <View style={styles.eyebrowRow}>
              <Ionicons name="sparkles" size={14} color={colors.primary} />
              <Text style={styles.eyebrow}>ACCOUNT SETTINGS</Text>
            </View>
            <Text style={[styles.pageTitle, width < 360 && styles.pageTitleCompact]}>
              Profile
            </Text>
            <Text style={styles.pageSubtitle}>
              Your account and workspace settings.
            </Text>
          </View>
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
          colors={["#5940E8", "#7042E8", "#8244E6"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <View style={styles.heroDecoration} />
          <View style={styles.heroMain}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                avatarUri ? "Change profile photo" : "Choose profile photo"
              }
              accessibilityState={{
                disabled: !user || loadingUser || avatarBusy,
              }}
              disabled={!user || loadingUser || avatarBusy}
              onPress={() => void pickProfilePhoto()}
              style={styles.avatarButton}
            >
              {avatarUri ? (
                <Image
                  accessibilityLabel={`${user?.name ?? "Profile"} profile photo`}
                  alt={`${user?.name ?? "Profile"} profile photo`}
                  source={{ uri: avatarUri }}
                  style={styles.avatarImage}
                />
              ) : (
                <Text style={styles.avatarText}>
                  {user ? initials(user.name) : "S"}
                </Text>
              )}
              {avatarBusy ? (
                <View style={styles.avatarBusyOverlay}>
                  <ActivityIndicator size="small" color="#FFFFFF" />
                </View>
              ) : (
                <View style={styles.avatarBadge}>
                  <Ionicons name="camera" size={11} color="#FFFFFF" />
                </View>
              )}
            </Pressable>
            <View style={styles.heroIdentity}>
              {loadingUser ? (
                <View style={styles.userLoading}>
                  <ActivityIndicator color="#FFFFFF" size="small" />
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
              <View style={styles.heroStatusLine}>
                <Text style={styles.heroCaption}>SIGNED IN</Text>
                <View style={styles.secureBadge}>
                  <Ionicons name="lock-closed" size={10} color="#9EF1CD" />
                  <Text style={styles.secureText}>Secure</Text>
                </View>
              </View>
            </View>
          </View>
        </LinearGradient>

        <View style={styles.statsRow}>
          <View style={styles.statTile}>
            <View style={styles.statIcon}>
              <Ionicons name="share-social-outline" size={19} color={colors.primary} />
            </View>
            <View style={styles.statCopy}>
              <Text style={styles.statValue}>{accountCount}</Text>
              <Text style={styles.statLabel}>Connected accounts</Text>
            </View>
          </View>
          <View style={styles.statTile}>
            <View style={[styles.statIcon, styles.workspaceStatIcon]}>
              <Ionicons name="grid-outline" size={19} color={colors.primary} />
            </View>
            <View style={styles.statCopy}>
              <Text style={styles.statValue}>{workspaceRows.length}</Text>
              <Text style={styles.statLabel}>Workspaces</Text>
            </View>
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
            <Ionicons name="arrow-forward" size={15} color={colors.primary} />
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
              {accountCount} connected account{accountCount === 1 ? "" : "s"}
            </Text>
          </View>
          <View style={styles.activePill}>
            <View style={styles.activeDot} />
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
              <Ionicons name="share-social-outline" size={20} color={colors.primary} />
            </View>
            <View style={styles.actionCopy}>
              <Text style={styles.actionTitle}>Social accounts</Text>
              <Text style={styles.actionDetail}>
                Connect or manage your accounts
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
              <Ionicons name="grid-outline" size={20} color={colors.primary} />
            </View>
            <View style={styles.actionCopy}>
              <Text style={styles.actionTitle}>Workspaces</Text>
              <Text style={styles.actionDetail}>
                Switch or create a client workspace
              </Text>
            </View>
            <Text style={styles.actionChevron}>›</Text>
          </Pressable>
          <View style={styles.actionDivider} />
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: busy }}
            disabled={busy}
            onPress={confirmLogout}
            style={({ pressed }) => [
              styles.actionRow,
              pressed && !busy && styles.actionPressed,
            ]}
          >
            <View style={[styles.actionIcon, styles.logoutActionIcon]}>
              {busy ? (
                <ActivityIndicator size="small" color={colors.red} />
              ) : (
                <Ionicons name="log-out-outline" size={20} color={colors.red} />
              )}
            </View>
            <View style={styles.actionCopy}>
              <Text style={styles.logoutText}>Log out</Text>
              <Text style={styles.actionDetail}>Sign out of your account</Text>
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

        <Text style={styles.footerNote}>
          Your social account passwords are never stored by SocialSync.
        </Text>
      </ScrollView>

      <Modal
        animationType="fade"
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
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            style={styles.modalContent}
          >
            <View style={styles.sheet}>
              <View style={styles.sheetHeading}>
                <View style={styles.sheetTitleGroup}>
                  <Text style={styles.sheetEyebrow}>WORKSPACES</Text>
                  <Text style={styles.sheetTitle}>Switch workspace</Text>
                  <Text style={styles.sheetSubtitle}>
                    Choose where you want to work.
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close workspace settings"
                  onPress={closeWorkspaceModal}
                  style={styles.sheetClose}
                >
                  <Ionicons name="close" size={18} color={colors.mutedStrong} />
                </Pressable>
              </View>
              {error ? <Notice tone="error">{error}</Notice> : null}
              <ScrollView
                contentContainerStyle={styles.workspaceListContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                style={styles.workspaceList}
              >
                <Text style={styles.workspaceListLabel}>YOUR WORKSPACES</Text>
                <View style={styles.workspaceListGroup}>
                  {workspaceRows.map((workspace, index) => {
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
                          index < workspaceRows.length - 1 &&
                            styles.workspaceOptionDivider,
                          selected && styles.workspaceOptionSelected,
                        ]}
                      >
                        <View
                          style={[
                            styles.workspaceOptionAvatar,
                            selected && styles.workspaceOptionAvatarSelected,
                          ]}
                        >
                          <Text
                            style={[
                              styles.workspaceOptionAvatarText,
                              selected &&
                                styles.workspaceOptionAvatarTextSelected,
                            ]}
                          >
                            {initials(workspace.name)}
                          </Text>
                        </View>
                        <View style={styles.workspaceInfo}>
                          <Text numberOfLines={1} style={styles.workspaceName}>
                            {workspace.name}
                          </Text>
                          <Text style={styles.workspaceMeta}>
                            {workspace.accountCount} connected account
                            {workspace.accountCount === 1 ? "" : "s"}
                          </Text>
                        </View>
                        {selected ? (
                          <Ionicons
                            name="checkmark-circle"
                            size={20}
                            color={colors.primary}
                          />
                        ) : null}
                      </Pressable>
                    );
                  })}
                </View>

                <View style={styles.createWorkspace}>
                  <View style={styles.createHeading}>
                    <View style={styles.createWorkspaceIcon}>
                      <Ionicons
                        name="add"
                        size={17}
                        color={colors.primary}
                      />
                    </View>
                    <View style={styles.createHeadingCopy}>
                      <Text style={styles.createTitle}>
                        Create a workspace
                      </Text>
                      <Text style={styles.createSubtitle}>
                        Keep each brand or client separate.
                      </Text>
                    </View>
                  </View>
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
                    Contact email is workspace information only; it does not
                    send an invitation.
                  </Text>
                  <PrimaryButton
                    busy={creating}
                    label="Create workspace"
                    onPress={() => void createWorkspace()}
                  />
                </View>
              </ScrollView>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </>
  );
}

function createStyles(colors: ThemeColors, mode: ThemeMode) {
  return StyleSheet.create({
  page: {
    flexGrow: 1,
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
  headingCopy: { flex: 1, gap: 4 },
  eyebrowRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  eyebrow: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.9,
  },
  pageTitle: { color: colors.ink, fontSize: 32, fontWeight: "800", letterSpacing: -0.8 },
  pageTitleCompact: { fontSize: 29 },
  pageSubtitle: { color: colors.mutedStrong, fontSize: 13, lineHeight: 19 },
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
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.5)",
    borderRadius: 20,
    padding: 14,
    shadowColor: "#5039B3",
    shadowOpacity: 0.2,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 7 },
    elevation: 4,
  },
  heroDecoration: {
    position: "absolute",
    top: -55,
    right: -36,
    width: 145,
    height: 145,
    borderRadius: 73,
    backgroundColor: "rgba(130, 105, 255, 0.18)",
  },
  heroMain: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
  },
  avatarButton: {
    position: "relative",
    width: 58,
    height: 58,
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.28)",
    borderRadius: 19,
    backgroundColor: "rgba(47,32,140,0.38)",
  },
  avatarImage: {
    width: "100%",
    height: "100%",
    borderRadius: 17,
  },
  avatarText: { color: "#FFFFFF", fontSize: 18, fontWeight: "800" },
  avatarBadge: {
    position: "absolute",
    right: -7,
    bottom: -6,
    width: 23,
    height: 23,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#6249D8",
    borderRadius: 12,
    backgroundColor: colors.purple,
  },
  avatarBusyOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 17,
    backgroundColor: "rgba(36,24,90,0.58)",
  },
  heroIdentity: { flex: 1, minWidth: 0, gap: 3 },
  heroName: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
  heroEmail: { color: "#E5DEFF", fontSize: 11 },
  userLoading: { flexDirection: "row", alignItems: "center", gap: 8 },
  heroStatusLine: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
    marginTop: 3,
  },
  heroCaption: {
    color: "#D4CCFF",
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  heroSecondary: { color: "#FFFFFF", fontSize: 11 },
  secureBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 99,
    backgroundColor: "rgba(255,255,255,0.13)",
    paddingHorizontal: 7,
    paddingVertical: 4,
  },
  secureText: { color: "#FFFFFF", fontSize: 9, fontWeight: "600" },
  statsRow: {
    flexDirection: "row",
    gap: 9,
  },
  statTile: {
    flex: 1,
    minWidth: 0,
    minHeight: 76,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 17,
    backgroundColor: colors.surface,
    paddingHorizontal: 10,
    shadowColor: "#34256C",
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  statIcon: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13,
    backgroundColor: colors.primarySoft,
  },
  workspaceStatIcon: { backgroundColor: colors.infoSoft },
  statCopy: { flex: 1, minWidth: 0, gap: 1 },
  statValue: { color: colors.ink, fontSize: 20, fontWeight: "800" },
  statLabel: { color: colors.mutedStrong, fontSize: 10, lineHeight: 14 },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 2,
  },
  sectionTitle: { color: colors.ink, fontSize: 15, fontWeight: "800" },
  sectionAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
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
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 99,
    backgroundColor: colors.greenLight,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  activeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.green },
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
  logoutActionIcon: { backgroundColor: colors.dangerSoft },
  actionCopy: { flex: 1, gap: 3 },
  actionTitle: { color: colors.ink, fontSize: 14, fontWeight: "800" },
  actionDetail: { color: colors.mutedStrong, fontSize: 11 },
  actionChevron: { color: colors.muted, fontSize: 23, lineHeight: 25 },
  actionDivider: { height: 1, backgroundColor: colors.line, marginLeft: 57 },
  appInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 15,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 10,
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
  logoutText: { color: colors.red, fontSize: 14, fontWeight: "800" },
  footerNote: { color: colors.muted, fontSize: 10, textAlign: "center" },
  modalBackdrop: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(25, 23, 42, 0.56)",
  },
  modalContent: {
    flex: 1,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  sheet: {
    width: "100%",
    maxWidth: 480,
    maxHeight: "86%",
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 24,
    backgroundColor: colors.surface,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 18,
    shadowColor: "#171127",
    shadowOpacity: 0.18,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 12,
  },
  sheetHeading: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 14,
    marginBottom: 15,
  },
  sheetTitleGroup: { flex: 1, gap: 3 },
  sheetEyebrow: {
    color: colors.primary,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1,
  },
  sheetTitle: { color: colors.ink, fontSize: 19, fontWeight: "800" },
  sheetSubtitle: { color: colors.mutedStrong, fontSize: 12, lineHeight: 17 },
  sheetClose: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    backgroundColor: colors.background,
  },
  workspaceList: { flexGrow: 0, flexShrink: 1 },
  workspaceListContent: { gap: 9, paddingBottom: 2 },
  workspaceListLabel: {
    color: colors.muted,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  workspaceListGroup: {
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 16,
    backgroundColor: colors.surface,
  },
  workspaceOption: {
    minHeight: 60,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  workspaceOptionDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  workspaceOptionSelected: {
    borderLeftWidth: 3,
    borderLeftColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  workspaceOptionAvatar: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: colors.background,
  },
  workspaceOptionAvatarSelected: { backgroundColor: colors.primary },
  workspaceOptionAvatarText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: "800",
  },
  workspaceOptionAvatarTextSelected: { color: "#FFFFFF" },
  createWorkspace: {
    gap: 11,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 16,
    backgroundColor: colors.background,
    padding: 13,
  },
  createHeading: { flexDirection: "row", alignItems: "center", gap: 9 },
  createWorkspaceIcon: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
    backgroundColor: colors.primarySoft,
  },
  createHeadingCopy: { flex: 1, gap: 2 },
  createTitle: { color: colors.ink, fontSize: 13, fontWeight: "800" },
  createSubtitle: { color: colors.muted, fontSize: 10 },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    backgroundColor: colors.surface,
    color: colors.ink,
    paddingHorizontal: 12,
    fontSize: 13,
  },
  formNote: { color: colors.muted, fontSize: 10, lineHeight: 14 },
  });
}
