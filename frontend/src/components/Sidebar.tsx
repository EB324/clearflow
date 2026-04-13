import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  ArrowLeftRight,
  TrendingUp,
  Wallet,
  List,
  Upload,
} from "lucide-react";
import clsx from "clsx";

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/cashflow", label: "Cash Flow", icon: ArrowLeftRight },
  { to: "/forecast", label: "Forecast", icon: TrendingUp },
  { to: "/accounts", label: "Accounts", icon: Wallet },
  { to: "/transactions", label: "Transactions", icon: List },
];

export default function Sidebar({ onUpload }: { onUpload: () => void }) {
  return (
    <aside className="hidden lg:flex w-60 flex-col border-r border-surface-200 bg-white">
      {/* Brand */}
      <div className="flex items-center gap-2.5 px-5 py-5 border-b border-surface-100">
        <div className="h-8 w-8 rounded-lg bg-brand-600 flex items-center justify-center">
          <span className="text-white font-bold text-sm">CF</span>
        </div>
        <span className="font-semibold text-lg tracking-tight">ClearFlow</span>
      </div>

      {/* Nav links */}
      <nav className="flex-1 px-3 py-4 space-y-0.5">
        {NAV.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className={({ isActive }) =>
              clsx(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "bg-brand-50 text-brand-700"
                  : "text-surface-700 hover:bg-surface-50 hover:text-surface-900"
              )
            }
          >
            <Icon size={18} strokeWidth={1.8} />
            {label}
          </NavLink>
        ))}
      </nav>

      {/* Upload button */}
      <div className="px-3 pb-4">
        <button onClick={onUpload} className="btn-primary w-full">
          <Upload size={16} />
          Upload Statement
        </button>
      </div>
    </aside>
  );
}
