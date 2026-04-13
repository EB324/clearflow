import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, Filter, Link2 } from "lucide-react";
import { api } from "@/api/client";
import clsx from "clsx";
import type { TransactionType } from "@/types";

export default function Transactions() {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [accountFilter, setAccountFilter] = useState<string>("all");

  const { data: accounts } = useQuery({
    queryKey: ["accounts"],
    queryFn: () => api.getAccounts(),
  });

  const params: Record<string, string | string[]> = {
    limit: "200",
  };
  if (search) params.search = search;
  if (typeFilter !== "all") params.types = typeFilter;
  if (accountFilter !== "all") params.account_ids = accountFilter;

  const { data: transactions, isLoading } = useQuery({
    queryKey: ["transactions", params],
    queryFn: () => api.getTransactions(params),
  });

  return (
    <div className="max-w-6xl space-y-5">
      <h1 className="text-2xl font-bold tracking-tight">Transactions</h1>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-surface-300"
          />
          <input
            className="input pl-9"
            placeholder="Search transactions…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="input w-auto"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
        >
          <option value="all">All Types</option>
          <option value="income">Income</option>
          <option value="expense">Expense</option>
          <option value="transfer">Transfer</option>
        </select>
        <select
          className="input w-auto"
          value={accountFilter}
          onChange={(e) => setAccountFilter(e.target.value)}
        >
          <option value="all">All Accounts</option>
          {accounts?.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-surface-300 animate-pulse">
            Loading transactions…
          </div>
        ) : !transactions?.length ? (
          <div className="p-8 text-center text-surface-300">
            <Filter size={32} className="mx-auto mb-2 opacity-50" />
            <p className="font-medium">No transactions found</p>
            <p className="text-sm mt-1">Upload a statement or add transactions manually.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-surface-50 border-b border-surface-200">
                  <th className="text-left px-4 py-3 font-medium text-surface-700">
                    Date
                  </th>
                  <th className="text-left px-4 py-3 font-medium text-surface-700">
                    Description
                  </th>
                  <th className="text-left px-4 py-3 font-medium text-surface-700">
                    Account
                  </th>
                  <th className="text-left px-4 py-3 font-medium text-surface-700">
                    Category
                  </th>
                  <th className="text-right px-4 py-3 font-medium text-surface-700">
                    Amount
                  </th>
                  <th className="text-center px-4 py-3 font-medium text-surface-700 w-20">
                    Type
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-100">
                {transactions.map((t) => (
                  <tr
                    key={t.id}
                    className={clsx(
                      "hover:bg-surface-50 transition-colors",
                      t.type === "transfer" && "bg-surface-50/50 opacity-60"
                    )}
                  >
                    <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">
                      {t.date}
                    </td>
                    <td className="px-4 py-3 max-w-[300px] truncate">
                      <span className="font-medium">{t.description}</span>
                      {t.transfer_pair_id && (
                        <Link2
                          size={12}
                          className="inline ml-1.5 text-surface-300"
                        />
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="badge bg-surface-100 text-surface-700">
                        {t.account_name}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-surface-700">
                      {t.category_name || "—"}
                    </td>
                    <td
                      className={clsx(
                        "px-4 py-3 text-right font-mono font-medium",
                        t.amount > 0 ? "text-brand-600" : "text-surface-900"
                      )}
                    >
                      {t.amount > 0 ? "+" : ""}
                      {t.amount.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={clsx(
                          "badge text-xs",
                          t.type === "income" && "bg-brand-50 text-brand-700",
                          t.type === "expense" && "bg-red-50 text-red-700",
                          t.type === "transfer" && "bg-surface-100 text-surface-700"
                        )}
                      >
                        {t.type}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
