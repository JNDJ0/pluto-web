"use client";

import { useState } from "react";
import { useAppState, withAppState } from "@/components/Shell";
import { useI18n } from "@/components/I18n";
import { Bar, Empty } from "@/components/ui";
import { DivisionSheet } from "@/components/sheets";
import { Icon } from "@/components/Icon";
import { EXP_CATS } from "@/lib/categories";
import { brl, brl0, monthLabel } from "@/lib/format";
import { divisionSpent, divisionStatus, incomeOf, monthCtx, monthlyNeed } from "@/lib/finance";
import type { Division } from "@/lib/types";

const SEGS = ["var(--seg1)", "var(--seg2)", "var(--seg3)", "var(--seg4)"];

function Orcamento() {
  const s = useAppState();
  const { t } = useI18n();
  const b = t.budget;
  const [editing, setEditing] = useState<Division | "new" | null>(null);
  const ctx = monthCtx(s.month, s.today);

  const income = s.transactions.reduce((a, x) => a + incomeOf(x), 0);
  const planned = s.divisions.reduce((a, d) => a + d.limitCents, 0);
  const goals = s.goals.reduce((a, g) => a + monthlyNeed(g, s.today), 0);
  const free = income - planned - goals;
  const segs = s.divisions.map((d, i) => ({ key: `d${d.id}`, name: d.name, v: d.limitCents, c: SEGS[i % SEGS.length] }));
  if (goals > 0) segs.push({ key: "goals", name: b.goalsSeg, v: goals, c: "var(--accent)" });
  const base = Math.max(income, planned + goals) || 1;
  const unassigned = EXP_CATS.filter((c) => !s.divisions.some((d) => d.cats.includes(c)));
  const unassignedSpent = s.transactions.filter((x) => unassigned.includes(x.category) && x.amountCents < 0)
    .reduce((a, x) => a - x.amountCents, 0);

  return (
    <div className="page">
      <header className="phead">
        <div><div className="eyebrow">{monthLabel(s.month)}</div><h1>{b.title}</h1></div>
        <button className="btn sm" onClick={() => setEditing("new")}><Icon name="plus" size={18} />{b.newDivision}</button>
      </header>

      {s.divisions.length === 0 ? (
        <Empty title={b.emptyTitle} action={<button className="btn sm" onClick={() => setEditing("new")}>{b.createFirst}</button>}>
          {b.emptyText}
        </Empty>
      ) : (
        <>
          <section className="card">
            <div className="sh"><span className="eyebrow">{b.whereIncome}</span><b>{income ? brl0(income) : b.noIncome}</b></div>
            <div className="alloc">
              {segs.map((x) => <i key={x.key} style={{ width: `${((x.v / base) * 100).toFixed(2)}%`, background: x.c }} title={x.name} />)}
            </div>
            <div className="alloc-leg">
              {segs.map((x) => <div key={x.key}><span className="sw" style={{ background: x.c }} /><span>{x.name}</span><b>{brl0(x.v)}</b></div>)}
              {income > 0 && (
                <div><span className="sw" style={{ background: "var(--line)" }} /><span>{free >= 0 ? b.unallocated : b.short}</span>
                  <b style={{ color: free >= 0 ? "var(--ink)" : "var(--bad)" }}>{brl0(free)}</b></div>
              )}
            </div>
            {income === 0 && <p className="muted">{b.noIncomeHint}</p>}
            {income > 0 && free < 0 && <div className="warnbox">{b.overIncome(brl0(-free))}</div>}
          </section>

          <section className="divgrid">
            {s.divisions.map((d) => {
              const sp = divisionSpent(d, s.transactions);
              const [st, key] = divisionStatus(d, sp, ctx.pace);
              const rest = d.limitCents - sp;
              return (
                <button key={d.id} className="card divcard" onClick={() => setEditing(d)}>
                  <div className="dtop"><h3>{d.name}</h3><span className={`pill ${st}`}>{t.status[key]}</span></div>
                  <div className="dval"><b>{brl(sp)}</b><span>{b.remaining(brl(Math.abs(rest)), rest < 0)} {b.ofLimit(brl0(d.limitCents))}</span></div>
                  <Bar ratio={sp / d.limitCents} status={st} pace={d.fixed ? undefined : ctx.pace} />
                  <div className="minicats">
                    {d.cats.length ? d.cats.map((c) => <span key={c} style={{ ["--c" as string]: `var(--cat-${c})` }}>{t.cats[c]}</span>) : <span>{b.noCats}</span>}
                  </div>
                </button>
              );
            })}
          </section>

          {unassigned.length > 0 && (
            <div className="warnbox">{b.unassigned(unassigned.map((c) => t.cats[c]).join(", "), unassignedSpent > 0 ? brl(unassignedSpent) : undefined)}</div>
          )}
        </>
      )}

      {editing && <DivisionSheet division={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

export default withAppState(Orcamento);
