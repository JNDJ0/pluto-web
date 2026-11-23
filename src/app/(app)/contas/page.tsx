"use client";

import { useState } from "react";
import { SignOut, useAppState, withAppState } from "@/components/Shell";
import { useStore } from "@/components/Store";
import { useI18n } from "@/components/I18n";
import { ConfirmButton, Empty, useAction } from "@/components/ui";
import { AccountForm } from "@/components/sheets";
import { ConnectBank } from "@/components/ConnectBank";
import { Icon } from "@/components/Icon";
import { brl, dateTime } from "@/lib/format";
import type { Dict } from "@/lib/i18n";
import type { Account } from "@/lib/types";

type Tone = "good" | "warn" | "bad" | "neutral";

function itemStatus(status: string, t: Dict): [Tone, string] {
  const s = t.accounts.itemStatus;
  switch (status) {
    case "UPDATED": return ["good", s.UPDATED];
    case "UPDATING": return ["neutral", s.UPDATING];
    case "PARTIAL_SUCCESS": return ["warn", s.PARTIAL_SUCCESS];
    case "LOGIN_ERROR": return ["bad", s.LOGIN_ERROR];
    case "WAITING_USER_INPUT":
    case "WAITING_USER_ACTION": return ["warn", s.WAITING];
    case "OUTDATED": return ["warn", s.OUTDATED];
    default: return ["neutral", status];
  }
}

// SQLite stores UTC as "YYYY-MM-DD HH:MM:SS".
const fromSql = (v: string) => new Date(v.replace(" ", "T") + "Z");

function AccountRow({ a, onEdit }: { a: Account; onEdit?: () => void }) {
  const { t } = useI18n();
  const body = (
    <>
      <span className="av">{a.bank.slice(0, 2)}</span>
      <span><b>{a.bank} · {a.name}</b><span>{a.type === "cartao" ? t.accounts.kindCard(a.closingDay) : t.accounts.kindAccount}{a.source === "manual" ? t.accounts.manualTag : ""}</span></span>
      <span className="v">{a.type === "cartao" ? "− " : ""}{brl(a.balanceCents)}</span>
    </>
  );
  return onEdit ? <button className="acctrow" onClick={onEdit}>{body}</button> : <div className="acctrow">{body}</div>;
}

function Contas() {
  const s = useAppState();
  const { api, toast } = useStore();
  const { t } = useI18n();
  const c = t.accounts;
  const act = useAction();
  const [editing, setEditing] = useState<Account | "new" | null>(null);
  const manual = s.accounts.filter((a) => a.source === "manual");

  const sync = (id: string) => act.run(async () => {
    const r = await api<{ added: number; updated: number }>(`/api/pluggy/items/${id}/sync`, "POST");
    toast(c.synced(r.added));
  });

  return (
    <div className="page">
      <header className="phead">
        <div><div className="eyebrow">{c.eyebrow}</div><h1>{c.title}</h1></div>
      </header>

      <section className="card">
        <div className="sh"><h2>{c.connected}</h2>{s.pluggy.enabled && s.pluggy.sandbox && <span className="pill neutral">{c.sandbox}</span>}</div>
        {s.pluggy.enabled ? (
          <>
            {s.pluggy.items.length === 0 && <p className="muted">{c.intro}</p>}
            {s.pluggy.items.map((it) => {
              const [st, label] = itemStatus(it.status, t);
              const accts = s.accounts.filter((a) => a.pluggyItemId === it.id);
              const reconnect = st === "bad" || st === "warn";
              return (
                <div key={it.id} className="itembox">
                  <div className="dtop"><h3>{it.connectorName}</h3><span className={`pill ${st}`}>{label}</span></div>
                  <p className="muted">{c.lastSync(it.lastSyncedAt ? dateTime(fromSql(it.lastSyncedAt)) : c.never)}{it.error ? ` · ${it.error}` : ""}</p>
                  <div>{accts.map((a) => <AccountRow key={a.id} a={a} />)}</div>
                  <div className="row2">
                    {reconnect
                      ? <ConnectBank itemId={it.id} label={c.reconnect} className="btn sm" />
                      : <button className="btn sm line" disabled={act.busy} onClick={() => sync(it.id)}><Icon name="sync" size={16} />{c.sync}</button>}
                    <ConfirmButton label={c.disconnect} confirmLabel={c.disconnectConfirm} disabled={act.busy}
                      onConfirm={() => act.run(async () => { await api(`/api/pluggy/items/${it.id}`, "DELETE"); toast(c.disconnected(it.connectorName)); })} />
                  </div>
                </div>
              );
            })}
            {act.error && <p className="err">{act.error}</p>}
            <ConnectBank label={s.pluggy.items.length ? c.connectAnother : c.connectBank} />
            <div className="trust"><Icon name="lock" size={18} /><span>{c.trust}</span></div>
          </>
        ) : (
          <div className="setup">
            <p>{c.setupIntro}</p>
            <ol>
              <li>{c.setup1(<a href="https://dashboard.pluggy.ai" target="_blank" rel="noreferrer">dashboard.pluggy.ai</a>)}</li>
              <li>{c.setup2}</li>
              <li>{c.setup3}</li>
            </ol>
            <p className="muted">{c.setupNote}</p>
          </div>
        )}
      </section>

      <section className="card">
        <div className="sh"><h2>{c.manual}</h2><button className="link" onClick={() => setEditing("new")}>{c.add}</button></div>
        {manual.length ? (
          <div>{manual.map((a) => <AccountRow key={a.id} a={a} onEdit={() => setEditing(a)} />)}</div>
        ) : (
          <Empty title={c.manualEmptyTitle} action={<button className="btn sm" onClick={() => setEditing("new")}><Icon name="plus" size={18} />{c.addAccount}</button>}>
            {c.manualEmptyText}
          </Empty>
        )}
      </section>

      <section className="card mobile-only">
        <SignOut className="signout" />
      </section>

      {editing && <AccountForm account={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

export default withAppState(Contas);
