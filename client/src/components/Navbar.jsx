import { NavLink } from "react-router-dom";
import { useAuth } from "../context/useAuth.jsx";

const navItems = [
  { to: "/chat", label: "Chat", icon: "💬" },
  { to: "/word", label: "Word of the Day", icon: "📘" },
  { to: "/dashboard", label: "Dashboard", icon: "📊" },
];

const linkClass = ({ isActive }) =>
  `flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-all duration-300 ${
    isActive
      ? "gradient-btn text-white shadow-lg shadow-blue-600/35"
      : "text-slate-300 hover:bg-white/10 hover:text-white"
  }`;

export default function Navbar() {
  const { logout, user } = useAuth();

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-slate-950/60 backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <NavLink to="/chat" className="bg-gradient-to-r from-cyan-300 via-blue-400 to-violet-400 bg-clip-text text-lg font-extrabold text-transparent">
            Talk2Bot AI
          </NavLink>
          <nav className="hidden items-center gap-2 sm:flex">
            {navItems.map((item) => (
              <NavLink key={item.to} to={item.to} className={linkClass}>
                <span>{item.icon}</span>
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden rounded-full border border-white/10 bg-white/5 px-3 py-1 text-sm text-slate-200 md:inline">
            {user?.email}
          </span>
          <button
            type="button"
            onClick={logout}
            className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm font-medium text-slate-100 transition hover:scale-[1.02] hover:bg-white/10"
          >
            Log out
          </button>
        </div>
      </div>
      <nav className="flex border-t border-white/10 bg-slate-900/40 px-4 py-2 sm:hidden">
        {navItems.map((item) => (
          <NavLink key={item.to} to={item.to} className={linkClass}>
            <span>{item.icon}</span>
            <span>{item.label.split(" ")[0]}</span>
          </NavLink>
        ))}
      </nav>
    </header>
  );
}
