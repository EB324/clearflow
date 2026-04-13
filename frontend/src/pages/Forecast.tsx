import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import { AlertTriangle, Plus, X, Trash2 } from "lucide-react";
import { api } from "@/api/client";
import clsx from "clsx";
import type { TransactionType } from "@/types";

function fmt(n: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
  }).format(n);
}

const MONTH_LABELS: Record<string, string> = {};
const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

function shortMonth(m: string) {
  const [y, mo] = m.split("-");
  return `${MONTH_NAMES[parseInt(mo) - 1]} '${y.slice(2)}`;
}

export default function Forecast() {
  const queryClient = useQueryClient();
  const [horizon, setHorizon] = useState(6);
  const [threshold, setThreshold] = useState(1000);
  const [showOverrideForm, setShowOverrideForm] = useState(false);
  const [overrideForm, setOverrideForm] = useState({
    month: "",
    description: "",
    amount: "",
    type: "expense" as TransactionType,
  });

  const { data: forecast, isLoading } = useQuery({
    queryKey: ["forecast", horizon, threshold],
    queryFn: () => api.getForecast(horizon, threshold),
  });

  const createOverride = useMutation({
    mutationFn: (data: any) => api.createOverride(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["forecast"] });
      setShowOverrideForm(false);
      setOverrideForm({ month: "", description: "", amount: "", type: "expense" });
    },
  });

  const deleteOverride = useMutation({
    mutationFn: (id: number) => api.deleteOverride(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["forecast"] }),
  });

  const chartData = forecast?.map((m) => ({
    month: shortMonth(m.month),
    cash: m.cumulative_cash,
    hasAlert: m.has_alert,
  }));

  const hasAnyAlert = forecast?.some((m) => m.has_alert);

  return (
    <div className="max-w-5xl space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Forecast</h1>
        <div className="flex items-center gap-2">
          {[3, 6, 12].map((h) => (
            <button
              key={h}
              className={clsx(
                "btn text-xs px-3 py-1.5",
                horizon === h ? "bg-brand-600 text-white" : "btn-secondary"
              )}
              onClick={() => setHorizon(h)}
            >
              {h}mo
            </button>
          ))}
        </div>
      </div>

      {isLoading || !forecast ? (
        <div className="h-64 bg-surface-100 rounded-xl animate-pulse" />
      ) : (
        <>
          {/* Alert banner */}
          {hasAnyAlert && (
            <div className="flex items-start gap-2 rounded-lg bg-red-50 border border-red-200 p-4 text-sm text-red-700">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold">Liquidity Warning</p>
                <p>
                  Projected cash drops below {fmt(threshold)} in{" "}
                  {forecast
                    .filter((m) => m.has_alert)
                    .map((m) => shortMonth(m.month))
                    .join(", ")}
                  .
                </p>
              </div>
            </div>
          )}

          {/* Cash projection chart */}
          <div className="card-padded">
            <p className="text-sm font-medium text-surface-700 mb-4">
              Projected Cash Position
            </p>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(v: number) => fmt(v)} />
                <ReferenceLine y={threshold} stroke="#ef4444" strokeDasharray="6 4" label={{ value: "Alert", fill: "#ef4444", fontSize: 11 }} />
                <Line
                  type="monotone"
                  dataKey="cash"
                  name="Cash"
                  stroke="#16a34a"
                  strokeWidth={2.5}
                  dot={{ fill: "#16a34a", r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Projection table */}
          <div className="card overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-surface-50 border-b border-surface-200">
                  <th className="text-left px-4 py-3 font-medium text-surface-700">Month</th>
                  <th className="text-right px-4 py-3 font-medium text-surface-700">Income</th>
                  <th className="text-right px-4 py-3 font-medium text-surface-700">Expenses</th>
                  <th className="text-right px-4 py-3 font-medium text-surface-700">Net</th>
                  <th className="text-right px-4 py-3 font-medium text-surface-700">Cumulative Cash</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-100">
                {forecast.map((m) => (
                  <tr
                    key={m.month}
                    className={clsx(m.has_alert && "bg-red-50/50")}
                  >
                    <td className="px-4 py-3 font-medium">
                      {shortMonth(m.month)}
                      {m.has_alert && (
                        <AlertTriangle
                          size={14}
                          className="inline ml-1.5 text-red-500"
                        />
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-brand-700">
                      {fmt(m.expected_income)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono">
                      {fmt(m.expected_expenses)}
                    </td>
                    <td
                      className={clsx(
                        "px-4 py-3 text-right font-mono font-medium",
                        m.net >= 0 ? "text-brand-700" : "text-red-600"
                      )}
                    >
                      {m.net >= 0 ? "+" : ""}
                      {fmt(m.net)}
                    </td>
                    <td
                      className={clsx(
                        "px-4 py-3 text-right font-mono font-bold",
                        m.has_alert ? "text-red-600" : "text-surface-900"
                      )}
                    >
                      {fmt(m.cumulative_cash)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Overrides section */}
          <div className="card-padded">
            <div className="flex items-center justify-between mb-4">
              <p className="font-semibold">One-Off Adjustments</p>
              <button
                className="btn-secondary text-xs"
                onClick={() => setShowOverrideForm(true)}
              >
                <Plus size={14} /> Add
              </button>
            </div>

            {forecast.flatMap((m) => m.overrides).length === 0 ? (
              <p className="text-sm text-surface-300">
                No adjustments yet. Add expected one-time income or expenses.
              </p>
            ) : (
              <div className="space-y-2">
                {forecast.map((m) =>
                  m.overrides.map((o) => (
                    <div
                      key={o.id}
                      className="flex items-center justify-between text-sm bg-surface-50 rounded-lg px-3 py-2"
                    >
                      <div>
                        <span className="font-medium">{o.description}</span>
                        <span className="text-surface-300 ml-2">
                          {shortMonth(o.month)}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span
                          className={clsx(
                            "font-mono font-medium",
                            o.type === "income"
                              ? "text-brand-600"
                              : "text-red-600"
                          )}
                        >
                          {o.type === "income" ? "+" : "-"}
                          {fmt(Math.abs(o.amount))}
                        </span>
                        <button
                          onClick={() => deleteOverride.mutate(o.id)}
                          className="btn-ghost p-1 text-surface-300 hover:text-red-500"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Override Form Modal */}
          {showOverrideForm && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
              <div className="card w-full max-w-sm mx-4">
                <div className="flex items-center justify-between px-5 py-4 border-b border-surface-100">
                  <h2 className="font-semibold">Add Adjustment</h2>
                  <button
                    onClick={() => setShowOverrideForm(false)}
                    className="btn-ghost p-1.5"
                  >
                    <X size={18} />
                  </button>
                </div>
                <div className="p-5 space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">Month</label>
                    <input
                      className="input"
                      type="month"
                      value={overrideForm.month}
                      onChange={(e) =>
                        setOverrideForm({ ...overrideForm, month: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Description</label>
                    <input
                      className="input"
                      placeholder="e.g. Vacation, Tax refund"
                      value={overrideForm.description}
                      onChange={(e) =>
                        setOverrideForm({ ...overrideForm, description: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Amount</label>
                    <input
                      className="input"
                      type="number"
                      placeholder="2000"
                      value={overrideForm.amount}
                      onChange={(e) =>
                        setOverrideForm({ ...overrideForm, amount: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Type</label>
                    <select
                      className="input"
                      value={overrideForm.type}
                      onChange={(e) =>
                        setOverrideForm({
                          ...overrideForm,
                          type: e.target.value as TransactionType,
                        })
                      }
                    >
                      <option value="expense">Expense</option>
                      <option value="income">Income</option>
                    </select>
                  </div>
                </div>
                <div className="flex justify-end gap-2 px-5 py-4 border-t border-surface-100">
                  <button
                    className="btn-secondary"
                    onClick={() => setShowOverrideForm(false)}
                  >
                    Cancel
                  </button>
                  <button
                    className="btn-primary"
                    disabled={
                      !overrideForm.month ||
                      !overrideForm.description ||
                      !overrideForm.amount
                    }
                    onClick={() =>
                      createOverride.mutate({
                        month: overrideForm.month,
                        description: overrideForm.description,
                        amount: Number(overrideForm.amount),
                        type: overrideForm.type,
                      })
                    }
                  >
                    Add
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
