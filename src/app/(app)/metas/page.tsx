"use client";

import { useState } from "react";
import { useAppState, withAppState } from "@/components/Shell";
import { useI18n } from "@/components/I18n";
import { Bar, Empty, Ring } from "@/components/ui";
import { GoalSheet, SaveSheet } from "@/components/sheets";
import { Icon } from "@/components/Icon";
import { brl, brl0, dec1, shortMonth } from "@/lib/format";
import { divisionSpent, goalDays, monthlyNeed, monthsLeft } from "@/lib/finance";
import type { Goal } from "@/lib/types";

function Metas() {
  const s = useAppState();
  const { t } = useI18n();
  const g = t.goals;
  const [editing, setEditing] = useState<Goal | "new" | null>(null);
  const [saving, setSaving] = useState<Goal | null>(null);
  const flex = s.divisions.filter((d) => !d.fixed);
  const flexSpent = flex.reduce((a, d) => a + divisionSpent(d, s.transactions), 0);
  const first = s.goals[0];

  return (
    <div className="page">
      <header className="phead">
        <div><div className="eyebrow">{g.eyebrow}</div><h1>{g.title}</h1></div>
        <button className="btn sm" onClick={() => setEditing("new")}><Icon name="plus" size={18} />{g.newGoal}</button>
      </header>

      {s.goals.length === 0 ? (
        <Empty title={g.emptyTitle} action={<button className="btn sm" onClick={() => setEditing("new")}>{g.create}</button>}>
          {g.emptyText}
        </Empty>
      ) : (
        <div className="divgrid">
          {s.goals.map((goal) => {
            const m = monthlyNeed(goal, s.today);
            const ml = monthsLeft(goal.deadline, s.today);
            const done = goal.savedCents >= goal.targetCents;
            return (
              <section key={goal.id} className="card goalcard">
                <div className="gtop">
                  <Ring p={goal.savedCents / goal.targetCents} />
                  <div><h3>{goal.name}</h3><div className="muted">{g.savedOf(brl0(goal.savedCents), brl0(goal.targetCents), shortMonth(goal.deadline))}</div></div>
                </div>
                {done ? (
                  <div className="formula">{g.reached}</div>
                ) : (
                  <>
                    <div className="kv">
                      <div><span>{g.perMonth}</span><b style={{ color: "var(--accent)" }}>{brl(m)}</b></div>
                      <div><span>{g.timeLeft}</span><b>{t.common.months(ml)}</b></div>
                    </div>
                    <div className="divrow">
                      <div className="dh"><b>{g.thisMonth}</b><span>{g.ofAmount(brl0(goal.monthSavedCents), brl0(m))}</span></div>
                      <Bar ratio={m > 0 ? goal.monthSavedCents / m : 1} color="var(--accent)" />
                    </div>
                    <div className="formula">{g.formula(brl0(goal.targetCents), brl0(goal.savedCents), t.common.months(ml), brl(m))}</div>
                  </>
                )}
                <div className="row2">
                  <button className="btn accent sm" onClick={() => setSaving(goal)}>{g.saveMoney}</button>
                  <button className="btn line sm" onClick={() => setEditing(goal)}>{g.edit}</button>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {first && flexSpent > 0 && (
        <div className="insight"><span className="badge">{t.common.badge}</span>
          <p>{g.insight(flex.map((d) => d.name).join(", "), brl(flexSpent), dec1(goalDays(flexSpent, first, s.today)), first.name.toLowerCase())}</p>
        </div>
      )}

      {editing && <GoalSheet goal={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
      {saving && <SaveSheet goal={saving} onClose={() => setSaving(null)} />}
    </div>
  );
}

export default withAppState(Metas);
