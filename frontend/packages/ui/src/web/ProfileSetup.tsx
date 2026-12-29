import React, { useState, useEffect } from "react";
import {
  User,
  Compass,
  Target,
  ChevronRight,
  Check,
  ArrowLeft,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { useRepositories } from "@lapor-bot/shared";
import { useTranslation } from "@lapor-bot/i18n";
import type { EnrichedReport } from "@lapor-bot/shared";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { useDocumentTitle } from "./use-document-title";
import { JobIcon } from "./JobIcon";

interface JobInfo {
  id: string;
  name: string;
  icon: string;
  description: string;
  trait: string;
}

type SetupErrorKey =
  | "auth.setup.loadJobsError"
  | "auth.setup.updateNameError"
  | "auth.setup.selectJobError"
  | "auth.setup.saveGoalError";

/** Fallbacks stay as keys so a language switch re-translates a visible error. */
type SetupError = { key: SetupErrorKey } | { message: string };

function setupError(error: unknown, key: SetupErrorKey): SetupError {
  return error instanceof Error ? { message: error.message } : { key };
}

interface ProfileSetupProps {
  user: EnrichedReport;
  onComplete: (user: EnrichedReport) => void;
  onBack: () => void;
}

export function ProfileSetup({ user, onComplete, onBack }: ProfileSetupProps) {
  const { t } = useTranslation();
  useDocumentTitle(t("common.pageTitle.profileSetup"));
  const { reports: repo } = useRepositories();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState(user.name ?? "");
  const [selectedJobId, setSelectedJobId] = useState<string | null>(
    user.job_class || null,
  );
  const [targetDays, setTargetDays] = useState(3);
  const [activity, setActivity] = useState("Olahraga");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<SetupError | null>(null);
  const [jobs, setJobs] = useState<JobInfo[]>([]);
  const [jobsLoading, setJobsLoading] = useState(true);

  const STEPS = [
    { step: 1, label: t("auth.setup.stepName"), icon: User },
    { step: 2, label: t("auth.setup.stepJob"), icon: Compass },
    { step: 3, label: t("auth.setup.stepGoal"), icon: Target },
  ] as const;

  useEffect(() => {
    let cancelled = false;
    repo
      .listJobs()
      .then((data) => {
        if (!cancelled) setJobs(data);
      })
      .catch((err) => {
        if (!cancelled) setError(setupError(err, "auth.setup.loadJobsError"));
      })
      .finally(() => {
        if (!cancelled) setJobsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [repo]);

  const handleStep1 = async () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setError(null);
    setLoading(true);
    try {
      await repo.updateName(trimmed);
      setStep(2);
    } catch (err) {
      setError(setupError(err, "auth.setup.updateNameError"));
    } finally {
      setLoading(false);
    }
  };

  const handleStep2 = async () => {
    setError(null);
    setLoading(true);
    try {
      if (selectedJobId) {
        await repo.selectJob(selectedJobId);
      }
      setStep(3);
    } catch (err) {
      setError(setupError(err, "auth.setup.selectJobError"));
    } finally {
      setLoading(false);
    }
  };

  const handleStep2Skip = () => {
    setStep(3);
  };

  const handleStep3 = async () => {
    setError(null);
    setLoading(true);
    try {
      await repo.setGoal(targetDays, activity.trim() || "Olahraga");
      const refreshedUser = await repo.fetchUser();
      onComplete(refreshedUser);
    } catch (err) {
      setError(setupError(err, "auth.setup.saveGoalError"));
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    if (step === 1) {
      onBack();
    } else {
      setStep((prev) => (prev - 1) as 1 | 2 | 3);
      setError(null);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col justify-center px-4 py-8">
      <div className="absolute right-4 top-4">
        <LanguageSwitcher />
      </div>

      <div className="w-full max-w-lg mx-auto">
        <button
          onClick={handleBack}
          disabled={loading}
          className="flex items-center gap-2 min-h-[44px] px-3 -ml-1 mb-6 rounded-none text-sm font-bold text-ink-soft hover:bg-panel-raised hover:text-ink disabled:opacity-50"
        >
          <ArrowLeft size={16} />
          {step === 1
            ? t("auth.setup.backToLogin")
            : t("auth.setup.previous")}
        </button>

        <div className="flex items-center justify-center gap-3 mb-8">
          {STEPS.map((s, idx) => (
            <React.Fragment key={s.step}>
              <div
                aria-current={step === s.step ? "step" : undefined}
                className="flex flex-col items-center gap-2"
              >
                <div
                  aria-hidden="true"
                  className={`w-10 h-10 rounded-full flex items-center justify-center border transition-colors duration-300 ${
                    step > s.step
                      ? "border-accent bg-accent text-accent-fg"
                      : step === s.step
                        ? "border-accent bg-accent-soft text-accent"
                        : "border-border bg-panel text-ink-muted"
                  }`}
                >
                  {step > s.step ? <Check size={18} /> : <s.icon size={18} />}
                </div>
                <span
                  className={`label-mono text-[10px] transition-colors duration-300 ${
                    step >= s.step ? "text-ink" : "text-ink-muted"
                  }`}
                >
                  {s.label}
                </span>
              </div>
              {idx < STEPS.length - 1 && (
                <div
                  aria-hidden="true"
                  className={`w-12 sm:w-16 h-0.5 mt-[-18px] transition-colors duration-300 ${
                    step > s.step ? "bg-accent" : "bg-border-soft"
                  }`}
                />
              )}
            </React.Fragment>
          ))}
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-none bg-danger-soft border border-border shadow-sm flex items-start gap-3">
            <AlertCircle className="text-danger mt-0.5 shrink-0" size={16} />
            <p className="text-sm text-danger">
              {"key" in error ? t(error.key) : error.message}
            </p>
          </div>
        )}

        {step === 1 && (
          <div className="rounded-xl border border-border bg-panel p-6 shadow-md md:p-8 animate-fade-in">
            <div className="flex items-center gap-3 mb-6">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-none border border-border bg-accent-soft text-accent shadow-sm">
                <User size={20} />
              </div>
              <h1 className="text-lg font-bold tracking-tight text-ink">
                {t("auth.setup.nameTitle")}
              </h1>
            </div>
            <p className="text-sm text-ink-soft mb-6">
              {t("auth.setup.nameDescription")}
            </p>
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="challenger-name"
                  className="label-mono mb-1.5 block text-ink-muted"
                >
                  {t("auth.setup.nameLabel")}
                </label>
                <input
                  id="challenger-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && name.trim()) handleStep1();
                  }}
                  placeholder={t("auth.setup.namePlaceholder")}
                  className="w-full min-h-[44px] rounded-none border border-border bg-panel px-4 text-sm text-ink shadow-sm placeholder:text-ink-faint focus:border-accent"
                  autoFocus
                />
              </div>
              <button
                onClick={handleStep1}
                disabled={loading || !name.trim()}
                className="brutal-press flex min-h-[44px] w-full items-center justify-center gap-2 rounded-none border border-border bg-accent px-6 text-sm font-bold text-accent-fg shadow-sm hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <>
                    {t("auth.setup.next")}
                    <ChevronRight size={18} />
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="rounded-xl border border-border bg-panel p-6 shadow-md md:p-8 animate-fade-in">
            <div className="flex items-center gap-3 mb-6">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-none border border-border bg-accent-soft text-accent shadow-sm">
                <Compass size={20} />
              </div>
              <h1 className="text-lg font-bold tracking-tight text-ink">
                {t("auth.setup.jobTitle")}
              </h1>
            </div>
            <p className="text-sm text-ink-soft mb-6">
              {t("auth.setup.jobDescription")}
            </p>

            {jobsLoading ? (
              <div className="flex flex-col items-center justify-center gap-2 py-12">
                <Loader2 size={28} className="animate-spin text-ink-muted" />
                <span className="text-sm text-ink-muted">
                  {t("auth.setup.loadingJobs")}
                </span>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 mb-6">
                {jobs.map((job) => {
                  const isSelected = selectedJobId === job.id;
                  return (
                    <button
                      key={job.id}
                      onClick={() => setSelectedJobId(job.id)}
                      aria-pressed={isSelected}
                      className={`brutal-press relative rounded-lg border p-4 text-left shadow-sm transition-colors ${
                        isSelected
                          ? "border-accent bg-accent-soft"
                          : "border-border bg-panel hover:bg-panel-raised"
                      }`}
                    >
                      {isSelected && (
                        <Check
                          size={16}
                          aria-hidden="true"
                          className="absolute right-3 top-3 text-accent"
                        />
                      )}
                      <div className="mb-1.5 flex h-9 w-9 items-center justify-center">
                        <JobIcon
                          jobId={job.id}
                          fallbackIcon={job.icon}
                          className="h-7 w-7 text-2xl"
                          animated
                        />
                      </div>
                      <div className="text-sm font-bold text-ink">
                        {job.name}
                      </div>
                      <div className="text-xs text-ink-muted leading-relaxed mt-1 mb-2">
                        {job.description}
                      </div>
                      <div className="text-xs font-medium text-accent">
                        {job.trait}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex gap-3">
              <button
                onClick={handleStep2Skip}
                disabled={loading}
                className="brutal-press flex-1 min-h-[44px] rounded-none border border-border bg-panel px-6 text-sm font-bold text-ink shadow-sm hover:bg-panel-raised disabled:cursor-not-allowed disabled:opacity-50"
              >
                {t("auth.setup.skip")}
              </button>
              <button
                onClick={handleStep2}
                disabled={loading || jobsLoading}
                className="brutal-press flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-none border border-border bg-accent px-6 text-sm font-bold text-accent-fg shadow-sm hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <>
                    {t("auth.setup.next")}
                    <ChevronRight size={18} />
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="rounded-xl border border-border bg-panel p-6 shadow-md md:p-8 animate-fade-in">
            <div className="flex items-center gap-3 mb-6">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-none border border-border bg-accent-soft text-accent shadow-sm">
                <Target size={20} />
              </div>
              <h1 className="text-lg font-bold tracking-tight text-ink">
                {t("auth.setup.goalTitle")}
              </h1>
            </div>
            <p className="text-sm text-ink-soft mb-6">
              {t("auth.setup.goalDescription")}
            </p>

            <div className="space-y-5 mb-6">
              <div>
                <label
                  htmlFor="target-days"
                  className="label-mono mb-1.5 block text-ink-muted"
                >
                  {t("auth.setup.daysLabel")}
                </label>
                <select
                  id="target-days"
                  value={targetDays}
                  onChange={(e) => setTargetDays(Number(e.target.value))}
                  className="w-full min-h-[44px] rounded-none border border-border bg-panel px-4 text-sm text-ink shadow-sm focus:border-accent"
                >
                  {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                    <option key={d} value={d}>
                      {t("auth.setup.daysPerWeek", { count: d })}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="goal-activity"
                  className="label-mono mb-1.5 block text-ink-muted"
                >
                  {t("auth.setup.activityLabel")}
                </label>
                <input
                  id="goal-activity"
                  type="text"
                  value={activity}
                  onChange={(e) => setActivity(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleStep3();
                  }}
                  placeholder={t("auth.setup.activityPlaceholder")}
                  className="w-full min-h-[44px] rounded-none border border-border bg-panel px-4 text-sm text-ink shadow-sm placeholder:text-ink-faint focus:border-accent"
                />
              </div>
            </div>

            <button
              onClick={handleStep3}
              disabled={loading}
              className="brutal-press flex min-h-[44px] w-full items-center justify-center gap-2 rounded-none border border-border bg-accent px-6 text-sm font-bold text-accent-fg shadow-sm hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? (
                <Loader2 size={18} className="animate-spin" />
              ) : (
                <>
                  <Check size={18} />
                  {t("auth.setup.finish")}
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
