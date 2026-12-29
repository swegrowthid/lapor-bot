import { useEffect, useRef, useState } from "react";
import { CheckCircle2, AlertCircle, X } from "lucide-react";
import { useTranslation } from "@lapor-bot/i18n";

export type ToastTone = "success" | "error";

export interface ToastData {
  /** Unique id so re-triggering the same message re-animates. */
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastProps {
  toast: ToastData | null;
  onDismiss: () => void;
}

const AUTO_DISMISS_MS = 4000;
const EXIT_MS = 160;

export function Toast({ toast, onDismiss }: ToastProps) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  const dismissTimer = useRef<number | null>(null);
  const exitTimer = useRef<number | null>(null);

  useEffect(() => {
    if (!toast) return;

    const raf = requestAnimationFrame(() => setVisible(true));
    dismissTimer.current = window.setTimeout(handleClose, AUTO_DISMISS_MS);

    return () => {
      cancelAnimationFrame(raf);
      if (dismissTimer.current) clearTimeout(dismissTimer.current);
      if (exitTimer.current) clearTimeout(exitTimer.current);
    };
  }, [toast?.id]);

  const pauseAutoDismiss = () => {
    if (dismissTimer.current) clearTimeout(dismissTimer.current);
  };
  const resumeAutoDismiss = () => {
    dismissTimer.current = window.setTimeout(handleClose, AUTO_DISMISS_MS);
  };

  function handleClose() {
    setVisible(false);
    if (exitTimer.current) clearTimeout(exitTimer.current);
    exitTimer.current = window.setTimeout(onDismiss, EXIT_MS);
  }

  if (!toast) return null;

  const isError = toast.tone === "error";
  const Icon = isError ? AlertCircle : CheckCircle2;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      onMouseEnter={pauseAutoDismiss}
      onMouseLeave={resumeAutoDismiss}
      onFocus={pauseAutoDismiss}
      onBlur={resumeAutoDismiss}
      style={{
        transform: visible ? "translateY(0)" : "translateY(10px)",
        opacity: visible ? 1 : 0,
        transition:
          "transform 180ms cubic-bezier(0.16, 1, 0.3, 1), opacity 180ms cubic-bezier(0.16, 1, 0.3, 1)",
      }}
      className="fixed bottom-6 left-1/2 -translate-x-1/2 flex items-stretch gap-3 max-w-[92vw] sm:max-w-md rounded-none border border-border bg-panel shadow-md"
    >
      {/* Tone accent bar: danger for errors, accent green for success. */}
      <span
        aria-hidden="true"
        className={`w-1.5 shrink-0 rounded-full ${isError ? "bg-danger" : "bg-accent"}`}
      />
      <Icon
        size={18}
        aria-hidden="true"
        className={`shrink-0 self-center ${isError ? "text-danger" : "text-accent"}`}
      />
      <p className="text-sm text-ink leading-snug flex-1 py-3">
        {toast.message}
      </p>
      <button
        type="button"
        onClick={handleClose}
        aria-label={t("common.toast.close")}
        className="shrink-0 self-center mr-3 p-1.5 rounded-none text-ink-muted hover:text-ink hover:bg-panel-raised transition-colors"
      >
        <X size={14} aria-hidden="true" />
      </button>
    </div>
  );
}
