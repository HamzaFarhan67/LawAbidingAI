"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { apiFetch } from "@/lib/api";
import {
  SESSION_EVENT,
  SESSION_STORAGE_KEY,
  clearStoredSession,
  storeSession,
} from "@/lib/session-storage";
import type { TokenResponse, User } from "@/types/api";

export interface Session {
  token: string;
  user: User;
}

interface SessionContextValue {
  session: Session | null;
  ready: boolean;
  signIn: (email: string, password: string) => Promise<User>;
  signOut: () => void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

function isTokenExpired(token: string): boolean {
  try {
    const payload = token.split(".")[1];
    if (!payload) return false;
    const normalized = payload.replaceAll("-", "+").replaceAll("_", "/");
    const padded = normalized.padEnd(
      normalized.length + ((4 - (normalized.length % 4)) % 4),
      "=",
    );
    const data = JSON.parse(atob(padded)) as { exp?: number };
    if (typeof data.exp !== "number") return false;
    return data.exp * 1000 <= Date.now() + 5000;
  } catch {
    return false;
  }
}

function parseSession(raw: string | null): Session | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<Session>;
    if (typeof parsed.token !== "string" || !parsed.user?.id) return null;
    if (isTokenExpired(parsed.token)) return null;
    return { token: parsed.token, user: parsed.user };
  } catch {
    return null;
  }
}

function subscribe(callback: () => void): () => void {
  window.addEventListener("storage", callback);
  window.addEventListener(SESSION_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(SESSION_EVENT, callback);
  };
}

function getRawSnapshot(): string | null {
  return window.localStorage.getItem(SESSION_STORAGE_KEY);
}

function getServerSnapshot(): string | null {
  return null;
}

function getReadySnapshot(): boolean {
  return true;
}

function getServerReadySnapshot(): boolean {
  return false;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const raw = useSyncExternalStore(subscribe, getRawSnapshot, getServerSnapshot);
  const ready = useSyncExternalStore(
    subscribe,
    getReadySnapshot,
    getServerReadySnapshot,
  );
  const session = useMemo(() => parseSession(raw), [raw]);

  useEffect(() => {
    if (raw && session === null) {
      clearStoredSession();
    }
  }, [raw, session]);

  const signIn = useCallback(async (email: string, password: string) => {
    const result = await apiFetch<TokenResponse>("/auth/login", {
      method: "POST",
      body: { email, password },
    });
    const next: Session = { token: result.access_token, user: result.user };
    storeSession(JSON.stringify(next));
    return result.user;
  }, []);

  const signOut = useCallback(() => {
    clearStoredSession();
  }, []);

  const value = useMemo(
    () => ({ session, ready, signIn, signOut }),
    [session, ready, signIn, signOut],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext);
  if (context === null) {
    throw new Error("useSession must be used inside SessionProvider.");
  }
  return context;
}
