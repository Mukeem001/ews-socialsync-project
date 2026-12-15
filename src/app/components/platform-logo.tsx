import Image from "next/image";

export type SocialPlatform = "Instagram" | "Facebook" | "Threads" | "LinkedIn";

const logoSources: Record<SocialPlatform, string> = {
  Instagram: "/platform-logos/instagram.jpeg",
  Facebook: "/platform-logos/facebook.avif",
  Threads: "/platform-logos/Threads.png",
  LinkedIn: "/platform-logos/LinkedIn.webp",
};

export default function PlatformLogo({
  platform,
  size = 24,
  className,
}: {
  platform: SocialPlatform;
  size?: number;
  className?: string;
}) {
  return (
    <Image
      src={logoSources[platform]}
      alt=""
      width={size}
      height={size}
      unoptimized
      className={`object-contain ${className ?? ""}`}
    />
  );
}
