import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  CalendarClock,
  Check,
  CircleHelp,
  Copy,
  Dumbbell,
  Globe,
  Link2,
  MessageCircle,
  Send,
  Sparkles,
  Target,
  Terminal,
  Trophy,
  UserCircle2,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { useTranslation, type TFunction } from "@lapor-bot/i18n";
import { JoinGroupCta } from "./JoinGroupCta";

/* -------------------------------------------------------------------------- */
/* Data - source of truth: internal/app/usecase/get_help_usecase.go            */
/* -------------------------------------------------------------------------- */

interface WhatsAppCommand {
  /** Primary syntax, e.g. "/lapor jalan kaki [jumlah]". */
  syntax: string;
  /** Equivalent forms, e.g. the "#" prefix variant. */
  aliases?: string[];
  description: string;
  examples?: string[];
  note?: string;
}

interface CommandCategory {
  id: string;
  icon: LucideIcon;
  title: string;
  summary: string;
  commands: WhatsAppCommand[];
}

/** Syntax, aliases and examples stay verbatim: they are literal WhatsApp text. */
function buildWhatsappCategories(t: TFunction): CommandCategory[] {
  return [
    {
      id: "lapor",
      icon: Dumbbell,
      title: t("commands.category.lapor.title"),
      summary: t("commands.category.lapor.summary"),
      commands: [
        {
          syntax: "/lapor",
          aliases: ["#lapor"],
          description: t("commands.category.lapor.report.description"),
          examples: ["/lapor", "/lapor Push Day", "gym pagi ini /lapor"],
          note: t("commands.category.lapor.report.note"),
        },
        {
          syntax: "/lapor-kemarin [DD-MM-YYYY] [aktivitas]",
          aliases: ["#lapor-kemarin [DD-MM-YYYY] [aktivitas]"],
          description: t("commands.category.lapor.backReport.description"),
          examples: [
            "/lapor-kemarin 20-12-2026 lari 5K",
            "/lapor-kemarin 19-12-2026 gym",
            "/lapor-kemarin lari pagi",
          ],
          note: t("commands.category.lapor.backReport.note"),
        },
        {
          syntax: "/lapor jalan kaki [langkah] [jarak km]",
          aliases: ["#lapor jalan kaki [langkah] [jarak km]"],
          description: t("commands.category.lapor.walk.description"),
          examples: [
            "/lapor jalan kaki 5000",
            "/lapor jalan kaki 12.500",
            "/lapor jalan kaki 8rb",
            "/lapor jalan kaki 2,5 km",
            "/lapor jalan kaki 8000 langkah 6,2 km",
            "walking 6500 steps /lapor",
          ],
          note: t("commands.category.lapor.walk.note"),
        },
      ],
    },
    {
      id: "sidequest",
      icon: Sparkles,
      title: t("commands.category.sidequest.title"),
      summary: t("commands.category.sidequest.summary"),
      commands: [
        {
          syntax: "/lapor sidequest",
          aliases: ["#lapor sidequest"],
          description: t("commands.category.sidequest.view.description"),
          note: t("commands.category.sidequest.view.note"),
        },
        {
          syntax: "/lapor sidequest [kegiatan] [jumlah]",
          aliases: ["#lapor sidequest [kegiatan] [jumlah]"],
          description: t("commands.category.sidequest.complete.description"),
          examples: [
            "/lapor sidequest jalan kaki 4000",
            "/lapor sidequest sepeda 5 km",
            "/lapor sidequest chair squat 18",
          ],
          note: t("commands.category.sidequest.complete.note"),
        },
      ],
    },
    {
      id: "cancel",
      icon: XCircle,
      title: t("commands.category.cancel.title"),
      summary: t("commands.category.cancel.summary"),
      commands: [
        {
          syntax: "/cancel",
          aliases: ["#cancel"],
          description: t("commands.category.cancel.latest.description"),
        },
        {
          syntax: "/cancel-all",
          aliases: ["#cancel-all"],
          description: t("commands.category.cancel.all.description"),
        },
        {
          syntax: "/cancel sidequest",
          aliases: ["#cancel sidequest"],
          description: t("commands.category.cancel.latestSidequest.description"),
        },
        {
          syntax: "/cancel-all sidequest",
          aliases: ["#cancel-all sidequest"],
          description: t("commands.category.cancel.allSidequest.description"),
        },
      ],
    },
    {
      id: "strava",
      icon: Link2,
      title: t("commands.category.strava.title"),
      summary: t("commands.category.strava.summary"),
      commands: [
        {
          syntax: "/strava",
          description: t("commands.category.strava.connect.description"),
          note: t("commands.category.strava.connect.note"),
        },
        {
          syntax: "/disconnect-strava",
          aliases: ["/disconnectstrava"],
          description: t("commands.category.strava.disconnect.description"),
        },
      ],
    },
    {
      id: "bantuan",
      icon: CircleHelp,
      title: t("commands.category.help.title"),
      summary: t("commands.category.help.summary"),
      commands: [
        {
          syntax: "/help",
          aliases: ["#help"],
          description: t("commands.category.help.help.description"),
        },
        {
          syntax: "/tutorial",
          aliases: ["#tutorial"],
          description: t("commands.category.help.tutorial.description"),
        },
      ],
    },
  ];
}

interface WebsiteStep {
  icon: LucideIcon;
  title: string;
  description: string;
}

function buildWebsiteSteps(t: TFunction): WebsiteStep[] {
  return [
    {
      icon: Trophy,
      title: t("commands.website.steps.openLeaderboard.title"),
      description: t("commands.website.steps.openLeaderboard.description"),
    },
    {
      icon: UserCircle2,
      title: t("commands.website.steps.login.title"),
      description: t("commands.website.steps.login.description"),
    },
    {
      icon: BookOpen,
      title: t("commands.website.steps.completeProfile.title"),
      description: t("commands.website.steps.completeProfile.description"),
    },
    {
      icon: Send,
      title: t("commands.website.steps.reportOnWeb.title"),
      description: t("commands.website.steps.reportOnWeb.description"),
    },
    {
      icon: Target,
      title: t("commands.website.steps.weeklyGoal.title"),
      description: t("commands.website.steps.weeklyGoal.description"),
    },
    {
      icon: Link2,
      title: t("commands.website.steps.connectStrava.title"),
      description: t("commands.website.steps.connectStrava.description"),
    },
  ];
}

const WEBSITE_URL = "https://lapor-bot.web.id/";

/* -------------------------------------------------------------------------- */
/* Small building blocks                                                       */
/* -------------------------------------------------------------------------- */

/** kbd-style command chip that copies itself on click (shadcn pattern). */
function SyntaxChip({ text }: { text: string }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard API blocked (non-secure context / permission) - fall back
      // to the legacy selection path so the feature still works everywhere.
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
      } catch {
        // Give up silently - the chip is still readable text.
      }
      document.body.removeChild(ta);
    }
    setCopied(true);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <button
      type="button"
      onClick={copy}
      title={copied ? t("commands.chip.copied") : t("commands.chip.copy", { text })}
      aria-label={t("commands.chip.copyCommand", { text })}
      className="group/chip inline-flex max-w-full items-center gap-1.5 min-h-[44px] rounded-none border border-border bg-panel-raised px-2.5 font-mono text-xs font-bold text-ink shadow-sm brutal-press hover:bg-panel cursor-pointer"
    >
      <span className="truncate">{text}</span>
      {copied ? (
        <Check
          size={12}
          className="shrink-0 text-positive"
          aria-hidden="true"
        />
      ) : (
        <Copy
          size={12}
          className="shrink-0 text-ink-muted opacity-40 group-hover/chip:opacity-100 group-focus-visible/chip:opacity-100 transition-opacity"
          aria-hidden="true"
        />
      )}
    </button>
  );
}

function CommandCard({ command }: { command: WhatsAppCommand }) {
  const { t } = useTranslation();
  return (
    <article className="rounded-lg border border-border bg-panel shadow-sm p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <SyntaxChip text={command.syntax} />
        {command.aliases?.map((alias) => (
          <SyntaxChip key={alias} text={alias} />
        ))}
      </div>
      <p className="mt-3 text-sm text-ink-soft leading-relaxed">
        {command.description}
      </p>
      {command.examples && command.examples.length > 0 && (
        <div className="mt-3 rounded-none border border-border bg-page-sunken px-3 py-2.5 shadow-sm">
          <p className="label-mono mb-1.5 text-ink-muted">
            {t("commands.card.examples")}
          </p>
          <ul className="space-y-1">
            {command.examples.map((example) => (
              <li
                key={example}
                className="flex items-center gap-2 font-mono text-xs text-ink-soft"
              >
                <span aria-hidden="true" className="select-none text-ink-muted">
                  ›
                </span>
                {example}
              </li>
            ))}
          </ul>
        </div>
      )}
      {command.note && (
        <p className="mt-3 border-l-2 border-border-strong pl-3 text-xs text-ink-muted leading-relaxed">
          {command.note}
        </p>
      )}
    </article>
  );
}

function CategorySection({
  category,
  index,
}: {
  category: CommandCategory;
  index: number;
}) {
  const Icon = category.icon;
  return (
    <section
      id={`command-${category.id}`}
      aria-labelledby={`command-${category.id}-heading`}
      className="scroll-mt-24"
    >
      <header>
        <h3
          id={`command-${category.id}-heading`}
          className="flex items-center gap-2.5 text-base sm:text-lg font-bold tracking-tight text-ink"
        >
          <span
            aria-hidden="true"
            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-none border border-border bg-cyan text-xs font-bold text-on-fill tabular-nums"
          >
            {index + 1}
          </span>
          <Icon
            size={18}
            className="shrink-0 text-ink-soft"
            aria-hidden="true"
          />
          {category.title}
        </h3>
        <p className="mt-1.5 text-sm text-ink-muted leading-relaxed max-w-2xl">
          {category.summary}
        </p>
      </header>
      <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
        {category.commands.map((command) => (
          <CommandCard key={command.syntax} command={command} />
        ))}
      </div>
    </section>
  );
}

function WhatsAppGuide() {
  const { t } = useTranslation();
  const categories = buildWhatsappCategories(t);
  return (
    <div className="space-y-10">
      <div className="rounded-lg border border-border bg-accent-soft p-4 shadow-sm sm:p-5">
        <p className="flex items-center gap-2 text-sm font-semibold text-ink">
          <Terminal
            size={14}
            className="shrink-0 text-positive"
            aria-hidden="true"
          />
          {t("commands.quickStart.title")}
        </p>
        <ol className="mt-3 grid gap-2 text-sm text-ink-soft sm:grid-cols-3">
          <li className="flex items-start gap-2">
            <span
              aria-hidden="true"
              className="shrink-0 font-semibold text-positive tabular-nums"
            >
              1.
            </span>
            {t("commands.quickStart.send")} <SyntaxChip text="/lapor" />{" "}
            {t("commands.quickStart.inGroup")}
          </li>
          <li className="flex items-start gap-2">
            <span
              aria-hidden="true"
              className="shrink-0 font-semibold text-positive tabular-nums"
            >
              2.
            </span>
            {t("commands.quickStart.step2")}
          </li>
          <li className="flex items-start gap-2">
            <span
              aria-hidden="true"
              className="shrink-0 font-semibold text-positive tabular-nums"
            >
              3.
            </span>
            {t("commands.quickStart.step3")}
          </li>
        </ol>
        <p className="mt-3 text-xs text-ink-muted leading-relaxed">
          {t("commands.quickStart.prefixA")}{" "}
          <span className="font-medium text-ink">/</span>{" "}
          {t("commands.quickStart.or")}{" "}
          <span className="font-medium text-ink">#</span>{" "}
          {t("commands.quickStart.prefixB")}
        </p>
        <div className="mt-4">
          <JoinGroupCta variant="primary" />
        </div>
      </div>

      {categories.map((category, i) => (
        <CategorySection key={category.id} category={category} index={i} />
      ))}
    </div>
  );
}

function WebsiteGuide() {
  const { t } = useTranslation();
  const steps = buildWebsiteSteps(t);
  return (
    <div className="space-y-10">
      <section aria-labelledby="website-steps-heading">
        <header>
          <h3
            id="website-steps-heading"
            className="flex items-center gap-2 text-base sm:text-lg font-bold tracking-tight text-ink"
          >
            <Globe
              size={18}
              className="shrink-0 text-ink-soft"
              aria-hidden="true"
            />
            {t("commands.website.fromViewer")}
          </h3>
          <p className="mt-1.5 text-sm text-ink-muted leading-relaxed max-w-2xl">
            {t("commands.website.intro", { url: WEBSITE_URL })}
          </p>
        </header>
        <ol className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {steps.map((step, i) => {
            const Icon = step.icon;
            return (
              <li
                key={step.title}
                className="rounded-lg border border-border bg-panel shadow-sm p-4 sm:p-5"
              >
                <div className="flex items-center justify-between">
                  <span
                    aria-hidden="true"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-none border border-border bg-yellow text-on-fill shadow-sm"
                  >
                    <Icon size={20} aria-hidden="true" />
                  </span>
                  <span
                    aria-hidden="true"
                    className="label-mono text-ink-muted tabular-nums"
                  >
                    {i + 1}
                  </span>
                </div>
                <h4 className="mt-3 text-sm font-bold text-ink">
                  {step.title}
                </h4>
                <p className="mt-1.5 text-sm text-ink-soft leading-relaxed">
                  {step.description}
                </p>
              </li>
            );
          })}
        </ol>
      </section>

      <section aria-labelledby="website-note-heading">
        <div className="flex items-start gap-3 rounded-lg border border-border bg-info-soft p-4 shadow-sm sm:p-5">
          <CalendarClock
            size={18}
            className="mt-0.5 shrink-0 text-info"
            aria-hidden="true"
          />
          <div>
            <h4
              id="website-note-heading"
              className="text-sm font-bold text-ink"
            >
              {t("commands.website.oneAccountTitle")}
            </h4>
            <p className="mt-1 text-sm text-ink-soft leading-relaxed">
              {t("commands.website.oneAccountBody")}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Page                                                                        */
/* -------------------------------------------------------------------------- */

type Platform = "whatsapp" | "website";

const PLATFORMS: {
  id: Platform;
  icon: LucideIcon;
  labelKey: "commands.platform.whatsapp" | "commands.platform.website";
}[] = [
  { id: "whatsapp", icon: MessageCircle, labelKey: "commands.platform.whatsapp" },
  { id: "website", icon: Globe, labelKey: "commands.platform.website" },
];

interface CommandsPageProps {
  onNavigateHome: () => void;
}

/**
 * Public "Guide" page - everyone who has never used the bot can learn every
 * WhatsApp command and website feature before joining.
 */
export function CommandsPage({ onNavigateHome }: CommandsPageProps) {
  const { t } = useTranslation();
  const [platform, setPlatform] = useState<Platform>("whatsapp");

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8 flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-none border border-border bg-accent-soft shadow-sm">
          <Terminal size={20} className="text-accent" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-ink sm:text-2xl">
            {t("commands.page.title")}
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-ink-muted">
            {t("commands.page.subtitle")}
          </p>
        </div>
      </div>

      <div
        role="tablist"
        aria-label={t("commands.page.pickPlatform")}
        className="mb-8 flex w-full flex-nowrap overflow-x-auto scrollbar-none rounded-none border border-border bg-page-sunken p-1 sm:w-auto sm:max-w-fit"
      >
        {PLATFORMS.map((p) => {
          const Icon = p.icon;
          const active = platform === p.id;
          return (
            <button
              key={p.id}
              role="tab"
              id={`commands-tab-${p.id}`}
              aria-selected={active}
              aria-controls={`commands-panel-${p.id}`}
              tabIndex={active ? 0 : -1}
              onClick={() => setPlatform(p.id)}
              onKeyDown={(e) => {
                if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
                e.preventDefault();
                const next = platform === "whatsapp" ? "website" : "whatsapp";
                setPlatform(next);
                document.getElementById(`commands-tab-${next}`)?.focus();
              }}
              className={`flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-none border px-4 py-2 text-sm font-bold transition-colors ${
                active
                  ? "border-border bg-panel text-ink shadow-sm"
                  : "border-transparent text-ink-muted hover:text-ink"
              }`}
            >
              <Icon size={14} aria-hidden="true" />
              {t(p.labelKey)}
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id="commands-panel-whatsapp"
        aria-labelledby="commands-tab-whatsapp"
        hidden={platform !== "whatsapp"}
      >
        <WhatsAppGuide />
      </div>

      <div
        role="tabpanel"
        id="commands-panel-website"
        aria-labelledby="commands-tab-website"
        hidden={platform !== "website"}
      >
        <WebsiteGuide />
      </div>

      <div className="mt-12 rounded-lg border border-border bg-panel p-5 text-center shadow-md sm:p-6">
        <h3 className="text-base font-bold tracking-tight text-ink">
          {t("commands.cta.title")}
        </h3>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-soft">
          {t("commands.cta.bodyA")}{" "}
          <span className="font-mono font-semibold text-ink">/lapor</span>{" "}
          {t("commands.cta.bodyB")}
        </p>
        <button
          type="button"
          onClick={onNavigateHome}
          className="brutal-press mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-none border border-border bg-panel px-4 py-2.5 text-sm font-bold text-ink shadow-sm hover:bg-panel-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <Trophy size={14} aria-hidden="true" />
          {t("commands.cta.viewLeaderboard")}
        </button>
      </div>
    </div>
  );
}
