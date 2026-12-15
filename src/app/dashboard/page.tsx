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
            title="Dashboard"
            description="Manage your social media presence"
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

          <div className="mx-auto max-w-[1400px] space-y-6 p-4 sm:p-5 md:p-7">
            <DashboardData>
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
                <SocialAccountCards />

                <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
                  <h2 className="font-semibold">Quick actions</h2>
                  <p className="mt-1 text-xs text-gray-400">
                    What would you like to do?
                  </p>

                  <div className="mt-4 space-y-2.5">
                    <Link
                      href="/create-post"
                      className="flex w-full items-center gap-2.5 rounded-lg bg-gray-50 p-2.5 text-left transition hover:bg-indigo-50"
                    >
                      <div className="rounded-md bg-white p-1.5 text-indigo-600 shadow-sm">
                        <PlusSquare size={17} />
                      </div>
                      <div>
                        <p className="text-sm font-semibold">Create Post</p>
                        <p className="text-xs text-gray-500">
                          Publish new content
                        </p>
                      </div>
                      <ArrowUpRight
                        size={16}
                        className="ml-auto text-gray-400"
                      />
                    </Link>

                    <Link
                      href="/calendar"
                      className="flex w-full items-center gap-2.5 rounded-lg bg-gray-50 p-2.5 text-left transition hover:bg-indigo-50"
                    >
                      <div className="rounded-md bg-white p-1.5 text-indigo-600 shadow-sm">
                        <CalendarDays size={17} />
                      </div>
                      <div>
                        <p className="text-sm font-semibold">Schedule Post</p>
                        <p className="text-xs text-gray-500">
                          Plan your content
                        </p>
                      </div>
                      <ArrowUpRight
                        size={16}
                        className="ml-auto text-gray-400"
                      />
                    </Link>

                    <Link
                      href="/ai-studio"
                      className="flex w-full items-center gap-2.5 rounded-lg bg-gray-50 p-2.5 text-left transition hover:bg-indigo-50"
                    >
                      <div className="rounded-md bg-white p-1.5 text-indigo-600 shadow-sm">
                        <FileText size={17} />
                      </div>
                      <div>
                        <p className="text-sm font-semibold">
                          AI Content Studio
                        </p>
                        <p className="text-xs text-gray-500">
                          Generate captions
                        </p>
                      </div>
                      <ArrowUpRight
                        size={16}
                        className="ml-auto text-gray-400"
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
