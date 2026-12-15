"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { X } from "lucide-react";
import AuthForm from "./auth-form";

type AuthMode = "login" | "register";

interface LandingAuthContextValue {
  openAuth: (mode: AuthMode) => void;
}

const LandingAuthContext = createContext<LandingAuthContextValue | null>(null);

function subscribeToReducedMotion(onChange: () => void) {
  const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  mediaQuery.addEventListener("change", onChange);
  return () => mediaQuery.removeEventListener("change", onChange);
}

function getReducedMotionPreference() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function LandingAuthProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<AuthMode | null>(null);
  const [visible, setVisible] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  const reducedMotion = useSyncExternalStore(
    subscribeToReducedMotion,
    getReducedMotionPreference,
    () => false,
  );

  const openAuth = useCallback((nextMode: AuthMode) => {
    setVisible(false);
    setMode(nextMode);
  }, []);

  const closeAuth = useCallback(() => {
    setVisible(false);
    setMode(null);
  }, []);

  useEffect(() => {
    if (!mode) return;

    previouslyFocusedRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusFrame = window.requestAnimationFrame(() => {
      setVisible(true);
      dialogRef.current
        ?.querySelector<HTMLElement>("input:not([disabled])")
        ?.focus();
    });

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeAuth();
        return;
      }

      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) {
        event.preventDefault();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocusedRef.current?.focus();
    };
  }, [closeAuth, mode]);

  return (
    <LandingAuthContext.Provider value={{ openAuth }}>
      {children}
      {mode && (
        <div
          className={`fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-[#17152B]/35 p-4 backdrop-blur-[4px] transition-opacity duration-200 ease-out motion-reduce:transition-none ${
            visible ? "opacity-100" : "opacity-0"
          }`}
          style={reducedMotion ? { transition: "none" } : undefined}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeAuth();
          }}
        >
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-dialog-title"
            className={`relative my-auto w-full max-w-[440px] overflow-hidden rounded-[26px] border border-white/55 bg-[linear-gradient(135deg,rgba(255,255,255,0.76)_0%,rgba(255,255,255,0.58)_46%,rgba(226,224,255,0.44)_100%)] shadow-[0_28px_90px_-28px_rgba(27,18,74,0.42),inset_0_1px_0_rgba(255,255,255,0.8)] backdrop-blur-2xl backdrop-saturate-[180%] before:pointer-events-none before:absolute before:inset-0 before:bg-[linear-gradient(115deg,rgba(255,255,255,0.62)_0%,rgba(255,255,255,0.12)_36%,transparent_64%)] before:content-[''] transition-all duration-300 ease-out motion-reduce:transition-none ${
              visible
                ? "translate-y-0 scale-100 opacity-100 blur-0"
                : "translate-y-4 scale-95 opacity-0 blur-sm"
            }`}
            style={reducedMotion ? { transition: "none" } : undefined}
          >
            <button
              type="button"
              aria-label="Close authentication dialog"
              onClick={closeAuth}
              className="absolute right-4 top-4 z-20 flex h-9 w-9 items-center justify-center rounded-full border border-white/55 bg-white/45 text-[#6D6981] shadow-sm backdrop-blur-xl transition hover:rotate-90 hover:bg-white/75 hover:text-[#17152B]"
            >
              <X size={17} />
            </button>
            <div className="relative z-10">
              <AuthForm
                key={mode}
                initialMode={mode}
                variant="modal"
                titleId="auth-dialog-title"
              />
            </div>
          </div>
        </div>
      )}
    </LandingAuthContext.Provider>
  );
}

export function LandingAuthTrigger({
  mode,
  className,
  children,
}: {
  mode: AuthMode;
  className: string;
  children: ReactNode;
}) {
  const context = useContext(LandingAuthContext);
  if (!context) {
    throw new Error(
      "LandingAuthTrigger must be used within a LandingAuthProvider.",
    );
  }

  return (
    <button
      type="button"
      className={className}
      onClick={() => context.openAuth(mode)}
    >
      {children}
    </button>
  );
}
