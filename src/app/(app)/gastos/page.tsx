"use client";

import { useMemo, useState } from "react";
import { useAppState, withAppState } from "@/components/Shell";
import { useI18n } from "@/components/I18n";
import { Empty, TxRow, acctLabel } from "@/components/ui";
import { TxForm, TxSheet } from "@/components/sheets";
import { Icon } from "@/components/Icon";
import { EXP_CATS, type CatId } from "@/lib/categories";
import { brl, dayLabel, monthLabel } from "@/lib/format";
import { incomeOf, spendOf } from "@/lib/finance";
import type { Txn } from "@/lib/types";

function Gastos() {
  const s = useAppState();
  const { t } = useI18n();
  const g = t.spending;
  const [cat, setCat] = useState<CatId | null>(null);
  const [acct, setAcct] = useState<number | null>(null);
  const [tag, setTag] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);
  const [editing, setEditing] = useState<Txn | "new" | null>(null);

  const total = s.transactions.reduce((a, x) => a + spendOf(x), 0);
  const income = s.transactions.reduce((a, x) => a + incomeOf(x), 0);
  const nOut = s.transactions.filter((x) => spendOf(x) > 0).length;
  const cats = EXP_CATS.map((c) => {
    const list = s.transactions.filter((x) => x.category === c);
    return { c, v: list.reduce((a, x) => a + spendOf(x), 0), n: list.filter((x) => spendOf(x) > 0).length };
  }).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);

  const names = t.cats;
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return s.transactions.filter((x) =>
      (!cat || x.category === cat) && (!acct || x.accountId === acct) && (!tag || x.tags.includes(tag)) &&
      (!needle || x.description.toLowerCase().includes(needle) || names[x.category].toLowerCase().includes(needle) || x.tags.some((y) => y.includes(needle))));
  }, [s.transactions, cat, acct, tag, q, names]);
  const filtered = !!(cat || acct || tag || q.trim());
  const days = [...new Set(list.map((x) => x.date))];

  return (
    <div className="page">
      <header className="phead">
        <div><div className="eyebrow">{monthLabel(s.month)}</div><h1>{g.title}</h1></div>
        <button className="btn sm" onClick={() => setEditing("new")}><Icon name="plus" size={18} />{t.common.add}</button>
      </header>

      <section>
        <div>
          <div className="bigamt">{brl(total)}</div>
          <div className="muted">{g.summary(nOut, brl(income))}</div>
        </div>
        {total > 0 && (
          <>
            <div className="stack">
              {cats.map(({ c, v }) => <i key={c} style={{ width: `${((v / total) * 100).toFixed(2)}%`, background: `var(--cat-${c})` }} title={names[c]} />)}
            </div>
            <div className="catleg">
              {cats.map(({ c, v, n }) => (
                <button key={c} aria-pressed={cat === c} style={{ ["--c" as string]: `var(--cat-${c})` }} onClick={() => setCat(cat === c ? null : c)}>
                  <span className="dot" /><span>{names[c]} <span className="cn">· {n}</span></span>
                  <span className="cn">{Math.round((v / total) * 100)}%</span><span className="cv">{brl(v)}</span>
                </button>
              ))}
            </div>
          </>
        )}
      </section>

      <section>
        <label className="search"><Icon name="search" size={18} />
          <input id="q" type="search" placeholder={g.search} value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" aria-label={g.search} />
        </label>
        <div className="chips" role="group" aria-label={g.filters}>
          <button className="chip" aria-pressed={!filtered} onClick={() => { setCat(null); setAcct(null); setTag(null); setQ(""); }}>{g.all}</button>
          {s.accounts.map((a) => (
            <button key={a.id} className="chip" aria-pressed={acct === a.id} onClick={() => setAcct(acct === a.id ? null : a.id)}>{acctLabel(a, t)}</button>
          ))}
          {s.tags.map((x) => (
            <button key={x} className="chip tag" aria-pressed={tag === x} onClick={() => setTag(tag === x ? null : x)}>#{x}</button>
          ))}
        </div>

        {filtered && list.length > 0 && <div className="muted">{g.results(list.length, brl(list.reduce((a, x) => a + spendOf(x), 0)))}</div>}
        {list.length === 0 ? (
          s.transactions.length ? <div className="emptyline">{g.noMatch}</div> : <Empty title={g.emptyTitle}>{g.emptyText}</Empty>
        ) : (
          <div className="txlist">
            {days.map((d) => {
              const ofDay = list.filter((x) => x.date === d);
              const out = ofDay.reduce((a, x) => a + spendOf(x), 0);
              return (
                <div key={d}>
                  <div className="dayh"><span>{dayLabel(d, s.today)}</span><span>{out ? `− ${brl(out)}` : ""}</span></div>
                  {ofDay.map((x) => (
                    <TxRow key={x.id} t={x} account={s.accounts.find((a) => a.id === x.accountId)} onOpen={() => setOpenId(x.id)} />
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {openId !== null && (
        <TxSheet id={openId} onClose={() => setOpenId(null)} onEdit={(x) => { setOpenId(null); setEditing(x); }} />
      )}
      {editing && <TxForm txn={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

export default withAppState(Gastos);
