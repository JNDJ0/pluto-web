"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Icon } from "./Icon";
import { useI18n } from "./I18n";
import type { Dict } from "@/lib/i18n";
import { brl } from "@/lib/format";
import type { Account, Txn } from "@/lib/types";

export function Sheet({ title, eyebrow, onClose, children }: {
  title: string; eyebrow?: string; onClose: () => void; children: ReactNode;
}) {
  const { t } = useI18n();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);
  return (
    <div className="sheet-wrap">
      <div className="scrim" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <div className="grab" />
        <div className="shead">
          <div>
            {eyebrow && <div className="eyebrow">{eyebrow}</div>}
            <h2>{title}</h2>
          </div>
          <button className="closebtn" onClick={onClose} aria-label={t.common.close}>
            <Icon name="close" size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Tracks a pending request and its error message for a form. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { t } = useI18n();
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : t.common.genericError);
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, setError, run };
}

/** A destructive button that asks for a second tap. */
export function ConfirmButton({ label, confirmLabel, onConfirm, disabled }: {
  label: string; confirmLabel: string; onConfirm: () => void; disabled?: boolean;
}) {
  const [armed, setArmed] = useState(false);
  return (
    <button type="button" className="btn danger" disabled={disabled} onClick={() => (armed ? onConfirm() : setArmed(true))}>
      {armed ? confirmLabel : label}
    </button>
  );
}

export const acctLabel = (a: Account | undefined, t: Dict) => (!a ? t.common.account : a.type === "cartao" ? t.common.cardOf(a.bank) : a.bank);

export function TxRow({ t, account, onOpen }: { t: Txn; account?: Account; onOpen: () => void }) {
  const { t: d } = useI18n();
  const out = t.amountCents < 0;
  return (
    <button className="tx" onClick={onOpen}>
      <span className="cico" style={{ ["--c" as string]: `var(--cat-${t.category})` }}>
        <Icon name={t.category} size={18} />
      </span>
      <span className="txm">
        <span className="txd">{t.description}</span>
        <span className="txs">
          {d.cats[t.category]} · {acctLabel(account, d)}
          {t.needsReview && <> · <b className="rev">{d.tx.src.suggestion}</b></>}
        </span>
        {t.tags.length > 0 && (
          <span className="tags">{t.tags.map((x) => <i key={x}>#{x}</i>)}</span>
        )}
      </span>
      <span className={`txv ${out ? "" : "in"}`}>
        {out ? "−" : "+"}{" "}{brl(Math.abs(t.amountCents))}
      </span>
    </button>
  );
}

export function Ring({ p, size = 76 }: { p: number; size?: number }) {
  const r = 30, c = 2 * Math.PI * r, pp = Math.min(1, Math.max(0, p || 0));
  return (
    <svg width={size} height={size} viewBox="0 0 76 76" aria-hidden="true" style={{ flex: "none" }}>
      <circle cx="38" cy="38" r={r} fill="none" stroke="var(--line)" strokeWidth="8" />
      <circle cx="38" cy="38" r={r} fill="none" stroke="var(--accent)" strokeWidth="8" strokeLinecap="round"
        strokeDasharray={`${(c * pp).toFixed(1)} ${c.toFixed(1)}`} transform="rotate(-90 38 38)" />
      <text x="38" y="43" textAnchor="middle" fill="var(--ink)" fontFamily="var(--body)" fontSize="15" fontWeight="700">
        {Math.round(pp * 100)}%
      </text>
    </svg>
  );
}

const FILL = { good: "var(--good)", warn: "var(--warn)", bad: "var(--bad)", neutral: "var(--ink-3)" };

export function Bar({ ratio, status = "good", pace, color }: {
  ratio: number; status?: keyof typeof FILL; pace?: number; color?: string;
}) {
  const { t } = useI18n();
  return (
    <div className="bar" style={{ ["--fill" as string]: color ?? FILL[status] }}>
      <i style={{ width: `${Math.min(100, Math.max(0, ratio * 100)).toFixed(1)}%` }} />
      {pace !== undefined && pace > 0 && pace < 1 && (
        <span className="tick" style={{ left: `${(pace * 100).toFixed(1)}%` }} title={t.status.tick} />
      )}
    </div>
  );
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="emptybox">
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}
