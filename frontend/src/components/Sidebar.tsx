"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "@/context/ThemeContext";

const NAV = [
  { href: "/", label: "Dashboard", section: "main", icon: "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-4 0a1 1 0 01-1-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 01-1 1" },
  { href: "/collect", label: "Collect Data", section: "pipeline", icon: "M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m-4.93-4.93l-.707.707M3 12h2m14 0h2M5.636 5.636l1.414 1.414M18.364 5.636l-1.414 1.414" },
  { href: "/train", label: "Train Model", section: "pipeline", icon: "M13 10V3L4 14h7v7l9-11h-7z" },
  { href: "/mapping", label: "Gesture Mapping", section: "config", icon: "M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" },
  { href: "/stats", label: "Performance", section: "config", icon: "M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();

  const sections = [
    { key: "main", items: NAV.filter((n) => n.section === "main") },
    { key: "pipeline", label: "ML Pipeline", items: NAV.filter((n) => n.section === "pipeline") },
    { key: "config", label: "Settings", items: NAV.filter((n) => n.section === "config") },
  ];

  return (
    <aside className="fixed left-0 top-0 h-full w-60 bg-[var(--card)] border-r flex flex-col z-50">
      {/* Brand */}
      <div className="px-5 py-5 border-b">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[var(--accent)] flex items-center justify-center shrink-0">
            <svg className="w-4 h-4 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M12 19V5m0 0l-5 5m5-5l5 5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold truncate">Drone Control</p>
            <p className="text-[0.65rem] text-[var(--muted)] leading-tight">Gesture System v2</p>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 py-3 px-3 space-y-4 overflow-y-auto">
        {sections.map((sec) => (
          <div key={sec.key}>
            {sec.label && (
              <p className="px-3 mb-1.5 text-[0.625rem] font-semibold uppercase tracking-widest text-[var(--muted)]">
                {sec.label}
              </p>
            )}
            <div className="space-y-0.5">
              {sec.items.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-[0.8125rem] font-medium transition-all ${
                      active
                        ? "bg-[var(--accent)] text-white shadow-sm shadow-blue-500/20"
                        : "text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--card-hover)]"
                    }`}
                  >
                    <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={active ? 2.5 : 2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d={item.icon} />
                    </svg>
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className="px-3 py-3 border-t space-y-2">
        <button
          onClick={toggleTheme}
          className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs transition-colors hover:bg-[var(--card-hover)]"
        >
          <span className="text-[var(--muted)]">Theme</span>
          <span className="badge bg-[var(--surface)]">
            {theme === "dark" ? (
              <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z" /></svg>
            ) : (
              <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0zm-.464 4.95l.707.707a1 1 0 001.414-1.414l-.707-.707a1 1 0 00-1.414 1.414zm2.12-10.607a1 1 0 010 1.414l-.706.707a1 1 0 11-1.414-1.414l.707-.707a1 1 0 011.414 0zM17 11a1 1 0 100-2h-1a1 1 0 100 2h1zm-7 4a1 1 0 011 1v1a1 1 0 11-2 0v-1a1 1 0 011-1zM5.05 6.464A1 1 0 106.465 5.05l-.708-.707a1 1 0 00-1.414 1.414l.707.707zm1.414 8.486l-.707.707a1 1 0 01-1.414-1.414l.707-.707a1 1 0 011.414 1.414zM4 11a1 1 0 100-2H3a1 1 0 000 2h1z" clipRule="evenodd" /></svg>
            )}
            <span className="capitalize">{theme}</span>
          </span>
        </button>
        <div className="flex items-center gap-2 px-3 text-[0.625rem] text-[var(--muted)]">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-green)] animate-pulse" />
          System Online
        </div>
      </div>
    </aside>
  );
}
