import type { CatId } from "./categories";

export type AccountType = "conta" | "cartao";

export type Account = {
  id: number;
  name: string;
  bank: string;
  type: AccountType;
  /** For a checking account, its balance. For a credit card, the open bill (positive). */
  balanceCents: number;
  closingDay: number | null;
  source: "manual" | "pluggy";
  pluggyItemId: string | null;
  updatedAt: string;
};

export type Txn = {
  id: number;
  accountId: number;
  date: string;
  description: string;
  /** Negative for money going out, positive for money coming in. */
  amountCents: number;
  category: CatId;
  categorySource: "auto" | "user" | "rule";
  needsReview: boolean;
  tags: string[];
  source: "manual" | "pluggy";
  pluggyCategory: string | null;
};

export type Division = {
  id: number;
  name: string;
  limitCents: number;
  fixed: boolean;
  cats: CatId[];
};

export type Goal = {
  id: number;
  name: string;
  targetCents: number;
  deadline: string;
  savedCents: number;
  /** Saved during the current calendar month. */
  monthSavedCents: number;
};

export type PluggyItem = {
  id: string;
  connectorName: string;
  status: string;
  error: string | null;
  lastSyncedAt: string | null;
};

export type AppState = {
  user: { id: number; name: string; email: string };
  month: string;
  today: string;
  accounts: Account[];
  transactions: Txn[];
  divisions: Division[];
  goals: Goal[];
  tags: string[];
  rules: Record<string, CatId>;
  pluggy: { enabled: boolean; sandbox: boolean; items: PluggyItem[] };
};
