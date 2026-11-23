"use client";

import { useEffect, useRef, useState } from "react";
import type { PluggyConnect, PluggyConnectProps } from "pluggy-connect-sdk";
import { useStore } from "./Store";
import { Icon } from "./Icon";
import { useI18n } from "./I18n";

type SyncResult = { accounts: number; added: number; updated: number };
type Callbacks = Pick<PluggyConnectProps, "onSuccess" | "onError" | "onClose">;

/**
 * Mounts the Pluggy Connect widget and destroys it on unmount.
 * (Pluggy's own React wrapper never calls destroy(), which leaves an orphaned
 * widget behind in React's development double-mount and floods the console with
 * "too much recursion" / "No ack for postMessage" errors.)
 */
function PluggyWidget({ options }: { options: PluggyConnectProps }) {
  const container = useRef<HTMLDivElement>(null);
  // Latest callbacks, so re-renders don't recreate the widget.
  const callbacks = useRef<Callbacks>(options);
  useEffect(() => {
    callbacks.current = options;
  });

  const { connectToken } = options;
  useEffect(() => {
    const el = container.current;
    if (!el) return;
    let instance: PluggyConnect | null = null;
    let cancelled = false;
    // Loaded on demand: the SDK touches `window` at import time.
    import("pluggy-connect-sdk").then(({ PluggyConnect }) => {
      if (cancelled) return;
      instance = new PluggyConnect({
        ...options,
        onSuccess: (d) => callbacks.current.onSuccess?.(d),
        onError: (e) => callbacks.current.onError?.(e),
        onClose: () => callbacks.current.onClose?.(),
      });
      instance.init(el).catch((e: unknown) => callbacks.current.onError?.({ message: e instanceof Error ? e.message : String(e) }));
    });
    return () => {
      cancelled = true;
      instance?.destroy().catch(() => {});
    };
    // A new widget only when the token changes; other option changes don't matter mid-flow.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connectToken]);

  return <div ref={container} />;
}

/** Opens Pluggy Connect. With `itemId`, reconnects an existing bank (e.g. expired consent). */
export function ConnectBank({ itemId, label, className = "btn" }: {
  itemId?: string; label?: string; className?: string;
}) {
  const { state, api, toast } = useStore();
  const { t, lang } = useI18n();
  const c = t.connect;
  const [token, setToken] = useState<string | null>(null);
  const [phase, setPhase] = useState<"idle" | "opening" | "importing">("idle");
  const [error, setError] = useState<string | null>(null);

  const open = async () => {
    setPhase("opening");
    setError(null);
    try {
      const r = await fetch("/api/pluggy/connect-token", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ itemId }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error((lang === "en" ? data.errorEn || data.error : data.error) || c.openError);
      setToken(data.accessToken);
    } catch (e) {
      setError(e instanceof Error ? e.message : c.openError);
    } finally {
      setPhase("idle");
    }
  };

  return (
    <>
      <button type="button" className={className} onClick={open} disabled={phase !== "idle" || !!token}>
        <Icon name="link" size={18} />
        {phase === "opening" ? c.opening : phase === "importing" ? c.importing : label ?? t.accounts.connectBank}
      </button>
      {error && <p className="err">{error}</p>}
      {token && (
        <PluggyWidget
          options={{
            connectToken: token,
            includeSandbox: state?.pluggy.sandbox,
            updateItem: itemId,
            language: lang,
            // The widget closes itself after success; unmount only when it says so.
            onClose: () => setToken(null),
            onError: (e) => setError(e.message || c.failed),
            onSuccess: async ({ item }) => {
              setPhase("importing");
              try {
                const r = await api<SyncResult>("/api/pluggy/items", "POST", { itemId: item.id });
                toast(c.connected(item.connector.name, r.accounts, r.added));
              } catch (e) {
                setError(e instanceof Error ? e.message : c.importFailed);
              } finally {
                setPhase("idle");
              }
            },
          }}
        />
      )}
    </>
  );
}
