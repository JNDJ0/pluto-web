import { PluggyClient } from "pluggy-sdk";
import { db, inTransaction } from "./db";
import { mapPluggyCategory } from "./categories";
import { ruleFor, UserError } from "./repo";
import { todayISO } from "./format";

/** How far back the first sync reaches. */
const HISTORY_DAYS = 90;
// Pluggy groups connections by this id; one per Pluto user.
const clientUserId = (uid: number) => `pluto-user-${uid}`;

export const pluggyConfig = () => ({
  enabled: !!(process.env.PLUGGY_CLIENT_ID && process.env.PLUGGY_CLIENT_SECRET),
  sandbox: process.env.PLUGGY_INCLUDE_SANDBOX !== "false",
});

const g = globalThis as unknown as { __pluggy?: PluggyClient };

function client(): PluggyClient {
  if (!pluggyConfig().enabled) throw new UserError("A Pluggy não está configurada. Preencha PLUGGY_CLIENT_ID e PLUGGY_CLIENT_SECRET.", "Pluggy isn't configured. Set PLUGGY_CLIENT_ID and PLUGGY_CLIENT_SECRET.");
  g.__pluggy ??= new PluggyClient({
    clientId: process.env.PLUGGY_CLIENT_ID!,
    clientSecret: process.env.PLUGGY_CLIENT_SECRET!,
  });
  return g.__pluggy;
}

/** A short-lived token the browser uses to open the Pluggy Connect widget. */
export async function createConnectToken(uid: number, itemId?: string) {
  if (itemId) assertOwnItem(uid, itemId);
  const { accessToken } = await client().createConnectToken(itemId, {
    clientUserId: clientUserId(uid),
    avoidDuplicates: true,
  });
  return accessToken;
}

const isoDay = (d: Date | string) => new Date(d).toISOString().slice(0, 10);

/** A bank connection that another user already owns can't be read or changed. */
function assertOwnItem(uid: number, itemId: string) {
  const row = db().prepare("SELECT user_id FROM pluggy_items WHERE id = ?").get(itemId) as { user_id: number | null } | undefined;
  if (row && row.user_id !== uid) throw new UserError("Conexão não encontrada.", "Connection not found.");
}

/** Pulls an item's accounts and transactions from Pluggy into SQLite. */
export async function syncItem(uid: number, itemId: string) {
  assertOwnItem(uid, itemId);
  const c = client();
  const item = await c.fetchItem(itemId);
  const { results: accounts } = await c.fetchAccounts(itemId);

  const from = new Date();
  from.setDate(from.getDate() - HISTORY_DAYS);
  const txnsByAccount = await Promise.all(
    accounts.map((a) => c.fetchAllTransactions(a.id, { dateFrom: todayISO(from) })),
  );

  const counts = { accounts: accounts.length, added: 0, updated: 0 };
  inTransaction(() => {
    const d = db();
    d.prepare(`
      INSERT INTO pluggy_items (id, user_id, connector_name, status, error, last_synced_at)
      VALUES (?, ?, ?, ?, ?, datetime('now'))
      ON CONFLICT(id) DO UPDATE SET connector_name = excluded.connector_name, status = excluded.status,
        error = excluded.error, last_synced_at = excluded.last_synced_at`)
      .run(item.id, uid, item.connector.name, item.status, item.error?.message ?? null);

    const upsertAccount = d.prepare(`
      INSERT INTO accounts (user_id, name, bank, type, balance_cents, closing_day, source, pluggy_account_id, pluggy_item_id)
      VALUES (?, ?, ?, ?, ?, ?, 'pluggy', ?, ?)
      ON CONFLICT(pluggy_account_id) DO UPDATE SET name = excluded.name, bank = excluded.bank, type = excluded.type,
        balance_cents = excluded.balance_cents, closing_day = excluded.closing_day, updated_at = datetime('now')
      RETURNING id`);
    const findTxn = d.prepare("SELECT id FROM transactions WHERE pluggy_transaction_id = ?");
    const updateTxn = d.prepare(
      "UPDATE transactions SET account_id = ?, date = ?, description = ?, amount_cents = ?, pluggy_category = ? WHERE id = ?",
    );
    const insertTxn = d.prepare(`
      INSERT INTO transactions (account_id, date, description, amount_cents, category, category_source, needs_review, pluggy_transaction_id, pluggy_category)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);

    accounts.forEach((a, i) => {
      const isCard = a.type === "CREDIT";
      const close = a.creditData?.balanceCloseDate ? new Date(a.creditData.balanceCloseDate).getUTCDate() : null;
      const { id: accountId } = upsertAccount.get(
        uid,
        a.marketingName || a.name,
        item.connector.name,
        isCard ? "cartao" : "conta",
        Math.round(Math.abs(a.balance ?? 0) * 100) * (isCard || a.balance >= 0 ? 1 : -1),
        close,
        a.id,
        item.id,
      ) as { id: number };

      for (const t of txnsByAccount[i]) {
        // Pluggy's `type` says the direction; the sign of `amount` differs between bank and card accounts.
        const amount = Math.round(Math.abs(t.amount) * 100) * (t.type === "DEBIT" ? -1 : 1);
        const description = (t.description || t.merchant?.name || "Sem descrição").slice(0, 120);
        const existing = findTxn.get(t.id) as { id: number } | undefined;
        if (existing) {
          // Keep whatever category the user or a rule already set.
          updateTxn.run(accountId, isoDay(t.date), description, amount, t.category, existing.id);
          counts.updated++;
        } else {
          const rule = ruleFor(uid, description);
          const guess = mapPluggyCategory(t.category, description, amount);
          insertTxn.run(
            accountId, isoDay(t.date), description, amount,
            rule ?? guess.cat, rule ? "rule" : "auto", rule || guess.sure ? 0 : 1,
            t.id, t.category,
          );
          counts.added++;
        }
      }
    });
  });
  return counts;
}

export async function syncAll(uid: number) {
  const ids = (db().prepare("SELECT id FROM pluggy_items WHERE user_id = ?").all(uid) as unknown as { id: string }[]).map((r) => r.id);
  for (const id of ids) await syncItem(uid, id);
  return { items: ids.length };
}

/** Revokes the connection at Pluggy and removes its accounts and transactions locally. */
export async function removeItem(uid: number, itemId: string) {
  assertOwnItem(uid, itemId);
  try {
    await client().deleteItem(itemId);
  } catch {
    // Already gone at Pluggy, or keys removed: still clean up locally.
  }
  db().prepare("DELETE FROM pluggy_items WHERE id = ? AND user_id = ?").run(itemId, uid);
}
