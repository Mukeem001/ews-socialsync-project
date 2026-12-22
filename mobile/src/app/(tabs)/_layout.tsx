import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Redirect, router, Tabs } from "expo-router";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { useWorkspace, WorkspaceProvider } from "../../WorkspaceContext";
import {
  apiRequest,
  getStoredAuthentication,
  responseError,
  storeAuthenticated,
} from "../../api";
import { Notice } from "../../ui";
import { useTheme } from "../../ThemeContext";
import type { ThemeColors, ThemeMode } from "../../theme";

type SessionState = "checking" | "ready" | "expired" | "error";

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();
}

function WorkspaceTabs() {
  const insets = useSafeAreaInsets();
  const { colors, mode } = useTheme();
  const styles = useMemo(() => createStyles(colors, mode), [colors, mode]);
  const {
    profiles,
    personalAccountCount,
    profileId,
    profileError,
    ready,
    selectProfile,
  } = useWorkspace();
  const [showProfiles, setShowProfiles] = useState(false);
  const activeProfile = useMemo(
    () => profiles.find((profile) => profile.id === profileId),
    [profileId, profiles],
  );
  const profileName = activeProfile?.name ?? "Personal account";

  if (!ready) {
    return (
      <SafeAreaView style={styles.loading}>
        <ActivityIndicator size="large" color={colors.purple} />
        <Text style={styles.loadingText}>Loading your workspace…</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={["top"]} style={styles.safeArea}>
      <View style={styles.header}>
        <View style={styles.brand}>
          <View style={styles.brandMark}>
            <Text style={styles.brandGlyph}>S</Text>
          </View>
          <Text style={styles.brandName}>SocialSync</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Switch profile. Current profile: ${profileName}`}
          onPress={() => setShowProfiles(true)}
          style={styles.profileButton}
        >
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {activeProfile ? initials(activeProfile.name) : "P"}
            </Text>
          </View>
          <View style={styles.profileButtonText}>
            <Text numberOfLines={1} style={styles.profileName}>
              {profileName}
            </Text>
            <Text style={styles.profileCaption}>
              {activeProfile ? "Client workspace" : "Personal"}
            </Text>
          </View>
          <Text style={styles.chevron}>⌄</Text>
        </Pressable>
      </View>
      {profileError ? (
        <View style={styles.notice}>
          <Notice tone="error">{profileError}</Notice>
        </View>
      ) : null}
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.purple,
          tabBarInactiveTintColor: colors.muted,
          tabBarStyle: [
            styles.tabBar,
            {
              height: 62 + insets.bottom,
              paddingBottom: Math.max(insets.bottom, 4),
            },
          ],
          tabBarLabelStyle: styles.tabLabel,
          tabBarIconStyle: styles.tabIcon,
          tabBarItemStyle: styles.tabItem,
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: "Home",
            tabBarIcon: ({ focused }) => (
              <Ionicons
                name={focused ? "home" : "home-outline"}
                size={20}
                color={focused ? colors.purple : colors.muted}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="create"
          options={{
            title: "Create",
            tabBarIcon: ({ focused }) => (
              <View style={[styles.createTabIcon, focused && styles.createTabIconFocused]}>
                <Ionicons
                  name="add"
                  size={23}
                  color={focused ? "#FFFFFF" : colors.muted}
                />
              </View>
            ),
          }}
        />
        <Tabs.Screen
          name="posts"
          options={{
            title: "My posts",
            tabBarIcon: ({ focused }) => (
              <Ionicons
                name={focused ? "albums" : "albums-outline"}
                size={20}
                color={focused ? colors.purple : colors.muted}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="accounts"
          options={{
            title: "Accounts",
            tabBarIcon: ({ focused }) => (
              <Ionicons
                name={focused ? "share-social" : "share-social-outline"}
                size={20}
                color={focused ? colors.purple : colors.muted}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: "Profile",
            tabBarIcon: ({ focused }) => (
              <Ionicons
                name={focused ? "person" : "person-outline"}
                size={20}
                color={focused ? colors.purple : colors.muted}
              />
            ),
          }}
        />
      </Tabs>
      <Modal
        animationType="fade"
        onRequestClose={() => setShowProfiles(false)}
        transparent
        visible={showProfiles}
      >
        <Pressable
          accessibilityRole="button"
          onPress={() => setShowProfiles(false)}
          style={styles.modalBackdrop}
        >
          <Pressable
            onPress={(event) => event.stopPropagation()}
            style={[
              styles.profileSheet,
              { paddingBottom: Math.max(insets.bottom, 16) },
            ]}
          >
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Switch workspace</Text>
            {profiles.map((profile) => {
              const selected = profile.id === profileId;
              return (
                <Pressable
                  key={profile.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => {
                    void selectProfile(profile.id);
                    setShowProfiles(false);
                  }}
                  style={[styles.workspaceRow, selected && styles.workspaceSelected]}
                >
                  <View style={styles.workspaceAvatar}>
                    <Text style={styles.workspaceAvatarText}>
                      {initials(profile.name)}
                    </Text>
                  </View>
                  <View style={styles.workspaceInfo}>
                    <Text style={styles.workspaceName}>{profile.name}</Text>
                    <Text style={styles.workspaceMeta}>
                      {profile.accountCount} connected account
                      {profile.accountCount === 1 ? "" : "s"}
                    </Text>
                  </View>
                  {selected ? <Text style={styles.selectedCheck}>✓</Text> : null}
                </Pressable>
              );
            })}
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: profileId === null }}
              onPress={() => {
                void selectProfile(null);
                setShowProfiles(false);
              }}
              style={[
                styles.workspaceRow,
                profileId === null && styles.workspaceSelected,
              ]}
            >
              <View style={styles.workspaceAvatar}>
                <Text style={styles.workspaceAvatarText}>P</Text>
              </View>
              <View style={styles.workspaceInfo}>
                <Text style={styles.workspaceName}>Personal account</Text>
                <Text style={styles.workspaceMeta}>
                  {personalAccountCount} connected account
                  {personalAccountCount === 1 ? "" : "s"}
                </Text>
              </View>
              {profileId === null ? (
                <Text style={styles.selectedCheck}>✓</Text>
              ) : null}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setShowProfiles(false);
                router.push({
                  pathname: "/(tabs)/profile",
                  params: { createWorkspace: "true" },
                });
              }}
              style={({ pressed }) => [
                styles.createProfileButton,
                pressed && styles.profileActionPressed,
              ]}
            >
              <Text style={styles.createProfileGlyph}>＋</Text>
              <Text style={styles.createProfileText}>Create new profile</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => setShowProfiles(false)}
              style={styles.closeSheet}
            >
              <Text style={styles.closeSheetText}>Done</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

function TabsLayoutContent() {
  const { colors, mode } = useTheme();
  const styles = useMemo(() => createStyles(colors, mode), [colors, mode]);
  const [session, setSession] = useState<SessionState>("checking");
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let active = true;
    async function verifySession() {
      try {
        const stored = await getStoredAuthentication();
        if (stored !== "true") {
          if (active) setSession("expired");
          return;
        }
        const response = await apiRequest("/api/dashboard", {
          cache: "no-store",
        });
        if (response.status === 401) {
          await storeAuthenticated(false);
          if (active) setSession("expired");
          return;
        }
        if (!response.ok) {
          throw new Error(await responseError(response));
        }
        if (active) setSession("ready");
      } catch (requestError) {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to verify your SocialSync session.",
          );
          setSession("error");
        }
      }
    }
    queueMicrotask(() => void verifySession());
    return () => {
      active = false;
    };
  }, [retryCount]);

  if (session === "checking") {
    return (
      <SafeAreaView style={styles.loading}>
        <ActivityIndicator size="large" color={colors.purple} />
        <Text style={styles.loadingText}>Opening SocialSync…</Text>
      </SafeAreaView>
    );
  }
  if (session === "expired") return <Redirect href="/login" />;
  if (session === "error") {
    return (
      <SafeAreaView style={styles.errorScreen}>
        <Notice tone="error">{error}</Notice>
        <Text style={styles.loadingText}>
          Check your network and mobile/.env, then restart Expo.
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setError("");
            setSession("checking");
            setRetryCount((count) => count + 1);
          }}
          style={styles.retry}
        >
          <Text style={styles.retryText}>Try again</Text>
        </Pressable>
      </SafeAreaView>
    );
  }
  return (
    <WorkspaceProvider>
      <WorkspaceTabs />
    </WorkspaceProvider>
  );
}

export default function TabsLayout() {
  return <TabsLayoutContent />;
}

function createStyles(colors: ThemeColors, mode: ThemeMode) {
  return StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 11,
    backgroundColor: colors.background,
  },
  loadingText: { color: colors.muted, fontSize: 13 },
  header: {
    height: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    backgroundColor: colors.surface,
  },
  brand: { flexDirection: "row", alignItems: "center", gap: 7 },
  brandMark: {
    width: 30,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: colors.purple,
  },
  brandGlyph: { color: "#FFFFFF", fontSize: 17, fontWeight: "800" },
  brandName: { color: colors.ink, fontSize: 14, fontWeight: "800", letterSpacing: -0.3 },
  profileButton: {
    maxWidth: "58%",
    flexShrink: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  avatar: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    backgroundColor: colors.purpleLight,
  },
  avatarText: { color: colors.purple, fontSize: 10, fontWeight: "800" },
  profileButtonText: { flexShrink: 1, gap: 1 },
  profileName: { color: colors.ink, fontSize: 11, fontWeight: "700" },
  profileCaption: { color: colors.muted, fontSize: 9 },
  chevron: { color: colors.muted, fontSize: 17, marginTop: -4 },
  notice: { paddingHorizontal: 14, paddingTop: 8, backgroundColor: colors.background },
  tabBar: {
    minHeight: 68,
    paddingTop: 7,
    paddingBottom: 5,
    borderTopColor: colors.line,
    borderTopWidth: 1,
    backgroundColor: colors.surface,
    elevation: 12,
    shadowColor: "#34256C",
    shadowOpacity: 0.07,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: -5 },
  },
  tabLabel: { fontSize: 10, fontWeight: "700", marginTop: 2 },
  tabIcon: { marginTop: 0 },
  tabItem: { paddingVertical: 1 },
  createTabIcon: {
    width: 34,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
    backgroundColor: colors.primarySoft,
  },
  createTabIconFocused: { backgroundColor: colors.primary },
  modalBackdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(25, 23, 42, 0.42)",
  },
  profileSheet: {
    gap: 10,
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    backgroundColor: colors.background,
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 16,
  },
  sheetHandle: {
    width: 38,
    height: 4,
    alignSelf: "center",
    borderRadius: 3,
    backgroundColor: colors.line,
    marginBottom: 5,
  },
  sheetTitle: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 3,
  },
  workspaceRow: {
    minHeight: 62,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    paddingHorizontal: 11,
  },
  workspaceSelected: {
    borderColor: mode === "dark" ? colors.primary : "#B7A9FF",
    backgroundColor: colors.primarySoft,
  },
  createProfileButton: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 13,
    backgroundColor: colors.purpleLight,
    marginTop: 2,
  },
  profileActionPressed: { opacity: 0.75 },
  createProfileGlyph: { color: colors.purple, fontSize: 17, fontWeight: "700" },
  createProfileText: { color: colors.purple, fontSize: 12, fontWeight: "700" },
  workspaceAvatar: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: colors.purpleLight,
  },
  workspaceAvatarText: { color: colors.purple, fontSize: 11, fontWeight: "800" },
  workspaceInfo: { flex: 1, gap: 3 },
  workspaceName: { color: colors.ink, fontSize: 13, fontWeight: "700" },
  workspaceMeta: { color: colors.muted, fontSize: 10 },
  selectedCheck: { color: colors.purple, fontSize: 17, fontWeight: "800" },
  closeSheet: {
    minHeight: 45,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13,
    backgroundColor: mode === "dark" ? colors.primary : "#19172A",
    marginTop: 4,
  },
  closeSheetText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  errorScreen: {
    flex: 1,
    justifyContent: "center",
    gap: 15,
    padding: 22,
    backgroundColor: colors.background,
  },
  retry: {
    alignSelf: "flex-start",
    borderRadius: 12,
    backgroundColor: colors.purple,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  retryText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  });
}
