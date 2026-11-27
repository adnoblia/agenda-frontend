"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ApiError, clearTokens, hasStoredSession } from "./api/client";
import { auth, me } from "./api/endpoints";
import type { MeResult } from "./api/types";

type SessionState = { status: "loading" } | { status: "anon" } | ({ status: "in" } & MeResult);

interface SessionContextValue {
  state: SessionState;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, name: string) => Promise<void>;
  signOut: () => Promise<void>;
  reload: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ status: "loading" });

  const reload = useCallback(async () => {
    setState(await restore());
  }, []);

  useEffect(() => {
    // Al montar se restaura la sesión desde el refresh token guardado.
    let cancelled = false;
    void restore().then((next) => {
      if (!cancelled) setState(next);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const signIn = useCallback(
    async (email: string, password: string) => {
      await auth.signIn(email, password);
      await reload();
    },
    [reload],
  );

  const signUp = useCallback(
    async (email: string, password: string, name: string) => {
      await auth.signUp(email, password, name);
      await reload();
    },
    [reload],
  );

  const signOut = useCallback(async () => {
    const refreshToken = readRefresh();
    if (refreshToken) {
      await auth.signOut(refreshToken).catch(() => undefined);
    }
    clearTokens();
    setState({ status: "anon" });
  }, []);

  const value = useMemo(
    () => ({ state, signIn, signUp, signOut, reload }),
    [state, signIn, signUp, signOut, reload],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

/** Lee la sesión guardada y la valida contra /me. Nunca lanza. */
async function restore(): Promise<SessionState> {
  if (!hasStoredSession()) return { status: "anon" };
  try {
    return { status: "in", ...(await me.get()) };
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) clearTokens();
    return { status: "anon" };
  }
}

function readRefresh(): string | null {
  try {
    return localStorage.getItem("agenda.refresh");
  } catch {
    return null;
  }
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession necesita <SessionProvider>");
  return ctx;
}
