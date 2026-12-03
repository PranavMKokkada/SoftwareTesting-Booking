"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { UserDto } from "@/lib/api";
import { apiFetch } from "@/lib/api";

type SessionState = "loading" | "ready" | "error";
type SessionContextValue = {
  user: UserDto | null;
  state: SessionState;
  refresh: () => Promise<UserDto | null>;
  clear: () => void;
};

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserDto | null>(null);
  const [state, setState] = useState<SessionState>("loading");

  const refresh = useCallback(async () => {
    try {
      const result = await apiFetch<{ user: UserDto }>("/auth/me");
      setUser(result.user);
      setState("ready");
      return result.user;
    } catch (error) {
      if (error instanceof Error && "status" in error && error.status === 401) {
        setUser(null);
        setState("ready");
        return null;
      }
      setUser(null);
      setState("error");
      return null;
    }
  }, []);

  const clear = useCallback(() => {
    setUser(null);
    setState("ready");
  }, []);

  useEffect(() => {
    let isActive = true;
    apiFetch<{ user: UserDto }>("/auth/me").then((result) => {
      if (!isActive) return;
      setUser(result.user);
      setState("ready");
    }).catch((error: unknown) => {
      if (!isActive) return;
      if (error instanceof Error && "status" in error && error.status === 401) {
        setUser(null);
        setState("ready");
      } else {
        setUser(null);
        setState("error");
      }
    });
    return () => { isActive = false; };
  }, []);
  const value = useMemo(() => ({ user, state, refresh, clear }), [user, state, refresh, clear]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession must be used inside SessionProvider");
  return value;
}
