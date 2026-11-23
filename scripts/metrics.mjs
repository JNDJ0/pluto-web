// Prints the MVP numbers (sign-ups and what people did after signing up).
// Usage: npm run metrics   (reads PLUTO_DB_PATH, or ./data/pluto.db)
import { DatabaseSync } from "node:sqlite";
import path from "node:path";

const dbPath = process.env.PLUTO_DB_PATH || path.join(process.cwd(), "data", "pluto.db");
const db = new DatabaseSync(dbPath, { readOnly: true });
const one = (sql) => Object.values(db.prepare(sql).get())[0];

const users = one("SELECT COUNT(*) FROM users");
const pct = (n) => (users ? `${Math.round((100 * n) / users)}%` : "-");
const rows = [
  ["Cadastros (nome + e-mail)", users],
  ["Conectaram um banco", one("SELECT COUNT(DISTINCT user_id) FROM pluggy_items")],
  ["Têm alguma conta (conectada ou manual)", one("SELECT COUNT(DISTINCT user_id) FROM accounts")],
  ["Criaram uma meta", one("SELECT COUNT(DISTINCT user_id) FROM goals")],
  ["Criaram um orçamento (divisão)", one("SELECT COUNT(DISTINCT user_id) FROM divisions")],
];

console.log(`Banco: ${dbPath}\n`);
for (const [label, n] of rows) console.log(`${label.padEnd(42)} ${String(n).padStart(4)}  ${label.startsWith("Cadastros") ? "" : pct(n)}`);
console.log("\nCadastros por dia:");
for (const r of db.prepare("SELECT date(created_at) AS dia, COUNT(*) AS n FROM users GROUP BY dia ORDER BY dia").all()) {
  console.log(`  ${r.dia}  ${r.n}`);
}
