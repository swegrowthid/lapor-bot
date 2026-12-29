import React from "react";
import { X, Loader2, Check } from "lucide-react";
import type { JobInfo } from "@lapor-bot/shared";
import { useTranslation } from "@lapor-bot/i18n";
import { JobIcon } from "./JobIcon";

// Tone pair per job id; the web uses semantic token colors instead of the old
// per-job theme colors (job-utils getJobColor was pruned as dead code).
const JOB_TONES: Record<string, string> = {
  fighter: "text-danger bg-danger-soft",
  tank: "text-gold bg-gold-soft",
  assassin: "text-bronze bg-bronze-soft",
  mage: "text-warning bg-warning-soft",
  ranger: "text-info bg-info-soft",
  healer: "text-positive bg-positive-soft",
  necromancer: "text-silver bg-silver-soft",
};

const jobTone = (jobId: string) =>
  JOB_TONES[jobId?.toLowerCase()] ?? "text-ink-soft bg-page-sunken";

interface JobPickerModalProps {
  jobs: JobInfo[];
  loading: boolean;
  error: string | null;
  currentJobId: string;
  onSelect: (jobId: string) => Promise<void>;
  onClose: () => void;
  selecting: boolean;
}

export const JobPickerModal: React.FC<JobPickerModalProps> = ({
  jobs,
  loading,
  error,
  currentJobId,
  onSelect,
  onClose,
  selecting,
}) => {
  const { t } = useTranslation();
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim animate-fade-in">
      {/* Backdrop click dismiss */}
      <div className="absolute inset-0" onClick={onClose} />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("personal.jobPicker.dialogAria")}
        className="relative w-full max-w-lg overflow-hidden rounded-lg border border-border bg-panel shadow-lg max-h-[90vh] flex flex-col animate-scale-in z-10"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-4 sm:px-6 border-b border-border-soft shrink-0">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-ink">
              {t("personal.jobPicker.title")}
            </h2>
            <p className="text-xs text-ink-muted mt-1">
              {t("personal.jobPicker.subtitle")}
            </p>
          </div>
          <button
            onClick={onClose}
            disabled={selecting}
            aria-label={t("common.actions.close")}
            className="brutal-press h-10 w-10 shrink-0 inline-flex items-center justify-center rounded-none border border-border bg-panel text-ink shadow-sm hover:bg-panel-raised disabled:opacity-50"
          >
            <X size={20} />
          </button>
        </div>

        <div className="px-5 sm:px-6 py-5 flex-1 min-h-0 flex flex-col overflow-hidden">
          {error && (
            <div className="mb-4 px-3 py-2.5 rounded-none border border-border bg-danger-soft text-sm text-danger shrink-0">
              {error}
            </div>
          )}

          <div className="overflow-y-auto flex-1">
            {loading ? (
              <div className="flex flex-col items-center justify-center py-16 gap-2">
                <Loader2 size={28} className="animate-spin text-ink-muted" />
                <span className="text-sm text-ink-muted">
                  {t("personal.jobPicker.loading")}
                </span>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {jobs.map((j) => {
                  const isCurrent = j.id === currentJobId;
                  const tone = jobTone(j.id);
                  const nameColor = tone.split(" ")[0] || "text-ink";
                  return (
                    <button
                      key={j.id}
                      disabled={selecting}
                      onClick={() => onSelect(j.id)}
                      className={`relative text-left p-4 rounded-lg border shadow-sm brutal-press ${
                        isCurrent
                          ? "border-accent bg-accent-soft"
                          : "border-border bg-panel hover:bg-panel-raised"
                      } ${selecting ? "opacity-60 cursor-not-allowed" : ""}`}
                    >
                      {/* Selecting spinner overlay */}
                      {selecting && (
                        <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-panel/80">
                          <Loader2
                            size={20}
                            className="animate-spin text-ink-soft"
                          />
                        </div>
                      )}
                      <div className="flex items-center gap-2.5 mb-1">
                        <span
                          aria-hidden="true"
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-none border border-border bg-lavender text-on-fill shadow-sm"
                        >
                          <JobIcon
                            jobId={j.id}
                            fallbackIcon={j.icon}
                            className="h-6 w-6 text-xl"
                            animated
                          />
                        </span>
                        <span className={`text-sm font-bold ${nameColor}`}>
                          {j.name}
                        </span>
                      </div>
                      <div className="text-xs text-ink-muted leading-relaxed mb-2">
                        {j.description}
                      </div>
                      {j.trait && (
                        <div
                          className={`label-mono inline-flex items-center rounded-none border border-border px-1.5 py-0.5 text-[10px] ${tone}`}
                        >
                          {t("personal.jobPicker.trait", { trait: j.trait })}
                        </div>
                      )}
                      {isCurrent && (
                        <div className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-positive">
                          <Check size={12} aria-hidden="true" />
                          {t("personal.jobPicker.currentJob")}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
