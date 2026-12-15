"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type AuthMode = "login" | "register";

const backendUrl =
  process.env.NEXT_PUBLIC_BACKEND_URL ??
  "https://socialsync-backend-lza0.onrender.com";

function safeNextPath() {
  const requestedPath = new URLSearchParams(window.location.search).get("next");
  if (!requestedPath?.startsWith("/") || requestedPath.startsWith("//")) {
    return "/dashboard";
  }

  const destination = new URL(requestedPath, window.location.origin);
  return destination.origin === window.location.origin
    ? `${destination.pathname}${destination.search}${destination.hash}`
    : "/dashboard";
}

export default function AuthForm({
  initialMode = "login",
  variant = "page",
  titleId,
}: {
  initialMode?: AuthMode;
  variant?: "page" | "modal";
  titleId?: string;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [pending, setPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setErrorMessage("");

    const formData = new FormData(event.currentTarget);
    const payload = {
      ...(mode === "register"
        ? { name: String(formData.get("name") ?? "") }
        : {}),
      email: String(formData.get("email") ?? ""),
      password: String(formData.get("password") ?? ""),
    };

    try {
      const response = await fetch(
        `${backendUrl.replace(/\/+$/, "")}/api/auth/${mode}`,
        {
          method: "POST",
          credentials: "include",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        },
      );

      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const message =
          typeof result === "object" &&
          result !== null &&
          "error" in result &&
          typeof result.error === "string"
            ? result.error
            : "Unable to authenticate. Please try again.";
        setErrorMessage(message);
        return;
      }

      window.dispatchEvent(new Event("socialsync:auth-changed"));
      router.replace(safeNextPath());
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to reach the SocialSync backend.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <div
      className={`w-full max-w-md rounded-2xl p-6 sm:p-8 ${
        variant === "modal"
          ? "border-0 bg-transparent shadow-none backdrop-blur-none"
          : "border border-gray-200 bg-white shadow-sm"
      }`}
    >
      <Link
        href="/"
        className="text-sm font-semibold text-indigo-600 hover:text-indigo-700"
      >
        SocialSync
      </Link>
      <h1
        id={titleId}
        className="mt-5 text-2xl font-bold tracking-tight text-gray-900"
      >
        {mode === "login" ? "Welcome back" : "Create your account"}
      </h1>
      <p className="mt-2 text-sm text-gray-500">
        {mode === "login"
          ? "Sign in to connect your social accounts."
          : "Create an account to start managing your social channels."}
      </p>

      <form className="mt-6 space-y-4" onSubmit={submit}>
        {mode === "register" && (
          <label className="block text-sm font-medium text-gray-700">
            Name
            <input
              name="name"
              type="text"
              autoComplete="name"
              required
              maxLength={80}
              className="mt-1.5 w-full rounded-lg border border-gray-300 bg-white/70 px-3 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
            />
          </label>
        )}
        <label className="block text-sm font-medium text-gray-700">
          Email
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            className="mt-1.5 w-full rounded-lg border border-gray-300 bg-white/70 px-3 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
          />
        </label>
        <label className="block text-sm font-medium text-gray-700">
          Password
          <input
            name="password"
            type="password"
            autoComplete={
              mode === "login" ? "current-password" : "new-password"
            }
            required
            minLength={12}
            maxLength={72}
            className="mt-1.5 w-full rounded-lg border border-gray-300 bg-white/70 px-3 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
          />
          {mode === "register" && (
            <span className="mt-1 block text-xs text-gray-400">
              Use at least 12 characters.
            </span>
          )}
        </label>

        {errorMessage && (
          <p
            role="alert"
            className="rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {errorMessage}
          </p>
        )}

        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-wait disabled:opacity-60"
        >
          {pending
            ? "Please wait…"
            : mode === "login"
              ? "Sign in"
              : "Create account"}
        </button>
      </form>

      <p className="mt-5 text-center text-sm text-gray-500">
        {mode === "login" ? "New to SocialSync?" : "Already have an account?"}{" "}
        <button
          type="button"
          onClick={() => {
            setMode(mode === "login" ? "register" : "login");
            setErrorMessage("");
          }}
          className="font-semibold text-indigo-600 hover:text-indigo-700"
        >
          {mode === "login" ? "Create an account" : "Sign in"}
        </button>
      </p>
    </div>
  );
}
