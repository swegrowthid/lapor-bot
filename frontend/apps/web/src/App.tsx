import { useEffect, useState } from "react";
import { useAuth } from "@lapor-bot/shared";
import type { EnrichedReport } from "@lapor-bot/shared";
import type { ThemeName } from "@lapor-bot/design-system";
import {
  AppShell,
  CommandsPage,
  DashboardPage,
  LoginPage,
  PersonalPage,
  ProfileSetup,
} from "@lapor-bot/ui";

type Page = "dashboard" | "login" | "personal" | "profile-setup" | "commands";

function getInitialTheme(): ThemeName {
  if (typeof document === "undefined") return "light";
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function App() {
  const { user: authUser, token, logout } = useAuth();
  const [theme, setTheme] = useState<ThemeName>(getInitialTheme);
  const [page, setPage] = useState<Page>(() => {
    // Onboarding still wins on a refresh, but everyone else lands on the
    // dashboard. The root becomes a stable home again, and Profil is one
    // tap away in the navigation.
    if (authUser && token) {
      const isPhoneLike = !authUser.name || /^[\d+]/.test(authUser.name);
      return isPhoneLike ? "profile-setup" : "dashboard";
    }
    return "dashboard";
  });
  const [personalUser, setPersonalUser] = useState<EnrichedReport | null>(
    authUser && token ? authUser : null,
  );
  const [prevToken, setPrevToken] = useState(token);

  // Sync personalUser with auth state on token change (login / logout).
  // Render-phase adjustment (not an effect) avoids setState-in-effect and
  // re-renders immediately with the derived value.
  if (token !== prevToken) {
    setPrevToken(token);
    if (authUser && token) {
      setPersonalUser(authUser);
    } else {
      setPersonalUser(null);
      if (page === "personal") {
        setPage("dashboard");
      }
      if (page === "profile-setup") {
        setPage("login");
      }
    }
  }

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("lapor-bot-theme", theme);
    } catch {
      // Storage unavailable (private mode) - theme stays un-persisted.
    }
  }, [theme]);

  const shellPage =
    page === "dashboard" || page === "personal" || page === "commands"
      ? page
      : null;

  useEffect(() => {
    if (shellPage) return;
    const titles: Record<string, string> = {
      login: "Masuk",
      "profile-setup": "Lengkapi Profil",
    };
    document.title = `${titles[page] ?? "SWEG Healthy Club"} - SWEG Healthy Club`;
  }, [page, shellPage]);

  if (shellPage) {
    return (
      <AppShell
        page={shellPage}
        theme={theme}
        onThemeChange={setTheme}
        personalUser={personalUser}
        onNavigate={setPage}
      >
        {page === "commands" && (
          <CommandsPage onNavigateHome={() => setPage("dashboard")} />
        )}

        {page === "dashboard" && (
          <DashboardPage
            onNavigate={(route) => setPage(route)}
            personalUser={personalUser}
          />
        )}

        {page === "personal" && personalUser && (
          <PersonalPage
            user={personalUser}
            onLogout={() => {
              logout();
              setPersonalUser(null);
              setPage("dashboard");
            }}
            onUserRefresh={(refreshed) => setPersonalUser(refreshed)}
          />
        )}
      </AppShell>
    );
  }

  return (
    <>
      {page === "login" && (
        <LoginPage
          onLoginSuccess={(user) => {
            setPersonalUser(user);
            const isPhoneLike = !user.name || /^[\d+]/.test(user.name);
            setPage(isPhoneLike ? "profile-setup" : "personal");
          }}
          onBack={() => setPage("dashboard")}
        />
      )}

      {page === "profile-setup" && personalUser && (
        <ProfileSetup
          user={personalUser}
          onComplete={(refreshedUser) => {
            setPersonalUser(refreshedUser);
            setPage("personal");
          }}
          onBack={() => {
            logout();
            setPersonalUser(null);
            setPage("login");
          }}
        />
      )}
    </>
  );
}

export default App;
