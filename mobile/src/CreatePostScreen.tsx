import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { File } from "expo-file-system";
import * as ImageManipulator from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { createVideoPlayer, type VideoThumbnail } from "expo-video";
import { apiRequest, responseError } from "./api";
import { PlatformLogo } from "./PlatformLogo";
import type { GeneratedContent, SocialAccount } from "./types";
import {
  Card,
  Notice,
  PrimaryButton,
  ScreenTitle,
  SecondaryButton,
  useUiStyles,
} from "./ui";
import { useTheme } from "./ThemeContext";
import type { ThemeColors, ThemeMode } from "./theme";

type MediaAsset = ImagePicker.ImagePickerAsset;
type MediaKind = "image" | "video";
type MediaFrame = { timestamp: string; image: string };
const publishPlatforms = ["Instagram", "Facebook"] as const;
const accountPlatforms = ["Facebook", "Instagram", "Threads", "LinkedIn"] as const;
type PublishPlatform = (typeof publishPlatforms)[number];
const maxImageBytes = 8 * 1024 * 1024;
const maxVideoBytes = 100 * 1024 * 1024;

function mediaKind(asset: MediaAsset): MediaKind | null {
  const mimeType = asset.mimeType?.toLowerCase();
  const fileName = asset.fileName?.toLowerCase() ?? asset.uri.toLowerCase();
  if (mimeType === "image/jpeg" || fileName.endsWith(".jpg") || fileName.endsWith(".jpeg")) {
    return "image";
  }
  if (mimeType === "video/mp4" || fileName.endsWith(".mp4")) return "video";
  return null;
}

function platformFrom(value: unknown): value is PublishPlatform {
  return value === "Instagram" || value === "Facebook";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isGeneratedContent(value: unknown): value is GeneratedContent {
  if (!isRecord(value) || !isRecord(value.platformCaptions)) {
    return false;
  }
  const captions = value.platformCaptions;
  return (
    typeof value.title === "string" &&
    typeof value.description === "string" &&
    Array.isArray(value.hashtags) &&
    value.hashtags.every((tag) => typeof tag === "string") &&
    ["Instagram", "Facebook", "LinkedIn", "Threads"].every(
      (platform) => typeof captions[platform] === "string",
    )
  );
}

async function frameAsBase64(source: string | VideoThumbnail) {
  const context = ImageManipulator.ImageManipulator.manipulate(source, {
    maxWidth: 1024,
    maxHeight: 1024,
  });
  const image = await context.renderAsync();
  const result = await image.saveAsync({
    format: ImageManipulator.SaveFormat.JPEG,
    compress: 0.72,
    base64: true,
  });
  if (!result.base64) throw new Error("Could not prepare this image for analysis.");
  return result.base64;
}

async function extractFrames(asset: MediaAsset, kind: MediaKind): Promise<MediaFrame[]> {
  if (kind === "image") {
    return [{ timestamp: "Image", image: await frameAsBase64(asset.uri) }];
  }

  const duration = asset.duration && asset.duration > 0 ? asset.duration / 1000 : 1;
  const moments = [...new Set([0.1, 0.5, 0.9].map((fraction) => duration * fraction))];
  const player = createVideoPlayer(asset.uri);
  try {
    const thumbnails = await player.generateThumbnailsAsync(moments, {
      maxWidth: 1024,
      maxHeight: 1024,
    });
    return await Promise.all(
      thumbnails.map(async (thumbnail) => ({
        timestamp: `${thumbnail.requestedTime.toFixed(1)}s`,
        image: await frameAsBase64(thumbnail),
      })),
    );
  } finally {
    player.release();
  }
}

export default function CreatePostScreen({
  profileId,
  onManageAccounts,
}: {
  profileId: string | null;
  onManageAccounts: () => void;
}) {
  const { colors, mode } = useTheme();
  const styles = useMemo(() => createStyles(colors, mode), [colors, mode]);
  const uiStyles = useUiStyles();
  const [asset, setAsset] = useState<MediaAsset | null>(null);
  const [generated, setGenerated] = useState<GeneratedContent | null>(null);
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [selectedAccountIds, setSelectedAccountIds] = useState<string[]>([]);
  const [captions, setCaptions] = useState<Record<PublishPlatform, string>>({
    Instagram: "",
    Facebook: "",
  });
  const [accountsBusy, setAccountsBusy] = useState(true);
  const [busy, setBusy] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [variation, setVariation] = useState(0);

  const kind = useMemo(() => (asset ? mediaKind(asset) : null), [asset]);
  const selectedAccounts = accounts.filter((account) =>
    selectedAccountIds.includes(account.id),
  );

  const loadAccounts = useCallback(async () => {
    setAccountsBusy(true);
    try {
      const response = await apiRequest(
        "/api/social-accounts",
        { cache: "no-store" },
        profileId,
      );
      if (!response.ok) throw new Error(await responseError(response));
      const payload: unknown = await response.json();
      if (
        typeof payload !== "object" ||
        payload === null ||
        !("accounts" in payload) ||
        !Array.isArray(payload.accounts)
      ) {
        throw new Error("SocialSync returned an invalid account list.");
      }
      const connected = payload.accounts.flatMap((item): SocialAccount[] => {
        if (
          typeof item !== "object" ||
          item === null ||
          !("id" in item) ||
          typeof item.id !== "string" ||
          !("platform" in item) ||
          !platformFrom(item.platform) ||
          !("displayName" in item) ||
          typeof item.displayName !== "string" ||
          !("username" in item) ||
          typeof item.username !== "string" ||
          !("status" in item) ||
          item.status !== "connected"
        ) {
          return [];
        }
        return [{
          id: item.id,
          platform: item.platform,
          displayName: item.displayName,
          username: item.username,
          status: item.status,
        }];
      });
      setAccounts(connected);
      setSelectedAccountIds((current) =>
        current.filter((id) => connected.some((account) => account.id === id)),
      );
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load connected social accounts.",
      );
    } finally {
      setAccountsBusy(false);
    }
  }, [profileId]);

  useEffect(() => {
    queueMicrotask(() => void loadAccounts());
  }, [loadAccounts]);

  async function pickMedia() {
    setError("");
    setNotice("");
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError("Allow photo library access in Settings to choose post media.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images", "videos"],
      allowsEditing: false,
      quality: 1,
      preferredAssetRepresentationMode:
        ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
    });
    if (result.canceled || !result.assets[0]) return;

    const selected = result.assets[0];
    const selectedKind = mediaKind(selected);
    if (!selectedKind) {
      setError("Only JPEG images and MP4 videos are supported for publishing.");
      return;
    }
    const maxSize = selectedKind === "image" ? maxImageBytes : maxVideoBytes;
    if (typeof selected.fileSize === "number" && selected.fileSize > maxSize) {
      setError(
        selectedKind === "image"
          ? "JPEG images must be 8 MB or smaller."
          : "MP4 videos must be 100 MB or smaller.",
      );
      return;
    }

    setAsset(selected);
    setGenerated(null);
    setCaptions({ Instagram: "", Facebook: "" });
    setVariation(0);
    void analyze(selected, selectedKind, 0);
  }

  async function analyze(selected: MediaAsset, selectedKind: MediaKind, nextVariation: number) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const frames = await extractFrames(selected, selectedKind);
      const response = await apiRequest(
        "/api/ai/analyze-media",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ frames, variation: nextVariation }),
        },
        profileId,
      );
      if (!response.ok) throw new Error(await responseError(response));
      const payload: unknown = await response.json();
      if (
        typeof payload !== "object" ||
        payload === null ||
        !("content" in payload) ||
        !isGeneratedContent(payload.content)
      ) {
        throw new Error("The AI service returned invalid caption suggestions.");
      }
      setGenerated(payload.content);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to analyze this media.",
      );
    } finally {
      setBusy(false);
    }
  }

  function useGeneratedCaptions() {
    if (!generated) return;
    setCaptions({
      Instagram: generated.platformCaptions.Instagram,
      Facebook: generated.platformCaptions.Facebook,
    });
    setNotice("AI captions added. Review and edit before publishing.");
  }

  async function uploadMedia(selected: MediaAsset, selectedKind: MediaKind) {
    const signatureResponse = await apiRequest(
      "/api/media/signature",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ resourceType: selectedKind }),
      },
      profileId,
    );
    if (!signatureResponse.ok) {
      throw new Error(await responseError(signatureResponse));
    }
    const payload: unknown = await signatureResponse.json();
    if (
      typeof payload !== "object" ||
      payload === null ||
      !("cloudName" in payload) ||
      typeof payload.cloudName !== "string" ||
      !("apiKey" in payload) ||
      typeof payload.apiKey !== "string" ||
      !("timestamp" in payload) ||
      typeof payload.timestamp !== "number" ||
      !("folder" in payload) ||
      typeof payload.folder !== "string" ||
      !("signature" in payload) ||
      typeof payload.signature !== "string"
    ) {
      throw new Error("SocialSync returned an invalid media upload signature.");
    }

    const formData = new FormData();
    const file = new File(selected.uri);
    formData.append("file", file);
    formData.append("api_key", payload.apiKey);
    formData.append("timestamp", String(payload.timestamp));
    formData.append("folder", payload.folder);
    formData.append("signature", payload.signature);
    const uploadResponse = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(payload.cloudName)}/${selectedKind}/upload`,
      { method: "POST", body: formData },
    );
    const uploaded: unknown = await uploadResponse.json().catch(() => null);
    if (
      !uploadResponse.ok ||
      typeof uploaded !== "object" ||
      uploaded === null ||
      !("secure_url" in uploaded) ||
      typeof uploaded.secure_url !== "string" ||
      !("resource_type" in uploaded) ||
      uploaded.resource_type !== selectedKind
    ) {
      const uploadError =
        typeof uploaded === "object" &&
        uploaded !== null &&
        "error" in uploaded &&
        typeof uploaded.error === "object" &&
        uploaded.error !== null &&
        "message" in uploaded.error &&
        typeof uploaded.error.message === "string"
          ? uploaded.error.message
          : "The media upload was rejected.";
      throw new Error(uploadError);
    }
    return uploaded.secure_url;
  }

  async function publish() {
    if (!asset || !kind) {
      setError("Choose a JPEG image or MP4 video first.");
      return;
    }
    if (selectedAccounts.length === 0) {
      setError("Choose at least one connected Facebook or Instagram account.");
      return;
    }
    const selectedPlatforms = [
      ...new Set(selectedAccounts.map((account) => account.platform)),
    ];
    const missingCaption = selectedPlatforms.find(
      (platform) => !captions[platform].trim(),
    );
    if (missingCaption) {
      setError(`Add a caption for ${missingCaption} before publishing.`);
      return;
    }

    setPublishing(true);
    setError("");
    setNotice("");
    try {
      const mediaUrl = await uploadMedia(asset, kind);
      const platformContent = selectedPlatforms.map((platform) => ({
        platform,
        format: kind === "image" ? "Post" : "Reel",
        caption: captions[platform].trim(),
        accountIds: selectedAccounts
          .filter((account) => account.platform === platform)
          .map((account) => account.id),
        mediaUrl,
        mediaType: kind,
      }));
      const response = await apiRequest(
        "/api/posts/publish",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ platformContent }),
        },
        profileId,
      );
      if (!response.ok && response.status !== 207) {
        throw new Error(await responseError(response));
      }
      const result: unknown = await response.json();
      if (
        typeof result !== "object" ||
        result === null ||
        !("results" in result) ||
        !Array.isArray(result.results) ||
        result.results.length === 0
      ) {
        throw new Error("SocialSync returned no publishing results.");
      }
      const succeeded = result.results.filter(
        (item) =>
          typeof item === "object" &&
          item !== null &&
          "status" in item &&
          item.status === "published",
      ).length;
      const failed = result.results.length - succeeded;
      setNotice(
        failed
          ? `${succeeded} account(s) published; ${failed} failed. Check My Posts for details.`
          : `Published successfully to ${succeeded} account(s).`,
      );
      if (failed === 0) {
        setAsset(null);
        setGenerated(null);
        setCaptions({ Instagram: "", Facebook: "" });
        setSelectedAccountIds([]);
      }
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to publish this post.",
      );
    } finally {
      setPublishing(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={uiStyles.page}>
      <ScreenTitle
        eyebrow="Content studio"
        title="Create post"
        detail="Add media, generate platform captions, and publish seamlessly."
      />

      <Card style={[styles.stepCard, styles.mediaStepCard]}>
        <View style={styles.stepHeading}>
          <View style={styles.stepCopy}>
            <Text style={styles.sectionTitle}>Choose your media</Text>
            <Text style={styles.stepDetail}>Start with a photo or video</Text>
          </View>
        </View>
        {asset && kind ? (
          <View style={styles.mediaPreview}>
            {kind === "image" ? (
              <Image
                alt="Selected post image preview"
                accessibilityLabel="Selected post image preview"
                source={{ uri: asset.uri }}
                style={styles.previewImage}
              />
            ) : (
              <View style={styles.videoPreview}>
                <Text style={styles.videoIcon}>▶</Text>
                <Text style={styles.videoLabel}>MP4 video selected</Text>
              </View>
            )}
            <Text numberOfLines={1} style={styles.mediaName}>
              {asset.fileName ?? (kind === "image" ? "Selected photo" : "Selected video")}
            </Text>
          </View>
        ) : (
          <View style={styles.uploadPanel}>
            <View pointerEvents="none" style={styles.uploadIconRings}>
              <View style={styles.uploadRingOuter} />
              <View style={styles.uploadRingInner} />
              <View style={styles.uploadIcon}>
                <Ionicons name="cloud-upload-outline" size={23} color="#FFFFFF" />
              </View>
            </View>
            <Text style={styles.uploadTitle}>Bring your next post to life</Text>
            <Text style={styles.uploadDetail}>
              Choose a photo or video to get started.
            </Text>
          </View>
        )}
        <View style={styles.buttonRow}>
          <PrimaryButton
            icon="images-outline"
            label={asset ? "Change media" : "Choose from library"}
            onPress={() => void pickMedia()}
            style={styles.flexButton}
          />
          {asset ? (
            <SecondaryButton
              label="Remove"
              onPress={() => {
                setAsset(null);
                setGenerated(null);
                setCaptions({ Instagram: "", Facebook: "" });
                setError("");
              }}
            />
          ) : null}
        </View>
        <Text style={styles.helper}>
          JPEG up to 8 MB · MP4 up to 100 MB
        </Text>
      </Card>

      <Card style={styles.stepCard}>
        <View style={styles.stepHeading}>
          <View style={styles.stepCopy}>
            <Text style={styles.sectionTitle}>Select accounts</Text>
            <Text style={styles.stepDetail}>Choose where this post goes</Text>
          </View>
        </View>
        {accountsBusy ? (
          <View style={styles.inlineLoading}>
            <ActivityIndicator size="small" color={colors.purple} />
            <Text style={uiStyles.muted}>Loading connected accounts…</Text>
          </View>
        ) : accounts.length === 0 ? (
          <>
            <View style={styles.accountWarning}>
              <Ionicons name="warning" size={18} color={colors.warning} />
              <View style={styles.accountWarningCopy}>
                <Text style={styles.accountWarningTitle}>
                  No connected Facebook or Instagram accounts found.
                </Text>
                <Text style={styles.accountWarningDetail}>
                  Connect an account to choose where this post goes.
                </Text>
              </View>
            </View>
            <View style={styles.accountConnectRow}>
              <View style={styles.accountPlatformList}>
                {accountPlatforms.map((platform) => (
                  <View key={platform} style={styles.accountPlatformTile}>
                    <PlatformLogo platform={platform} size={22} />
                  </View>
                ))}
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={onManageAccounts}
                style={styles.connectAccountsButton}
              >
                <Ionicons name="add" size={16} color={colors.ink} />
                <Text style={styles.connectAccountsText}>Connect</Text>
              </Pressable>
            </View>
          </>
        ) : (
          <View style={styles.accountList}>
            {accounts.map((account) => {
              const selected = selectedAccountIds.includes(account.id);
              return (
                <Pressable
                  key={account.id}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: selected }}
                  onPress={() =>
                    setSelectedAccountIds((current) =>
                      selected
                        ? current.filter((id) => id !== account.id)
                        : [...current, account.id],
                    )
                  }
                  style={[styles.accountRow, selected && styles.accountSelected]}
                >
                  <PlatformLogo platform={account.platform} size={36} />
                  <View style={styles.accountText}>
                    <Text numberOfLines={1} style={styles.accountName}>
                      {account.displayName}
                    </Text>
                    <Text numberOfLines={1} style={styles.accountMeta}>
                      {account.platform} · {account.username}
                    </Text>
                  </View>
                  <View style={[styles.checkbox, selected && styles.checkboxSelected]}>
                    {selected ? <Text style={styles.checkmark}>✓</Text> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </Card>

      <Card style={styles.stepCard}>
        <View style={styles.stepHeading}>
          <View style={styles.stepCopy}>
            <Text style={styles.sectionTitle}>Write a caption</Text>
            <Text style={styles.stepDetail}>AI suggestions tailored to your media</Text>
          </View>
        </View>
        {busy ? (
          <View style={styles.aiLoading}>
            <ActivityIndicator color={colors.purple} />
            <Text style={uiStyles.muted}>Analyzing {kind === "video" ? "video frames" : "image"}…</Text>
          </View>
        ) : generated ? (
          <>
            <Text style={styles.generatedTitle}>{generated.title}</Text>
            <Text style={uiStyles.muted}>{generated.description}</Text>
            {generated.hashtags.length > 0 ? (
              <Text style={styles.hashtags}>
                {generated.hashtags.map((tag) => `#${tag}`).join("  ")}
              </Text>
            ) : null}
            <View style={styles.captionChoices}>
              {publishPlatforms.map((platform) => (
                <View key={platform} style={styles.generatedCaption}>
                  <Text style={styles.captionPlatform}>{platform}</Text>
                  <Text numberOfLines={4} style={styles.generatedText}>
                    {generated.platformCaptions[platform]}
                  </Text>
                  <SecondaryButton
                    label={`Copy ${platform} caption`}
                    onPress={() => void Clipboard.setStringAsync(generated.platformCaptions[platform])}
                  />
                </View>
              ))}
            </View>
            <View style={styles.buttonRow}>
              <SecondaryButton
                label="Try another"
                disabled={!asset || busy}
                onPress={() => {
                  if (!asset || !kind) return;
                  const next = variation + 1;
                  setVariation(next);
                  void analyze(asset, kind, next);
                }}
              />
              <PrimaryButton label="Use captions" onPress={useGeneratedCaptions} style={styles.flexButton} />
            </View>
          </>
        ) : (
          <Text style={uiStyles.muted}>
            Choose media to generate a title, hashtags, and platform-specific captions.
          </Text>
        )}
      </Card>

      {selectedAccounts.length > 0 ? (
        <Card style={styles.stepCard}>
          <View style={styles.stepHeading}>
            <View style={styles.stepCopy}>
              <Text style={styles.sectionTitle}>Review and publish</Text>
              <Text style={styles.stepDetail}>Make it yours before sharing</Text>
            </View>
          </View>
          {[...new Set(selectedAccounts.map((account) => account.platform))].map((platform) => (
            <View key={platform}>
              <Text style={uiStyles.fieldLabel}>{platform} caption</Text>
              <TextInput
                multiline
                onChangeText={(text) =>
                  setCaptions((current) => ({ ...current, [platform]: text }))
                }
                placeholder={`Write a ${platform} caption`}
                placeholderTextColor={colors.muted}
                style={styles.captionInput}
                textAlignVertical="top"
                value={captions[platform]}
              />
            </View>
          ))}
          <PrimaryButton
            busy={publishing}
            disabled={!asset || selectedAccounts.length === 0}
            label={`Publish to ${selectedAccounts.length} account${selectedAccounts.length === 1 ? "" : "s"}`}
            onPress={() => void publish()}
          />
        </Card>
      ) : null}

      {error ? <Notice tone="error">{error}</Notice> : null}
      {notice ? <Notice tone="success">{notice}</Notice> : null}
    </ScrollView>
  );
}

function createStyles(colors: ThemeColors, mode: ThemeMode) {
  return StyleSheet.create({
  stepCard: {
    flex: 1,
    minWidth: 0,
    padding: 16,
    borderRadius: 17,
    gap: 14,
    borderWidth: 1,
    borderColor: colors.line,
    shadowOpacity: 0.045,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  mediaStepCard: { borderColor: "#A997FF" },
  stepHeading: { flexDirection: "row", alignItems: "center", gap: 9 },
  stepCopy: { flex: 1, minWidth: 0, gap: 3 },
  stepDetail: { color: colors.mutedStrong, fontSize: 12 },
  buttonRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  flexButton: { flex: 1 },
  helper: { color: colors.mutedStrong, fontSize: 11, lineHeight: 16 },
  uploadPanel: {
    minHeight: 164,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: mode === "dark" ? colors.primary : "#C9BFFF",
    borderRadius: 16,
    backgroundColor: mode === "dark" ? "#211E32" : "#F7F4FF",
    padding: 16,
  },
  uploadIconRings: {
    width: 80,
    height: 68,
    alignItems: "center",
    justifyContent: "center",
  },
  uploadRingOuter: {
    position: "absolute",
    width: 68,
    height: 68,
    borderWidth: 2,
    borderColor: "rgba(103,68,245,0.18)",
    borderRadius: 34,
  },
  uploadRingInner: {
    position: "absolute",
    width: 54,
    height: 54,
    borderWidth: 2,
    borderColor: "rgba(103,68,245,0.25)",
    borderRadius: 27,
  },
  uploadIcon: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
    backgroundColor: colors.primary,
    shadowColor: colors.primary,
    shadowOpacity: 0.18,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  uploadTitle: { color: colors.ink, fontSize: 16, fontWeight: "700" },
  uploadDetail: { color: colors.mutedStrong, fontSize: 12, textAlign: "center" },
  mediaPreview: { gap: 8 },
  previewImage: {
    width: "100%",
    height: 230,
    borderRadius: 17,
    backgroundColor: colors.background,
    resizeMode: "cover",
  },
  videoPreview: {
    height: 170,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 17,
    backgroundColor: colors.primarySoft,
  },
  videoIcon: { color: colors.purple, fontSize: 30 },
  videoLabel: { color: colors.ink, fontSize: 13, fontWeight: "700" },
  mediaName: { color: colors.ink, fontSize: 12, fontWeight: "600" },
  inlineLoading: { flexDirection: "row", alignItems: "center", gap: 9 },
  accountWarning: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
    borderWidth: 1,
    borderColor: "#F0D799",
    borderRadius: 12,
    backgroundColor: colors.warningSoft,
    padding: 11,
  },
  accountWarningCopy: { flex: 1, gap: 3 },
  accountWarningTitle: { color: colors.warning, fontSize: 12, fontWeight: "600" },
  accountWarningDetail: { color: colors.warning, fontSize: 11, lineHeight: 16 },
  accountConnectRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  accountPlatformList: { flexDirection: "row", alignItems: "center", gap: 5, flexShrink: 1 },
  accountPlatformTile: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 9,
    backgroundColor: colors.surface,
  },
  connectAccountsButton: {
    minHeight: 34,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 18,
    paddingHorizontal: 10,
  },
  connectAccountsText: { color: colors.ink, fontSize: 11, fontWeight: "600" },
  accountList: { gap: 8 },
  accountRow: {
    minHeight: 62,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  accountSelected: {
    borderColor: mode === "dark" ? "#7562B8" : "#A997FF",
    backgroundColor: colors.primarySoft,
  },
  accountText: { flex: 1, gap: 3 },
  accountName: { color: colors.ink, fontSize: 13, fontWeight: "700" },
  accountMeta: { color: colors.muted, fontSize: 10 },
  checkbox: { width: 20, height: 20, borderWidth: 1, borderColor: colors.line, borderRadius: 6 },
  checkboxSelected: { backgroundColor: colors.purple, borderColor: colors.purple, alignItems: "center", justifyContent: "center" },
  checkmark: { color: "#FFFFFF", fontSize: 13, fontWeight: "800" },
  sectionTitle: { color: colors.ink, fontSize: 15, fontWeight: "700" },
  aiLoading: { flexDirection: "row", alignItems: "center", gap: 9, paddingVertical: 10 },
  generatedTitle: { color: colors.ink, fontSize: 17, fontWeight: "800" },
  hashtags: { color: colors.purple, fontSize: 12, lineHeight: 19, fontWeight: "600" },
  captionChoices: { gap: 10 },
  generatedCaption: { gap: 7, borderTopColor: colors.line, borderTopWidth: 1, paddingTop: 11 },
  captionPlatform: { color: colors.ink, fontSize: 12, fontWeight: "700" },
  generatedText: { color: colors.mutedStrong, fontSize: 12, lineHeight: 18 },
  captionInput: {
    minHeight: 105,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 13,
    backgroundColor: colors.surface,
    color: colors.ink,
    padding: 12,
    fontSize: 13,
    lineHeight: 19,
  },
  });
}
