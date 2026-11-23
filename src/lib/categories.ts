export const CAT_IDS = [
  "moradia",
  "mercado",
  "transporte",
  "saude",
  "educacao",
  "comer",
  "lazer",
  "compras",
  "assin",
  "outros",
  "renda",
  "transferencia",
] as const;

export type CatId = (typeof CAT_IDS)[number];

export const CATS: Record<CatId, string> = {
  moradia: "Moradia",
  mercado: "Mercado",
  transporte: "Transporte",
  saude: "Saúde",
  educacao: "Educação",
  comer: "Comer fora",
  lazer: "Lazer",
  compras: "Compras",
  assin: "Assinaturas",
  outros: "Outros",
  renda: "Entradas",
  transferencia: "Entre contas",
};

/** Categories a spending division can hold. */
export const EXP_CATS: CatId[] = [
  "moradia",
  "mercado",
  "transporte",
  "saude",
  "educacao",
  "comer",
  "lazer",
  "compras",
  "assin",
  "outros",
];

export const isCat = (x: unknown): x is CatId =>
  typeof x === "string" && (CAT_IDS as readonly string[]).includes(x);

// Pluggy returns its own category names (mostly in English). Each rule maps a
// keyword pattern to a Pluto category. Order matters: the first match wins.
const RULES: [RegExp, CatId][] = [
  [/same person|mesma titularidade|credit card payment|pagamento de fatura|investment|investimento|aplica[cç]|resgate/, "transferencia"],
  [/grocer|supermarket|supermercado|hortifruti/, "mercado"],
  [/eating out|restaurant|food delivery|delivery|bakery|padaria|coffee|caf[eé]|bar\b|lanchonete|food|alimenta/, "comer"],
  [/stream|digital service|subscription|assinatura|software|telecom|mobile|phone|celular|cloud/, "assin"],
  [/housing|rent\b|aluguel|utilit|electric|energia|water|[aá]gua|internet|condo|condom[ií]nio|moradia/, "moradia"],
  [/transport|taxi|ride|gas station|fuel|combust|parking|estaciona|toll|ped[aá]gio|bus\b|[oô]nibus|metro|metr[oô]/, "transporte"],
  [/health|sa[uú]de|pharma|farm[aá]c|drogaria|hospital|clinic|dent|doctor|m[eé]dic|gym|academia|wellness/, "saude"],
  [/educa|school|escola|universit|faculdade|course|curso|book|livr/, "educacao"],
  [/leisure|lazer|entertain|travel|viage|ticket|ingresso|game|jogo|cinema|show|sport|esporte|hotel|airline|lottery|aposta/, "lazer"],
  [/shopping|compras|cloth|vestu|electronic|eletr[oô]n|pet\b|gift|presente|department|marketplace/, "compras"],
  [/tax|imposto|fee|tarifa|juros|interest charge|iof/, "outros"],
];

const INCOME = /salary|sal[aá]rio|income|renda|retirement|aposentad|government|benef[ií]cio|scholarship|bolsa|proceeds|dividend|rendimento/;
const UNCLEAR = /transfer|pix|\bted\b|\bdoc\b|other|outros/;

/**
 * Picks a Pluto category for a transaction coming from Pluggy.
 * `sure` is false when the guess is weak and the user should confirm it.
 */
export function mapPluggyCategory(
  pluggyCategory: string | null,
  description: string,
  amountCents: number,
): { cat: CatId; sure: boolean } {
  const text = `${pluggyCategory ?? ""} ${description}`.toLowerCase();
  const transfer = RULES[0];
  if (transfer[0].test(text)) return { cat: "transferencia", sure: true };
  if (amountCents > 0) return { cat: "renda", sure: INCOME.test(text) };
  for (const [re, cat] of RULES.slice(1)) {
    if (re.test(text)) return { cat, sure: !UNCLEAR.test((pluggyCategory ?? "").toLowerCase()) };
  }
  return { cat: "outros", sure: false };
}
