import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  CalendarDays,
  Check,
  PanelsTopLeft,
  Share2,
  Sparkles,
} from "lucide-react";
import PlatformLogo from "./components/platform-logo";
import {
  LandingAuthProvider,
  LandingAuthTrigger,
} from "./components/landing-auth-modal";

type LandingSearchParams = {
  socialConnect?: string | string[];
  platform?: string | string[];
  reason?: string | string[];
  selectionId?: string | string[];
};

const oauthStatuses = new Set(["connected", "cancelled", "failed", "select"]);
const oauthPlatforms = new Set(["Facebook", "Instagram", "Threads"]);

function firstString(value: string | string[] | undefined) {
  return typeof value === "string" ? value : undefined;
}

export default async function LandingPage({
  searchParams,
}: {
  searchParams: Promise<LandingSearchParams>;
}) {
  const query = await searchParams;
  const socialConnect = firstString(query.socialConnect);

  if (socialConnect && oauthStatuses.has(socialConnect)) {
    const params = new URLSearchParams({ socialConnect });
    const platform = firstString(query.platform);
    const reason = firstString(query.reason);
    const selectionId = firstString(query.selectionId);

    if (platform && oauthPlatforms.has(platform)) {
      params.set("platform", platform);
    }
    if (reason) {
      params.set("reason", reason);
    }
    if (selectionId && /^[A-Za-z0-9_-]{43}$/.test(selectionId)) {
      params.set("selectionId", selectionId);
    }

    redirect(`/dashboard?${params.toString()}`);
  }

  return (
    <LandingAuthProvider>
      <main className="relative min-h-[100svh] overflow-hidden bg-[#F7F5FF] text-[#17152B]">
        <div
          aria-hidden="true"
          className="landing-orb pointer-events-none absolute -right-36 -top-40 h-[28rem] w-[28rem] rounded-full bg-[#E8E1FF] blur-3xl"
        />
        <div
          aria-hidden="true"
          className="landing-orb landing-orb-slow pointer-events-none absolute -bottom-48 left-[-10rem] h-[28rem] w-[28rem] rounded-full bg-[#EEE9FF] blur-3xl"
        />

        <header className="relative z-10 mx-auto flex h-[72px] max-w-[1320px] items-center justify-between px-5 sm:px-8 lg:px-10">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#6546F5] text-white shadow-md shadow-violet-200">
              <Share2 size={19} strokeWidth={2.2} />
            </span>
            <span className="text-base font-bold tracking-tight sm:text-[17px]">
              SocialSync
            </span>
          </Link>

          <nav
            aria-label="Account"
            className="landing-glass flex items-center gap-1 rounded-full border border-white/80 bg-white/55 p-1 shadow-lg backdrop-blur-xl sm:gap-2 sm:p-1.5"
          >
            <LandingAuthTrigger
              mode="login"
              className="whitespace-nowrap rounded-full px-2.5 py-2 text-xs font-semibold text-[#625E78] transition hover:bg-white/60 hover:text-[#17152B] sm:px-3 sm:text-sm"
            >
              Sign in
            </LandingAuthTrigger>
            <LandingAuthTrigger
              mode="register"
              className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#6546F5] px-3 text-xs font-semibold text-white shadow-sm transition hover:bg-[#5638E7] sm:h-10 sm:gap-2 sm:px-4 sm:text-sm"
            >
              Get started
              <ArrowRight size={14} className="sm:h-4 sm:w-4" />
            </LandingAuthTrigger>
          </nav>
        </header>

        <section className="relative z-10 mx-auto flex min-h-[calc(100svh-72px)] max-w-[1320px] items-center px-5 pb-8 pt-5 sm:px-8 lg:px-10 lg:py-8">
          <div className="grid w-full items-center gap-10 lg:grid-cols-[0.92fr_1.08fr] lg:gap-12">
            <div className="mx-auto w-full max-w-[560px] lg:mx-0">
              <div className="landing-enter inline-flex items-center gap-2 rounded-full border border-white/90 bg-white/55 px-3 py-1.5 text-xs font-semibold text-[#6546F5] shadow-sm backdrop-blur-xl">
                <Sparkles size={14} />
                One workspace for all your socials
              </div>

              <h1 className="landing-enter landing-delay-1 mt-5 max-w-[540px] text-[clamp(2.5rem,5vw,4.25rem)] font-bold leading-[1.04] tracking-[-0.055em]">
                Your social media,
                <span className="block text-[#6546F5]">finally in sync.</span>
              </h1>

              <p className="landing-enter landing-delay-2 mt-5 max-w-[465px] text-[15px] leading-7 text-[#77738D] sm:text-base">
                Create better content, plan your posts, and manage every channel
                from one clear, calm workspace.
              </p>

              <div className="landing-enter landing-delay-3 mt-7 flex flex-wrap items-center gap-3">
                <LandingAuthTrigger
                  mode="register"
                  className="inline-flex h-12 items-center gap-2 rounded-xl bg-[#6546F5] px-5 text-sm font-semibold text-white shadow-lg shadow-violet-300/50 transition duration-300 hover:-translate-y-0.5 hover:bg-[#5638E7] hover:shadow-xl hover:shadow-violet-300/60"
                >
                  Start creating for free
                  <ArrowRight size={17} />
                </LandingAuthTrigger>
                <LandingAuthTrigger
                  mode="login"
                  className="landing-glass inline-flex h-12 items-center rounded-xl border border-white/80 bg-white/55 px-5 text-sm font-semibold text-[#514D65] backdrop-blur-xl transition duration-300 hover:-translate-y-0.5 hover:border-white"
                >
                  Sign in
                </LandingAuthTrigger>
              </div>

              <div className="landing-enter landing-delay-4 mt-8 grid max-w-[500px] grid-cols-3 gap-3 border-t border-[#E8E4F1] pt-5">
                <div className="flex items-start gap-2">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-[#6546F5] shadow-sm">
                    <Sparkles size={15} />
                  </span>
                  <span className="text-xs font-medium leading-5 text-[#6D6981] sm:text-sm">
                    AI captions
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-[#6546F5] shadow-sm">
                    <CalendarDays size={15} />
                  </span>
                  <span className="text-xs font-medium leading-5 text-[#6D6981] sm:text-sm">
                    Post planning
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-[#6546F5] shadow-sm">
                    <PanelsTopLeft size={15} />
                  </span>
                  <span className="text-xs font-medium leading-5 text-[#6D6981] sm:text-sm">
                    All channels
                  </span>
                </div>
              </div>

              <div className="landing-enter landing-delay-4 mt-6 hidden items-center gap-3 text-xs text-[#8D899F] sm:flex">
                <span className="flex -space-x-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#F7F5FF] bg-[#FCE7F3] text-[#C13584]">
                    <PlatformLogo platform="Instagram" size={14} />
                  </span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#F7F5FF] bg-[#E8F0FE] text-[#1877F2]">
                    <PlatformLogo platform="Facebook" size={14} />
                  </span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#F7F5FF] bg-[#E7F3FF] text-[#0A66C2]">
                    <PlatformLogo platform="LinkedIn" size={14} />
                  </span>
                </span>
                <span>Made for creators, brands, and growing teams</span>
              </div>
            </div>

            <div className="landing-enter landing-delay-2 relative mx-auto hidden w-full max-w-[590px] lg:block">
              <div className="landing-glass landing-float absolute -left-8 top-16 z-10 flex items-center gap-2 rounded-xl border border-white/80 bg-white/55 px-3.5 py-3 backdrop-blur-xl">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F0ECFF] text-[#6546F5]">
                  <Check size={17} />
                </span>
                <span>
                  <span className="block text-xs font-semibold">Ready to publish</span>
                  <span className="mt-0.5 block text-[10px] text-[#9290A3]">
                    Your channels are in sync
                  </span>
                </span>
              </div>

              <div className="landing-float landing-glass landing-glass-shine relative rounded-[28px] border border-white/80 bg-white/60 p-3 shadow-[0_32px_100px_-42px_rgba(70,50,145,0.35)] backdrop-blur-2xl">
                <div className="flex items-center justify-between border-b border-[#F0EDF6] px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F0ECFF] text-[#6546F5]">
                      <PanelsTopLeft size={16} />
                    </span>
                    <div>
                      <p className="text-xs font-bold text-[#27243D]">
                        Content workspace
                      </p>
                      <p className="mt-0.5 text-[10px] text-[#9290A3]">
                        Your next post, made simple
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-[#F4F1FF] px-2.5 py-1 text-[10px] font-semibold text-[#6546F5]">
                    Draft
                  </span>
                </div>

                <div className="grid gap-3 p-3 sm:grid-cols-[1.05fr_0.95fr]">
                  <div className="relative flex min-h-[285px] flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-br from-[#DCCBFF] via-[#C4B5FD] to-[#9C8AF4] p-5">
                    <div className="absolute -right-8 top-7 h-40 w-40 rounded-full border-[22px] border-white/15" />
                    <div className="absolute -bottom-16 -left-8 h-48 w-48 rounded-full bg-[#6E54D8]/25 blur-xl" />
                    <div className="relative flex items-center justify-between">
                      <span className="rounded-full bg-white/30 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur">
                        MEDIA PREVIEW
                      </span>
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/25 text-white backdrop-blur">
                        <PlatformLogo platform="Instagram" size={15} />
                      </span>
                    </div>
                    <div className="relative">
                      <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/30 bg-white/20 text-white backdrop-blur">
                        <Share2 size={25} />
                      </div>
                      <p className="text-lg font-semibold leading-tight text-white">
                        Create something
                        <br />
                        worth sharing.
                      </p>
                      <p className="mt-2 text-xs text-white/75">
                        One idea, ready for every channel
                      </p>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-white/80 bg-white/55 p-4 shadow-sm backdrop-blur-xl">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-[#39354F]">
                        Post preview
                      </p>
                      <span className="flex items-center gap-1 text-[10px] font-medium text-[#9290A3]">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                        Live preview
                      </span>
                    </div>
                    <div className="mt-4 flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EEE9FF] text-[#6546F5]">
                        <Share2 size={14} />
                      </span>
                      <span>
                        <span className="block text-[11px] font-semibold text-[#39354F]">
                          Your brand
                        </span>
                        <span className="block text-[10px] text-[#9290A3]">
                          Posting to your channels
                        </span>
                      </span>
                    </div>
                    <p className="mt-4 text-[11px] leading-[1.65] text-[#68647B]">
                      A little inspiration for your next big idea. Create,
                      customize, and share it with the people who matter.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {["#YourBrand", "#SocialMedia", "#Create"].map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md bg-[#F1EEFA] px-2 py-1 text-[9px] font-medium text-[#756E91]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                    <div className="mt-5 border-t border-[#EEEAF4] pt-3">
                      <p className="mb-2 text-[9px] font-semibold uppercase tracking-[0.12em] text-[#A19DAF]">
                        Selected channels
                      </p>
                      <div className="flex items-center gap-2">
                        {(["Instagram", "Facebook", "LinkedIn"] as const).map(
                          (platform) => (
                            <span
                              key={platform}
                              className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#EAE7F2] bg-white text-[#706A86]"
                            >
                              <PlatformLogo platform={platform} size={14} />
                            </span>
                          ),
                        )}
                        <span className="text-[10px] font-medium text-[#9290A3]">
                          + more
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-[#F0EDF6] px-4 py-3">
                  <span className="flex items-center gap-1.5 text-[10px] text-[#9290A3]">
                    <CalendarDays size={13} />
                    Plan when to publish
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#6546F5] px-3 py-2 text-[10px] font-semibold text-white">
                    Continue to editor
                    <ArrowRight size={13} />
                  </span>
                </div>
              </div>

              <div className="absolute -bottom-5 -right-5 -z-10 h-40 w-40 rounded-full bg-[#C7B8FF]/45 blur-2xl" />
            </div>
          </div>
        </section>
      </main>
    </LandingAuthProvider>
  );
}
