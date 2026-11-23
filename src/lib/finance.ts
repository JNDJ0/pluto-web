import type { Division, Goal, Txn } from "./types";

/** Money that actually left you (transfers between your own accounts don't count). */
export const spendOf = (t: Txn) => (t.amountCents < 0 && t.category !== "transferencia" ? -t.amountCents : 0);
export const incomeOf = (t: Txn) => (t.amountCents > 0 && t.category !== "transferencia" ? t.amountCents : 0);

export function monthCtx(month: string, today: string) {
  const [y, m] = month.split("-").map(Number);
  const days = new Date(y, m, 0).getDate();
  const thisMonth = today.slice(0, 7);
  const isCurrent = month === thisMonth;
  const day = isCurrent ? Number(today.slice(8, 10)) : month < thisMonth ? days : 0;
  return { days, day, isCurrent, isPast: month < thisMonth, pace: day / days, daysLeft: isCurrent ? days - day + 1 : 0 };
}

export const divisionSpent = (d: Division, txns: Txn[]) =>
  txns.filter((t) => d.cats.includes(t.category)).reduce((s, t) => s + spendOf(t), 0);

export type Status = "good" | "warn" | "bad" | "neutral";

export type StatusKey = "bad" | "fixed" | "warn" | "good";

/** Visual status and the key of its label in the dictionary (`t.status`). */
export function divisionStatus(d: Division, spent: number, pace: number): [Status, StatusKey] {
  const r = spent / d.limitCents;
  if (r > 1) return ["bad", "bad"];
  if (d.fixed) return ["neutral", "fixed"];
  if (r > pace + 0.2) return ["warn", "warn"];
  return ["good", "good"];
}

export function monthsLeft(deadline: string, today: string) {
  const [y, m] = deadline.split("-").map(Number);
  const [ty, tm] = today.split("-").map(Number);
  return Math.max(1, (y - ty) * 12 + (m - tm));
}

export const monthlyNeed = (g: Goal, today: string) =>
  Math.max(0, (g.targetCents - g.savedCents) / monthsLeft(g.deadline, today));

/** How many days of saving for the goal an amount represents. */
export function goalDays(amountCents: number, g: Goal, today: string) {
  const perDay = monthlyNeed(g, today) / 30;
  return perDay > 0 ? amountCents / perDay : 0;
}

/** Key used to match "always categorize this description" rules. */
export const normDesc = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
