import { useEffect, useRef, useState } from "react";
import { useRepositories } from "@lapor-bot/shared";
import type { StravaStatus } from "@lapor-bot/shared";
import { useLanguage, useTranslation, type TFunction } from "@lapor-bot/i18n";

interface StravaConnectPanelProps {
  onMessage?: (message: string, tone?: "success" | "error") => void;
}

function formatExpiry(expiresAt: string | undefined, locale: string) {
  if (!expiresAt) return "";
  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(expiresAt));
}

type StravaErrorKey =
  | "personal.strava.loadStatusFailed"
  | "personal.strava.reloadStatusFailed"
  | "personal.strava.linkFailed"
  | "personal.strava.disconnectFailed"
  | "personal.strava.refreshStatusFailed";

/** Fallbacks stay as keys so a language switch re-translates a visible error. */
type StravaError = { key: StravaErrorKey } | { message: string };

function stravaError(error: unknown, key: StravaErrorKey): StravaError {
  return error instanceof Error ? { message: error.message } : { key };
}

function stravaErrorText(error: StravaError, t: TFunction): string {
  return "key" in error ? t(error.key) : error.message;
}

export function StravaConnectPanel({ onMessage }: StravaConnectPanelProps) {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  const { reports: repo } = useRepositories();
  const [status, setStatus] = useState<StravaStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [error, setError] = useState<StravaError | null>(null);
  const popupRef = useRef<Window | null>(null);
  const allowedCallbackOriginRef = useRef<string | null>(null);

  const refreshStatus = async () => {
    const nextStatus = await repo.getStravaStatus();
    setStatus(nextStatus);
    return nextStatus;
  };

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    refreshStatus()
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(stravaError(err, "personal.strava.loadStatusFailed"));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [t]);

  useEffect(() => {
    const handleMessage = async (event: MessageEvent) => {
      const allowedCallbackOrigin = allowedCallbackOriginRef.current;
      if (
        event.origin !== window.location.origin &&
        event.origin !== allowedCallbackOrigin
      ) {
        return;
      }
      if (event.data?.type !== "lapor-bot:strava-connected") return;

      setConnecting(false);
      try {
        const nextStatus = await refreshStatus();
        if (nextStatus.linked) {
          onMessage?.(t("personal.strava.connectedToast"));
        }
      } catch (err: unknown) {
        setError(stravaError(err, "personal.strava.reloadStatusFailed"));
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [onMessage, t]);

  const connect = async () => {
    setConnecting(true);
    setError(null);
    try {
      const { auth_url: authUrl } = await repo.createStravaLink();
      const redirectUri = new URL(authUrl).searchParams.get("redirect_uri");
      allowedCallbackOriginRef.current = redirectUri
        ? new URL(redirectUri).origin
        : null;
      const popup = window.open(
        authUrl,
        "lapor-bot-strava",
        "popup,width=520,height=720",
      );

      if (!popup) {
        window.location.assign(authUrl);
        return;
      }

      popupRef.current = popup;
      const startedAt = Date.now();
      const poll = window.setInterval(async () => {
        if (popup.closed || Date.now() - startedAt > 120_000) {
          window.clearInterval(poll);
          setConnecting(false);
          try {
            const nextStatus = await refreshStatus();
            if (nextStatus.linked)
              onMessage?.(t("personal.strava.connectedToast"));
          } catch {
            return;
          }
        }
      }, 1_000);
    } catch (err: unknown) {
      setError(stravaError(err, "personal.strava.linkFailed"));
      setConnecting(false);
    }
  };

  const disconnect = async () => {
    setDisconnecting(true);
    setError(null);
    try {
      const result = await repo.disconnectStrava();
      await refreshStatus();
      onMessage?.(result.message || t("personal.strava.disconnectedToast"));
    } catch (err: unknown) {
      const failure = stravaError(err, "personal.strava.disconnectFailed");
      setError(failure);
      onMessage?.(stravaErrorText(failure, t), "error");
    } finally {
      setDisconnecting(false);
    }
  };

  const linked = status?.linked ?? false;

  return (
    <section className="rounded-lg border border-border bg-panel shadow-md p-4 sm:p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-lg font-bold text-ink flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-none border border-border bg-orange text-on-fill shadow-sm">
              <svg
                viewBox="0 0 24 24"
                width={16}
                height={16}
                fill="currentColor"
                className="shrink-0"
                aria-hidden="true"
              >
                <path d="M15.387 17.944l-2.089-4.116h-3.065L15.387 24l5.15-10.172h-3.066m-7.008-5.599l2.836 5.598h4.172L10.463 0l-7 13.828h4.169" />
              </svg>
            </span>
            {t("personal.strava.title")}
          </h3>
          <p className="text-xs text-ink-muted mt-1 leading-relaxed">
            {t("personal.strava.subtitle")}
          </p>
        </div>
        <span
          className={`label-mono shrink-0 rounded-none border px-1.5 py-0.5 text-[10px] ${
            linked
              ? "border-border bg-lime text-on-fill"
              : "border-border bg-panel-raised text-ink-soft"
          }`}
        >
          {loading
            ? t("personal.strava.checking")
            : linked
              ? t("personal.strava.connected")
              : t("personal.strava.notConnected")}
        </span>
      </div>

      <div
        className={`mt-4 rounded-lg border border-border p-4 ${
          linked ? "bg-positive-soft" : "bg-page-sunken"
        }`}
      >
        {loading ? (
          <p className="text-xs text-ink-muted">
            {t("personal.strava.loadingStatus")}
          </p>
        ) : linked ? (
          <div className="space-y-1">
            <p className="text-sm font-semibold text-ink">
              {status?.name
                ? t("personal.strava.activeFor", { name: status.name })
                : t("personal.strava.active")}
            </p>
            <p className="text-xs text-ink-muted tabular-nums">
              {t("personal.strava.athleteId", {
                id: status?.athlete_id ?? "-",
              })}
            </p>
            {status?.expires_at && (
              <p className="text-xs text-ink-muted tabular-nums">
                {t("personal.strava.expires", {
                  date: formatExpiry(status.expires_at, locale),
                })}
              </p>
            )}
          </div>
        ) : (
          <p className="text-sm text-ink-soft">
            {t("personal.strava.notConnectedBody")}
          </p>
        )}
      </div>

      {error && (
        <p className="mt-3 text-xs text-danger">{stravaErrorText(error, t)}</p>
      )}

      <div className="mt-4 flex flex-col sm:flex-row gap-2">
        {linked ? (
          <button
            type="button"
            onClick={disconnect}
            disabled={disconnecting}
            className="brutal-press inline-flex min-h-[44px] items-center justify-center rounded-none border border-border bg-danger-soft px-4 text-xs font-bold text-danger shadow-sm hover:bg-danger-soft/70 disabled:opacity-50"
          >
            {disconnecting
              ? t("personal.strava.disconnecting")
              : t("personal.strava.disconnect")}
          </button>
        ) : (
          <button
            type="button"
            onClick={connect}
            disabled={connecting}
            className="brutal-press inline-flex min-h-[44px] items-center justify-center rounded-none border border-border bg-accent px-4 text-xs font-bold text-accent-fg shadow-sm hover:bg-accent/90 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {connecting
              ? t("personal.strava.connecting")
              : t("personal.strava.connect")}
          </button>
        )}
        <button
          type="button"
          onClick={async () => {
            setLoading(true);
            setError(null);
            try {
              await refreshStatus();
            } catch (err: unknown) {
              setError(stravaError(err, "personal.strava.refreshStatusFailed"));
            } finally {
              setLoading(false);
            }
          }}
          className="brutal-press inline-flex min-h-[44px] items-center justify-center rounded-none border border-border bg-panel px-4 text-xs font-bold text-ink shadow-sm hover:bg-panel-raised"
        >
          {t("personal.strava.checkStatus")}
        </button>
      </div>
    </section>
  );
}
