"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  BriefcaseBusiness,
  Building2,
  Check,
  ChevronDown,
  LoaderCircle,
  Mail,
  Plus,
  Search,
  UserRound,
  X,
} from "lucide-react";
import {
  selectedClientProfileStorageKey,
} from "../lib/client-profile-api";
import {
  getClientProfileErrorMessage,
  parseClientProfile,
  useClientProfiles,
} from "./client-profile-provider";

const backendUrl =
  process.env.NEXT_PUBLIC_BACKEND_URL ??
  "https://socialsync-backend-lza0.onrender.com";


function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();
}

export default function ClientProfileSwitcher() {
  const searchId = useId();
  const {
    profiles,
    personalAccountCount,
    activeProfileId,
    loadState,
    loadError,
    refreshProfiles,
  } = useClientProfiles();
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [newProfileName, setNewProfileName] = useState("");
  const [newProfileEmail, setNewProfileEmail] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [createError, setCreateError] = useState("");
  const profileNameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isCreating) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    profileNameInputRef.current?.focus({ preventScroll: true });

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isSaving) {
        setIsCreating(false);
        setCreateError("");
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isCreating, isSaving]);

  function selectProfile(profileId: string | null) {
    if (profileId === activeProfileId) {
      setIsOpen(false);
      return;
    }
    if (profileId) {
      window.sessionStorage.setItem(selectedClientProfileStorageKey, profileId);
    } else {
      window.sessionStorage.removeItem(selectedClientProfileStorageKey);
    }
    window.location.reload();
  }

  function closeCreateModal() {
    if (isSaving) return;
    setIsCreating(false);
    setCreateError("");
    setNewProfileName("");
    setNewProfileEmail("");
  }

  async function createProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreateError("");
    setIsSaving(true);
    try {
      const response = await fetch(
        `${backendUrl.replace(/\/+$/, "")}/api/client-profiles`,
        {
          method: "POST",
          credentials: "include",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            name: newProfileName.trim(),
            contactEmail: newProfileEmail.trim(),
          }),
        },
      );
      if (!response.ok) {
        throw new Error(await getClientProfileErrorMessage(response));
      }

      const payload: unknown = await response.json();
      const profile =
        typeof payload === "object" && payload !== null && "profile" in payload
          ? parseClientProfile(payload.profile)
          : null;
      if (!profile) {
        throw new Error("The backend returned an invalid client profile.");
      }

      window.sessionStorage.setItem(
        selectedClientProfileStorageKey,
        profile.id,
      );
      window.location.reload();
    } catch (error) {
      setCreateError(
        error instanceof Error ? error.message : "Unable to create the profile.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  const activeProfile = profiles.find(
    (profile) => profile.id === activeProfileId,
  );
  const filteredProfiles = profiles.filter((profile) =>
    profile.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
  );

  return (
    <div className="relative z-[70] w-fit max-w-[8rem] sm:max-w-[15rem] max-sm:max-w-none">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        onClick={() => setIsOpen((open) => !open)}
        aria-label={`Switch profile. Current profile: ${activeProfile?.name ?? "Your account"}`}
        className={`flex w-full items-center gap-2 rounded-xl border px-2 py-1.5 text-left transition max-sm:gap-1.5 max-sm:border-slate-200 max-sm:bg-slate-50 ${
          isOpen
            ? "border-slate-200 bg-slate-50"
            : "border-transparent hover:border-slate-200 hover:bg-slate-50"
        }`}
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-700">
          {activeProfile ? (
            <span className="text-xs font-semibold">{initials(activeProfile.name)}</span>
          ) : (
            <UserRound size={16} />
          )}
        </span>
        <span className="min-w-0 flex-1 text-left max-sm:hidden">
          <span className="block truncate text-xs font-semibold text-slate-900 sm:text-sm">
            {activeProfile?.name ?? "Your account"}
          </span>
          <span className="hidden truncate text-[11px] text-slate-500 sm:block">
            {activeProfile ? "Client profile" : "Personal account"}
          </span>
        </span>
        <ChevronDown
          size={14}
          aria-hidden="true"
          className={`shrink-0 text-slate-400 transition ${isOpen ? "rotate-180 text-indigo-600" : ""}`}
        />
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Choose a client profile"
          className="absolute right-0 top-[calc(100%+0.5rem)] z-[70] flex max-h-[max(10rem,calc(100dvh-8rem))] w-[min(16rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg shadow-slate-900/10"
        >
          <div className="px-3 py-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold text-slate-700">
                Switch workspace
              </h2>
              <button
                type="button"
                aria-label="Close workspace menu"
                onClick={() => setIsOpen(false)}
                className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={14} />
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                setIsCreating(true);
              }}
              className="mt-1 flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold text-indigo-600 transition hover:bg-indigo-50 hover:text-indigo-700"
            >
              <Plus size={14} />
              Create new profile
            </button>
          </div>

          {profiles.length > 3 && (
            <label
              htmlFor={searchId}
              className="mx-2.5 mt-1 flex items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-2"
            >
              <Search size={15} className="shrink-0 text-slate-400" />
              <input
                id={searchId}
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search profiles"
                className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400"
              />
            </label>
          )}

          <div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-1.5 pb-1.5">
            {loadState === "loading" ? (
              <p className="flex items-center gap-2 px-2 py-3 text-xs text-slate-500">
                <LoaderCircle
                  size={14}
                  className="animate-spin text-indigo-600"
                />
                Loading profiles…
              </p>
            ) : loadState === "error" ? (
              <div className="rounded-lg bg-rose-50 p-2.5 text-xs text-rose-700">
                <p className="flex items-center gap-1.5">
                  <AlertCircle size={14} />
                  {loadError}
                </p>
                <button
                  type="button"
                  onClick={() => void refreshProfiles()}
                  className="mt-1.5 font-semibold underline"
                >
                  Try again
                </button>
              </div>
            ) : filteredProfiles.length === 0 ? (
              <p className="px-2 py-3 text-xs text-slate-500">
                {profiles.length === 0
                  ? "No client profiles yet."
                  : "No profiles match your search."}
              </p>
            ) : (
              filteredProfiles.map((profile) => (
                <button
                  key={profile.id}
                  type="button"
                  aria-pressed={profile.id === activeProfileId}
                  onClick={() => selectProfile(profile.id)}
                  className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition ${
                    profile.id === activeProfileId
                      ? "bg-indigo-50"
                      : "hover:bg-slate-50"
                  }`}
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                      profile.id === activeProfileId
                        ? "bg-white text-indigo-700"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {initials(profile.name) || <BriefcaseBusiness size={15} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-slate-900">
                      {profile.name}
                    </span>
                    <span className="block text-xs text-slate-500">
                      {profile.accountCount} account
                      {profile.accountCount === 1 ? "" : "s"}
                    </span>
                  </span>
                  {profile.id === activeProfileId && (
                    <Check
                      size={16}
                      aria-hidden="true"
                      className="shrink-0 text-indigo-600"
                    />
                  )}
                </button>
              ))
            )}

          </div>
          <div className="shrink-0 border-t border-slate-100 px-1.5 py-1.5">
            <p className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
              Your account
            </p>
            <button
              type="button"
              aria-pressed={activeProfileId === null}
              onClick={() => selectProfile(null)}
              className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition ${
                activeProfileId === null
                  ? "bg-indigo-50"
                  : "hover:bg-slate-50"
              }`}
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                  activeProfileId === null
                    ? "bg-white text-indigo-700"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                <UserRound size={15} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-slate-900">
                  Personal
                </span>
                <span className="block text-xs text-slate-500">
                  {personalAccountCount} account
                  {personalAccountCount === 1 ? "" : "s"}
                </span>
              </span>
              {activeProfileId === null && (
                <Check
                  size={16}
                  aria-hidden="true"
                  className="shrink-0 text-indigo-600"
                />
              )}
            </button>
          </div>
        </div>
      )}

      {isCreating &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[3px]"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) closeCreateModal();
            }}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby={`${searchId}-title`}
              aria-describedby={`${searchId}-description`}
              aria-busy={isSaving}
              className="max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto overscroll-contain rounded-[28px] border border-white/60 bg-white shadow-[0_32px_100px_-24px_rgba(15,23,42,0.6)]"
            >
            <div className="relative overflow-hidden bg-gradient-to-br from-indigo-600 via-violet-600 to-purple-700 px-5 pb-5 pt-5 sm:px-7 sm:pb-6 sm:pt-6">
              <div
                aria-hidden="true"
                className="absolute -right-10 -top-20 h-52 w-52 rounded-full bg-white/10 blur-2xl"
              />
              <div
                aria-hidden="true"
                className="absolute -bottom-24 left-1/3 h-40 w-40 rounded-full bg-fuchsia-300/20 blur-2xl"
              />
              <div className="relative flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/15 text-white shadow-inner">
                    <BriefcaseBusiness size={20} />
                  </span>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-indigo-100">
                      Workspace setup
                    </p>
                    <h2
                      id={`${searchId}-title`}
                      className="mt-1 text-xl font-bold tracking-tight text-white sm:text-2xl"
                    >
                      Create new profile
                    </h2>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Close dialog"
                  onClick={closeCreateModal}
                  disabled={isSaving}
                  className="rounded-xl p-2 text-white/80 transition hover:bg-white/15 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <X size={19} />
                </button>
              </div>
              <p
                id={`${searchId}-description`}
                className="relative mt-3 max-w-sm text-sm leading-6 text-indigo-100"
              >
                Keep each client&apos;s social accounts and content organized in
                its own workspace.
              </p>
            </div>

            <form
              onSubmit={(event) => void createProfile(event)}
              className="space-y-4 px-5 py-5 sm:px-7 sm:py-6"
            >
              <div>
                <label
                  htmlFor={`${searchId}-new`}
                  className="mb-1.5 block text-sm font-semibold text-slate-800"
                >
                  Profile name
                </label>
                <div className="relative">
                  <Building2
                    size={18}
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    id={`${searchId}-new`}
                    ref={profileNameInputRef}
                    autoComplete="organization"
                    maxLength={80}
                    required
                    value={newProfileName}
                    onChange={(event) => setNewProfileName(event.target.value)}
                    placeholder="e.g. Acme Studio"
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-11 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor={`${searchId}-email`}
                  className="mb-1.5 block text-sm font-semibold text-slate-800"
                >
                  Contact email
                </label>
                <div className="relative">
                  <Mail
                    size={18}
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    id={`${searchId}-email`}
                    type="email"
                    autoComplete="email"
                    maxLength={254}
                    required
                    value={newProfileEmail}
                    onChange={(event) => setNewProfileEmail(event.target.value)}
                    placeholder="name@company.com"
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-11 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
                  />
                </div>
                <p className="mt-1.5 text-xs leading-5 text-slate-500">
                  Saved as a contact detail for this profile.
                </p>
              </div>

              {createError && (
                <p
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-rose-100 bg-rose-50 px-3.5 py-3 text-sm text-rose-700"
                >
                  <AlertCircle size={17} className="mt-0.5 shrink-0" />
                  {createError}
                </p>
              )}

              <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeCreateModal}
                  disabled={isSaving}
                  className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    isSaving ||
                    !newProfileName.trim() ||
                    !newProfileEmail.trim()
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSaving ? (
                    <LoaderCircle size={16} className="animate-spin" />
                  ) : (
                    <Plus size={16} />
                  )}
                  {isSaving ? "Creating profile…" : "Create profile"}
                </button>
              </div>
            </form>
            </section>
          </div>,
          document.body,
        )}
    </div>
  );
}
