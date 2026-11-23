export type Locale = "pt-BR" | "en-US";

// Set by the language provider on every render; server code only uses the
// date helpers below that don't depend on it.
let locale: Locale = "pt-BR";
export const setFormatLocale = (l: Locale) => {
  locale = l;
};

const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export const brl = (cents: number) =>
  (cents / 100).toLocaleString(locale, { style: "currency", currency: "BRL" });

export const brl0 = (cents: number) =>
  (cents / 100).toLocaleString(locale, { style: "currency", currency: "BRL", maximumFractionDigits: 0, minimumFractionDigits: 0 });

export const dec1 = (n: number) => n.toLocaleString(locale, { maximumFractionDigits: 1 });

/** Parses "1.234,56", "1234.56", "1,234.56", "R$ 12" and similar into cents. Returns null when invalid. */
export function parseMoney(input: string): number | null {
  let s = input.replace(/R\$|\s/g, "");
  if (!s) return null;
  const lastComma = s.lastIndexOf(","), lastDot = s.lastIndexOf(".");
  if (lastComma > lastDot) s = s.replace(/\./g, "").replace(",", ".");          // 1.234,56
  else if (lastComma >= 0) s = s.replace(/,/g, "");                             // 1,234.56
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");            // 1.234
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}

/** Cents to an editable string such as "1234,56" (or "1234.56" in English). */
export function centsToInput(cents: number) {
  if (cents % 100 === 0) return String(cents / 100);
  const v = (cents / 100).toFixed(2);
  return locale === "pt-BR" ? v.replace(".", ",") : v;
}

const pad = (n: number) => String(n).padStart(2, "0");

export function todayISO(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const monthOf = (iso: string) => iso.slice(0, 7);

export function addMonths(month: string, n: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

const firstOf = (month: string) => {
  const [y, m] = month.split("-").map(Number);
  return new Date(y, m - 1, 1);
};

/** "outubro de 2026" / "October 2026" */
export const monthLabel = (month: string) => firstOf(month).toLocaleDateString(locale, { month: "long", year: "numeric" });

/** "out/2026" / "Oct 2026" */
export function shortMonth(month: string) {
  if (locale === "pt-BR") {
    const [y, m] = month.split("-").map(Number);
    return `${MES[m - 1]}/${y}`;
  }
  return firstOf(month).toLocaleDateString(locale, { month: "short", year: "numeric" });
}

export function dayLabel(iso: string, today: string) {
  const en = locale === "en-US";
  if (iso === today) return en ? "Today" : "Hoje";
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  const [ty, tm, td] = today.split("-").map(Number);
  const diff = Math.round((new Date(ty, tm - 1, td).getTime() - date.getTime()) / 86400000);
  if (diff === 1) return en ? "Yesterday" : "Ontem";
  return date.toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "short" });
}

export function longDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" });
}

export function dateTime(d: Date) {
  return d.toLocaleString(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

/** The next `count` months after `from`, as YYYY-MM. */
export function nextMonths(from: string, count: number) {
  return Array.from({ length: count }, (_, i) => addMonths(from, i + 1));
}
