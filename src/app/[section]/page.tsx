import Link from "next/link";
import { notFound } from "next/navigation";
import DashboardSidebar, {
  dashboardNavigation,
} from "../components/dashboard-sidebar";
import MyPostsView from "../components/my-posts-view";
import DashboardTopbar from "../components/dashboard-topbar";
import { Plus } from "lucide-react";

const placeholderSections = dashboardNavigation.filter(
  (item) => item.href !== "/dashboard" && item.href !== "/create-post"
);

export function generateStaticParams() {
  return placeholderSections.map((item) => ({
    section: item.href.slice(1),
  }));
}

export default async function SectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  const currentSection = placeholderSections.find(
    (item) => item.href === `/${section}`
  );

  if (!currentSection) {
    notFound();
  }

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="flex min-h-screen">
        <DashboardSidebar activeHref={currentSection.href} />
        <div className="min-w-0 flex-1">
          <DashboardTopbar
            title={section === "my-posts" ? currentSection.name : undefined}
            actions={
              section === "my-posts" ? (
                <Link
                  href="/create-post"
                  aria-label="Create post"
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-indigo-600 px-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 sm:px-4"
                >
                  <Plus size={18} />
                  <span className="hidden sm:inline">Create post</span>
                </Link>
              ) : undefined
            }
          />
          <section className="p-5 md:p-8">
            <div className="mx-auto max-w-[1500px]">
              {section === "my-posts" ? (
                <MyPostsView />
              ) : (
                <>
                  <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
                    {currentSection.name}
                  </h1>
                  <p className="mt-2 text-sm text-gray-500">
                    This page is ready. We can add its features when they are needed.
                  </p>
                  <div className="mt-8 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
                    <h2 className="font-semibold">Coming soon</h2>
                    <p className="mt-2 text-sm text-gray-500">
                      Start by creating a post, or come back here as this section is
                      built out.
                    </p>
                    <Link
                      href="/create-post"
                      className="mt-5 inline-flex rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
                    >
                      Create a post
                    </Link>
                  </div>
                </>
              )}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
