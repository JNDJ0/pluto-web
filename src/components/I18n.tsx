"use client";

import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from "react";
import { dict, type Dict, type Lang } from "@/lib/i18n";
import { setFormatLocale } from "@/lib/format";

const KEY = "pluto-lang";
const listeners = new Set<() => void>();
// Used when the browser blocks localStorage, so the toggle still works for the visit.
let fallback: Lang = "pt";

function read(): Lang {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "en" || v === "pt") return v;
  } catch {}
  return fallback;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => e.key === KEY && cb();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

function setLang(l: Lang) {
  fallback = l;
  try {
    localStorage.setItem(KEY, l);
  } catch {}
  listeners.forEach((f) => f());
}

type I18n = { lang: Lang; t: Dict; setLang: (l: Lang) => void };
const Ctx = createContext<I18n>({ lang: "pt", t: dict.pt, setLang });

export const useI18n = () => useContext(Ctx);

export function I18nProvider({ children }: { children: ReactNode }) {
  // The server always renders Portuguese; the saved choice applies right after hydration.
  const lang = useSyncExternalStore(subscribe, read, () => "pt" as Lang);
  const t = dict[lang];
  // Number and date helpers in lib/format read this; set it before children render.
  setFormatLocale(t.locale);
  useEffect(() => {
    document.documentElement.lang = t.locale;
  }, [t.locale]);
  return <Ctx.Provider value={{ lang, t, setLang }}>{children}</Ctx.Provider>;
}

export function LangToggle({ className = "" }: { className?: string }) {
  const { lang, setLang, t } = useI18n();
  return (
    <div className={`langtoggle ${className}`} role="group" aria-label={t.nav.language}>
      <button type="button" aria-pressed={lang === "pt"} onClick={() => setLang("pt")} lang="pt-BR">PT</button>
      <button type="button" aria-pressed={lang === "en"} onClick={() => setLang("en")} lang="en">EN</button>
    </div>
  );
}
