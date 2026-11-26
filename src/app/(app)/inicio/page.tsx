"use client";

import Link from "next/link";
import { useState } from "react";
import { useAppState, withAppState } from "@/components/Shell";
import { useI18n } from "@/components/I18n";
import { Bar, Empty, Ring, TxRow } from "@/components/ui";
import { TxForm, TxSheet } from "@/components/sheets";
import { Icon } from "@/components/Icon";
import { brl, brl0, dec1, longDate, monthLabel, shortMonth } from "@/lib/format";
import { divisionSpent, divisionStatus, goalDays, monthCtx, monthlyNeed, spendOf } from "@/lib/finance";
import type { Txn } from "@/lib/types";

const START_LINKS = ["/contas", "/orcamento", "/metas"];

function Inicio() {
  const s = useAppState();
  const { t } = useI18n();
  const h = t.home;
  const [openId, setOpenId] = useState<number | null>(null);
  const [editing, setEditing] = useState<Txn | "new" | null>(null);
  const ctx = monthCtx(s.month, s.today);

  if (!s.accounts.length) {
    return (
      <div className="page">
        <header className="phead"><div><div className="eyebrow">{longDate(s.today)}</div><h1>{h.welcome}</h1></div></header>
        <div className="steps-card">
          <p className="lede">{h.startLede}</p>
          <ol className="startlist">
            {h.steps.map((st, i) => (
              <li key={st.title}><span><b>{st.title}</b>{st.text}</span>
                <Link className={`btn sm${i ? " line" : ""}`} href={START_LINKS[i]}>{st.cta}</Link></li>
            ))}
          </ol>
        </div>
      </div>
    );
  }

  const contas = s.accounts.filter((a) => a.type === "conta");
  const cards = s.accounts.filter((a) => a.type === "cartao");
  const saldo = contas.reduce((a, x) => a + x.balanceCents, 0);
  const fatura = cards.reduce((a, x) => a + x.balanceCents, 0);
  const closing = cards.find((c) => c.closingDay)?.closingDay;
  const banks = new Set(s.accounts.map((a) => a.bank)).size;

  const planned = s.divisions.reduce((a, d) => a + d.limitCents, 0);
  const used = s.divisions.reduce((a, d) => a + divisionSpent(d, s.transactions), 0);
  const perDay = ctx.daysLeft ? Math.max(0, planned - used) / ctx.daysLeft : 0;
  const totalSpent = s.transactions.reduce((a, x) => a + spendOf(x), 0);
  const review = s.transactions.filter((x) => x.needsReview);
  const goal = s.goals[0];

  // Insight: the flexible category you use most often this month.
  const flexCats = s.divisions.filter((d) => !d.fixed).flatMap((d) => d.cats).filter((c) => c !== "moradia");
  const top = flexCats
    .map((c) => {
      const list = s.transactions.filter((x) => x.category === c && spendOf(x) > 0);
      return { c, n: list.length, v: list.reduce((a, x) => a + spendOf(x), 0) };
    })
    .sort((a, b) => b.n - a.n)[0];
  const projection = top && ctx.isCurrent && ctx.day > 0 ? (top.v / ctx.day) * ctx.days : 0;

  return (
    <div className="page">
      <header className="phead">
        <div><div className="eyebrow">{ctx.isCurrent ? longDate(s.today) : monthLabel(s.month)}</div><h1>{h.title}</h1></div>
        <button className="btn sm" onClick={() => setEditing("new")}><Icon name="plus" size={18} />{t.common.add}</button>
      </header>

      <div className="grid2">
        <section className="hero">
          <div className="hero-l">{h.heroLabel(contas.length, banks)}</div>
          <div className="hero-v">{brl(saldo)}</div>
          <div className="hero-row">
            {cards.length > 0 && <div><span>{h.openBill(closing)}</span><b>{brl(fatura)}</b></div>}
            <div><span>{cards.length ? h.freeAfterBill : h.spentMonth}</span><b>{brl(cards.length ? saldo - fatura : totalSpent)}</b></div>
          </div>
          <Link className="hero-link" href="/contas">{h.seeAccounts} <Icon name="chev" size={16} /></Link>
        </section>

        <section className="free card">
          {s.divisions.length === 0 ? (
            <Empty title={h.budgetEmptyTitle} action={<Link className="btn sm" href="/orcamento">{h.createDivisions}</Link>}>
              {h.budgetEmptyText}
            </Empty>
          ) : ctx.isCurrent ? (
            <>
              <div>
                <div className="eyebrow">{h.perDay}</div>
                <div className="free-v">{brl(perDay)}</div>
                <div className="muted">{h.perDaySub(ctx.days, ctx.daysLeft)}</div>
              </div>
              <Bar ratio={planned ? used / planned : 0} color="var(--primary)" pace={ctx.pace} />
              <div className="legend"><span>{h.used(brl0(used))}</span><span>{h.ofPlanned(brl0(planned))}</span></div>
            </>
          ) : (
            <>
              <div className="eyebrow">{h.monthResult}</div>
              <div className="free-v">{brl(planned - used)}</div>
              <div className="muted">{h.resultSub(planned - used >= 0, brl0(used), brl0(planned))}</div>
            </>
          )}
        </section>
      </div>

      {review.length > 0 && (
        <button className="review" onClick={() => setOpenId(review[0].id)}>
          <span className="ri"><Icon name="eye" size={18} /></span>
          <span><b>{h.reviewTitle(review.length)}</b><span>{h.reviewSub(review[0].description)}</span></span>
          <Icon name="chev" size={18} />
        </button>
      )}

      <div className="grid2">
        {goal ? (
          <section>
            <div className="sh"><h2>{h.yourGoal}</h2><Link className="link" href="/metas">{h.details}</Link></div>
            <Link className="card goalmini" href="/metas">
              <Ring p={goal.savedCents / goal.targetCents} size={64} />
              <span>
                <span className="gname">{goal.name}</span><br />
                <span className="gsub">{h.goalSub(brl0(goal.savedCents), brl0(goal.targetCents), shortMonth(goal.deadline))}</span><br />
                <span className="gsub">{h.saveMonthly(<b style={{ color: "var(--accent)" }}>{brl(monthlyNeed(goal, s.today))}</b>)}</span>
              </span>
            </Link>
          </section>
        ) : (
          <section>
            <div className="sh"><h2>{h.yourGoal}</h2></div>
            <Empty title={h.noGoalTitle} action={<Link className="btn sm" href="/metas">{h.createGoal}</Link>}>
              {h.noGoalText}
            </Empty>
          </section>
        )}

        {s.divisions.length > 0 && (
          <section>
            <div className="sh"><h2>{h.divisions}</h2><Link className="link" href="/orcamento">{h.adjust}</Link></div>
            <div className="card">
              {s.divisions.map((d) => {
                const sp = divisionSpent(d, s.transactions);
                const [st] = divisionStatus(d, sp, ctx.pace);
                return (
                  <div className="divrow" key={d.id}>
                    <div className="dh"><b>{d.name}</b><span>{brl0(sp)} / {brl0(d.limitCents)}</span></div>
                    <Bar ratio={sp / d.limitCents} status={st} pace={d.fixed ? undefined : ctx.pace} />
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {top && top.n > 2 && projection > 0 && (
        <div className="insight"><span className="badge">{t.common.badge}</span>
          <p>{h.insight(brl(top.v), t.cats[top.c].toLowerCase(), top.n, brl0(projection),
            goal ? { days: dec1(goalDays(projection - top.v, goal, s.today)), name: goal.name.toLowerCase() } : undefined)}</p>
        </div>
      )}

      <section>
        <div className="sh"><h2>{h.latest}</h2><Link className="link" href="/gastos">{h.seeAll}</Link></div>
        {s.transactions.length ? (
          <div className="txlist">
            {s.transactions.slice(0, 6).map((x) => (
              <TxRow key={x.id} t={x} account={s.accounts.find((a) => a.id === x.accountId)} onOpen={() => setOpenId(x.id)} />
            ))}
          </div>
        ) : (
          <Empty title={h.noTxTitle}>{h.noTxText}</Empty>
        )}
      </section>

      {openId !== null && (
        <TxSheet id={openId} onClose={() => setOpenId(null)} onEdit={(x) => { setOpenId(null); setEditing(x); }} />
      )}
      {editing && <TxForm txn={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

export default withAppState(Inicio);
