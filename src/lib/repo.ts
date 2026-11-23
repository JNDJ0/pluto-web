import { db, inTransaction } from "./db";
import { EXP_CATS, isCat, type CatId } from "./categories";
import { monthOf, todayISO } from "./format";
import { normDesc } from "./finance";
import type { Account, AccountType, AppState, Division, Goal, PluggyItem, Txn } from "./types";

/**
 * An error caused by bad input; API routes answer it with HTTP 400.
 * Carries the message in Portuguese (`message`) and English (`en`).
 */
export class UserError extends Error {
  constructor(pt: string, readonly en: string = pt) {
    super(pt);
  }
}

/** A field label in both languages, e.g. ["o banco", "the bank"]. */
type Label = [pt: string, en: string];
const cap = (x: string) => x[0].toUpperCase() + x.slice(1);

type AccountRow = {
  id: number; name: string; bank: string; type: AccountType; balance_cents: number;
  closing_day: number | null; source: "manual" | "pluggy"; pluggy_item_id: string | null; updated_at: string;
};
type TxnRow = {
  id: number; account_id: number; date: string; description: string; amount_cents: number;
  category: string; category_source: Txn["categorySource"]; needs_review: number; tags: string;
  pluggy_transaction_id: string | null; pluggy_category: string | null;
};

const toAccount = (r: AccountRow): Account => ({
  id: r.id, name: r.name, bank: r.bank, type: r.type, balanceCents: r.balance_cents,
  closingDay: r.closing_day, source: r.source, pluggyItemId: r.pluggy_item_id, updatedAt: r.updated_at,
});

const toTxn = (r: TxnRow): Txn => ({
  id: r.id, accountId: r.account_id, date: r.date, description: r.description, amountCents: r.amount_cents,
  category: isCat(r.category) ? r.category : "outros", categorySource: r.category_source,
  needsReview: !!r.needs_review, tags: parseTags(r.tags), source: r.pluggy_transaction_id ? "pluggy" : "manual",
  pluggyCategory: r.pluggy_category,
});

function parseTags(raw: string): string[] {
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}


export function cleanTags(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const out = input
    .filter((x): x is string => typeof x === "string")
    .map((t) => t.trim().toLowerCase().replace(/^#/, "").replace(/\s+/g, "-").slice(0, 32))
    .filter(Boolean);
  return [...new Set(out)].slice(0, 12);
}

// ---------- validation helpers ----------

function text(v: unknown, [pt, en]: Label, max = 80): string {
  if (typeof v !== "string" || !v.trim()) throw new UserError(`Preencha ${pt}.`, `Please fill in ${en}.`);
  return v.trim().slice(0, max);
}
function cents(v: unknown, [pt, en]: Label, { allowZero = false, allowNegative = false } = {}): number {
  if (typeof v !== "number" || !Number.isInteger(v)) throw new UserError(`Informe ${pt}.`, `Please enter ${en}.`);
  if (!allowNegative && v < 0) throw new UserError(`${cap(pt)} não pode ser negativo.`, `${cap(en)} can't be negative.`);
  if (!allowZero && v === 0) throw new UserError(`${cap(pt)} precisa ser maior que zero.`, `${cap(en)} must be greater than zero.`);
  return v;
}
function isoDate(v: unknown): string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v)))
    throw new UserError("Informe uma data válida.", "Enter a valid date.");
  return v;
}
function yearMonth(v: unknown): string {
  if (typeof v !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(v)) throw new UserError("Escolha um mês válido.", "Choose a valid month.");
  return v;
}
function categories(v: unknown): CatId[] {
  if (!Array.isArray(v)) return [];
  return [...new Set(v.filter((c): c is CatId => isCat(c) && EXP_CATS.includes(c)))];
}

/** The signed-in user's id. Every query below is scoped to it. */
type Uid = number;

// ---------- state ----------

export function getState(uid: Uid, month: string, pluggy: { enabled: boolean; sandbox: boolean }): Omit<AppState, "user"> {
  yearMonth(month);
  const d = db();
  const today = todayISO();
  const accounts = (d.prepare("SELECT * FROM accounts WHERE user_id = ? ORDER BY type, bank, name").all(uid) as unknown as AccountRow[]).map(toAccount);
  const transactions = (
    d.prepare(`
      SELECT t.* FROM transactions t JOIN accounts a ON a.id = t.account_id
      WHERE a.user_id = ? AND substr(t.date, 1, 7) = ? ORDER BY t.date DESC, t.id DESC`).all(uid, month) as unknown as TxnRow[]
  ).map(toTxn);

  const divRows = d.prepare("SELECT * FROM divisions WHERE user_id = ? ORDER BY position, id").all(uid) as unknown as
    { id: number; name: string; limit_cents: number; fixed: number }[];
  const catRows = d.prepare("SELECT category, division_id FROM division_categories WHERE user_id = ?").all(uid) as unknown as
    { category: string; division_id: number }[];
  const divisions: Division[] = divRows.map((r) => ({
    id: r.id, name: r.name, limitCents: r.limit_cents, fixed: !!r.fixed,
    cats: EXP_CATS.filter((c) => catRows.some((x) => x.division_id === r.id && x.category === c)),
  }));

  const goals = (
    d.prepare(`
      SELECT g.*,
        g.initial_cents + COALESCE((SELECT SUM(amount_cents) FROM goal_contributions c WHERE c.goal_id = g.id), 0) AS saved,
        COALESCE((SELECT SUM(amount_cents) FROM goal_contributions c WHERE c.goal_id = g.id AND substr(c.date, 1, 7) = ?), 0) AS month_saved
      FROM goals g WHERE g.user_id = ? ORDER BY g.id`).all(monthOf(today), uid) as unknown as
      { id: number; name: string; target_cents: number; deadline: string; saved: number; month_saved: number }[]
  ).map<Goal>((r) => ({
    id: r.id, name: r.name, targetCents: r.target_cents, deadline: r.deadline,
    savedCents: r.saved, monthSavedCents: r.month_saved,
  }));

  const tagRows = d.prepare(`
    SELECT t.tags FROM transactions t JOIN accounts a ON a.id = t.account_id
    WHERE a.user_id = ? AND t.tags != '[]'`).all(uid) as unknown as { tags: string }[];
  const tags = [...new Set(tagRows.flatMap((r) => parseTags(r.tags)))].sort();

  const rules = Object.fromEntries(
    (d.prepare("SELECT description, category FROM rules WHERE user_id = ?").all(uid) as unknown as { description: string; category: string }[])
      .filter((r) => isCat(r.category))
      .map((r) => [r.description, r.category as CatId]),
  );

  const items = (
    d.prepare("SELECT * FROM pluggy_items WHERE user_id = ? ORDER BY created_at").all(uid) as unknown as
      { id: string; connector_name: string; status: string; error: string | null; last_synced_at: string | null }[]
  ).map<PluggyItem>((r) => ({
    id: r.id, connectorName: r.connector_name, status: r.status, error: r.error, lastSyncedAt: r.last_synced_at,
  }));

  return { month, today, accounts, transactions, divisions, goals, tags, rules, pluggy: { ...pluggy, items } };
}

// ---------- accounts ----------

function getAccountRow(uid: Uid, id: number): AccountRow {
  const r = db().prepare("SELECT * FROM accounts WHERE id = ? AND user_id = ?").get(id, uid) as unknown as AccountRow | undefined;
  if (!r) throw new UserError("Conta não encontrada.", "Account not found.");
  return r;
}

export function createAccount(uid: Uid, input: Record<string, unknown>) {
  const type = input.type === "cartao" ? "cartao" : "conta";
  const name = text(input.name, ["o nome da conta", "the account name"]);
  const bank = text(input.bank, ["o banco", "the bank"]);
  const balance = cents(input.balanceCents ?? 0, ["o saldo", "the balance"], { allowZero: true, allowNegative: type === "conta" });
  const closing = type === "cartao" ? closingDay(input.closingDay) : null;
  const r = db()
    .prepare("INSERT INTO accounts (user_id, name, bank, type, balance_cents, closing_day) VALUES (?, ?, ?, ?, ?, ?)")
    .run(uid, name, bank, type, balance, closing);
  return { id: Number(r.lastInsertRowid) };
}

function closingDay(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1 || n > 31) throw new UserError("O dia de fechamento vai de 1 a 31.", "The closing day must be between 1 and 31.");
  return n;
}

export function updateAccount(uid: Uid, id: number, input: Record<string, unknown>) {
  const row = getAccountRow(uid, id);
  if (row.source === "pluggy") throw new UserError("Contas conectadas pela Pluggy são atualizadas na sincronização.", "Accounts connected through Pluggy are updated when you sync.");
  const name = input.name !== undefined ? text(input.name, ["o nome da conta", "the account name"]) : row.name;
  const bank = input.bank !== undefined ? text(input.bank, ["o banco", "the bank"]) : row.bank;
  const balance = input.balanceCents !== undefined
    ? cents(input.balanceCents, ["o saldo", "the balance"], { allowZero: true, allowNegative: row.type === "conta" })
    : row.balance_cents;
  const closing = row.type === "cartao" && input.closingDay !== undefined ? closingDay(input.closingDay) : row.closing_day;
  db().prepare("UPDATE accounts SET name = ?, bank = ?, balance_cents = ?, closing_day = ?, updated_at = datetime('now') WHERE id = ?")
    .run(name, bank, balance, closing, id);
}

export function deleteAccount(uid: Uid, id: number) {
  const row = getAccountRow(uid, id);
  if (row.source === "pluggy") throw new UserError("Para remover uma conta conectada, desconecte o banco.", "To remove a connected account, disconnect the bank.");
  db().prepare("DELETE FROM accounts WHERE id = ?").run(id);
}

/** Keeps a manual account's balance in step with its transactions. */
function applyToBalance(uid: Uid, accountId: number, amountCents: number) {
  const row = getAccountRow(uid, accountId);
  if (row.source !== "manual") return;
  // A purchase (negative) lowers a checking balance and raises a card bill.
  const delta = row.type === "conta" ? amountCents : -amountCents;
  db().prepare("UPDATE accounts SET balance_cents = balance_cents + ?, updated_at = datetime('now') WHERE id = ?").run(delta, accountId);
}

// ---------- transactions ----------

function getTxnRow(uid: Uid, id: number): TxnRow {
  const r = db().prepare(`
    SELECT t.* FROM transactions t JOIN accounts a ON a.id = t.account_id
    WHERE t.id = ? AND a.user_id = ?`).get(id, uid) as unknown as TxnRow | undefined;
  if (!r) throw new UserError("Gasto não encontrado.", "Entry not found.");
  return r;
}

export function ruleFor(uid: Uid, description: string): CatId | null {
  const r = db().prepare("SELECT category FROM rules WHERE user_id = ? AND description = ?").get(uid, normDesc(description)) as
    | { category: string } | undefined;
  return r && isCat(r.category) ? r.category : null;
}

export function createTxn(uid: Uid, input: Record<string, unknown>) {
  return inTransaction(() => {
    const accountId = Number(input.accountId);
    getAccountRow(uid, accountId);
    const description = text(input.description, ["a descrição", "the description"], 120);
    const amount = cents(input.amountCents, ["o valor", "the amount"], { allowNegative: true });
    const date = isoDate(input.date);
    const tags = cleanTags(input.tags);
    let category: CatId;
    let source: Txn["categorySource"];
    let review = 0;
    const rule = ruleFor(uid, description);
    if (isCat(input.category)) { category = input.category; source = "user"; }
    else if (rule) { category = rule; source = "rule"; }
    else { category = amount > 0 ? "renda" : "outros"; source = "auto"; review = amount > 0 ? 0 : 1; }
    const r = db()
      .prepare("INSERT INTO transactions (account_id, date, description, amount_cents, category, category_source, needs_review, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .run(accountId, date, description, amount, category, source, review, JSON.stringify(tags));
    applyToBalance(uid, accountId, amount);
    return { id: Number(r.lastInsertRowid) };
  });
}

export function updateTxn(uid: Uid, id: number, input: Record<string, unknown>) {
  return inTransaction(() => {
    const row = getTxnRow(uid, id);
    const d = db();
    let applied = 0;

    if (input.category !== undefined) {
      if (!isCat(input.category)) throw new UserError("Categoria inválida.", "Invalid category.");
      d.prepare("UPDATE transactions SET category = ?, category_source = 'user', needs_review = 0 WHERE id = ?").run(input.category, id);
    }
    if (input.confirm === true) d.prepare("UPDATE transactions SET needs_review = 0 WHERE id = ?").run(id);
    if (input.tags !== undefined) d.prepare("UPDATE transactions SET tags = ? WHERE id = ?").run(JSON.stringify(cleanTags(input.tags)), id);

    // "Always categorize this description like this"
    if (input.rule === true) {
      const cat = isCat(input.category) ? input.category : (getTxnRow(uid, id).category as CatId);
      const key = normDesc(row.description);
      d.prepare("INSERT INTO rules (user_id, description, category) VALUES (?, ?, ?) ON CONFLICT(user_id, description) DO UPDATE SET category = excluded.category").run(uid, key, cat);
      const same = (d.prepare(`
        SELECT t.id, t.description FROM transactions t JOIN accounts a ON a.id = t.account_id
        WHERE a.user_id = ? AND t.id != ?`).all(uid, id) as unknown as
        { id: number; description: string }[]).filter((r) => normDesc(r.description) === key);
      const upd = d.prepare("UPDATE transactions SET category = ?, category_source = 'rule', needs_review = 0 WHERE id = ?");
      for (const r of same) upd.run(cat, r.id);
      applied = same.length;
    } else if (input.rule === false) {
      d.prepare("DELETE FROM rules WHERE user_id = ? AND description = ?").run(uid, normDesc(row.description));
    }

    // Editing the core fields is only possible for transactions typed in by hand.
    const editsCore = ["description", "amountCents", "date", "accountId"].some((k) => input[k] !== undefined);
    if (editsCore) {
      if (row.pluggy_transaction_id) throw new UserError("Gastos vindos do banco não podem ser editados, só recategorizados.", "Entries from your bank can't be edited, only recategorized.");
      const description = input.description !== undefined ? text(input.description, ["a descrição", "the description"], 120) : row.description;
      const amount = input.amountCents !== undefined ? cents(input.amountCents, ["o valor", "the amount"], { allowNegative: true }) : row.amount_cents;
      const date = input.date !== undefined ? isoDate(input.date) : row.date;
      const accountId = input.accountId !== undefined ? Number(input.accountId) : row.account_id;
      getAccountRow(uid, accountId);
      applyToBalance(uid, row.account_id, -row.amount_cents);
      applyToBalance(uid, accountId, amount);
      d.prepare("UPDATE transactions SET description = ?, amount_cents = ?, date = ?, account_id = ? WHERE id = ?")
        .run(description, amount, date, accountId, id);
    }
    return { applied };
  });
}

export function deleteTxn(uid: Uid, id: number) {
  return inTransaction(() => {
    const row = getTxnRow(uid, id);
    if (row.pluggy_transaction_id) throw new UserError("Gastos vindos do banco não podem ser apagados. Eles voltariam na próxima sincronização.", "Entries from your bank can't be deleted. They would come back on the next sync.");
    applyToBalance(uid, row.account_id, -row.amount_cents);
    db().prepare("DELETE FROM transactions WHERE id = ?").run(id);
  });
}

// ---------- divisions ----------

function assignCats(uid: Uid, divisionId: number, cats: CatId[]) {
  const d = db();
  d.prepare("DELETE FROM division_categories WHERE division_id = ?").run(divisionId);
  // A category lives in at most one of the user's divisions; picking it here moves it.
  const ins = d.prepare("INSERT INTO division_categories (user_id, category, division_id) VALUES (?, ?, ?) ON CONFLICT(user_id, category) DO UPDATE SET division_id = excluded.division_id");
  for (const c of cats) ins.run(uid, c, divisionId);
}

export function createDivision(uid: Uid, input: Record<string, unknown>) {
  return inTransaction(() => {
    const name = text(input.name, ["o nome da divisão", "the division name"], 40);
    const limit = cents(input.limitCents, ["o limite", "the limit"]);
    const pos = (db().prepare("SELECT COALESCE(MAX(position), 0) + 1 AS p FROM divisions WHERE user_id = ?").get(uid) as { p: number }).p;
    const r = db().prepare("INSERT INTO divisions (user_id, name, limit_cents, fixed, position) VALUES (?, ?, ?, ?, ?)")
      .run(uid, name, limit, input.fixed ? 1 : 0, pos);
    const id = Number(r.lastInsertRowid);
    assignCats(uid, id, categories(input.cats));
    return { id };
  });
}

export function updateDivision(uid: Uid, id: number, input: Record<string, unknown>) {
  return inTransaction(() => {
    const row = db().prepare("SELECT * FROM divisions WHERE id = ? AND user_id = ?").get(id, uid) as
      { name: string; limit_cents: number; fixed: number } | undefined;
    if (!row) throw new UserError("Divisão não encontrada.", "Division not found.");
    const name = input.name !== undefined ? text(input.name, ["o nome da divisão", "the division name"], 40) : row.name;
    const limit = input.limitCents !== undefined ? cents(input.limitCents, ["o limite", "the limit"]) : row.limit_cents;
    const fixed = input.fixed !== undefined ? (input.fixed ? 1 : 0) : row.fixed;
    db().prepare("UPDATE divisions SET name = ?, limit_cents = ?, fixed = ? WHERE id = ?").run(name, limit, fixed, id);
    if (input.cats !== undefined) assignCats(uid, id, categories(input.cats));
  });
}

export function deleteDivision(uid: Uid, id: number) {
  db().prepare("DELETE FROM divisions WHERE id = ? AND user_id = ?").run(id, uid);
}

// ---------- goals ----------

export function createGoal(uid: Uid, input: Record<string, unknown>) {
  const name = text(input.name, ["o nome da meta", "the goal name"], 50);
  const target = cents(input.targetCents, ["o valor da meta", "the goal amount"]);
  const initial = cents(input.initialCents ?? 0, ["o valor já guardado", "the amount already saved"], { allowZero: true });
  const deadline = yearMonth(input.deadline);
  const r = db().prepare("INSERT INTO goals (user_id, name, target_cents, initial_cents, deadline) VALUES (?, ?, ?, ?, ?)")
    .run(uid, name, target, Math.min(initial, target), deadline);
  return { id: Number(r.lastInsertRowid) };
}

export function updateGoal(uid: Uid, id: number, input: Record<string, unknown>) {
  return inTransaction(() => {
    const d = db();
    const row = d.prepare("SELECT * FROM goals WHERE id = ? AND user_id = ?").get(id, uid) as
      { name: string; target_cents: number; initial_cents: number; deadline: string } | undefined;
    if (!row) throw new UserError("Meta não encontrada.", "Goal not found.");
    const name = input.name !== undefined ? text(input.name, ["o nome da meta", "the goal name"], 50) : row.name;
    const target = input.targetCents !== undefined ? cents(input.targetCents, ["o valor da meta", "the goal amount"]) : row.target_cents;
    const deadline = input.deadline !== undefined ? yearMonth(input.deadline) : row.deadline;
    let initial = row.initial_cents;
    // The form edits the total saved; contributions stay, the starting amount absorbs the difference.
    if (input.savedCents !== undefined) {
      const saved = cents(input.savedCents, ["o valor já guardado", "the amount already saved"], { allowZero: true });
      const contrib = (d.prepare("SELECT COALESCE(SUM(amount_cents), 0) AS s FROM goal_contributions WHERE goal_id = ?").get(id) as { s: number }).s;
      initial = saved - contrib;
    }
    d.prepare("UPDATE goals SET name = ?, target_cents = ?, initial_cents = ?, deadline = ? WHERE id = ?")
      .run(name, target, initial, deadline, id);
  });
}

export function deleteGoal(uid: Uid, id: number) {
  db().prepare("DELETE FROM goals WHERE id = ? AND user_id = ?").run(id, uid);
}

export function addContribution(uid: Uid, goalId: number, input: Record<string, unknown>) {
  const exists = db().prepare("SELECT 1 FROM goals WHERE id = ? AND user_id = ?").get(goalId, uid);
  if (!exists) throw new UserError("Meta não encontrada.", "Goal not found.");
  const amount = cents(input.amountCents, ["o valor", "the amount"]);
  db().prepare("INSERT INTO goal_contributions (goal_id, amount_cents, date) VALUES (?, ?, ?)").run(goalId, amount, todayISO());
}
