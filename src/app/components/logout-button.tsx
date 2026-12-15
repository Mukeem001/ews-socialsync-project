"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, LogOut } from "lucide-react";

const backendUrl =
  process.env.NEXT_PUBLIC_BACKEND_URL ??
  "https://socialsync-backend-lza0.onrender.com";

export default function LogoutButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function logout() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(
        `${backendUrl.replace(/\/+$/, "")}/api/auth/logout`,
        {
          method: "POST",
          credentials: "include",
        },
      );
      if (!response.ok) {
        const payload: unknown = await response.json().catch(() => null);
        const message =
          typeof payload === "object" &&
          payload !== null &&
          "error" in payload &&
          typeof payload.error === "string"
            ? payload.error
            : "Unable to log out. Please try again.";
        setError(message);
        return;
      }

      window.dispatchEvent(new Event("socialsync:auth-changed"));
      router.replace("/");
      router.refresh();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to log out. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => void logout()}
        disabled={loading}
        className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-gray-500 transition hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? (
          <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />
        ) : (
          <LogOut size={18} aria-hidden="true" />
        )}
        {loading ? "Logging out…" : "Log out"}
      </button>
      {error && (
        <p role="alert" className="px-3 pt-1 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
