import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { ChevronLeft, ChevronRight, Info } from "lucide-react";
import { api } from "@/api/client";
import clsx from "clsx";

function fmt(n: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
  }).format(n);
}

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export default function CashFlow() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);

  const { data, isLoading } = useQuery({
    queryKey: ["cashflow", year, month],
    queryFn: () => api.getCashFlow(year, month),
  });

  const prevMonth = () => {
    if (month === 1) {
      setMonth(12);
      setYear(year - 1);
    } else {
      setMonth(month - 1);
    }
  };

  const nextMonth = () => {
    if (month === 12) {
      setMonth(1);
      setYear(year + 1);
    } else {
      setMonth(month + 1);
    }
  };

  // Build chart data from trailing + current
  const chartData = [
    ...(data?.trailing_months.map((m) => ({
      label: MONTH_NAMES[parseInt(m.month.split("-")[1]) - 1],
      income: m.total_income,
      expenses: m.total_expenses,
      isCurrent: false,
    })) || []),
    ...(data
      ? [
          {
            label: MONTH_NAMES[month - 1],
            income: data.total_income,
            expenses: data.total_expenses,
            isCurrent: true,
          },
        ]
      : []),
  ];

  return (
    <div className="max-w-5xl space-y-6">
      {/* Header with month selector */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Cash Flow</h1>
        <div className="flex items-center gap-3">
          <button onClick={prevMonth} className="btn-ghost p-2">
            <ChevronLeft size={18} />
          </button>
          <span className="text-sm font-semibold w-28 text-center">
            {MONTH_NAMES[month - 1]} {year}
          </span>
          <button onClick={nextMonth} className="btn-ghost p-2">
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      {isLoading || !data ? (
        <div className="h-64 rounded-xl bg-surface-100 animate-pulse" />
      ) : (
        <>
          {/* Summary cards */}
          <div className="grid grid-cols-3 gap-4">
            <div className="card-padded">
              <p className="text-xs text-surface-300 mb-0.5">Income</p>
              <p className="text-xl font-bold text-brand-700">
                {fmt(data.total_income)}
              </p>
            </div>
            <div className="card-padded">
              <p className="text-xs text-surface-300 mb-0.5">Expenses</p>
              <p className="text-xl font-bold text-red-600">
                {fmt(data.total_expenses)}
              </p>
            </div>
            <div className="card-padded">
              <p className="text-xs text-surface-300 mb-0.5">Net</p>
              <p
                className={clsx(
                  "text-xl font-bold",
                  data.net >= 0 ? "text-brand-700" : "text-red-600"
                )}
              >
                {data.net >= 0 ? "+" : ""}
                {fmt(data.net)}
              </p>
            </div>
          </div>

          {/* Bar chart */}
          <div className="card-padded">
            <p className="text-sm font-medium text-surface-700 mb-4">
              6-Month Trend
            </p>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={chartData} barGap={4}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                <Tooltip
                  formatter={(v: number) => fmt(v)}
                  contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0" }}
                />
                <Bar dataKey="income" name="Income" radius={[4, 4, 0, 0]}>
                  {chartData.map((entry, i) => (
                    <Cell
                      key={i}
                      fill={entry.isCurrent ? "#16a34a" : "#bbf7d0"}
                    />
                  ))}
                </Bar>
                <Bar dataKey="expenses" name="Expenses" radius={[4, 4, 0, 0]}>
                  {chartData.map((entry, i) => (
                    <Cell
                      key={i}
                      fill={entry.isCurrent ? "#dc2626" : "#fecaca"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="card-padded">
              <p className="text-sm font-semibold mb-3">Income Breakdown</p>
              {data.income_breakdown.length === 0 ? (
                <p className="text-sm text-surface-300">No income this month</p>
              ) : (
                <div className="space-y-2">
                  {data.income_breakdown.map((c) => (
                    <div key={c.category_name} className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{c.category_name}</span>
                        <span className="text-xs text-surface-300">
                          {c.percentage}%
                        </span>
                      </div>
                      <span className="font-mono font-medium text-brand-700">
                        {fmt(c.total)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card-padded">
              <p className="text-sm font-semibold mb-3">Expense Breakdown</p>
              {data.expense_breakdown.length === 0 ? (
                <p className="text-sm text-surface-300">No expenses this month</p>
              ) : (
                <div className="space-y-2">
                  {data.expense_breakdown.map((c) => (
                    <div key={c.category_name}>
                      <div className="flex items-center justify-between text-sm mb-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{c.category_name}</span>
                          <span className="text-xs text-surface-300">
                            {c.percentage}%
                          </span>
                        </div>
                        <span className="font-mono font-medium">
                          {fmt(c.total)}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-surface-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-red-400"
                          style={{ width: `${c.percentage}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* CC date attribution note */}
          <div className="flex items-start gap-2 text-xs text-surface-300 px-1">
            <Info size={14} className="shrink-0 mt-0.5" />
            Credit card spending is shown by purchase date, not billing date.
            Internal transfers are excluded from income and expense totals.
          </div>
        </>
      )}
    </div>
  );
}
