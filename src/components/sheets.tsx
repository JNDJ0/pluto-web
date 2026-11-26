"use client";

import { useState, type FormEvent } from "react";
import { useStore } from "./Store";
import { useI18n } from "./I18n";
import { ConfirmButton, Sheet, acctLabel, useAction } from "./ui";
import { Icon } from "./Icon";
import { EXP_CATS, type CatId } from "@/lib/categories";
import { brl, brl0, centsToInput, dayLabel, dec1, monthOf, nextMonths, parseMoney, shortMonth } from "@/lib/format";
import { divisionSpent, goalDays, monthlyNeed, monthsLeft, normDesc } from "@/lib/finance";
import type { Account, Division, Goal, Txn } from "@/lib/types";
import { useAppState } from "./Shell";

const catStyle = (c: CatId) => ({ ["--c" as string]: `var(--cat-${c})` });

function CatGrid({ options, value, onPick, note }: {
  options: CatId[]; value: CatId | CatId[]; onPick: (c: CatId) => void; note?: (c: CatId) => string | null;
}) {
  const { t } = useI18n();
  const on = (c: CatId) => (Array.isArray(value) ? value.includes(c) : value === c);
  return (
    <div className="catgrid">
      {options.map((c) => (
        <button type="button" key={c} className="catbtn" aria-pressed={on(c)} style={catStyle(c)} onClick={() => onPick(c)}>
          <span className="cico" style={catStyle(c)}><Icon name={c} size={17} /></span>
          {t.cats[c]}
          {note?.(c) && <small>{note(c)}</small>}
        </button>
      ))}
    </div>
  );
}

// ---------- transaction detail ----------

export function TxSheet({ id, onClose, onEdit }: { id: number; onClose: () => void; onEdit: (t: Txn) => void }) {
  const state = useAppState();
  const { api, toast } = useStore();
  const { t: d } = useI18n();
  const act = useAction();
  const [tag, setTag] = useState("");
  const t = state.transactions.find((x) => x.id === id);
  if (!t) return null;
  const account = state.accounts.find((a) => a.id === t.accountId);
  const out = t.amountCents < 0;
  const division = state.divisions.find((x) => x.cats.includes(t.category));
  const goal = state.goals[0];
  const ruleOn = state.rules[normDesc(t.description)] === t.category;
  const same = state.transactions.filter((x) => normDesc(x.description) === normDesc(t.description)).length;
  const options: CatId[] = out ? [...EXP_CATS, "transferencia"] : ["renda", "transferencia", "outros"];
  const suggestions = state.tags.filter((x) => !t.tags.includes(x)).slice(0, 8);
  const src = t.categorySource === "user" ? d.tx.src.user : t.categorySource === "rule" ? d.tx.src.rule : t.needsReview ? d.tx.src.suggestion : d.tx.src.auto;

  const patch = (body: Record<string, unknown>) => act.run(() => api(`/api/transactions/${t.id}`, "PATCH", body));
  const addTag = (raw: string) => {
    const v = raw.trim();
    if (!v) return;
    patch({ tags: [...t.tags, v] }).then((ok) => ok && setTag(""));
  };

  return (
    <Sheet title={t.description} eyebrow={`${dayLabel(t.date, state.today)} · ${acctLabel(account, d)}`} onClose={onClose}>
      <div className="bigamt" style={out ? undefined : { color: "var(--good)" }}>
        {out ? "−" : "+"}{" "}{brl(Math.abs(t.amountCents))}
      </div>
      {out && goal && t.category !== "transferencia" && (
        <div className="impact">
          <b className="d">{dec1(goalDays(-t.amountCents, goal, state.today))}</b>
          <p>{d.tx.goalImpact(goal.name, shortMonth(goal.deadline), brl(monthlyNeed(goal, state.today) / 30))}</p>
        </div>
      )}
      <div className="meta">
        <div><span>{d.tx.account}</span><b>{account ? `${account.bank} · ${account.name}` : "—"}</b></div>
        <div><span>{d.tx.category}</span><b>{d.cats[t.category]} · {src}</b></div>
        {out && (
          <div><span>{d.tx.division}</span><b>{division ? (() => {
            const left = division.limitCents - divisionSpent(division, state.transactions);
            return d.tx.divLeft(division.name, brl(Math.abs(left)), left < 0);
          })() : d.tx.none}</b></div>
        )}
        {t.pluggyCategory && <div><span>{d.tx.bankCategory}</span><b>{t.pluggyCategory}</b></div>}
      </div>

      <div className="slabel">{t.needsReview ? d.tx.whichCat : d.tx.category}</div>
      <CatGrid options={options} value={t.category} onPick={(c) => patch({ category: c, ...(ruleOn ? { rule: true } : {}) })} />
      <label className="check">
        <input type="checkbox" checked={ruleOn} disabled={act.busy} onChange={async (e) => {
          const on = e.target.checked;
          const ok = await act.run(async () => {
            const r = await api<{ applied: number }>(`/api/transactions/${t.id}`, "PATCH", { rule: on });
            if (on) toast(d.tx.ruleCreated(r.applied));
          });
          if (!ok) e.target.checked = !on;
        }} />
        <span>{d.tx.rule(t.description, d.cats[t.category].toLowerCase(), same)}</span>
      </label>

      <div className="slabel">{d.tx.tags}</div>
      {t.tags.length > 0 && (
        <div className="chips wrap">
          {t.tags.map((x) => (
            <button key={x} className="chip tag" aria-label={d.tx.removeTag(x)} onClick={() => patch({ tags: t.tags.filter((y) => y !== x) })}>
              #{x} <span className="x"><Icon name="close" size={10} /></span>
            </button>
          ))}
        </div>
      )}
      <form className="taginput" onSubmit={(e) => { e.preventDefault(); addTag(tag); }}>
        <input id="tag-input" value={tag} onChange={(e) => setTag(e.target.value)} placeholder={d.tx.tagPlaceholder} autoComplete="off" aria-label={d.tx.newTag} />
        <button className="btn sm" disabled={act.busy || !tag.trim()}>{d.tx.addTag}</button>
      </form>
      {suggestions.length > 0 && (
        <div className="chips wrap">
          {suggestions.map((x) => <button key={x} className="chip" onClick={() => addTag(x)}>+ #{x}</button>)}
        </div>
      )}

      {act.error && <p className="err">{act.error}</p>}
      {t.needsReview && (
        <button className="btn" disabled={act.busy} onClick={() => patch({ confirm: true })}>{d.tx.confirmCat(d.cats[t.category].toLowerCase())}</button>
      )}
      {t.source === "manual" ? (
        <div className="row2">
          <button className="btn line" onClick={() => onEdit(t)}>{d.tx.edit}</button>
          <ConfirmButton label={d.tx.del} confirmLabel={d.common.tapAgain} disabled={act.busy}
            onConfirm={() => act.run(async () => { await api(`/api/transactions/${t.id}`, "DELETE"); onClose(); toast(d.tx.deleted); })} />
        </div>
      ) : (
        <p className="muted">{d.tx.fromBank}</p>
      )}
    </Sheet>
  );
}

// ---------- new / edit transaction ----------

export function TxForm({ txn, onClose }: { txn?: Txn; onClose: () => void }) {
  const state = useAppState();
  const { api, toast } = useStore();
  const { t } = useI18n();
  const f = t.txForm;
  const act = useAction();
  const manual = state.accounts.filter((a) => a.source === "manual");
  const pickable = manual.length ? manual : state.accounts;
  const [kind, setKind] = useState<"out" | "in">(txn && txn.amountCents > 0 ? "in" : "out");
  const [description, setDescription] = useState(txn?.description ?? "");
  const [amount, setAmount] = useState(txn ? centsToInput(Math.abs(txn.amountCents)) : "");
  const [date, setDate] = useState(txn?.date ?? (monthOf(state.today) === state.month ? state.today : `${state.month}-01`));
  const [accountId, setAccountId] = useState(String(txn?.accountId ?? pickable[0]?.id ?? ""));
  const [category, setCategory] = useState<string>(txn?.category ?? "");
  const [tags, setTags] = useState(txn?.tags.join(", ") ?? "");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const cents = parseMoney(amount);
    if (!cents || cents <= 0) return act.setError(f.amountError);
    const body = {
      description, date, accountId: Number(accountId),
      amountCents: kind === "out" ? -cents : cents,
      ...(category ? { category } : {}),
      tags: tags.split(",").map((x) => x.trim()).filter(Boolean),
    };
    act.run(async () => {
      if (txn) await api(`/api/transactions/${txn.id}`, "PATCH", body);
      else await api("/api/transactions", "POST", body);
      toast(txn ? f.updated : kind === "out" ? f.addedOut : f.addedIn);
      onClose();
    });
  };

  if (!state.accounts.length) {
    return (
      <Sheet title={f.newTitle} onClose={onClose}>
        <p className="muted">{f.needAccount}</p>
      </Sheet>
    );
  }
  const cats: CatId[] = kind === "out" ? [...EXP_CATS, "transferencia"] : ["renda", "transferencia", "outros"];
  return (
    <Sheet title={txn ? f.editTitle : f.newTitle} eyebrow={f.eyebrow} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <div className="seg" role="group" aria-label={f.type}>
          <button type="button" aria-pressed={kind === "out"} onClick={() => { setKind("out"); setCategory(""); }}>{f.out}</button>
          <button type="button" aria-pressed={kind === "in"} onClick={() => { setKind("in"); setCategory(""); }}>{f.in}</button>
        </div>
        <div className="field"><label htmlFor="tx-desc">{f.desc}</label>
          <input id="tx-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder={f.descPh} required /></div>
        <div className="row2">
          <div className="field"><label htmlFor="tx-amt">{f.amount}</label>
            <input id="tx-amt" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" required /></div>
          <div className="field"><label htmlFor="tx-date">{f.date}</label>
            <input id="tx-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></div>
        </div>
        <div className="field"><label htmlFor="tx-acct">{f.account}</label>
          <select id="tx-acct" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
            {pickable.map((a) => <option key={a.id} value={a.id}>{a.bank} · {a.name}</option>)}
          </select></div>
        <div className="field"><label htmlFor="tx-cat">{f.category}</label>
          <select id="tx-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">{txn ? f.keep : f.auto}</option>
            {cats.map((c) => <option key={c} value={c}>{t.cats[c]}</option>)}
          </select></div>
        <div className="field"><label htmlFor="tx-tags">{f.tags}</label>
          <input id="tx-tags" value={tags} onChange={(e) => setTags(e.target.value)} placeholder={f.tagsPh} /></div>
        {manual.length > 0 && <p className="muted">{f.balanceNote}</p>}
        {act.error && <p className="err">{act.error}</p>}
        <button className="btn" disabled={act.busy}>{act.busy ? t.common.saving : txn ? t.common.save : f.record}</button>
      </form>
    </Sheet>
  );
}

// ---------- accounts ----------

export function AccountForm({ account, onClose }: { account?: Account; onClose: () => void }) {
  const { api, toast } = useStore();
  const { t } = useI18n();
  const f = t.acctForm;
  const act = useAction();
  const [type, setType] = useState<Account["type"]>(account?.type ?? "conta");
  const [bank, setBank] = useState(account?.bank ?? "");
  const [name, setName] = useState(account?.name ?? "");
  const [balance, setBalance] = useState(account ? centsToInput(account.balanceCents) : "0");
  const [closing, setClosing] = useState(account?.closingDay ? String(account.closingDay) : "");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const neg = balance.trim().startsWith("-");
    const cents = parseMoney(balance.replace("-", ""));
    if (cents === null) return act.setError(f.balanceError);
    const body = {
      type, bank, name: name || (type === "cartao" ? f.defaultCard : f.defaultAccount),
      balanceCents: neg ? -cents : cents, closingDay: type === "cartao" ? closing : null,
    };
    act.run(async () => {
      if (account) await api(`/api/accounts/${account.id}`, "PATCH", body);
      else await api("/api/accounts", "POST", body);
      toast(account ? f.updated : f.added);
      onClose();
    });
  };

  return (
    <Sheet title={account ? f.editTitle : f.newTitle} eyebrow={f.eyebrow} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        {!account && (
          <div className="seg" role="group" aria-label={f.typeLabel}>
            <button type="button" aria-pressed={type === "conta"} onClick={() => setType("conta")}>{f.conta}</button>
            <button type="button" aria-pressed={type === "cartao"} onClick={() => setType("cartao")}>{f.cartao}</button>
          </div>
        )}
        <div className="field"><label htmlFor="ac-bank">{f.bank}</label>
          <input id="ac-bank" value={bank} onChange={(e) => setBank(e.target.value)} placeholder={f.bankPh} required /></div>
        <div className="field"><label htmlFor="ac-name">{f.nick}</label>
          <input id="ac-name" value={name} onChange={(e) => setName(e.target.value)} placeholder={type === "cartao" ? f.defaultCard : f.defaultAccount} /></div>
        <div className="row2">
          <div className="field"><label htmlFor="ac-bal">{type === "cartao" ? f.bill : f.balance}</label>
            <input id="ac-bal" inputMode="decimal" value={balance} onChange={(e) => setBalance(e.target.value)} /></div>
          {type === "cartao" && (
            <div className="field"><label htmlFor="ac-close">{f.closes}</label>
              <input id="ac-close" inputMode="numeric" value={closing} onChange={(e) => setClosing(e.target.value)} placeholder={f.closesPh} /></div>
          )}
        </div>
        {act.error && <p className="err">{act.error}</p>}
        <button className="btn" disabled={act.busy}>{account ? t.common.save : f.add}</button>
        {account && (
          <ConfirmButton label={f.del} confirmLabel={f.delConfirm} disabled={act.busy}
            onConfirm={() => act.run(async () => { await api(`/api/accounts/${account.id}`, "DELETE"); toast(f.deleted); onClose(); })} />
        )}
      </form>
    </Sheet>
  );
}

// ---------- divisions ----------

// Same order as t.divForm.presets.
const DIV_PRESETS: { cats: CatId[]; fixed?: boolean }[] = [
  { cats: ["moradia", "mercado", "transporte", "saude", "educacao"] },
  { cats: ["comer", "lazer", "compras"] },
  { cats: ["assin"], fixed: true },
];

export function DivisionSheet({ division, onClose }: { division?: Division; onClose: () => void }) {
  const state = useAppState();
  const { api, toast } = useStore();
  const { t } = useI18n();
  const f = t.divForm;
  const act = useAction();
  const [name, setName] = useState(division?.name ?? "");
  const [limit, setLimit] = useState(division ? centsToInput(division.limitCents) : "");
  const [fixed, setFixed] = useState(division?.fixed ?? false);
  const [cats, setCats] = useState<CatId[]>(division?.cats ?? []);
  const owner = (c: CatId) => state.divisions.find((x) => x.id !== division?.id && x.cats.includes(c));
  const presets = DIV_PRESETS.map((p, i) => ({ ...p, name: f.presets[i] }))
    .filter((p) => !state.divisions.some((x) => x.name === p.name));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const cents = parseMoney(limit);
    if (!cents || cents <= 0) return act.setError(f.limitError);
    const body = { name, limitCents: cents, fixed, cats };
    act.run(async () => {
      if (division) await api(`/api/divisions/${division.id}`, "PATCH", body);
      else await api("/api/divisions", "POST", body);
      toast(division ? f.updated : f.created);
      onClose();
    });
  };

  return (
    <Sheet title={division ? f.editTitle : f.newTitle} eyebrow={f.eyebrow} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        {!division && presets.length > 0 && (
          <div className="chips wrap">
            {presets.map((p) => (
              <button type="button" key={p.name} className="chip" aria-pressed={name === p.name}
                onClick={() => { setName(p.name); setCats(p.cats); setFixed(!!p.fixed); }}>{p.name}</button>
            ))}
          </div>
        )}
        <div className="field"><label htmlFor="dv-name">{f.name}</label>
          <input id="dv-name" value={name} onChange={(e) => setName(e.target.value)} placeholder={f.namePh} required /></div>
        <div className="field"><label htmlFor="dv-limit">{f.limit}</label>
          <input id="dv-limit" inputMode="decimal" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder={f.limitPh} required /></div>
        <label className="check"><input type="checkbox" checked={fixed} onChange={(e) => setFixed(e.target.checked)} />
          <span>{f.fixed}</span></label>
        <div className="slabel">{f.catsLabel}</div>
        <CatGrid options={EXP_CATS} value={cats}
          onPick={(c) => setCats(cats.includes(c) ? cats.filter((x) => x !== c) : [...cats, c])}
          note={(c) => { const o = owner(c); return o && !cats.includes(c) ? f.inOther(o.name) : null; }} />
        <p className="muted">{f.moveNote}</p>
        {act.error && <p className="err">{act.error}</p>}
        <button className="btn" disabled={act.busy}>{division ? t.common.save : f.create}</button>
        {division && (
          <ConfirmButton label={f.del} confirmLabel={t.common.tapAgainDelete} disabled={act.busy}
            onConfirm={() => act.run(async () => { await api(`/api/divisions/${division.id}`, "DELETE"); toast(f.deleted); onClose(); })} />
        )}
      </form>
    </Sheet>
  );
}

// ---------- goals ----------

export function GoalSheet({ goal, onClose }: { goal?: Goal; onClose: () => void }) {
  const state = useAppState();
  const { api, toast } = useStore();
  const { t } = useI18n();
  const f = t.goalForm;
  const act = useAction();
  const months = nextMonths(monthOf(state.today), 72);
  const [name, setName] = useState(goal?.name ?? "");
  const [target, setTarget] = useState(goal ? centsToInput(goal.targetCents) : "");
  const [saved, setSaved] = useState(goal ? centsToInput(goal.savedCents) : "0");
  const [deadline, setDeadline] = useState(goal?.deadline ?? months[11]);

  const tv = parseMoney(target) ?? 0, sv = parseMoney(saved) ?? 0;
  const ml = monthsLeft(deadline, state.today);
  const per = Math.max(0, (tv - sv) / ml);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (tv <= 0) return act.setError(f.targetError);
    act.run(async () => {
      if (goal) await api(`/api/goals/${goal.id}`, "PATCH", { name, targetCents: tv, savedCents: sv, deadline });
      else await api("/api/goals", "POST", { name, targetCents: tv, initialCents: sv, deadline });
      toast(goal ? f.updated : f.created);
      onClose();
    });
  };

  return (
    <Sheet title={goal ? f.editTitle : f.newTitle} eyebrow={f.eyebrow} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        {!goal && (
          <div className="chips wrap">
            {f.presets.map((p) => <button type="button" key={p} className="chip" aria-pressed={name === p} onClick={() => setName(p)}>{p}</button>)}
          </div>
        )}
        <div className="field"><label htmlFor="gl-name">{f.name}</label>
          <input id="gl-name" value={name} onChange={(e) => setName(e.target.value)} required /></div>
        <div className="row2">
          <div className="field"><label htmlFor="gl-target">{f.target}</label>
            <input id="gl-target" inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} required /></div>
          <div className="field"><label htmlFor="gl-saved">{f.saved}</label>
            <input id="gl-saved" inputMode="decimal" value={saved} onChange={(e) => setSaved(e.target.value)} /></div>
        </div>
        <div className="field"><label htmlFor="gl-dl">{f.deadline}</label>
          <select id="gl-dl" value={deadline} onChange={(e) => setDeadline(e.target.value)}>
            {months.map((m) => <option key={m} value={m}>{shortMonth(m)}</option>)}
          </select></div>
        <div className="calc">
          ({brl0(tv)} − {brl0(sv)}) ÷ {t.common.months(ml)}
          <b>{f.perMonth(brl(per))}</b>
        </div>
        {act.error && <p className="err">{act.error}</p>}
        <button className="btn" disabled={act.busy}>{goal ? t.common.save : f.create}</button>
        {goal && (
          <ConfirmButton label={f.del} confirmLabel={t.common.tapAgainDelete} disabled={act.busy}
            onConfirm={() => act.run(async () => { await api(`/api/goals/${goal.id}`, "DELETE"); toast(f.deleted); onClose(); })} />
        )}
      </form>
    </Sheet>
  );
}

export function SaveSheet({ goal, onClose }: { goal: Goal; onClose: () => void }) {
  const state = useAppState();
  const { api, toast } = useStore();
  const { t } = useI18n();
  const f = t.saveForm;
  const act = useAction();
  const rest = Math.max(0, Math.round(monthlyNeed(goal, state.today) - goal.monthSavedCents));
  const [amount, setAmount] = useState(centsToInput(rest || 10000));
  const quick = [5000, 10000, 20000, Math.round(rest / 100) * 100].filter((v, i, a) => v > 0 && a.indexOf(v) === i);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const cents = parseMoney(amount);
    if (!cents || cents <= 0) return act.setError(t.txForm.amountError);
    act.run(async () => {
      await api(`/api/goals/${goal.id}/contributions`, "POST", { amountCents: cents });
      toast(f.saved(brl(cents), goal.name));
      onClose();
    });
  };

  return (
    <Sheet title={f.title(goal.name)} eyebrow={f.eyebrow} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <p className="muted">{rest > 0 ? f.rest(brl(rest)) : f.done}</p>
        <div className="chips wrap">
          {quick.map((v) => (
            <button type="button" key={v} className="chip" aria-pressed={parseMoney(amount) === v} onClick={() => setAmount(centsToInput(v))}>{brl0(v)}</button>
          ))}
        </div>
        <div className="field"><label htmlFor="sv-amt">{f.amount}</label>
          <input id="sv-amt" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
        <p className="muted">{f.note}</p>
        {act.error && <p className="err">{act.error}</p>}
        <button className="btn accent" disabled={act.busy}>{f.submit}</button>
      </form>
    </Sheet>
  );
}
