const BASE = "/api";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...init?.headers },
    ...init,
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`${res.status}: ${body}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

// ---------- Dashboard ----------

import type {
  Account,
  CashFlowDetail,
  Category,
  DashboardSummary,
  ForecastMonth,
  ForecastOverride,
  ImportResult,
  RecurringItem,
  Transaction,
  UploadPreview,
} from "@/types";

export const api = {
  // Dashboard
  getDashboard: () => request<DashboardSummary>("/dashboard"),

  // Accounts
  getAccounts: (includeArchived = false) =>
    request<Account[]>(`/accounts?include_archived=${includeArchived}`),
  getAccount: (id: number) => request<Account>(`/accounts/${id}`),
  createAccount: (data: Partial<Account>) =>
    request<Account>("/accounts", { method: "POST", body: JSON.stringify(data) }),
  updateAccount: (id: number, data: Partial<Account>) =>
    request<Account>(`/accounts/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  archiveAccount: (id: number) =>
    request<void>(`/accounts/${id}`, { method: "DELETE" }),

  // Transactions
  getTransactions: (params?: Record<string, string | string[]>) => {
    const sp = new URLSearchParams();
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        if (Array.isArray(v)) v.forEach((val) => sp.append(k, val));
        else if (v) sp.set(k, v);
      }
    }
    return request<Transaction[]>(`/transactions?${sp}`);
  },
  createTransaction: (data: Partial<Transaction>) =>
    request<Transaction>("/transactions", { method: "POST", body: JSON.stringify(data) }),
  updateTransaction: (id: number, data: Partial<Transaction>) =>
    request<Transaction>(`/transactions/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  deleteTransaction: (id: number) =>
    request<void>(`/transactions/${id}`, { method: "DELETE" }),

  // Categories
  getCategories: () => request<Category[]>("/categories"),
  createCategory: (data: Partial<Category>) =>
    request<Category>("/categories", { method: "POST", body: JSON.stringify(data) }),

  // Cash Flow
  getCashFlow: (year: number, month: number) =>
    request<CashFlowDetail>(`/cashflow/${year}/${month}`),

  // Forecast
  getForecast: (horizon = 6, threshold = 1000) =>
    request<ForecastMonth[]>(`/forecast?horizon=${horizon}&alert_threshold=${threshold}`),
  getRecurring: () => request<RecurringItem[]>("/forecast/recurring"),
  createRecurring: (data: Partial<RecurringItem>) =>
    request<RecurringItem>("/forecast/recurring", { method: "POST", body: JSON.stringify(data) }),
  deleteRecurring: (id: number) =>
    request<void>(`/forecast/recurring/${id}`, { method: "DELETE" }),
  getOverrides: () => request<ForecastOverride[]>("/forecast/overrides"),
  createOverride: (data: Partial<ForecastOverride>) =>
    request<ForecastOverride>("/forecast/overrides", { method: "POST", body: JSON.stringify(data) }),
  deleteOverride: (id: number) =>
    request<void>(`/forecast/overrides/${id}`, { method: "DELETE" }),

  // Upload
  previewUpload: async (accountId: number, file: File): Promise<UploadPreview> => {
    const form = new FormData();
    form.append("file", file);
    const res = await fetch(`${BASE}/upload/preview/${accountId}`, {
      method: "POST",
      body: form,
    });
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  },
  importFile: async (accountId: number, file: File, skipDuplicates = true): Promise<ImportResult> => {
    const form = new FormData();
    form.append("file", file);
    const res = await fetch(
      `${BASE}/upload/import/${accountId}?skip_duplicates=${skipDuplicates}`,
      { method: "POST", body: form }
    );
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  },
};
