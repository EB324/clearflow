import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Landmark,
  CreditCard,
  Wallet as WalletIcon,
  X,
} from "lucide-react";
import { api } from "@/api/client";
import type { AccountType } from "@/types";
import clsx from "clsx";

const TYPE_CONFIG: Record<
  AccountType,
  { label: string; icon: typeof Landmark; color: string; border: string }
> = {
  bank: {
    label: "Bank Account",
    icon: Landmark,
    color: "bg-blue-50 text-blue-700",
    border: "border-l-blue-500",
  },
  credit_card: {
    label: "Credit Card",
    icon: CreditCard,
    color: "bg-orange-50 text-orange-700",
    border: "border-l-orange-500",
  },
  wallet: {
    label: "Digital Wallet",
    icon: WalletIcon,
    color: "bg-emerald-50 text-emerald-700",
    border: "border-l-emerald-500",
  },
};

function fmt(n: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
  }).format(n);
}

export default function Accounts() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    name: "",
    institution: "",
    type: "bank" as AccountType,
    currency: "USD",
    credit_limit: "",
    billing_close_day: "",
    billing_due_day: "",
  });

  const { data: accounts, isLoading } = useQuery({
    queryKey: ["accounts"],
    queryFn: () => api.getAccounts(),
  });

  const createMut = useMutation({
    mutationFn: (data: any) => api.createAccount(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["accounts"] });
      setShowForm(false);
      setForm({ name: "", institution: "", type: "bank", currency: "USD", credit_limit: "", billing_close_day: "", billing_due_day: "" });
    },
  });

  const handleSubmit = () => {
    createMut.mutate({
      name: form.name,
      institution: form.institution,
      type: form.type,
      currency: form.currency,
      credit_limit: form.credit_limit ? Number(form.credit_limit) : null,
      billing_close_day: form.billing_close_day ? Number(form.billing_close_day) : null,
      billing_due_day: form.billing_due_day ? Number(form.billing_due_day) : null,
    });
  };

  return (
    <div className="max-w-5xl space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Accounts</h1>
        <button className="btn-primary" onClick={() => setShowForm(true)}>
          <Plus size={16} /> Add Account
        </button>
      </div>

      {/* Account Cards */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-36 rounded-xl bg-surface-100 animate-pulse" />
          ))}
        </div>
      ) : accounts?.length === 0 ? (
        <div className="card-padded text-center py-12 text-surface-300">
          <WalletIcon size={40} className="mx-auto mb-3 opacity-50" />
          <p className="font-medium">No accounts yet</p>
          <p className="text-sm mt-1">Add your bank accounts and credit cards to get started.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {accounts?.map((acct) => {
            const cfg = TYPE_CONFIG[acct.type];
            const Icon = cfg.icon;
            return (
              <div
                key={acct.id}
                className={clsx(
                  "card-padded border-l-4 hover:shadow-md transition-shadow cursor-pointer",
                  cfg.border
                )}
              >
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <p className="font-semibold">{acct.name}</p>
                    <p className="text-xs text-surface-300">
                      {acct.institution || cfg.label}
                    </p>
                  </div>
                  <span className={clsx("badge", cfg.color)}>
                    <Icon size={12} className="mr-1" />
                    {cfg.label}
                  </span>
                </div>
                <p
                  className={clsx(
                    "text-2xl font-bold font-mono",
                    acct.type === "credit_card" && acct.balance < 0
                      ? "text-red-600"
                      : "text-surface-900"
                  )}
                >
                  {fmt(acct.balance)}
                </p>
                <p className="text-xs text-surface-300 mt-1">
                  {acct.transaction_count} transactions
                  {acct.type === "credit_card" && acct.credit_limit && (
                    <> · {Math.round((Math.abs(acct.balance) / acct.credit_limit) * 100)}% utilized</>
                  )}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Account Form Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="card w-full max-w-md mx-4">
            <div className="flex items-center justify-between px-5 py-4 border-b border-surface-100">
              <h2 className="font-semibold">Add Account</h2>
              <button onClick={() => setShowForm(false)} className="btn-ghost p-1.5">
                <X size={18} />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Name</label>
                <input
                  className="input"
                  placeholder="e.g. Chase Checking"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Institution</label>
                <input
                  className="input"
                  placeholder="e.g. JPMorgan Chase"
                  value={form.institution}
                  onChange={(e) => setForm({ ...form, institution: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Type</label>
                <select
                  className="input"
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value as AccountType })}
                >
                  <option value="bank">Bank Account</option>
                  <option value="credit_card">Credit Card</option>
                  <option value="wallet">Digital Wallet</option>
                </select>
              </div>
              {form.type === "credit_card" && (
                <>
                  <div>
                    <label className="block text-sm font-medium mb-1">Credit Limit</label>
                    <input
                      className="input"
                      type="number"
                      placeholder="5000"
                      value={form.credit_limit}
                      onChange={(e) => setForm({ ...form, credit_limit: e.target.value })}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium mb-1">Statement Close Day</label>
                      <input
                        className="input"
                        type="number"
                        min="1"
                        max="31"
                        placeholder="15"
                        value={form.billing_close_day}
                        onChange={(e) => setForm({ ...form, billing_close_day: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">Due Day</label>
                      <input
                        className="input"
                        type="number"
                        min="1"
                        max="31"
                        placeholder="10"
                        value={form.billing_due_day}
                        onChange={(e) => setForm({ ...form, billing_due_day: e.target.value })}
                      />
                    </div>
                  </div>
                </>
              )}
            </div>
            <div className="flex justify-end gap-2 px-5 py-4 border-t border-surface-100">
              <button className="btn-secondary" onClick={() => setShowForm(false)}>
                Cancel
              </button>
              <button
                className="btn-primary"
                disabled={!form.name || createMut.isPending}
                onClick={handleSubmit}
              >
                {createMut.isPending ? "Adding…" : "Add Account"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
