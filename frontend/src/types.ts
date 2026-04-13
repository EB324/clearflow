export type AccountType = "bank" | "credit_card" | "wallet";
export type TransactionType = "income" | "expense" | "transfer";
export type CategoryType = "income" | "expense";
export type TransferConfidence = "high" | "medium" | "low" | "manual";
export type Frequency = "monthly" | "biweekly" | "weekly";

export interface Account {
  id: number;
  name: string;
  institution: string;
  type: AccountType;
  currency: string;
  credit_limit: number | null;
  billing_close_day: number | null;
  billing_due_day: number | null;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
  balance: number;
  transaction_count: number;
}

export interface Category {
  id: number;
  name: string;
  type: CategoryType;
  icon: string;
  color: string;
  is_system: boolean;
}

export interface Transaction {
  id: number;
  account_id: number;
  date: string;
  post_date: string | null;
  description: string;
  amount: number;
  type: TransactionType;
  category_id: number | null;
  notes: string;
  transfer_pair_id: number | null;
  transfer_confidence: TransferConfidence | null;
  is_transfer_override: boolean;
  created_at: string;
  account_name: string | null;
  category_name: string | null;
}

export interface DashboardSummary {
  net_wealth: number;
  net_wealth_change: number;
  total_assets: number;
  total_liabilities: number;
  assets_breakdown: Account[];
  liabilities_breakdown: Account[];
  month_income: number;
  month_expenses: number;
  month_net: number;
  recent_transactions: Transaction[];
}

export interface CashFlowMonth {
  month: string;
  total_income: number;
  total_expenses: number;
  net: number;
}

export interface CategoryBreakdown {
  category_id: number | null;
  category_name: string;
  total: number;
  percentage: number;
  transaction_count: number;
}

export interface CashFlowDetail {
  month: string;
  total_income: number;
  total_expenses: number;
  net: number;
  income_breakdown: CategoryBreakdown[];
  expense_breakdown: CategoryBreakdown[];
  trailing_months: CashFlowMonth[];
}

export interface ForecastOverride {
  id: number;
  month: string;
  description: string;
  amount: number;
  type: TransactionType;
}

export interface ForecastMonth {
  month: string;
  expected_income: number;
  expected_expenses: number;
  net: number;
  cumulative_cash: number;
  overrides: ForecastOverride[];
  has_alert: boolean;
}

export interface RecurringItem {
  id: number;
  name: string;
  amount: number;
  category_id: number | null;
  account_id: number | null;
  frequency: Frequency;
  type: TransactionType;
  is_active: boolean;
}

export interface ParsedTransaction {
  row_number: number;
  date: string | null;
  description: string;
  amount: number | null;
  is_duplicate: boolean;
  is_possible_transfer: boolean;
  parse_error: string | null;
}

export interface UploadPreview {
  filename: string;
  file_type: string;
  transactions: ParsedTransaction[];
  total_rows: number;
  parseable_rows: number;
  duplicate_count: number;
  transfer_candidates: number;
}

export interface ImportResult {
  imported_count: number;
  duplicate_count: number;
  transfer_count: number;
  needs_review_count: number;
}
