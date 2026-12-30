import Link from "next/link";
import DashboardSidebar from "../components/dashboard-sidebar";
import DashboardData from "../components/dashboard-data";
import SocialAccountCards from "../components/social-account-cards";
import DashboardTopbar from "../components/dashboard-topbar";
import {
  PlusSquare,
  CalendarDays,
  Bell,
  Plus,
  ArrowUpRight,
  FileText,
} from "lucide-react";

export default function DashboardPage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="flex min-h-screen">
        <DashboardSidebar activeHref="/dashboard" />

        <section className="min-w-0 flex-1">
          <DashboardTopbar
            title="Overview"
            description="Your social workspace at a glance"
            actions={
              <>
                <Link
                  href="/create-post"
                  aria-label="Create new post"
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-indigo-600 px-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 sm:px-4"
                >
                  <Plus size={18} />
                  <span className="hidden sm:inline">Create New Post</span>
                </Link>

                <button
                  type="button"
                  aria-label="Notifications"
                  className="relative hidden rounded-xl border border-gray-200 p-2.5 text-gray-500 hover:bg-gray-50 sm:block"
                >
                  <Bell size={19} />
                  <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-500 ring-2 ring-white" />
                </button>
              </>
            }
          />

          <div className="mx-auto max-w-[1400px] space-y-5 p-4 sm:p-5 md:space-y-6 md:p-7">
            <section className="relative isolate overflow-hidden rounded-[24px] bg-gradient-to-br from-[#30215F] via-[#49358F] to-[#6247C7] text-white shadow-[0_20px_48px_-30px_rgba(56,39,120,0.7)]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-20 -top-32 -z-10 h-80 w-80 rounded-full border-[42px] border-white/[0.07] max-sm:-right-16 max-sm:-top-24 max-sm:h-56 max-sm:w-56 max-sm:border-[30px]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-32 right-[27%] -z-10 h-60 w-60 rounded-full bg-white/[0.035] max-sm:hidden"
              />
              <div className="relative flex min-h-0 items-center px-5 py-5 sm:min-h-[224px] sm:px-9 sm:py-10">
                <div className="max-w-2xl">
                  <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/65">
                    SocialSync / Overview
                  </p>
                  <h2 className="mt-2 text-2xl font-bold leading-[1.12] tracking-[-0.04em] sm:mt-3 sm:text-[40px]">
                    Your social presence,
                    <span className="block text-[#C8BBFF]">all in sync.</span>
                  </h2>
                  <p className="mt-2 max-w-lg text-xs leading-5 text-white/70 sm:mt-3 sm:text-sm sm:leading-6">
                    A clear view of your channels, content, and what needs your attention.
                  </p>
                </div>
              </div>
            </section>

            <DashboardData>
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
                <SocialAccountCards />

                <div className="relative overflow-hidden rounded-2xl border border-[#E6E3EF] bg-white p-4 shadow-[0_12px_34px_-28px_rgba(45,34,94,0.4)] sm:p-5">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-[#F3EFFF]"
                  />
                  <div className="relative flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#6547F5]">
                        Shortcuts
                      </p>
                      <h2 className="mt-1 text-base font-bold tracking-tight text-[#19172A]">
                        Quick actions
                      </h2>
                      <p className="mt-1 text-xs text-[#77748A]">
                        Pick up where you want to go
                      </p>
                    </div>
                  </div>

                  <div className="relative mt-4 space-y-2.5">
                    <Link
                      href="/create-post"
                      className="group flex w-full items-center gap-3 rounded-xl border border-[#ECE7FB] bg-[#F8F6FF] p-3 text-left text-[#252238] transition hover:-translate-y-0.5 hover:border-[#6547F5] hover:bg-[#6547F5] hover:text-white hover:shadow-[0_8px_20px_-12px_rgba(101,71,245,0.5)] focus-visible:border-[#6547F5] focus-visible:bg-[#6547F5] focus-visible:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6547F5]"
                    >
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white text-[#6547F5] shadow-sm ring-1 ring-[#ECE7FB] transition group-hover:bg-white/15 group-hover:text-white group-hover:ring-white/20 group-focus-visible:bg-white/15 group-focus-visible:text-white group-focus-visible:ring-white/20">
                        <PlusSquare size={18} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold transition-colors group-hover:text-white group-focus-visible:text-white">
                          Create a post
                        </p>
                        <p className="text-xs text-gray-500 transition-colors group-hover:text-white/75 group-focus-visible:text-white/75">
                          Publish new content
                        </p>
                      </div>
                      <ArrowUpRight
                        size={16}
                        className="ml-auto shrink-0 text-gray-400 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-white group-focus-visible:text-white"
                      />
                    </Link>

                    <Link
                      href="/calendar"
                      className="group flex w-full items-center gap-3 rounded-xl border border-[#E7EDF5] bg-[#F8FAFD] p-3 text-left transition hover:-translate-y-0.5 hover:border-[#6547F5] hover:bg-[#6547F5] hover:text-white hover:shadow-[0_8px_20px_-12px_rgba(101,71,245,0.5)] focus-visible:border-[#6547F5] focus-visible:bg-[#6547F5] focus-visible:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6547F5]"
                    >
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white text-sky-700 shadow-sm ring-1 ring-sky-100 transition group-hover:bg-white/15 group-hover:text-white group-hover:ring-white/20 group-focus-visible:bg-white/15 group-focus-visible:text-white group-focus-visible:ring-white/20">
                        <CalendarDays size={18} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold transition-colors group-hover:text-white group-focus-visible:text-white">
                          Schedule Post
                        </p>
                        <p className="text-xs text-gray-500 transition-colors group-hover:text-white/75 group-focus-visible:text-white/75">
                          Plan your content
                        </p>
                      </div>
                      <ArrowUpRight
                        size={16}
                        className="ml-auto shrink-0 text-gray-400 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-white group-focus-visible:text-white"
                      />
                    </Link>

                    <Link
                      href="/ai-studio"
                      className="group flex w-full items-center gap-3 rounded-xl border border-[#ECE8F7] bg-[#FBFAFE] p-3 text-left transition hover:-translate-y-0.5 hover:border-[#6547F5] hover:bg-[#6547F5] hover:text-white hover:shadow-[0_8px_20px_-12px_rgba(101,71,245,0.5)] focus-visible:border-[#6547F5] focus-visible:bg-[#6547F5] focus-visible:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6547F5]"
                    >
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white text-violet-700 shadow-sm ring-1 ring-violet-100 transition group-hover:bg-white/15 group-hover:text-white group-hover:ring-white/20 group-focus-visible:bg-white/15 group-focus-visible:text-white group-focus-visible:ring-white/20">
                        <FileText size={18} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold transition-colors group-hover:text-white group-focus-visible:text-white">
                          AI Content Studio
                        </p>
                        <p className="text-xs text-gray-500 transition-colors group-hover:text-white/75 group-focus-visible:text-white/75">
                          Generate captions
                        </p>
                      </div>
                      <ArrowUpRight
                        size={16}
                        className="ml-auto shrink-0 text-gray-400 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-white group-focus-visible:text-white"
                      />
                    </Link>
                  </div>
                </div>
              </div>
            </DashboardData>

            <footer className="flex flex-col justify-between gap-2 border-t border-gray-200 pt-5 text-xs text-gray-400 sm:flex-row">
              <p>© 2026 SocialSync. All rights reserved.</p>
              <p>Made for smarter social media management.</p>
            </footer>
          </div>
        </section>
      </div>
    </main>
  );
}
