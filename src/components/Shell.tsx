"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ComponentType, ReactNode } from "react";
import { useStore } from "./Store";
import { LangToggle, useI18n } from "./I18n";
import { Icon, Logo } from "./Icon";
import { addMonths, monthLabel, monthOf } from "@/lib/format";
import type { AppState } from "@/lib/types";

function useNav() {
  const { t } = useI18n();
  return [
    { href: "/inicio", label: t.nav.home, icon: "home" },
    { href: "/gastos", label: t.nav.spending, icon: "list" },
    { href: "/orcamento", label: t.nav.budget, icon: "pie" },
    { href: "/metas", label: t.nav.goals, icon: "target" },
    { href: "/contas", label: t.nav.accounts, icon: "bank" },
  ];
}

function MonthSwitch() {
  const { state, setMonth } = useStore();
  const { t } = useI18n();
  if (!state) return null;
  const { month } = state;
  const current = monthOf(state.today);
  return (
    <div className="monthswitch">
      <button onClick={() => setMonth(addMonths(month, -1))} aria-label={t.nav.prevMonth}><Icon name="chevL" size={18} /></button>
      <span>{monthLabel(month)}</span>
      <button onClick={() => setMonth(addMonths(month, 1))} aria-label={t.nav.nextMonth} disabled={month >= current}><Icon name="chev" size={18} /></button>
    </div>
  );
}

export function SignOut({ className = "signout" }: { className?: string }) {
  const { state, clear } = useStore();
  const { t } = useI18n();
  const router = useRouter();
  if (!state) return null;
  const out = async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    clear();
    router.replace("/entrar");
  };
  return (
    <div className={className}>
      <span title={state.user.email}>{t.auth.signedInAs(state.user.name)}</span>
      <button type="button" className="link" onClick={out}>{t.auth.signOut}</button>
    </div>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { t } = useI18n();
  const { state } = useStore();
  const nav = useNav();
  return (
    <div className="shell">
      <aside className="side">
        <div className="side-top">
          <Link href="/" className="brand"><Logo size={30} cut="var(--surface)" />Pluto</Link>
          <LangToggle />
        </div>
        <nav className="sidenav" aria-label={t.nav.main}>
          {nav.map((n) => (
            <Link key={n.href} href={n.href} aria-current={path === n.href ? "page" : undefined}>
              <Icon name={n.icon} size={20} />{n.label}
            </Link>
          ))}
        </nav>
        <div className="side-bottom">
          <MonthSwitch />
          <SignOut />
        </div>
      </aside>

      <header className="mtop">
        <Link href="/" className="brand"><Logo size={26} />Pluto</Link>
        <div className="mtop-right">
          <MonthSwitch />
          <LangToggle />
        </div>
      </header>

      {/* Keyed by user: pages remount with fresh local state (filters, open panels) when someone else signs in. */}
      <main className="content" key={state?.user.id ?? "signed-out"}>{children}</main>

      <nav className="tabbar" aria-label={t.nav.bar}>
        {nav.map((n) => (
          <Link key={n.href} href={n.href} className="tab" aria-current={path === n.href ? "page" : undefined}>
            <Icon name={n.icon} size={22} /><span>{n.label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}

/**
 * Wraps a page so it shows a loading or error state until the data arrives.
 * The page segment itself always renders (Next.js's instant-navigation
 * validation needs that); only its content waits for the data.
 */
export function withAppState(Page: ComponentType) {
  return function Loaded() {
    const { state, loadError, reload } = useStore();
    const { t } = useI18n();
    if (state) return <Page />;
    if (loadError) {
      return (
        <div className="emptybox">
          <h3>{t.common.loadErrorTitle}</h3>
          <p>{loadError}</p>
          <button className="btn sm" onClick={reload}>{t.common.retry}</button>
        </div>
      );
    }
    return <div className="loading" aria-busy="true">{t.common.loading}</div>;
  };
}

/** The loaded state. Only use inside a page wrapped with withAppState. */
export function useAppState(): AppState {
  const { state } = useStore();
  if (!state) throw new Error("state not loaded");
  return state;
}
