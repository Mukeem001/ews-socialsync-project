export type Platform = "Facebook" | "Instagram" | "LinkedIn" | "Threads";
export type PostStatus =
  | "draft"
  | "scheduled"
  | "publishing"
  | "published"
  | "failed";

export interface ClientProfile {
  id: string;
  name: string;
  accountCount: number;
}

export interface SocialAccount {
  id: string;
  platform: "Facebook" | "Instagram";
  displayName: string;
  username: string;
  status: string;
}

export interface GeneratedContent {
  title: string;
  description: string;
  hashtags: string[];
  platformCaptions: Record<Platform, string>;
}

export interface DashboardStats {
  totalPosts: number;
  publishedPosts: number;
  scheduledPosts: number;
  failedPosts: number;
  connectedAccounts: number;
}

export interface DashboardPost {
  id: string;
  caption: string;
  platforms: Platform[];
  status: PostStatus;
  createdAt: string;
  scheduledAt: string | null;
}

export interface PostItem {
  id: string;
  status: PostStatus;
  createdAt: string;
  scheduledAt: string | null;
  publishResults: {
    platform: Platform;
    status: "published" | "failed";
    error?: string;
  }[];
  platformContent: {
    platform: Platform;
    caption: string;
    format?: string;
    mediaUrl?: string;
    mediaType?: "image" | "video";
    coverImageUrl?: string;
  }[];
}
