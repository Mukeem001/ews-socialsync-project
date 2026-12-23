import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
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
import type { ThemeColors } from "../../theme";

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
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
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
        <View style={styles.modalBackdrop}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close workspace selector"
            onPress={() => setShowProfiles(false)}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.modalContent}>
            <View style={styles.profileSheet}>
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
                  accessibilityLabel="Close workspace selector"
                  onPress={() => setShowProfiles(false)}
                  style={styles.sheetClose}
                >
                  <Ionicons name="close" size={18} color={colors.mutedStrong} />
                </Pressable>
              </View>
              <ScrollView
                contentContainerStyle={styles.workspaceListContent}
                showsVerticalScrollIndicator={false}
                style={styles.workspaceList}
              >
                <Text style={styles.workspaceListLabel}>YOUR WORKSPACES</Text>
                <View style={styles.workspaceListGroup}>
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
                        style={[
                          styles.workspaceRow,
                          styles.workspaceRowDivider,
                          selected && styles.workspaceSelected,
                        ]}
                      >
                        <View
                          style={[
                            styles.workspaceAvatar,
                            selected && styles.workspaceAvatarSelected,
                          ]}
                        >
                          <Text
                            style={[
                              styles.workspaceAvatarText,
                              selected && styles.workspaceAvatarTextSelected,
                            ]}
                          >
                            {initials(profile.name)}
                          </Text>
                        </View>
                        <View style={styles.workspaceInfo}>
                          <Text numberOfLines={1} style={styles.workspaceName}>
                            {profile.name}
                          </Text>
                          <Text style={styles.workspaceMeta}>
                            {profile.accountCount} connected account
                            {profile.accountCount === 1 ? "" : "s"}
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
                    <View
                      style={[
                        styles.workspaceAvatar,
                        profileId === null && styles.workspaceAvatarSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.workspaceAvatarText,
                          profileId === null &&
                            styles.workspaceAvatarTextSelected,
                        ]}
                      >
                        P
                      </Text>
                    </View>
                    <View style={styles.workspaceInfo}>
                      <Text style={styles.workspaceName}>Personal account</Text>
                      <Text style={styles.workspaceMeta}>
                        {personalAccountCount} connected account
                        {personalAccountCount === 1 ? "" : "s"}
                      </Text>
                    </View>
                    {profileId === null ? (
                      <Ionicons
                        name="checkmark-circle"
                        size={20}
                        color={colors.primary}
                      />
                    ) : null}
                  </Pressable>
                </View>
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
                  <View style={styles.createProfileIcon}>
                    <Ionicons
                      name="add"
                      size={18}
                      color={colors.primary}
                    />
                  </View>
                  <View style={styles.createProfileCopy}>
                    <Text style={styles.createProfileText}>
                      Create a workspace
                    </Text>
                    <Text style={styles.createProfileDetail}>
                      Add a new client or brand
                    </Text>
                  </View>
                  <Ionicons
                    name="arrow-forward"
                    size={16}
                    color={colors.primary}
                  />
                </Pressable>
              </ScrollView>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function TabsLayoutContent() {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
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

function createStyles(colors: ThemeColors) {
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
  profileSheet: {
    width: "100%",
    maxWidth: 480,
    maxHeight: "85%",
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 24,
    backgroundColor: colors.surface,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 18,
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
  workspaceListContent: { gap: 10, paddingBottom: 2 },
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
  workspaceRow: {
    minHeight: 60,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  workspaceRowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  workspaceSelected: {
    borderLeftWidth: 3,
    borderLeftColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  createProfileButton: {
    minHeight: 60,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 16,
    backgroundColor: colors.background,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  profileActionPressed: { opacity: 0.75 },
  createProfileIcon: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
    backgroundColor: colors.primarySoft,
  },
  createProfileCopy: { flex: 1, gap: 2 },
  createProfileText: { color: colors.ink, fontSize: 13, fontWeight: "800" },
  createProfileDetail: { color: colors.muted, fontSize: 10 },
  workspaceAvatar: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: colors.background,
  },
  workspaceAvatarSelected: { backgroundColor: colors.primary },
  workspaceAvatarText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: "800",
  },
  workspaceAvatarTextSelected: { color: "#FFFFFF" },
  workspaceInfo: { flex: 1, minWidth: 0, gap: 3 },
  workspaceName: { color: colors.ink, fontSize: 13, fontWeight: "700" },
  workspaceMeta: { color: colors.muted, fontSize: 10 },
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
