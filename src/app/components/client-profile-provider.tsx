"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import {
  getSelectedClientProfileId,
  selectedClientProfileStorageKey,
} from "../lib/client-profile-api";

export interface ClientProfile {
  id: string;
  name: string;
  accountCount: number;
}

type LoadState = "loading" | "loaded" | "error";

interface ProfileList {
  profiles: ClientProfile[];
  personalAccountCount: number;
}

interface ClientProfileContextValue extends ProfileList {
  activeProfileId: string | null;
  loadState: LoadState;
  loadError: string;
  refreshProfiles: (showLoading?: boolean) => Promise<void>;
}

const ClientProfileContext = createContext<ClientProfileContextValue | null>(
  null,
);

const backendUrl =
  process.env.NEXT_PUBLIC_BACKEND_URL ??
  "https://socialsync-backend-lza0.onrender.com";

function isCount(value: unknown): value is number {
  return Number.isInteger(value) && typeof value === "number" && value >= 0;
}

export function parseClientProfile(value: unknown): ClientProfile | null {
  if (
    typeof value !== "object" ||
    value === null ||
    !("id" in value) ||
    typeof value.id !== "string" ||
    !("name" in value) ||
    typeof value.name !== "string" ||
    !("accountCount" in value) ||
    !isCount(value.accountCount)
  ) {
    return null;
  }
  return {
    id: value.id,
    name: value.name,
    accountCount: value.accountCount,
  };
}

function parseProfileList(value: unknown): ProfileList | null {
  if (
    typeof value !== "object" ||
    value === null ||
    !("profiles" in value) ||
    !Array.isArray(value.profiles) ||
    !("personalAccountCount" in value) ||
    !isCount(value.personalAccountCount)
  ) {
    return null;
  }
  const profiles = value.profiles.map(parseClientProfile);
  if (profiles.some((profile) => profile === null)) return null;
  return {
    profiles: profiles.filter(
      (profile): profile is ClientProfile => profile !== null,
    ),
    personalAccountCount: value.personalAccountCount,
  };
}

export async function getClientProfileErrorMessage(response: Response) {
  const payload: unknown = await response.json().catch(() => null);
  if (
    typeof payload === "object" &&
    payload !== null &&
    "error" in payload &&
    typeof payload.error === "string"
  ) {
    return payload.error;
  }
  return `Request failed (${response.status}).`;
}

export function ClientProfileProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isPublicRoute = pathname === "/" || pathname === "/login";
  const [profiles, setProfiles] = useState<ClientProfile[]>([]);
  const [personalAccountCount, setPersonalAccountCount] = useState(0);
  const [activeProfileId, setActiveProfileId] = useState<string | null>(null);
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [loadError, setLoadError] = useState("");
  const didInitialize = useRef(false);

  const refreshProfiles = useCallback(async (showLoading = true) => {
    if (showLoading) setLoadState("loading");
    setLoadError("");

    try {
      const response = await fetch(
        `${backendUrl.replace(/\/+$/, "")}/api/client-profiles`,
        { credentials: "include", cache: "no-store" },
      );
      if (!response.ok) {
        throw new Error(await getClientProfileErrorMessage(response));
      }

      const profileList = parseProfileList(await response.json());
      if (!profileList) {
        throw new Error("The backend returned an invalid client profile list.");
      }

      setProfiles(profileList.profiles);
      setPersonalAccountCount(profileList.personalAccountCount);
      setLoadState("loaded");

      const selectedId = getSelectedClientProfileId();
      if (
        selectedId &&
        !profileList.profiles.some((profile) => profile.id === selectedId)
      ) {
        window.sessionStorage.removeItem(selectedClientProfileStorageKey);
        window.location.reload();
      }
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : "Unable to load client profiles.",
      );
      setLoadState("error");
    }
  }, []);

  useEffect(() => {
    if (isPublicRoute) {
      didInitialize.current = false;
      return;
    }
    if (didInitialize.current) return;
    didInitialize.current = true;
    setActiveProfileId(getSelectedClientProfileId());
    void refreshProfiles();
  }, [isPublicRoute, refreshProfiles]);

  useEffect(() => {
    function handleProfilesChanged() {
      if (isPublicRoute) return;
      void refreshProfiles(false);
    }

    window.addEventListener(
      "socialsync:accounts-changed",
      handleProfilesChanged,
    );
    window.addEventListener("socialsync:auth-changed", handleProfilesChanged);
    return () => {
      window.removeEventListener(
        "socialsync:accounts-changed",
        handleProfilesChanged,
      );
      window.removeEventListener(
        "socialsync:auth-changed",
        handleProfilesChanged,
      );
    };
  }, [isPublicRoute, refreshProfiles]);

  const value = useMemo(
    () => ({
      profiles,
      personalAccountCount,
      activeProfileId,
      loadState,
      loadError,
      refreshProfiles,
    }),
    [
      profiles,
      personalAccountCount,
      activeProfileId,
      loadState,
      loadError,
      refreshProfiles,
    ],
  );

  return (
    <ClientProfileContext.Provider value={value}>
      {children}
    </ClientProfileContext.Provider>
  );
}

export function useClientProfiles() {
  const context = useContext(ClientProfileContext);
  if (!context) {
    throw new Error(
      "useClientProfiles must be used within a ClientProfileProvider.",
    );
  }
  return context;
}
