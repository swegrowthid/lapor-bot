import { ExternalLink, Users } from "lucide-react";
import { useTranslation } from "@lapor-bot/i18n";
import { WHATSAPP_GROUP_URL } from "./links";

export type JoinGroupVariant = "primary" | "outline" | "link";

const VARIANT_CLASS: Record<JoinGroupVariant, string> = {
  primary:
    "brutal-press inline-flex min-h-[44px] items-center justify-center gap-2 rounded-none border border-border bg-accent px-4 py-2.5 text-sm font-bold text-accent-fg shadow-sm hover:bg-accent/90",
  outline:
    "brutal-press inline-flex min-h-[44px] items-center justify-center gap-2 rounded-none border border-border bg-panel px-4 py-2.5 text-sm font-bold text-ink shadow-sm hover:bg-panel-raised",
  link: "inline-flex items-center gap-1 font-semibold text-positive underline underline-offset-2 hover:text-accent",
};

const FOCUS_CLASS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

interface JoinGroupCtaProps {
  variant?: JoinGroupVariant;
  className?: string;
}

/** Opens the WhatsApp group invite in a new tab; the site stays open. */
export function JoinGroupCta({
  variant = "primary",
  className,
}: JoinGroupCtaProps) {
  const { t } = useTranslation();
  const classes = [VARIANT_CLASS[variant], FOCUS_CLASS, className ?? ""]
    .filter(Boolean)
    .join(" ");

  return (
    <a
      href={WHATSAPP_GROUP_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={classes}
    >
      {variant !== "link" && (
        <Users size={16} aria-hidden="true" className="shrink-0" />
      )}
      <span>{t("common.group.join")}</span>
      {variant !== "link" && (
        <ExternalLink
          size={13}
          aria-hidden="true"
          className="shrink-0 opacity-70"
        />
      )}
      <span className="sr-only">({t("common.group.opensNewTab")})</span>
    </a>
  );
}
