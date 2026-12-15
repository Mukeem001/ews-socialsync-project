"use client";

import { useEffect, useState } from "react";

type ConnectionState =
  | "checking"
  | "connected"
  | "database-offline"
  | "backend-offline";

const backendUrl =
  process.env.NEXT_PUBLIC_BACKEND_URL ??
  "https://socialsync-backend-lza0.onrender.com";

export default function BackendConnectionStatus() {
  const [state, setState] = useState<ConnectionState>("checking");
  const [errorMessage, setErrorMessage] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let isCurrentRequest = true;

    async function checkBackend() {
      try {
        const response = await fetch(
          `${backendUrl.replace(/\/+$/, "")}/api/health`,
          { cache: "no-store" },
        );
        if (!isCurrentRequest) {
          return;
        }

        const body: unknown = await response.json();
        if (!isCurrentRequest) {
          return;
        }

        if (
          typeof body !== "object" ||
          body === null ||
          !("status" in body) ||
          !("database" in body) ||
          (body.status !== "ok" && body.status !== "degraded") ||
          (body.database !== "connected" && body.database !== "disconnected")
        ) {
          throw new Error("Backend returned an unexpected health response.");
        }

        if (response.ok && body.status === "ok" && body.database === "connected") {
          setState("connected");
          setErrorMessage("");
        } else {
          setState("database-offline");
          setErrorMessage("MongoDB is not connected.");
        }
      } catch (error) {
        if (!isCurrentRequest) {
          return;
        }
        setState("backend-offline");
        setErrorMessage(
          error instanceof Error ? error.message : "Health check failed.",
        );
      }
    }

    void checkBackend();
    return () => {
      isCurrentRequest = false;
    };
  }, [retryCount]);

  const label =
    state === "checking"
      ? "Connecting to backend"
      : state === "connected"
        ? "Backend connected"
        : state === "database-offline"
          ? "Database offline"
          : "Backend offline";

  return (
    <button
      type="button"
      onClick={() => {
        setState("checking");
        setRetryCount((count) => count + 1);
      }}
      disabled={state === "checking"}
      aria-label={label}
      title={
        state === "database-offline" || state === "backend-offline"
          ? `${errorMessage} Click to retry.`
          : label
      }
      className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-2.5 py-1 text-[11px] font-medium text-gray-600 transition hover:bg-gray-50 disabled:cursor-wait"
    >
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 rounded-full ${
          state === "connected"
            ? "bg-green-500"
            : state === "database-offline" || state === "backend-offline"
              ? "bg-red-500"
              : "animate-pulse bg-amber-500"
        }`}
      />
      {label}
    </button>
  );
}
