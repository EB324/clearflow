import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { TrendingUp, TrendingDown, ArrowRight } from "lucide-react";
import { api } from "@/api/client";
import clsx from "clsx";

function fmt(n: number, currency = "USD") {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(n);
}

export default function Dashboard() {
  const navigate = useNavigate();
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard"],
    queryFn: api.getDashboard,
  });

  if (isLoading || !data) {
    return (
      <div className="animate-pulse space-y-6">
        <div className="h-28 rounded-xl bg-surface-100" />
        <div className="grid grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-xl bg-surface-100" />
          ))}
        </div>
      </div>
    );
  }

  const positive = data.net_wealth >= 0;
  const changePositive = data.net_wealth_change >= 0;

  return (
    <div className="max-w-5xl space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>

      {/* Net Wealth Banner */}
      <div
        className={clsx(
          "card-padded cursor-pointer transition-shadow hover:shadow-md",
          positive ? "ring-1 ring-brand-200" : "ring-1 ring-red-200"
        )}
        onClick={() => navigate("/accounts")}
      >
        <p className="text-sm font-medium text-surface-700 mb-1">Net Wealth</p>
        <p
          className={clsx(
            "text-4xl font-bold tracking-tight",
            positive ? "text-brand-700" : "text-red-600"
          )}
        >
          {fmt(data.net_wealth)}
        </p>
        <div className="flex items-center gap-1 mt-1">
          {changePositive ? (
            <TrendingUp size={14} className="text-brand-600" />
          ) : (
            <TrendingDown size={14} className="text-red-500" />
          )}
          <span
            className={clsx(
              "text-sm font-medium",
              changePositive ? "text-brand-600" : "text-red-500"
            )}
          >
            {changePositive ? "+" : ""}
            {fmt(data.net_wealth_change)} from last month
          </span>
        </div>
      </div>

      {/* Assets / Liabilities */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card-padded">
          <p className="text-sm font-medium text-surface-700 mb-3">Assets</p>
          <p className="text-2xl font-bold text-brand-700 mb-3">
            {fmt(data.total_assets)}
          </p>
          <div className="space-y-2">
            {data.assets_breakdown.map((a) => (
              <div
                key={a.id}
                className="flex justify-between text-sm"
              >
                <span className="text-surface-700">{a.name}</span>
                <span className="font-mono font-medium">{fmt(a.balance)}</span>
              </div>
            ))}
            {data.assets_breakdown.length === 0 && (
              <p className="text-sm text-surface-300">No asset accounts yet</p>
            )}
          </div>
        </div>

        <div className="card-padded">
          <p className="text-sm font-medium text-surface-700 mb-3">Liabilities</p>
          <p className="text-2xl font-bold text-red-600 mb-3">
            {fmt(data.total_liabilities)}
          </p>
          <div className="space-y-2">
            {data.liabilities_breakdown.map((a) => (
              <div
                key={a.id}
                className="flex justify-between text-sm"
              >
                <span className="text-surface-700">{a.name}</span>
                <span className="font-mono font-medium">
                  {fmt(Math.abs(a.balance))}
                </span>
              </div>
            ))}
            {data.liabilities_breakdown.length === 0 && (
              <p className="text-sm text-surface-300">No liabilities</p>
            )}
          </div>
        </div>
      </div>

      {/* This Month's Cash Flow */}
      <div
        className="card-padded cursor-pointer hover:shadow-md transition-shadow"
        onClick={() => navigate("/cashflow")}
      >
        <div className="flex items-center justify-between mb-3">
          <p className="text-sm font-medium text-surface-700">
            This Month's Cash Flow
          </p>
          <ArrowRight size={14} className="text-surface-300" />
        </div>
        <div className="grid grid-cols-3 gap-4">
          <div>
            <p className="text-xs text-surface-300 mb-0.5">Income</p>
            <p className="text-lg font-bold text-brand-700">
              {fmt(data.month_income)}
            </p>
          </div>
          <div>
            <p className="text-xs text-surface-300 mb-0.5">Spending</p>
            <p className="text-lg font-bold text-red-600">
              {fmt(data.month_expenses)}
            </p>
          </div>
          <div>
            <p className="text-xs text-surface-300 mb-0.5">Net</p>
            <p
              className={clsx(
                "text-lg font-bold",
                data.month_net >= 0 ? "text-brand-700" : "text-red-600"
              )}
            >
              {data.month_net >= 0 ? "+" : ""}
              {fmt(data.month_net)}
            </p>
          </div>
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="card">
        <div className="flex items-center justify-between px-5 py-4 border-b border-surface-100">
          <p className="font-semibold">Recent Activity</p>
          <button
            onClick={() => navigate("/transactions")}
            className="text-sm text-brand-600 hover:text-brand-700 font-medium"
          >
            View all
          </button>
        </div>
        {data.recent_transactions.length === 0 ? (
          <div className="p-8 text-center text-surface-300 text-sm">
            No transactions yet. Upload a statement to get started.
          </div>
        ) : (
          <div className="divide-y divide-surface-100">
            {data.recent_transactions.map((t) => (
              <div
                key={t.id}
                className={clsx(
                  "flex items-center justify-between px-5 py-3 hover:bg-surface-50 cursor-pointer transition-colors",
                  t.type === "transfer" && "opacity-50"
                )}
                onClick={() => navigate("/transactions")}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="badge bg-surface-100 text-surface-700 shrink-0">
                    {t.account_name}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">
                      {t.description}
                    </p>
                    <p className="text-xs text-surface-300">
                      {t.category_name || "Uncategorized"} · {t.date}
                      {t.type === "transfer" && " · Transfer"}
                    </p>
                  </div>
                </div>
                <span
                  className={clsx(
                    "text-sm font-mono font-medium shrink-0 ml-3",
                    t.amount > 0 ? "text-brand-600" : "text-surface-900"
                  )}
                >
                  {t.amount > 0 ? "+" : ""}
                  {t.amount.toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
