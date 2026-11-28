import { useEffect, useRef, type ReactNode } from "react";
import {
  BookOpen,
  HeartPulse,
  LogIn,
  Moon,
  Sun,
  Trophy,
  UserCircle2,
} from "lucide-react";
import type { ThemeName } from "@lapor-bot/design-system";
import type { EnrichedReport } from "@lapor-bot/shared";

export type AppRoute = "dashboard" | "commands" | "login" | "personal";

export interface AppShellProps {
  page: "dashboard" | "commands" | "personal";
  theme: ThemeName;
  onThemeChange: (theme: ThemeName) => void;
  personalUser: EnrichedReport | null;
  onNavigate: (route: AppRoute) => void;
  children: ReactNode;
}

interface NavItem {
  route: AppRoute;
  label: string;
  icon: typeof Trophy;
}

function navItems(personalUser: EnrichedReport | null): NavItem[] {
  return [
    { route: "dashboard", label: "Klasemen", icon: Trophy },
    { route: "commands", label: "Panduan", icon: BookOpen },
    personalUser
      ? { route: "personal", label: "Profil", icon: UserCircle2 }
      : { route: "login", label: "Masuk", icon: LogIn },
  ];
}

export function AppShell({
  page,
  theme,
  onThemeChange,
  personalUser,
  onNavigate,
  children,
}: AppShellProps) {
  const items = navItems(personalUser);
  const nextTheme: ThemeName = theme === "dark" ? "light" : "dark";
  const isFirstPage = useRef(true);

  useEffect(() => {
    const titles = {
      dashboard: "Klasemen",
      commands: "Panduan",
      personal: "Profil",
    } as const;
    document.title = `${titles[page]} - SWEG Healthy Club`;

    if (isFirstPage.current) {
      isFirstPage.current = false;
      return;
    }
    window.scrollTo(0, 0);
    document.getElementById("main-content")?.focus({ preventScroll: true });
  }, [page]);

  return (
    <div className="min-h-screen">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-md focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-accent-fg focus:outline-none"
      >
        Lompat ke konten
      </a>

      <header className="sticky top-0 z-40 border-b border-border bg-panel/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-3 sm:px-4 md:grid md:h-16 md:grid-cols-[1fr_auto_1fr] md:px-8">
          <button
            type="button"
            onClick={() => onNavigate("dashboard")}
            className="flex min-h-[44px] min-w-0 items-center gap-2.5 justify-self-start rounded-md text-left"
            aria-label="SWEG Healthy Club - ke klasemen"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
              <HeartPulse size={18} aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-bold text-ink md:text-base">
                SWEG Healthy Club
              </span>
              <span className="hidden text-[11px] text-ink-muted lg:block">
                Lapor Bot - konsistensi jadi peringkat
              </span>
            </span>
          </button>

          <nav
            className="hidden items-center gap-1 md:flex"
            aria-label="Navigasi utama"
          >
            {items.slice(0, 2).map((item) => {
              const Icon = item.icon;
              const active = page === item.route;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => onNavigate(item.route)}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex min-h-[44px] items-center gap-2 rounded-md px-3 text-sm font-medium transition-colors ${
                    active
                      ? "bg-panel-raised text-ink"
                      : "text-ink-muted hover:bg-panel-raised hover:text-ink"
                  }`}
                >
                  <Icon size={15} aria-hidden="true" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-1 md:justify-self-end">
            <button
              type="button"
              onClick={() => onThemeChange(nextTheme)}
              className="flex h-11 w-11 items-center justify-center rounded-md border border-border bg-panel text-ink-soft transition-colors hover:bg-panel-raised hover:text-ink"
              title={`Aktifkan tema ${nextTheme === "dark" ? "gelap" : "terang"}`}
              aria-label={`Aktifkan tema ${nextTheme === "dark" ? "gelap" : "terang"}`}
            >
              {theme === "dark" ? (
                <Sun size={16} aria-hidden="true" />
              ) : (
                <Moon size={16} aria-hidden="true" />
              )}
            </button>

            {personalUser ? (
              <button
                type="button"
                onClick={() => onNavigate("personal")}
                className="flex min-h-[44px] items-center gap-2 rounded-md border border-border bg-accent-soft px-2.5 text-sm font-medium text-positive transition-colors hover:bg-accent hover:text-accent-fg sm:px-3"
                title="Buka profil saya"
                aria-label={`Buka profil ${personalUser.name || "saya"}`}
              >
                <UserCircle2 size={18} aria-hidden="true" />
                <span className="hidden max-w-28 truncate sm:inline">
                  {personalUser.name || "Profil"}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate("login")}
                className="flex min-h-[44px] items-center gap-2 rounded-md bg-accent px-3 text-sm font-semibold text-accent-fg transition-opacity hover:opacity-90 sm:px-4"
              >
                <LogIn size={15} aria-hidden="true" />
                Masuk
              </button>
            )}
          </div>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-7xl px-3 pb-6 pt-5 sm:px-4 md:px-8 md:pb-8 md:pt-8"
      >
        {children}
      </main>

      <footer className="mx-auto mt-8 flex max-w-7xl flex-col items-center justify-between gap-1.5 border-t border-border px-3 pb-24 pt-5 text-xs text-ink-muted sm:flex-row sm:px-4 md:px-8 md:pb-8">
        <p>&copy; 2026 SWEG Healthy Club</p>
        <p>Lapor Bot - konsistensi jadi peringkat</p>
      </footer>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-panel/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
        aria-label="Navigasi bawah"
      >
        <div className="grid grid-cols-3">
          {items.map((item) => {
            const Icon = item.icon;
            const active = page === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => onNavigate(item.route)}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                  active ? "text-accent" : "text-ink-muted hover:text-ink"
                }`}
              >
                {active && (
                  <span
                    className="absolute top-0 h-0.5 w-8 rounded-full bg-accent"
                    aria-hidden="true"
                  />
                )}
                <Icon size={20} aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
