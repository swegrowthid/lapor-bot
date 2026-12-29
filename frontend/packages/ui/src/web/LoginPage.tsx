import { useState, type FormEvent } from "react";
import {
  LogIn,
  ArrowLeft,
  Phone,
  AlertCircle,
  HeartPulse,
  Loader2,
} from "lucide-react";
import { useAuth } from "@lapor-bot/shared";
import { useTranslation } from "@lapor-bot/i18n";
import type { EnrichedReport } from "@lapor-bot/shared";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { useDocumentTitle } from "./use-document-title";

interface LoginPageProps {
  onLoginSuccess: (user: EnrichedReport) => void;
  onBack: () => void;
}

type LoginValidationKey =
  | "auth.login.countryCodeRequired"
  | "auth.login.phoneRequired"
  | "auth.login.phoneLength";

export function LoginPage({ onLoginSuccess, onBack }: LoginPageProps) {
  const { t } = useTranslation();
  useDocumentTitle(t("common.pageTitle.login"));
  const [countryCode, setCountryCode] = useState("62");
  const [phone, setPhone] = useState("");
  const [validationErrorKey, setValidationErrorKey] =
    useState<LoginValidationKey | null>(null);
  const { login, loading, error: authError } = useAuth();

  // Translate at render time so a language switch updates a visible error.
  const error = validationErrorKey ? t(validationErrorKey) : authError;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setValidationErrorKey(null);

    if (!countryCode || !/^\d+$/.test(countryCode)) {
      setValidationErrorKey("auth.login.countryCodeRequired");
      return;
    }

    const digits = phone.replace(/\D/g, "");
    if (!digits) {
      setValidationErrorKey("auth.login.phoneRequired");
      return;
    }
    if (digits.length < 6 || digits.length > 14) {
      setValidationErrorKey("auth.login.phoneLength");
      return;
    }

    const user = await login(`${countryCode}${digits}`);
    if (user) {
      onLoginSuccess(user);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center px-4">
      <div className="absolute right-4 top-4">
        <LanguageSwitcher />
      </div>

      <div className="w-full max-w-md rounded-lg border border-border bg-panel p-6 shadow-md sm:p-8 animate-scale-in">
        <div className="mb-5 flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-none border border-border bg-accent-soft shadow-sm">
            <HeartPulse size={18} className="text-accent" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-ink">SWEG Healthy Club</p>
            <p className="text-xs text-ink-muted">
              {t("auth.login.tagline")}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3 mb-6">
          <button
            onClick={onBack}
            className="brutal-press h-11 w-11 shrink-0 inline-flex items-center justify-center rounded-none border border-border bg-panel text-ink shadow-sm hover:bg-panel-raised"
            title={t("auth.login.backToLeaderboard")}
            aria-label={t("auth.login.backToLeaderboard")}
          >
            <ArrowLeft size={16} />
          </button>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-ink">
              {t("auth.login.title")}
            </h1>
            <p className="mt-0.5 text-xs text-ink-muted">
              {t("auth.login.instruction")}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="login-phone"
              className="label-mono block text-ink-muted mb-1.5"
            >
              {t("auth.login.phoneLabel")}
            </label>
            <div className="flex gap-2">
              <div className="relative shrink-0">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-ink-muted pointer-events-none">
                  +
                </span>
                <input
                  type="text"
                  value={countryCode}
                  onChange={(e) =>
                    setCountryCode(e.target.value.replace(/\D/g, ""))
                  }
                  placeholder="62"
                  maxLength={3}
                  aria-label={t("auth.login.countryCode")}
                  className="w-16 min-h-[44px] pl-6 pr-2 rounded-none border border-border bg-panel text-sm text-ink tabular-nums shadow-sm placeholder:text-ink-faint focus:border-accent transition-colors"
                  disabled={loading}
                />
              </div>
              <div className="relative flex-1">
                <Phone
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
                  size={14}
                />
                <input
                  id="login-phone"
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
                  placeholder="8xxxxxx"
                  maxLength={14}
                  className="w-full min-h-[44px] pl-9 pr-3 rounded-none border border-border bg-panel text-sm text-ink shadow-sm placeholder:text-ink-faint focus:border-accent transition-colors"
                  disabled={loading}
                  autoFocus
                />
              </div>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-none border border-border bg-danger-soft flex items-start gap-2">
              <AlertCircle className="text-danger mt-0.5 shrink-0" size={14} />
              <p className="text-sm text-danger">{error}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="brutal-press w-full min-h-[44px] flex items-center justify-center gap-2 px-5 rounded-none border border-border bg-accent text-accent-fg text-sm font-bold shadow-sm hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <Loader2 className="animate-spin" size={16} />
            ) : (
              <LogIn size={16} />
            )}
            {loading ? t("auth.login.checking") : t("auth.login.submit")}
          </button>
        </form>

        <p className="text-xs text-ink-muted mt-5 text-center">
          {t("auth.login.notReported")}{" "}
          <span className="font-mono font-semibold text-ink-soft">/lapor</span>{" "}
          {t("auth.login.inGroup")}
        </p>
      </div>
    </div>
  );
}
