import { useEffect, useRef, type ReactNode } from "react";
import {
  BookOpen,
  ExternalLink,
  LogIn,
  Moon,
  Sun,
  Trophy,
  UserCircle2,
} from "lucide-react";
import type { ThemeName } from "@lapor-bot/design-system";
import { useTranslation } from "@lapor-bot/i18n";
import type { EnrichedReport } from "@lapor-bot/shared";
import { BrandMark } from "./BrandMark";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { WHATSAPP_GROUP_URL } from "./links";
import { useDocumentTitle } from "./use-document-title";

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

function navItems(
  personalUser: EnrichedReport | null,
  labels: Record<AppRoute, string>,
): NavItem[] {
  return [
    { route: "dashboard", label: labels.dashboard, icon: Trophy },
    { route: "commands", label: labels.commands, icon: BookOpen },
    personalUser
      ? { route: "personal", label: labels.personal, icon: UserCircle2 }
      : { route: "login", label: labels.login, icon: LogIn },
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
  const { t } = useTranslation();
  const items = navItems(personalUser, {
    dashboard: t("common.nav.leaderboard"),
    commands: t("common.nav.guide"),
    personal: t("common.nav.profile"),
    login: t("common.nav.login"),
  });
  const nextTheme: ThemeName = theme === "dark" ? "light" : "dark";
  const nextThemeLabel =
    nextTheme === "dark" ? t("common.theme.toDark") : t("common.theme.toLight");
  const isFirstPage = useRef(true);

  useDocumentTitle(
    page === "dashboard"
      ? t("common.pageTitle.leaderboard")
      : page === "commands"
        ? t("common.pageTitle.guide")
        : t("common.pageTitle.profile"),
  );

  useEffect(() => {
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
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-none focus:border focus:border-border focus:bg-panel focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-ink focus:shadow-md focus:outline-none"
      >
        {t("common.skipToContent")}
      </a>

      <a
        href={WHATSAPP_GROUP_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${t("common.group.join")} (${t("common.group.opensNewTab")})`}
        className="flex min-h-11 w-full items-center justify-center gap-2 bg-strip-bg px-3 text-strip-fg transition-colors hover:text-yellow focus-visible:outline-2 focus-visible:outline-yellow sm:min-h-8"
      >
        <span className="label-mono truncate text-yellow underline underline-offset-2">
          {t("common.group.join")}
        </span>
        <ExternalLink
          size={12}
          aria-hidden="true"
          className="shrink-0 text-yellow"
        />
      </a>

      <header className="sticky top-0 z-40 border-b border-border bg-header-bg text-header-fg">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:px-4 md:grid md:grid-cols-[1fr_auto_1fr] md:px-8">
          <button
            type="button"
            onClick={() => onNavigate("dashboard")}
            className="flex min-h-[44px] min-w-0 items-center gap-2.5 justify-self-start rounded-none text-left"
            aria-label={t("common.brandLink")}
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-none border border-border bg-panel text-accent shadow-sm">
              <BrandMark className="h-8 w-8" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-base font-bold leading-tight md:text-lg">
                {t("common.brand")}
              </span>
              <span className="label-mono hidden text-[10px] font-bold opacity-85 lg:block">
                {t("common.tagline")}
              </span>
            </span>
          </button>

          <nav
            className="hidden items-center gap-1.5 md:flex"
            aria-label={t("common.mainNav")}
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
                  className={`inline-flex min-h-[44px] items-center gap-2 rounded-none px-3 text-sm font-bold ${
                    active
                      ? "border border-border bg-panel text-ink shadow-sm"
                      : "border border-transparent text-header-fg hover:border-border hover:bg-panel hover:text-ink"
                  }`}
                >
                  <Icon size={15} aria-hidden="true" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 md:justify-self-end">
            <LanguageSwitcher />

            <button
              type="button"
              onClick={() => onThemeChange(nextTheme)}
              className="brutal-press flex h-11 w-11 items-center justify-center rounded-none border border-border bg-panel text-ink shadow-sm hover:bg-panel-raised"
              title={nextThemeLabel}
              aria-label={nextThemeLabel}
            >
              {theme === "dark" ? (
                <Sun size={17} aria-hidden="true" />
              ) : (
                <Moon size={17} aria-hidden="true" />
              )}
            </button>

            {personalUser ? (
              <button
                type="button"
                onClick={() => onNavigate("personal")}
                className="brutal-press flex min-h-[44px] items-center gap-2 rounded-none border border-border bg-panel px-2.5 text-sm font-bold text-ink shadow-sm hover:bg-panel-raised sm:px-3"
                title={t("common.profile.open")}
                aria-label={
                  personalUser.name
                    ? t("common.profile.openNamed", { name: personalUser.name })
                    : t("common.profile.open")
                }
              >
                <UserCircle2
                  size={18}
                  className="text-accent"
                  aria-hidden="true"
                />
                <span className="hidden max-w-28 truncate sm:inline">
                  {personalUser.name || t("common.profile.fallbackName")}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate("login")}
                className="brutal-press flex min-h-[44px] items-center gap-2 rounded-none border border-border bg-yellow px-3 text-sm font-bold text-on-fill shadow-sm hover:bg-panel hover:text-ink sm:px-4"
              >
                <LogIn size={15} aria-hidden="true" />
                {t("common.nav.login")}
              </button>
            )}
          </div>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-7xl px-3 pb-6 pt-5 focus:outline-hidden sm:px-4 md:px-8 md:pb-10 md:pt-8"
      >
        {children}
      </main>

      <footer className="mx-auto mt-8 flex max-w-7xl flex-col items-center justify-between gap-1.5 border-t border-border-soft px-3 pb-24 pt-5 text-ink-muted sm:flex-row sm:px-4 md:px-8 md:pb-8">
        <p className="label-mono">&copy; 2026 {t("common.footer.rights")}</p>
        <p className="label-mono">{t("common.footer.tagline")}</p>
      </footer>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-panel pb-[env(safe-area-inset-bottom)] md:hidden"
        aria-label={t("common.bottomNav")}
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
                className={`relative flex min-h-[56px] flex-col items-center justify-center gap-1 transition-colors ${
                  active
                    ? "bg-accent-soft text-accent"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                {active && (
                  <span
                    className="absolute top-0 h-1 w-full bg-accent"
                    aria-hidden="true"
                  />
                )}
                <Icon size={20} aria-hidden="true" />
                <span className="label-mono text-[10px]">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
