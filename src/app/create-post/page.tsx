"use client";

import Image from "next/image";
import Link from "next/link";
import {
  AtSign,
  Bookmark,
  Briefcase,
  Camera,
  CalendarDays,
  ChevronDown,
  Check,
  CheckCircle2,
  Copy,
  FileImage,
  Heart,
  MessageCircle,
  RefreshCw,
  Send,
  Sparkles,
  Upload,
  Users,
  Video,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import DashboardSidebar from "../components/dashboard-sidebar";
import DashboardTopbar from "../components/dashboard-topbar";
import { fetchForSelectedClient } from "../lib/client-profile-api";

const backendUrl =
  process.env.NEXT_PUBLIC_BACKEND_URL ??
  "https://socialsync-backend-lza0.onrender.com";

const platformOptions = [
  {
    id: "Instagram",
    username: "@socialsync",
    icon: Camera,
    iconColor: "text-fuchsia-600",
    iconBackground: "bg-fuchsia-50",
  },
  {
    id: "Facebook",
    username: "SocialSync Page",
    icon: Users,
    iconColor: "text-blue-600",
    iconBackground: "bg-blue-50",
  },
  {
    id: "LinkedIn",
    username: "SocialSync",
    icon: Briefcase,
    iconColor: "text-sky-700",
    iconBackground: "bg-sky-50",
  },
  {
    id: "Threads",
    username: "@socialsync",
    icon: AtSign,
    iconColor: "text-slate-800",
    iconBackground: "bg-slate-100",
  },
] as const;

type Platform = (typeof platformOptions)[number]["id"];
type MetaPlatform = "Instagram" | "Facebook";
type PlatformFormat = "Post" | "Reel" | "Video";

type ConnectedAccount = {
  id: string;
  platform: MetaPlatform;
  displayName: string;
  username: string;
  status: string;
};

type PlatformSettings = {
  format: PlatformFormat;
  caption: string;
  shareToFeed: boolean;
};

type GeneratedContent = {
  title: string;
  description: string;
  hashtags: string[];
  platformCaptions: Record<Platform, string>;
};

type MediaFrame = {
  timestamp: string;
  image: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isGeneratedContent(value: unknown): value is GeneratedContent {
  if (!isRecord(value)) return false;
  const record = value;
  const captions = record.platformCaptions;
  if (!isRecord(captions)) return false;
  return (
    typeof record.title === "string" &&
    typeof record.description === "string" &&
    Array.isArray(record.hashtags) &&
    record.hashtags.every((tag) => typeof tag === "string") &&
    platformOptions.every(({ id }) => typeof captions[id] === "string")
  );
}

const formatOptions: Record<Platform, readonly PlatformFormat[]> = {
  Instagram: ["Post", "Reel"],
  Facebook: ["Post", "Reel"],
  Threads: ["Post", "Video"],
  LinkedIn: ["Post", "Video"],
};

function createPlatformSettings(format: PlatformFormat): PlatformSettings {
  return {
    format,
    caption: "",
    shareToFeed: true,
  };
}

async function getResponseError(response: Response) {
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
    // The response can be empty or non-JSON when the backend is unavailable.
  }
  return `Request failed (${response.status}).`;
}

function isMetaPlatform(platform: Platform): platform is MetaPlatform {
  return platform === "Facebook" || platform === "Instagram";
}

function canvasToJpeg(canvas: HTMLCanvasElement) {
  const dataUrl = canvas.toDataURL("image/jpeg", 0.72);
  return dataUrl.slice(dataUrl.indexOf(",") + 1);
}

function drawMediaFrame(
  source: CanvasImageSource,
  width: number,
  height: number,
  maxDimension = 768,
) {
  const scale = Math.min(1, maxDimension / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Unable to process this media in your browser.");
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvasToJpeg(canvas);
}

async function extractMediaFrames(file: File): Promise<MediaFrame[]> {
  if (file.type.startsWith("image/")) {
    const url = URL.createObjectURL(file);
    try {
      const image = new window.Image();
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error("Unable to read this image."));
        image.src = url;
      });
      return [
        {
          timestamp: "Image",
          image: drawMediaFrame(image, image.naturalWidth, image.naturalHeight, 1024),
        },
      ];
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "metadata";
  video.src = url;

  try {
    await new Promise<void>((resolve, reject) => {
      video.addEventListener("loadedmetadata", () => resolve(), { once: true });
      video.addEventListener(
        "error",
        () => reject(new Error("Unable to read this video.")),
        { once: true },
      );
    });

    if (!Number.isFinite(video.duration) || video.duration <= 0) {
      throw new Error("This video does not have a readable duration.");
    }

    const fractions = [0.1, 0.5, 0.9];
    const frames: MediaFrame[] = [];
    for (const fraction of fractions) {
      const time = Math.min(
        Math.max(0, video.duration - 0.01),
        video.duration * fraction,
      );
      await new Promise<void>((resolve, reject) => {
        video.addEventListener("seeked", () => resolve(), { once: true });
        video.addEventListener(
          "error",
          () => reject(new Error("Unable to extract a frame from this video.")),
          { once: true },
        );
        video.currentTime = time;
      });
      frames.push({
        timestamp: `${time.toFixed(1)}s`,
        image: drawMediaFrame(video, video.videoWidth, video.videoHeight),
      });
    }
    return frames;
  } finally {
    video.pause();
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}

export default function CreatePost() {
  const [media, setMedia] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [altText, setAltText] = useState("");
  const [selectedPlatforms, setSelectedPlatforms] = useState<Platform[]>([]);
  const [previewPlatform, setPreviewPlatform] = useState<Platform>("Instagram");
  const [expandedPlatform, setExpandedPlatform] = useState<Platform | null>(
    null
  );
  const [scheduledDate, setScheduledDate] = useState("");
  const [scheduledTime, setScheduledTime] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [actionTone, setActionTone] = useState<"success" | "info" | "error">(
    "info",
  );
  const [showPublishedLink, setShowPublishedLink] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [accountsLoading, setAccountsLoading] = useState(true);
  const [accountsError, setAccountsError] = useState("");
  const [connectedAccounts, setConnectedAccounts] = useState<ConnectedAccount[]>(
    [],
  );
  const [selectedAccountIds, setSelectedAccountIds] = useState<
    Record<MetaPlatform, string[]>
  >({ Facebook: [], Instagram: [] });
  const [platformSettings, setPlatformSettings] = useState<
    Record<Platform, PlatformSettings>
  >({
    Instagram: createPlatformSettings("Post"),
    Facebook: createPlatformSettings("Post"),
    Threads: createPlatformSettings("Post"),
    LinkedIn: createPlatformSettings("Post"),
  });
  const [generatedContent, setGeneratedContent] =
  useState<GeneratedContent | null>(null);
  const [isAnalyzingMedia, setIsAnalyzingMedia] = useState(false);
  const [analysisError, setAnalysisError] = useState("");
  const [copiedPlatform, setCopiedPlatform] = useState<Platform | null>(null);
  const [copyError, setCopyError] = useState("");
  const analysisControllerRef = useRef<AbortController | null>(null);
  const analysisVariationRef = useRef(0);

  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  useEffect(() => {
    return () => analysisControllerRef.current?.abort();
  }, []);

  useEffect(() => {
    let active = true;

    async function loadAccounts() {
      try {
        const response = await fetchForSelectedClient(
          `${backendUrl.replace(/\/+$/, "")}/api/social-accounts`,
          { credentials: "include", cache: "no-store" },
        );
        if (!response.ok) {
          throw new Error(
            response.status === 401
              ? "Sign in to load your connected social accounts."
              : await getResponseError(response),
          );
        }

        const payload: unknown = await response.json();
        if (
          typeof payload !== "object" ||
          payload === null ||
          !("accounts" in payload) ||
          !Array.isArray(payload.accounts)
        ) {
          throw new Error("The backend returned an invalid account list.");
        }

        const accounts = payload.accounts.flatMap((account): ConnectedAccount[] => {
          if (
            typeof account !== "object" ||
            account === null ||
            !("id" in account) ||
            typeof account.id !== "string" ||
            !("platform" in account) ||
            (account.platform !== "Facebook" &&
              account.platform !== "Instagram") ||
            !("displayName" in account) ||
            typeof account.displayName !== "string" ||
            !("username" in account) ||
            typeof account.username !== "string" ||
            !("status" in account) ||
            typeof account.status !== "string" ||
            account.status !== "connected"
          ) {
            return [];
          }
          return [
            {
              id: account.id,
              platform: account.platform,
              displayName: account.displayName,
              username: account.username,
              status: account.status,
            },
          ];
        });
        if (active) setConnectedAccounts(accounts);
      } catch (error) {
        if (active) {
          setAccountsError(
            error instanceof Error
              ? error.message
              : "Unable to load connected social accounts.",
          );
        }
      } finally {
        if (active) setAccountsLoading(false);
      }
    }

    void loadAccounts();
    return () => {
      active = false;
    };
  }, []);

  function handleMediaChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";

    if (!file) return;
    if (file.type !== "image/jpeg" && file.type !== "video/mp4") {
      setActionTone("error");
      setActionMessage("Only JPEG images and MP4 videos can be published.");
      return;
    }
    const maxSize = file.type === "image/jpeg" ? 8 : 100;
    if (file.size > maxSize * 1024 * 1024) {
      setActionTone("error");
      setActionMessage(
        file.type === "image/jpeg"
          ? "JPEG images must be 8 MB or smaller."
          : "MP4 videos must be 100 MB or smaller.",
      );
      return;
    }

    analysisControllerRef.current?.abort();
    setGeneratedContent(null);
    setAnalysisError("");
    setCopiedPlatform(null);
    setCopyError("");
    analysisVariationRef.current = 0;
    setMedia(file);
    setPreviewUrl(URL.createObjectURL(file));
    setActionMessage("");
    void analyzeMedia(file);
  }

  async function analyzeMedia(
    file: File,
    { preservePrevious = false }: { preservePrevious?: boolean } = {},
  ) {
    analysisControllerRef.current?.abort();
    const controller = new AbortController();
    analysisControllerRef.current = controller;
    setIsAnalyzingMedia(true);
    setAnalysisError("");
    setCopiedPlatform(null);
    setCopyError("");
    if (!preservePrevious) setGeneratedContent(null);
    const variation = preservePrevious ? analysisVariationRef.current + 1 : 0;
    if (preservePrevious) analysisVariationRef.current = variation;

    try {
      const frames = await extractMediaFrames(file);
      if (controller.signal.aborted) return;

      const response = await fetch("/api/ai/analyze-media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ frames, variation }),
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new Error(await getResponseError(response));
      }

      const payload: unknown = await response.json();
      if (
        typeof payload !== "object" ||
        payload === null ||
        !("content" in payload) ||
        !isGeneratedContent(payload.content)
      ) {
        throw new Error("The AI service returned invalid suggestions.");
      }
      if (!controller.signal.aborted) setGeneratedContent(payload.content);
    } catch (error) {
      if (controller.signal.aborted) return;
      setAnalysisError(
        error instanceof Error
          ? error.message
          : "Unable to analyze this media.",
      );
    } finally {
      if (analysisControllerRef.current === controller) {
        analysisControllerRef.current = null;
        setIsAnalyzingMedia(false);
      }
    }
  }

  function applyGeneratedCaptions() {
    if (!generatedContent) return;
    setPlatformSettings((current) => {
      const updated = { ...current };
      for (const { id } of platformOptions) {
        updated[id] = {
          ...current[id],
          caption: generatedContent.platformCaptions[id],
        };
      }
      return updated;
    });
    setActionTone("success");
    setActionMessage("AI captions added to each platform. Review them before publishing.");
  }

  async function copyGeneratedCaption(platform: Platform) {
    if (!generatedContent) return;
    try {
      await navigator.clipboard.writeText(
        generatedContent.platformCaptions[platform],
      );
      setCopiedPlatform(platform);
      setCopyError("");
    } catch {
      setCopyError("Could not copy the caption. Check clipboard permissions and try again.");
    }
  }

  function togglePlatform(platform: Platform) {
    if (!isMetaPlatform(platform)) return;
    if (
      !selectedPlatforms.includes(platform) &&
      !connectedAccounts.some((account) => account.platform === platform)
    ) {
      return;
    }

    if (selectedPlatforms.includes(platform)) {
      const remaining = selectedPlatforms.filter((item) => item !== platform);
      setSelectedPlatforms(remaining);
      setSelectedAccountIds((current) => ({ ...current, [platform]: [] }));
      if (previewPlatform === platform) {
        setPreviewPlatform(remaining[0] ?? "Instagram");
      }
      if (expandedPlatform === platform) {
        setExpandedPlatform(remaining[0] ?? null);
      }
    } else {
      setPreviewPlatform(platform);
      setExpandedPlatform(platform);
      setSelectedPlatforms([...selectedPlatforms, platform]);
    }
  }

  function toggleAccount(platform: MetaPlatform, accountId: string) {
    setSelectedAccountIds((current) => {
      const currentIds = current[platform];
      return {
        ...current,
        [platform]: currentIds.includes(accountId)
          ? currentIds.filter((id) => id !== accountId)
          : [...currentIds, accountId],
      };
    });
  }

  function getAccountLabel(platform: Platform) {
    if (!isMetaPlatform(platform)) {
      return platformOptions.find((option) => option.id === platform)?.username;
    }
    const selectedIds = selectedAccountIds[platform];
    const usernames = connectedAccounts
      .filter(
        (account) =>
          account.platform === platform && selectedIds.includes(account.id),
      )
      .map((account) => account.username);
    return usernames.length > 0 ? usernames.join(", ") : "Choose an account";
  }

  function removeMedia() {
    analysisControllerRef.current?.abort();
    analysisControllerRef.current = null;
    setIsAnalyzingMedia(false);
    setGeneratedContent(null);
    setAnalysisError("");
    setCopiedPlatform(null);
    setCopyError("");
    setMedia(null);
    setPreviewUrl(null);
    setAltText("");
  }

  function resetComposer() {
    analysisControllerRef.current?.abort();
    analysisControllerRef.current = null;
    setIsAnalyzingMedia(false);
    setGeneratedContent(null);
    setAnalysisError("");
    setCopiedPlatform(null);
    setCopyError("");
    analysisVariationRef.current = 0;
    setMedia(null);
    setPreviewUrl(null);
    setAltText("");
    setSelectedPlatforms([]);
    setSelectedAccountIds({ Facebook: [], Instagram: [] });
    setPreviewPlatform("Instagram");
    setExpandedPlatform(null);
    setPlatformSettings({
      Instagram: createPlatformSettings("Post"),
      Facebook: createPlatformSettings("Post"),
      Threads: createPlatformSettings("Post"),
      LinkedIn: createPlatformSettings("Post"),
    });
  }

  function updatePlatformSettings(
    platform: Platform,
    updates: Partial<PlatformSettings>
  ) {
    setPlatformSettings((current) => ({
      ...current,
      [platform]: { ...current[platform], ...updates },
    }));
  }

  function validatePost() {
    if (selectedPlatforms.length === 0) {
      setActionTone("error");
      setActionMessage("Choose Facebook or Instagram before continuing.");
      return false;
    }
    if (!media) {
      setActionTone("error");
      setActionMessage("Add a JPEG image or MP4 video before continuing.");
      return false;
    }
    const expectedType = media.type === "image/jpeg" ? "image" : "video";
    if (expectedType === "video" && media.type !== "video/mp4") {
      setActionTone("error");
      setActionMessage("Only JPEG images and MP4 videos can be published.");
      return false;
    }
    if (media.size > (expectedType === "image" ? 8 : 100) * 1024 * 1024) {
      setActionTone("error");
      setActionMessage(
        expectedType === "image"
          ? "JPEG images must be 8 MB or smaller."
          : "MP4 videos must be 100 MB or smaller.",
      );
      return false;
    }

    for (const platform of selectedPlatforms) {
      if (!isMetaPlatform(platform)) continue;
      if (
        platformSettings[platform].format !== "Post" &&
        platformSettings[platform].format !== "Reel"
      ) {
        setActionTone("error");
        setActionMessage(`${platform} only supports photo posts and Reels here.`);
        return false;
      }
      if (selectedAccountIds[platform].length === 0) {
        setActionTone("error");
        setActionMessage(`Choose at least one ${platform} account to publish to.`);
        return false;
      }
      if (!platformSettings[platform].caption.trim()) {
        setActionTone("error");
        setActionMessage(`Add a caption for ${platform} before continuing.`);
        return false;
      }
      const format = platformSettings[platform].format;
      if ((format === "Post") !== (expectedType === "image")) {
        setActionTone("error");
        setActionMessage(
          `${platform} ${format} needs a ${
            format === "Post" ? "JPEG image" : "MP4 video"
          }.`,
        );
        return false;
      }
    }
    return true;
  }

  async function uploadMedia(file: File) {
    const apiUrl = backendUrl.replace(/\/+$/, "");
    const resourceType = file.type === "image/jpeg" ? "image" : "video";
    const signatureResponse = await fetch(`${apiUrl}/api/media/signature`, {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ resourceType }),
    });
    if (!signatureResponse.ok) {
      throw new Error(await getResponseError(signatureResponse));
    }

    const signature: unknown = await signatureResponse.json();
    if (
      typeof signature !== "object" ||
      signature === null ||
      !("cloudName" in signature) ||
      typeof signature.cloudName !== "string" ||
      !("apiKey" in signature) ||
      typeof signature.apiKey !== "string" ||
      !("timestamp" in signature) ||
      typeof signature.timestamp !== "number" ||
      !("folder" in signature) ||
      typeof signature.folder !== "string" ||
      !("signature" in signature) ||
      typeof signature.signature !== "string"
    ) {
      throw new Error("The backend returned an invalid media upload signature.");
    }

    const formData = new FormData();
    formData.append("file", file);
    formData.append("api_key", signature.apiKey);
    formData.append("timestamp", String(signature.timestamp));
    formData.append("folder", signature.folder);
    formData.append("signature", signature.signature);
    const uploadResponse = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(
        signature.cloudName,
      )}/${resourceType}/upload`,
      { method: "POST", body: formData },
    );
    const uploadPayload: unknown = await uploadResponse.json();
    if (
      !uploadResponse.ok ||
      typeof uploadPayload !== "object" ||
      uploadPayload === null ||
      !("secure_url" in uploadPayload) ||
      typeof uploadPayload.secure_url !== "string" ||
      !("resource_type" in uploadPayload) ||
      uploadPayload.resource_type !== resourceType
    ) {
      const message =
        typeof uploadPayload === "object" &&
        uploadPayload !== null &&
        "error" in uploadPayload &&
        typeof uploadPayload.error === "object" &&
        uploadPayload.error !== null &&
        "message" in uploadPayload.error &&
        typeof uploadPayload.error.message === "string"
          ? uploadPayload.error.message
          : "Cloudinary did not accept the media upload.";
      throw new Error(message);
    }
    return uploadPayload.secure_url;
  }

  function createPlatformContent(mediaUrl: string, file: File) {
    return selectedPlatforms.flatMap((platform) => {
      if (!isMetaPlatform(platform)) return [];
      const settings = platformSettings[platform];
      return [
        {
          platform,
          format: settings.format,
          caption: settings.caption.trim(),
          accountIds: selectedAccountIds[platform],
          mediaUrl,
          mediaType: file.type === "image/jpeg" ? "image" : "video",
          altText: platform === "Instagram" ? altText.trim() : undefined,
          ...(settings.format === "Reel"
            ? { shareToFeed: settings.shareToFeed }
            : {}),
        },
      ];
    });
  }

  async function handlePublishNow() {
    setActionMessage("");
    setShowPublishedLink(false);
    if (!validatePost() || !media) return;

    setIsSubmitting(true);
    try {
      const mediaUrl = await uploadMedia(media);
      const response = await fetchForSelectedClient(
        `${backendUrl.replace(/\/+$/, "")}/api/posts/publish`,
        {
          method: "POST",
          credentials: "include",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            platformContent: createPlatformContent(mediaUrl, media),
          }),
        },
      );
      if (!response.ok && response.status !== 207) {
        throw new Error(await getResponseError(response));
      }
      const payload: unknown = await response.json();
      const results =
        typeof payload === "object" &&
        payload !== null &&
        "results" in payload &&
        Array.isArray(payload.results)
          ? payload.results
          : [];
      if (results.length === 0) {
        throw new Error("The backend did not return a publish result.");
      }
      const publishedCount = results.filter(
        (result) =>
          typeof result === "object" &&
          result !== null &&
          "status" in result &&
          result.status === "published",
      ).length;
      const failedMessages = results.flatMap((result) => {
        if (
          typeof result !== "object" ||
          result === null ||
          !("status" in result) ||
          result.status !== "failed" ||
          !("error" in result) ||
          typeof result.error !== "string"
        ) {
          return [];
        }
        const account =
          "accountId" in result && typeof result.accountId === "string"
            ? connectedAccounts.find(
                (connectedAccount) => connectedAccount.id === result.accountId,
              )
            : undefined;
        const platform =
          "platform" in result && typeof result.platform === "string"
            ? result.platform
            : "Social account";
        const accountLabel = account
          ? account.platform === "Instagram"
            ? `@${account.username.replace(/^@/, "")}`
            : account.displayName
          : platform;
        return [`${accountLabel}: ${result.error}`];
      });
      if (publishedCount + failedMessages.length !== results.length) {
        throw new Error("The backend returned an incomplete publish result.");
      }

      if (failedMessages.length > 0) {
        setActionTone("error");
        setActionMessage(
          `${publishedCount} account(s) published; ${failedMessages.length} failed. ${failedMessages.join(" ")}`,
        );
      } else {
        setActionTone("success");
        setActionMessage(
          `Published successfully to ${publishedCount} account(s).`,
        );
        setShowPublishedLink(true);
        resetComposer();
      }
    } catch (error) {
      setActionTone("error");
      setActionMessage(
        error instanceof Error ? error.message : "Unable to publish this post.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleSchedulePost() {
    setShowPublishedLink(false);
    if (!scheduledDate || !scheduledTime) {
      setActionTone("error");
      setActionMessage("Choose a date and time before scheduling this post.");
      return;
    }

    const scheduledAt = new Date(`${scheduledDate}T${scheduledTime}`);

    if (scheduledAt.getTime() <= Date.now()) {
      setActionTone("error");
      setActionMessage("Choose a future date and time to schedule this post.");
      return;
    }

    setActionMessage("");
    if (!validatePost() || !media) return;

    setIsSubmitting(true);
    try {
      const mediaUrl = await uploadMedia(media);
      const response = await fetchForSelectedClient(
        `${backendUrl.replace(/\/+$/, "")}/api/posts`,
        {
          method: "POST",
          credentials: "include",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            platformContent: createPlatformContent(mediaUrl, media),
            scheduledAt: scheduledAt.toISOString(),
          }),
        },
      );
      if (!response.ok) throw new Error(await getResponseError(response));
      setActionTone("info");
      setActionMessage(
        "Schedule saved in SocialSync. Automatic publishing is not configured yet, so this post will not be sent at the scheduled time.",
      );
    } catch (error) {
      setActionTone("error");
      setActionMessage(
        error instanceof Error
          ? error.message
          : "Unable to save this scheduled post.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  const activePreview = platformOptions.find(
    (platform) => platform.id === previewPlatform
  )!;
  const ActivePreviewIcon = activePreview.icon;
  const activeSettings = platformSettings[previewPlatform];
  const readyContentCount = selectedPlatforms.filter((platform) => {
    return platformSettings[platform].caption.trim().length > 0;
  }).length;
  const previewCopy = activeSettings.caption;
  const contentLabel =
    previewPlatform === "Instagram" || previewPlatform === "Facebook"
      ? "Caption"
      : "Post text";
  const completedSteps = [
    selectedPlatforms.length > 0,
    media !== null,
    selectedPlatforms.length > 0 &&
      readyContentCount === selectedPlatforms.length,
  ].filter(Boolean).length;
  const mediaSize =
    media && media.size >= 1024 * 1024
      ? `${(media.size / (1024 * 1024)).toFixed(1)} MB`
      : media
        ? `${Math.max(1, Math.round(media.size / 1024))} KB`
        : "";

  return (
    <div className="min-h-screen bg-background text-foreground lg:flex">
      <DashboardSidebar activeHref="/create-post" />

      <div className="min-w-0 flex-1">
        <DashboardTopbar
          title="Create post"
          actions={
            <Link
              href="/calendar"
              aria-label="View calendar"
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-600 shadow-sm transition hover:border-slate-300 hover:text-slate-900 sm:px-4"
            >
              <CalendarDays size={16} />
              <span className="hidden sm:inline">View calendar</span>
            </Link>
          }
        />
        <main className="min-w-0 px-4 pb-8 pt-4 sm:px-6 md:px-7 lg:pt-7">
          <div className="mx-auto max-w-[1320px]">
          <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(300px,0.8fr)]">
            <div className="space-y-4">
              <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Choose channels
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      Select the accounts you want to post to.
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                    {selectedPlatforms.length} selected
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {platformOptions.map((platform) => {
                    const Icon = platform.icon;
                    const isSelected = selectedPlatforms.includes(platform.id);
                    const connectedCount = isMetaPlatform(platform.id)
                      ? connectedAccounts.filter(
                          (account) => account.platform === platform.id,
                        ).length
                      : 0;
                    const isAvailable =
                      isMetaPlatform(platform.id) &&
                      !accountsLoading &&
                      connectedCount > 0;

                    return (
                      <label key={platform.id} className="relative block">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => togglePlatform(platform.id)}
                          disabled={!isAvailable}
                          className="peer sr-only"
                        />
                        <span
                          className={`flex min-h-12 items-center gap-2 rounded-lg border p-2 transition peer-focus-visible:ring-4 peer-focus-visible:ring-indigo-100 ${
                            isSelected
                              ? "border-indigo-300 bg-indigo-50/70 ring-2 ring-indigo-100"
                              : "border-slate-200 bg-white"
                          }`}
                          style={{
                            cursor: isAvailable ? "pointer" : "not-allowed",
                            opacity: isAvailable ? 1 : 0.55,
                          }}
                        >
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${platform.iconBackground} ${platform.iconColor}`}
                          >
                            <Icon size={15} strokeWidth={2} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block whitespace-nowrap text-[13px] font-semibold text-slate-800">
                              {platform.id}
                            </span>
                            <span className="block text-[10px] text-slate-400">
                              {!isMetaPlatform(platform.id)
                                ? "Coming soon"
                                : accountsLoading
                                  ? "Loading accounts"
                                  : connectedCount
                                    ? `${connectedCount} connected`
                                    : "Connect first"}
                            </span>
                          </span>
                          <span
                            className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border transition ${
                              isSelected
                                ? "border-indigo-600 bg-indigo-600 text-white"
                                : "border-slate-300 bg-white text-transparent"
                            }`}
                          >
                            <Check size={11} strokeWidth={3} />
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
                {accountsError ? (
                  <p
                    role="alert"
                    className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs leading-5 text-rose-700"
                  >
                    {accountsError}{" "}
                    <Link href="/dashboard" className="font-semibold underline">
                      Go to overview
                    </Link>
                  </p>
                ) : connectedAccounts.length === 0 && !accountsLoading ? (
                  <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-800">
                    Connect a Facebook Page or Instagram Professional account
                    from the overview to publish.
                  </p>
                ) : null}
                {selectedPlatforms.filter(isMetaPlatform).map((platform) => {
                  const accounts = connectedAccounts.filter(
                    (account) => account.platform === platform,
                  );
                  return (
                    <fieldset
                      key={platform}
                      className="mt-4 rounded-lg border border-slate-200 p-3"
                    >
                      <legend className="px-1 text-xs font-semibold text-slate-700">
                        {platform === "Facebook" ? "Choose Facebook Page(s)" : "Choose Instagram account(s)"}
                      </legend>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {accounts.map((account) => (
                          <label
                            key={account.id}
                            className="flex cursor-pointer items-center gap-2.5 rounded-lg bg-slate-50 px-3 py-2.5 text-sm text-slate-700"
                          >
                            <input
                              type="checkbox"
                              checked={selectedAccountIds[platform].includes(
                                account.id,
                              )}
                              onChange={() =>
                                toggleAccount(platform, account.id)
                              }
                              className="h-4 w-4 rounded border-slate-300 accent-indigo-600"
                            />
                            <span className="min-w-0">
                              <span className="block truncate font-medium">
                                {account.displayName}
                              </span>
                              <span className="block truncate text-xs text-slate-400">
                                {account.username}
                              </span>
                            </span>
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  );
                })}
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Media
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      Add an image or video to your post.
                    </p>
                  </div>
                  {media && (
                    <button
                      type="button"
                      onClick={removeMedia}
                      className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 transition hover:bg-red-50 hover:text-red-600"
                    >
                      <X size={14} />
                      Remove
                    </button>
                  )}
                </div>

                {media && previewUrl ? (
                  <div className="mt-4 overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                    <div className="relative flex max-h-[320px] min-h-40 items-center justify-center overflow-hidden bg-slate-100">
                      {media.type.startsWith("image/") ? (
                        <Image
                          src={previewUrl}
                          alt={`Preview of ${media.name}`}
                          fill
                          unoptimized
                          sizes="(max-width: 1280px) 100vw, 700px"
                          className="object-contain"
                        />
                      ) : (
                        <video
                          src={previewUrl}
                          controls
                          className="max-h-[320px] w-full object-contain"
                        />
                      )}
                    </div>
                    <div className="flex items-center gap-2.5 border-t border-slate-200 bg-white px-3 py-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-500">
                        {media.type.startsWith("image/") ? (
                          <FileImage size={17} />
                        ) : (
                          <Video size={17} />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-slate-700">
                          {media.name}
                        </span>
                        <span className="text-xs text-slate-400">
                          {mediaSize}
                        </span>
                      </span>
                    </div>
                  </div>
                ) : (
                  <label className="mt-4 flex min-h-36 cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50/70 px-4 py-5 text-center transition hover:border-indigo-300 hover:bg-indigo-50/40">
                    <input
                      type="file"
                      accept="image/jpeg,video/mp4"
                      onChange={handleMediaChange}
                      className="sr-only"
                    />
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200">
                      <Upload size={19} />
                    </span>
                    <span className="mt-3 text-sm font-semibold text-slate-800">
                      Choose a file to upload
                    </span>
                    <span className="mt-1.5 text-xs text-slate-400">
                      JPEG up to 8 MB or MP4 up to 100 MB
                    </span>
                    <span className="mt-3 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 shadow-sm">
                      Browse files
                    </span>
                  </label>
                )}

                {media && (
                  <section
                    aria-live="polite"
                    className="mt-4 rounded-lg border border-indigo-100 bg-indigo-50/50 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Sparkles size={17} className="text-indigo-600" />
                        <h3 className="text-sm font-semibold text-slate-900">
                          AI content suggestions
                        </h3>
                      </div>
                      {generatedContent && media && (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              void analyzeMedia(media, {
                                preservePrevious: true,
                              })
                            }
                            disabled={isAnalyzingMedia}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-indigo-200 hover:text-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <RefreshCw
                              size={14}
                              className={isAnalyzingMedia ? "animate-spin" : ""}
                            />
                            {isAnalyzingMedia ? "Generating..." : "Regenerate"}
                          </button>
                          <button
                            type="button"
                            onClick={applyGeneratedCaptions}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
                          >
                            <Check size={14} />
                            Use captions
                          </button>
                        </div>
                      )}
                    </div>

                    {isAnalyzingMedia && (
                      <p role="status" className="mt-2 text-sm text-slate-600">
                        Analyzing {media.type.startsWith("video/") ? "video frames" : "image"} with Ollama...
                      </p>
                    )}
                    {analysisError && (
                      <div
                        role="alert"
                        className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-200 bg-white px-3 py-2.5 text-sm text-rose-800"
                      >
                        <span>{analysisError}</span>
                        <button
                          type="button"
                          onClick={() =>
                            void analyzeMedia(media, {
                              preservePrevious: generatedContent !== null,
                            })
                          }
                          disabled={isAnalyzingMedia}
                          className="shrink-0 font-semibold text-indigo-700 hover:text-indigo-900 disabled:opacity-50"
                        >
                          Try again
                        </button>
                      </div>
                    )}
                    {generatedContent && (
                      <div className="mt-3 space-y-3">
                        <div className="rounded-lg border border-slate-200 bg-white p-3">
                          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                            Title
                          </p>
                          <p className="mt-1 text-sm font-semibold text-slate-900">
                            {generatedContent.title}
                          </p>
                          <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-slate-400">
                            Description
                          </p>
                          <p className="mt-1 text-sm leading-6 text-slate-600">
                            {generatedContent.description}
                          </p>
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {generatedContent.hashtags.map((tag, index) => (
                              <span
                                key={`${tag}-${index}`}
                                className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700"
                              >
                                {tag.startsWith("#") ? tag : `#${tag}`}
                              </span>
                            ))}
                          </div>
                        </div>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {platformOptions.map(({ id }) => (
                            <div
                              key={id}
                              className="rounded-lg border border-slate-200 bg-white p-3"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-xs font-semibold text-slate-500">
                                  {id}
                                </p>
                                <button
                                  type="button"
                                  onClick={() => void copyGeneratedCaption(id)}
                                  aria-label={`Copy ${id} caption`}
                                  title={`Copy full ${id} caption`}
                                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-500 transition hover:bg-indigo-50 hover:text-indigo-700"
                                >
                                  {copiedPlatform === id ? (
                                    <Check size={13} />
                                  ) : (
                                    <Copy size={13} />
                                  )}
                                  {copiedPlatform === id ? "Copied" : "Copy"}
                                </button>
                              </div>
                              <p className="mt-1 whitespace-pre-line text-sm leading-5 text-slate-700">
                                {generatedContent.platformCaptions[id]}
                              </p>
                            </div>
                          ))}
                        </div>
                        {copyError && (
                          <p role="alert" className="text-xs text-rose-700">
                            {copyError}
                          </p>
                        )}
                        <p className="text-xs text-slate-500">
                          Suggestions are generated by the configured Ollama model. Review and edit before publishing.
                        </p>
                      </div>
                    )}
                  </section>
                )}
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Platform-specific content
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      Select a channel to see its content and publishing fields.
                    </p>
                  </div>
                  <span className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-500">
                    {selectedPlatforms.length
                      ? `${readyContentCount}/${selectedPlatforms.length} captions ready`
                      : "No channels selected"}
                  </span>
                </div>

                {selectedPlatforms.length > 0 ? (
                  <>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {selectedPlatforms.map((platformId) => {
                        const platform = platformOptions.find(
                          (option) => option.id === platformId
                        )!;
                        const Icon = platform.icon;
                        const isActive = previewPlatform === platformId;
                        const hasContent =
                          platformSettings[platformId].caption.trim().length >
                          0;

                        return (
                          <button
                            key={platformId}
                            type="button"
                            aria-pressed={isActive}
                            onClick={() => {
                              setPreviewPlatform(platformId);
                              setExpandedPlatform(platformId);
                            }}
                            className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                              isActive
                                ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                                : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                            }`}
                          >
                            <Icon size={15} />
                            {platformId}
                            {hasContent && (
                              <Check size={13} className="text-emerald-600" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-4">
                      <label className="block max-w-sm">
                        <span className="mb-1.5 block text-xs font-semibold text-slate-600">
                          {previewPlatform} format
                        </span>
                        <span className="relative block">
                          <select
                            value={activeSettings.format}
                            onChange={(event) => {
                              const format = formatOptions[previewPlatform].find(
                                (option) => option === event.target.value
                              );
                              if (format) {
                                updatePlatformSettings(previewPlatform, {
                                  format,
                                });
                              }
                            }}
                            className="w-full appearance-none rounded-xl border border-slate-200 bg-white py-2.5 pl-3.5 pr-10 text-sm text-slate-700 outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-50"
                          >
                            {formatOptions[previewPlatform].map((format) => (
                              <option key={format} value={format}>
                                {format === "Video" ? "Video post" : format}
                              </option>
                            ))}
                          </select>
                          <ChevronDown
                            size={16}
                            aria-hidden="true"
                            className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                          />
                        </span>
                      </label>

                      {activeSettings.format !== "Post" &&
                        (!media || !media.type.startsWith("video/")) && (
                          <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-800">
                            {media
                              ? "This format needs a video. Replace the current image before publishing."
                              : "Choose a video for this format before publishing."}
                          </p>
                        )}

                      <label className="mt-4 block">
                        <span className="mb-1.5 block text-xs font-semibold text-slate-600">
                          {previewPlatform} {contentLabel}
                        </span>
                        <textarea
                          id={`caption-${previewPlatform}`}
                          value={activeSettings.caption}
                          onChange={(event) =>
                            updatePlatformSettings(previewPlatform, {
                              caption: event.target.value,
                            })
                          }
                          placeholder={`Write a ${contentLabel.toLowerCase()} for ${previewPlatform}`}
                          rows={5}
                          className="w-full resize-y rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-sm leading-6 text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-50"
                        />
                      </label>
                      <div className="mt-2 flex items-center justify-between gap-3 text-xs text-slate-400">
                        <span>
                          Add hashtags directly in your text if needed.
                        </span>
                        <span className="shrink-0 font-medium tabular-nums">
                          {activeSettings.caption.length} characters
                        </span>
                      </div>

                    </div>
                  </>
                ) : (
                  <p className="mt-4 rounded-lg bg-slate-50 px-3.5 py-2.5 text-sm text-slate-500">
                    Select a channel above to see its content fields.
                  </p>
                )}

                {media && (
                  <label className="mt-4 block">
                    <span className="mb-1.5 block text-xs font-semibold text-slate-600">
                      Media alt text{" "}
                      <span className="font-normal text-slate-400">
                        Optional
                      </span>
                    </span>
                    <input
                      type="text"
                      value={altText}
                      onChange={(event) => setAltText(event.target.value)}
                      placeholder="Describe the image or video for accessibility"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-50"
                    />
                  </label>
                )}
              </section>

              <section
                className={`rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 ${
                  selectedPlatforms.length === 0 ? "hidden" : ""
                }`}
              >
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Platform-specific options
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Options for the selected channel open automatically.
                  </p>
                </div>

                  <div className="mt-4 space-y-2.5">
                    {selectedPlatforms.map((platformId) => {
                      const platform = platformOptions.find(
                        (option) => option.id === platformId
                      )!;
                      const Icon = platform.icon;
                      const settings = platformSettings[platformId];

                      return (
                        <details
                          key={platformId}
                          open={expandedPlatform === platformId}
                          onToggle={(event) =>
                            setExpandedPlatform(
                              event.currentTarget.open ? platformId : null
                            )
                          }
                          className="group rounded-lg border border-slate-200 bg-white"
                        >
                          <summary className="flex cursor-pointer list-none items-center gap-2.5 px-3.5 py-3 [&::-webkit-details-marker]:hidden">
                            <span
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${platform.iconBackground} ${platform.iconColor}`}
                            >
                              <Icon size={18} />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-sm font-semibold text-slate-800">
                                {platformId}
                              </span>
                              <span className="mt-0.5 block text-xs text-slate-400">
                                {getAccountLabel(platformId)}
                              </span>
                            </span>
                            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
                              {settings.format}
                            </span>
                            <ChevronDown
                              size={16}
                              className="shrink-0 text-slate-400 transition group-open:rotate-180"
                            />
                          </summary>

                          <div className="space-y-3 border-t border-slate-100 p-3.5">
                            {platformId === "Instagram" &&
                              settings.format === "Reel" && (
                                <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-600">
                                  <input
                                    type="checkbox"
                                    checked={settings.shareToFeed}
                                    onChange={(event) =>
                                      updatePlatformSettings(platformId, {
                                        shareToFeed: event.target.checked,
                                      })
                                    }
                                    className="h-4 w-4 rounded border-slate-300 accent-indigo-600"
                                  />
                                  Also share to feed
                                </label>
                              )}
                          </div>
                        </details>
                      );
                    })}
                  </div>
              </section>
            </div>

            <aside className="space-y-4 xl:sticky xl:top-6">
              <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">
                      Live preview
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Preview your post content
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                    Preview
                  </span>
                </div>

                <div className="p-3 sm:p-4">
                  {selectedPlatforms.length > 0 ? (
                    <div className="mb-4 flex flex-wrap gap-2">
                      {selectedPlatforms.map((platformId) => {
                        const platform = platformOptions.find(
                          (option) => option.id === platformId
                        )!;
                        const Icon = platform.icon;
                        const isActive = previewPlatform === platformId;
                        return (
                          <button
                            key={platformId}
                            type="button"
                            onClick={() => {
                              setPreviewPlatform(platformId);
                              setExpandedPlatform(platformId);
                            }}
                            aria-pressed={isActive}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                              isActive
                                ? "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200"
                                : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                            }`}
                          >
                            <Icon size={13} />
                            {platformId}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="mb-4 rounded-lg bg-slate-50 px-3 py-2 text-xs leading-5 text-slate-500">
                      Select a channel to see its preview.
                    </p>
                  )}

                  <article className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                    <div className="flex items-center gap-3 px-3.5 py-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 via-pink-500 to-amber-400 p-[2px]">
                        <span className="flex h-full w-full items-center justify-center rounded-full bg-white text-[11px] font-bold text-indigo-700">
                          S
                        </span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-semibold text-slate-800">
                          SocialSync
                        </span>
                        <span className="block text-[11px] text-slate-400">
                          {getAccountLabel(previewPlatform)}
                        </span>
                      </span>
                      <ActivePreviewIcon
                        size={18}
                        className={activePreview.iconColor}
                      />
                    </div>

                    <div className="relative flex aspect-square items-center justify-center overflow-hidden bg-slate-100">
                      {media && previewUrl ? (
                        media.type.startsWith("image/") ? (
                          <Image
                            src={previewUrl}
                            alt={`Preview of ${media.name}`}
                            fill
                            unoptimized
                            sizes="(max-width: 1280px) 100vw, 380px"
                            className="object-cover"
                          />
                        ) : (
                          <video
                            src={previewUrl}
                            controls
                            className="h-full w-full object-cover"
                          />
                        )
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-fuchsia-50 px-6 text-center">
                          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-indigo-500 shadow-sm ring-1 ring-indigo-100">
                            <FileImage size={20} />
                          </span>
                          <span className="mt-3 text-xs font-medium text-slate-600">
                            Your media will appear here
                          </span>
                          <span className="mt-1 text-[11px] text-slate-400">
                            Upload an image or video to preview it
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2.5 px-3 py-2.5 text-slate-500">
                      <Heart size={16} />
                      <MessageCircle size={16} />
                      <Send size={15} />
                      <Bookmark size={16} className="ml-auto" />
                    </div>
                    <p className="px-3 pb-3 text-xs leading-5 text-slate-600">
                      {previewCopy ? (
                        <span className="block whitespace-pre-line">
                          {previewCopy}
                        </span>
                      ) : (
                        <span className="text-slate-400">
                          Your {previewPlatform} content will appear here.
                        </span>
                      )}
                    </p>
                  </article>
                </div>
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">
                      Post setup
                    </h2>
                    <p className="mt-1 text-xs text-slate-400">
                      {completedSteps} of 3 details added
                    </p>
                  </div>
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                    <CheckCircle2 size={16} />
                  </span>
                </div>

                <div className="mt-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-slate-500">Channels</span>
                    <span className="font-medium text-slate-700">
                      {selectedPlatforms.length
                        ? `${selectedPlatforms.length} selected`
                        : "Not selected"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-slate-500">Media</span>
                    <span className="max-w-[60%] truncate font-medium text-slate-700">
                      {media ? media.name : "Not added"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-slate-500">Channel content</span>
                    <span className="font-medium text-slate-700">
                      {selectedPlatforms.length
                        ? `${readyContentCount}/${selectedPlatforms.length} ready`
                        : "Select channels"}
                    </span>
                  </div>
                </div>
              </section>
            </aside>
          </div>

          <section className="mt-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                <CalendarDays size={17} />
              </span>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Publish or schedule
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Publish now, or save a future schedule in SocialSync.
                </p>
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Schedule date
                </span>
                <input
                  type="date"
                  value={scheduledDate}
                  onChange={(event) => {
                    setScheduledDate(event.target.value);
                    setActionMessage("");
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-700 outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-50"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Schedule time
                </span>
                <input
                  type="time"
                  value={scheduledTime}
                  onChange={(event) => {
                    setScheduledTime(event.target.value);
                    setActionMessage("");
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-700 outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-50"
                />
              </label>
            </div>

            <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="max-w-xl text-xs leading-5 text-slate-400">
                Schedule entries are saved in SocialSync but will not publish
                automatically yet. Publish now sends the post through Meta.
              </p>
              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={handleSchedulePost}
                  disabled={
                    selectedPlatforms.length === 0 ||
                    !scheduledDate ||
                    !scheduledTime ||
                    isSubmitting
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <CalendarDays size={16} />
                  Save schedule
                </button>
                <button
                  type="button"
                  onClick={handlePublishNow}
                  disabled={selectedPlatforms.length === 0 || isSubmitting}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Send size={16} />
                  {isSubmitting ? "Working..." : "Publish now"}
                </button>
              </div>
            </div>

            {actionMessage && (
              <p
                role="status"
                className={`mt-4 rounded-xl border px-4 py-3 text-sm ${
                  actionTone === "success"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : actionTone === "error"
                      ? "border-rose-200 bg-rose-50 text-rose-800"
                      : "border-amber-200 bg-amber-50 text-amber-800"
                }`}
              >
                {actionMessage}
              </p>
            )}
            {showPublishedLink && (
              <Link
                href="/my-posts"
                className="mt-3 inline-flex text-sm font-semibold text-indigo-700 underline underline-offset-2 hover:text-indigo-900"
              >
                View this post in My Posts
              </Link>
            )}
          </section>
          </div>
        </main>
      </div>
    </div>
  );
}
