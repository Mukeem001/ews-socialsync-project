import type { ReactNode } from "react";
import ClientProfileSwitcher from "./client-profile-switcher";

interface DashboardTopbarProps {
  title?: string;
  description?: string;
  actions?: ReactNode;
}

export default function DashboardTopbar({
  title,
  description,
  actions,
}: DashboardTopbarProps) {
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-gray-200 bg-white/95 px-3 backdrop-blur sm:h-[76px] sm:px-5 md:px-8">
      <div className="min-w-0 pl-12 lg:pl-0 max-sm:flex-none sm:flex-1">
        {title && (
          <>
            <h1 className="truncate text-lg font-bold">{title}</h1>
            {description && (
              <p className="hidden truncate text-xs text-gray-400 sm:block">
                {description}
              </p>
            )}
          </>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        {actions}
      </div>
      <ClientProfileSwitcher />
    </header>
  );
}
