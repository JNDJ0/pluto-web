"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { AppState } from "@/lib/types";
import { useRouter } from "next/navigation";
import { useI18n } from "./I18n";

type Method = "POST" | "PATCH" | "DELETE";

type Store = {
  state: AppState | null;
  loadError: string | null;
  /** The month being shown, once the first load tells us what "now" is. */
  month: string | null;
  setMonth: (m: string) => void;
  reload: () => Promise<void>;
  /** Forgets the loaded data, e.g. on sign-out, so the next user never sees it. */
  clear: () => void;
  /** Calls the API, refreshes the state, and throws the server's message on failure. */
  api: <T = unknown>(path: string, method: Method, body?: unknown) => Promise<T>;
  toast: (msg: string) => void;
};

const Ctx = createContext<Store | null>(null);

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore must be used inside StoreProvider");
  return s;
}

type ErrorBody = { error?: string; errorEn?: string };

class SignedOut extends Error {}

export function StoreProvider({ children }: { children: ReactNode }) {
  const { lang, t } = useI18n();
  const router = useRouter();
  const [requested, setMonth] = useState<string | null>(null);
  const [state, setState] = useState<AppState | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  // Ignore responses that arrive after a newer request started (e.g. fast month switching).
  const requestId = useRef(0);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // With Cache Components, Next.js keeps this layout alive (hidden) after
  // navigating away, state included. Clear it explicitly on sign-out.
  const clear = useCallback(() => {
    requestId.current++; // drop any response still in flight
    setState(null);
    setLoadError(null);
    setMonth(null);
  }, []);

  // The session expired or was revoked: start over at the sign-in page.
  const toSignIn = useCallback((): never => {
    clear();
    router.replace(`/entrar?next=${encodeURIComponent(window.location.pathname)}`);
    throw new SignedOut();
  }, [router, clear]);

  // Server errors come in both languages; pick the one the user chose.
  const errorText = useCallback(
    (body: ErrorBody, fallback: string) => (lang === "en" ? body.errorEn || body.error : body.error) || fallback,
    [lang],
  );

  const reload = useCallback(() => {
    const id = ++requestId.current;
    // Without a month the server answers with the current one.
    return fetch(requested ? `/api/state?month=${requested}` : "/api/state", { cache: "no-store" })
      .then(async (r) => {
        if (r.status === 401) toSignIn();
        const data = await r.json();
        if (!r.ok) throw new Error(errorText(data, t.common.loadError));
        return data as AppState;
      })
      .then(
        (data) => {
          if (id !== requestId.current) return;
          setState(data);
          setLoadError(null);
        },
        (e) => {
          if (e instanceof SignedOut) return;
          if (id === requestId.current) setLoadError(e instanceof Error ? e.message : t.common.loadError);
        },
      );
  }, [requested, errorText, t, toSignIn]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const api = useCallback(
    async <T,>(path: string, method: Method, body?: unknown): Promise<T> => {
      const r = await fetch(path, {
        method,
        headers: body === undefined ? undefined : { "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      if (r.status === 401) toSignIn();
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(errorText(data, t.common.genericError));
      await reload();
      return data as T;
    },
    [reload, errorText, t, toSignIn],
  );

  const toast = useCallback((msg: string) => {
    setToastMsg(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(null), 4000);
  }, []);

  return (
    <Ctx.Provider value={{ state, loadError, month: state?.month ?? null, setMonth, reload, clear, api, toast }}>
      {children}
      <div className="toast" role="status" aria-live="polite" data-show={toastMsg ? "true" : "false"}>
        {toastMsg}
      </div>
    </Ctx.Provider>
  );
}
