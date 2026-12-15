import Link from "next/link";
import {
  CalendarDays,
  ChartNoAxesCombined,
  FileText,
  HelpCircle,
  History,
  Image,
  LayoutDashboard,
  Menu,
  PlusSquare,
  Send,
  Settings,
  Share2,
} from "lucide-react";
import LogoutButton from "./logout-button";

export const dashboardNavigation = [
  { name: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { name: "Create Post", href: "/create-post", icon: PlusSquare },
  { name: "AI Content Studio", href: "/ai-studio", icon: FileText },
  { name: "Calendar", href: "/calendar", icon: CalendarDays },
  { name: "My Posts", href: "/my-posts", icon: Send },
  { name: "History", href: "/history", icon: History },
  { name: "Analytics", href: "/analytics", icon: ChartNoAxesCombined },
  { name: "Social Accounts", href: "/social-accounts", icon: Share2 },
  { name: "Media Library", href: "/media-library", icon: Image },
  { name: "Settings", href: "/settings", icon: Settings },
  { name: "Help & Support", href: "/support", icon: HelpCircle },
];

const sidebarNavigation = dashboardNavigation.filter(
  (item) => item.href !== "/ai-studio" && item.href !== "/calendar",
);
const workspaceNavigation = sidebarNavigation.filter(
  (item) => item.href !== "/settings" && item.href !== "/support",
);
const preferencesNavigation = sidebarNavigation.filter(
  (item) => item.href === "/settings" || item.href === "/support",
);

function NavigationLinks({ activeHref }: { activeHref: string }) {
  return (
    <>
      {sidebarNavigation.map((item) => {
        const Icon = item.icon;
        const isActive = item.href === activeHref;

        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={`flex items-center gap-2.5 rounded-lg border-l-2 px-3 py-2.5 text-[13px] font-medium transition ${
              isActive
                ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                : "border-transparent text-gray-500 hover:bg-gray-50 hover:text-gray-900"
            }`}
          >
            <Icon size={17} strokeWidth={1.8} />
            {item.name}
            {item.name === "Create Post" && (
              <span className="ml-auto rounded-md bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                New
              </span>
            )}
          </Link>
        );
      })}
    </>
  );
}

export default function DashboardSidebar({
  activeHref,
}: {
  activeHref: string;
}) {
  return (
    <>
      <aside className="sticky top-0 hidden h-screen w-[264px] shrink-0 flex-col overflow-y-auto border-r border-gray-200 bg-white px-4 py-5 lg:flex">
        <Link href="/dashboard" className="mb-7 flex items-center gap-2.5 px-1">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-200">
            <Share2 size={19} strokeWidth={2.2} />
          </div>
          <div>
            <span className="block text-[15px] font-bold tracking-tight text-gray-900">SocialSync</span>
            <span className="block text-[11px] text-gray-400">Social media workspace</span>
          </div>
        </Link>

        <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-gray-400">
          Workspace
        </p>
        <nav className="flex flex-col gap-0.5">
          {workspaceNavigation.map((item) => {
            const Icon = item.icon;
            const isActive = item.href === activeHref;

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`flex items-center gap-2.5 rounded-lg border-l-2 px-3 py-2.5 text-[13px] font-medium transition ${
                  isActive
                    ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                    : "border-transparent text-gray-500 hover:bg-gray-50 hover:text-gray-900"
                }`}
              >
                <Icon size={17} strokeWidth={1.8} />
                {item.name}
                {item.name === "Create Post" && (
                  <span className="ml-auto rounded-md bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                    New
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="mt-8">
          <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-gray-400">
            Preferences
          </p>
          <nav className="flex flex-col gap-0.5">
            {preferencesNavigation.map((item) => {
              const Icon = item.icon;
              const isActive = item.href === activeHref;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex items-center gap-2.5 rounded-lg border-l-2 px-3 py-2.5 text-[13px] font-medium transition ${
                    isActive
                      ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                      : "border-transparent text-gray-500 hover:bg-gray-50 hover:text-gray-900"
                  }`}
                >
                  <Icon size={17} strokeWidth={1.8} />
                  {item.name}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="mt-4">
          <LogoutButton />
        </div>

        <div className="mt-auto rounded-xl border border-gray-200 bg-gray-50 p-3.5">
          <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-white text-indigo-600 shadow-sm">
            <ChartNoAxesCombined size={17} />
          </div>
          <h3 className="text-[13px] font-semibold">Grow with SocialSync</h3>
          <p className="mt-1 text-xs leading-5 text-gray-500">
            Manage all your social platforms from one place.
          </p>
        </div>
      </aside>

      <details className="fixed left-5 top-4 z-50 lg:hidden">
        <summary className="flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-600 shadow-sm transition hover:bg-gray-50 [&::-webkit-details-marker]:hidden">
          <Menu size={19} aria-hidden="true" />
          <span className="sr-only">Open navigation menu</span>
        </summary>
        <nav className="mt-2 flex max-h-[calc(100dvh-5rem)] w-[min(18rem,calc(100vw-2.5rem))] flex-col gap-0.5 overflow-y-auto rounded-2xl border border-gray-200 bg-white p-3 shadow-xl">
          <Link href="/dashboard" className="mb-2 flex items-center gap-2.5 px-2 py-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <Share2 size={17} />
            </span>
            <span className="text-sm font-bold">SocialSync</span>
          </Link>
          <NavigationLinks activeHref={activeHref} />
          <div className="mt-2 border-t border-gray-100 pt-2">
            <LogoutButton />
          </div>
        </nav>
      </details>
    </>
  );
}
