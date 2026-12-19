import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  apiRequest,
  getStoredProfileId,
  responseError,
  storeProfileId,
} from "./api";
import type { ClientProfile } from "./types";

interface WorkspaceContextValue {
  profiles: ClientProfile[];
  personalAccountCount: number;
  profileId: string | null;
  profileError: string;
  ready: boolean;
  selectProfile: (id: string | null) => Promise<void>;
  addProfile: (profile: ClientProfile) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function parseProfiles(value: unknown) {
  if (
    typeof value !== "object" ||
    value === null ||
    !("profiles" in value) ||
    !Array.isArray(value.profiles) ||
    !("personalAccountCount" in value) ||
    typeof value.personalAccountCount !== "number" ||
    !Number.isInteger(value.personalAccountCount) ||
    value.personalAccountCount < 0
  ) {
    return null;
  }
  const profiles: ClientProfile[] = [];
  for (const profile of value.profiles) {
    if (
      typeof profile !== "object" ||
      profile === null ||
      !("id" in profile) ||
      typeof profile.id !== "string" ||
      !("name" in profile) ||
      typeof profile.name !== "string" ||
      !("accountCount" in profile) ||
      typeof profile.accountCount !== "number" ||
      !Number.isInteger(profile.accountCount) ||
      profile.accountCount < 0
    ) {
      return null;
    }
    profiles.push({
      id: profile.id,
      name: profile.name,
      accountCount: profile.accountCount,
    });
  }
  return {
    profiles,
    personalAccountCount: value.personalAccountCount,
  };
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [profiles, setProfiles] = useState<ClientProfile[]>([]);
  const [personalAccountCount, setPersonalAccountCount] = useState(0);
  const [profileId, setProfileId] = useState<string | null>(null);
  const [profileError, setProfileError] = useState("");
  const [ready, setReady] = useState(false);

  const loadProfiles = useCallback(async () => {
    setProfileError("");
    try {
      const savedId = await getStoredProfileId();
      const response = await apiRequest("/api/client-profiles", {
        cache: "no-store",
      });
      if (!response.ok) throw new Error(await responseError(response));
      const result = parseProfiles(await response.json());
      if (!result) throw new Error("SocialSync returned an invalid profile list.");
      const selectedId = result.profiles.some(
        (profile) => profile.id === savedId,
      )
        ? savedId
        : null;
      setProfiles(result.profiles);
      setPersonalAccountCount(result.personalAccountCount);
      setProfileId(selectedId);
      if (selectedId !== savedId) await storeProfileId(null);
    } catch (requestError) {
      setProfileError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load your profiles.",
      );
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => void loadProfiles());
  }, [loadProfiles]);

  const selectProfile = useCallback(async (id: string | null) => {
    await storeProfileId(id);
    setProfileId(id);
  }, []);

  const addProfile = useCallback((profile: ClientProfile) => {
    setProfiles((current) =>
      current.some((item) => item.id === profile.id)
        ? current
        : [...current, profile],
    );
  }, []);

  const value = useMemo(
    () => ({
      profiles,
      personalAccountCount,
      profileId,
      profileError,
      ready,
      selectProfile,
      addProfile,
    }),
    [
      profiles,
      personalAccountCount,
      profileId,
      profileError,
      ready,
      selectProfile,
      addProfile,
    ],
  );

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error("useWorkspace must be used within a WorkspaceProvider.");
  }
  return context;
}
