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

const WHATSAPP_CATEGORIES: CommandCategory[] = [
  {
    id: "lapor",
    icon: Dumbbell,
    title: "Melaporkan Aktivitas",
    summary:
      "Cara utama mencatat workout. Laporan valid menambah streak mingguan, poin season, dan total hari aktif.",
    commands: [
      {
        syntax: "/lapor",
        aliases: ["#lapor"],
        description:
          "Laporkan workout atau aktivitas harianmu. Posisi perintah fleksibel - bisa di awal, tengah, atau akhir kalimat.",
        examples: ["/lapor", "/lapor Push Day", "gym pagi ini /lapor"],
        note: "Maksimal 3 laporan per hari. Laporan ke-2 dan ke-3 tetap dihitung 1 hari, tapi poin dibagi 2. Kamu punya 1 Streak Freeze gratis per season, +1 lagi setiap mencapai 4 minggu streak.",
      },
      {
        syntax: "/lapor-kemarin [DD-MM-YYYY] [aktivitas]",
        aliases: ["#lapor-kemarin [DD-MM-YYYY] [aktivitas]"],
        description:
          "Laporan susulan kalau lupa lapor, untuk 7 hari sebelumnya. Tulis tanggalnya dulu: /lapor-kemarin 20-12-2026 lari pagi. Tanpa tanggal, laporan masuk untuk kemarin.",
        examples: [
          "/lapor-kemarin 20-12-2026 lari 5K",
          "/lapor-kemarin 19-12-2026 gym",
          "/lapor-kemarin lari pagi",
        ],
        note: "Tanggal wajib format DD-MM-YYYY dan hanya bisa 7 hari ke belakang (hari ini pakai /lapor). Maksimal 3 laporan per hari tujuan - laporan ke-2/3 tetap 1 hari aktif dengan poin dibagi 2. Di web, pilih tanggalnya lewat pemilih tanggal di form Lapor. Laporan tanggal lalu tidak bisa dibatalkan dengan /cancel (khusus hari ini).",
      },
      {
        syntax: "/lapor jalan kaki [langkah] [jarak km]",
        aliases: ["#lapor jalan kaki [langkah] [jarak km]"],
        description:
          "Catat langkah harian sebagai laporan utama - masuk streak, poin, dan klasemen langkah di web. Bisa langkah saja, jarak saja, atau keduanya sekaligus.",
        examples: [
          "/lapor jalan kaki 5000",
          "/lapor jalan kaki 12.500",
          "/lapor jalan kaki 8rb",
          "/lapor jalan kaki 2,5 km",
          "/lapor jalan kaki 8000 langkah 6,2 km",
          "walking 6500 steps /lapor",
        ],
        note: "Langkah atau jarak WAJIB (min 100 langkah, max 250.000) - tanpa angka valid laporan tidak tercatat. Format bebas: 12.500, 12,500, 8rb, 8k, atau nempel 12500langkah. Jarak saja dihitung 1 km = 1.300 langkah. Pakai keduanya: langkah yang dihitung, jarak ditampilkan di balasan. Durasi seperti `jalan 30 menit` dianggap laporan biasa.",
      },
    ],
  },
  {
    id: "sidequest",
    icon: Sparkles,
    title: "Side Quest Harian",
    summary:
      "Quest bonus harian untuk challenger yang sudah punya job - mudah, sedang, dan sulit dengan poin bonus per tingkat kesulitan.",
    commands: [
      {
        syntax: "/lapor sidequest",
        aliases: ["#lapor sidequest"],
        description:
          "Lihat daftar side quest easy, medium, dan hard hari ini untuk profilmu.",
        note: "Mudah: jalan kaki min 4.000 langkah atau sepeda 5 km. Sedang/sulit: latihan ringan yang naik sedikit sesuai rank job.",
      },
      {
        syntax: "/lapor sidequest [kegiatan] [jumlah]",
        aliases: ["#lapor sidequest [kegiatan] [jumlah]"],
        description:
          "Lapor penyelesaian side quest. Nama kegiatan harus sama persis dengan yang tertera di daftar quest, dan target harus tercapai.",
        examples: [
          "/lapor sidequest jalan kaki 4000",
          "/lapor sidequest sepeda 5 km",
          "/lapor sidequest chair squat 18",
        ],
        note: "Slot side quest terpisah (3x/hari) dari laporan utama. Langkah dari side quest easy ikut masuk akumulasi jalan kaki di web.",
      },
    ],
  },
  {
    id: "cancel",
    icon: XCircle,
    title: "Membatalkan Laporan",
    summary:
      "Salah input? Batalkan laporanmu - hanya bisa pada hari yang sama dengan laporan.",
    commands: [
      {
        syntax: "/cancel",
        aliases: ["#cancel"],
        description:
          "Batalkan laporan utama terakhir hari ini. Kalau ada 2–3 laporan, hanya yang paling akhir yang dihapus.",
      },
      {
        syntax: "/cancel-all",
        aliases: ["#cancel-all"],
        description:
          "Hapus semua laporan utama hari ini dan hitung ulang progresmu.",
      },
      {
        syntax: "/cancel sidequest",
        aliases: ["#cancel sidequest"],
        description: "Batalkan side quest terakhir hari ini.",
      },
      {
        syntax: "/cancel-all sidequest",
        aliases: ["#cancel-all sidequest"],
        description: "Hapus semua side quest hari ini.",
      },
    ],
  },
  {
    id: "strava",
    icon: Link2,
    title: "Integrasi Strava",
    summary:
      "Hubungkan Strava sekali, aktivitas larimu otomatis terlapor tanpa perintah.",
    commands: [
      {
        syntax: "/strava",
        description:
          "Dapatkan link otorisasi Strava. Kalau dikirim di grup, bot akan mengarahkanmu ke chat pribadi demi keamanan.",
        note: "Setelah terhubung, aktivitas Strava otomatis dilaporkan bot.",
      },
      {
        syntax: "/disconnect-strava",
        aliases: ["/disconnectstrava"],
        description: "Putuskan koneksi akun Strava dari profilmu.",
      },
    ],
  },
  {
    id: "bantuan",
    icon: CircleHelp,
    title: "Bantuan",
    summary: "Panduan langsung dari bot di dalam chat.",
    commands: [
      {
        syntax: "/help",
        aliases: ["#help"],
        description: "Tampilkan daftar perintah ringkas.",
      },
      {
        syntax: "/tutorial",
        aliases: ["#tutorial"],
        description:
          "Tampilkan panduan lengkap penggunaan bot, termasuk atribut RPG dan alur side quest.",
      },
    ],
  },
];

interface WebsiteStep {
  icon: LucideIcon;
  title: string;
  description: string;
}

const WEBSITE_STEPS: WebsiteStep[] = [
  {
    icon: Trophy,
    title: "Buka Klasemen",
    description:
      "Peringkat season, streak, dan klasemen langkah bisa dilihat siapa saja - tanpa perlu masuk.",
  },
  {
    icon: UserCircle2,
    title: "Masuk dengan Nomor WhatsApp",
    description:
      "Klik tombol Masuk di kanan atas, lalu isi nomor WhatsApp yang kamu gunakan untuk lapor di grup.",
  },
  {
    icon: BookOpen,
    title: "Lengkapi Profil dan Pilih Job",
    description:
      "Atur nama tampilan dan pilih job RPG-mu. Job menentukan atribut yang naik dan isi side quest harianmu.",
  },
  {
    icon: Send,
    title: "Lapor lewat Website",
    description:
      "Panel Lapor Hari Ini di halaman Profil bekerja persis seperti /lapor - termasuk lapor sidequest. Berbagi kuota 3 kali per hari dengan WhatsApp.",
  },
  {
    icon: Target,
    title: "Atur Target Mingguan",
    description:
      "Tentukan target aktivitas mingguanmu. Saat target tercapai, bot mengirim notifikasi selebrasi ke grup WhatsApp.",
  },
  {
    icon: Link2,
    title: "Hubungkan Strava",
    description:
      "Dari halaman Profil, hubungkan Strava agar aktivitas lari/sepedamu terlapor otomatis tanpa perlu perintah.",
  },
];

const WEBSITE_URL = "https://lapor-bot.web.id/";

/* -------------------------------------------------------------------------- */
/* Small building blocks                                                       */
/* -------------------------------------------------------------------------- */

/** kbd-style command chip that copies itself on click (shadcn pattern). */
function SyntaxChip({ text }: { text: string }) {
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
      title={copied ? "Tersalin!" : `Salin ${text}`}
      aria-label={`Salin perintah ${text}`}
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
          <p className="label-mono mb-1.5 text-ink-muted">Contoh</p>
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
  return (
    <div className="space-y-10">
      <div className="rounded-lg border border-border bg-accent-soft p-4 shadow-sm sm:p-5">
        <p className="flex items-center gap-2 text-sm font-semibold text-ink">
          <Terminal
            size={14}
            className="shrink-0 text-positive"
            aria-hidden="true"
          />
          Mulai cepat
        </p>
        <ol className="mt-3 grid gap-2 text-sm text-ink-soft sm:grid-cols-3">
          <li className="flex items-start gap-2">
            <span
              aria-hidden="true"
              className="shrink-0 font-semibold text-positive tabular-nums"
            >
              1.
            </span>
            Kirim <SyntaxChip text="/lapor" /> di grup WhatsApp
          </li>
          <li className="flex items-start gap-2">
            <span
              aria-hidden="true"
              className="shrink-0 font-semibold text-positive tabular-nums"
            >
              2.
            </span>
            Bot membalas dan progresmu tercatat
          </li>
          <li className="flex items-start gap-2">
            <span
              aria-hidden="true"
              className="shrink-0 font-semibold text-positive tabular-nums"
            >
              3.
            </span>
            Cek peringkatmu di klasemen web
          </li>
        </ol>
        <p className="mt-3 text-xs text-ink-muted leading-relaxed">
          Semua perintah bisa pakai awalan{" "}
          <span className="font-medium text-ink">/</span> atau{" "}
          <span className="font-medium text-ink">#</span> - fungsinya identik.
          Bot hanya merespons di grup yang sudah dikonfigurasi.
        </p>
      </div>

      {WHATSAPP_CATEGORIES.map((category, i) => (
        <CategorySection key={category.id} category={category} index={i} />
      ))}
    </div>
  );
}

function WebsiteGuide() {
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
            Dari Penonton Jadi Challenger
          </h3>
          <p className="mt-1.5 text-sm text-ink-muted leading-relaxed max-w-2xl">
            {WEBSITE_URL} - semua fitur di bawah berbagi data yang sama dengan
            bot WhatsApp.
          </p>
        </header>
        <ol className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {WEBSITE_STEPS.map((step, i) => {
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
              Satu Akun, Dua Pintu
            </h4>
            <p className="mt-1 text-sm text-ink-soft leading-relaxed">
              Laporan dari web dan WhatsApp masuk ke streak, poin, dan klasemen
              yang sama. Kuota 3 kali per hari juga dibagi - lapor lewat mana
              pun, progresnya tetap satu.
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

const PLATFORMS: { id: Platform; label: string; icon: LucideIcon }[] = [
  { id: "whatsapp", label: "Bot WhatsApp", icon: MessageCircle },
  { id: "website", label: "Website", icon: Globe },
];

interface CommandsPageProps {
  onNavigateHome: () => void;
}

/**
 * Public "Panduan" page - everyone who has never used the bot can learn every
 * WhatsApp command and website feature before joining.
 */
export function CommandsPage({ onNavigateHome }: CommandsPageProps) {
  const [platform, setPlatform] = useState<Platform>("whatsapp");

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8 flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-none border border-border bg-accent-soft shadow-sm">
          <Terminal size={20} className="text-accent" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-ink sm:text-2xl">Panduan</h1>
          <p className="mt-1 text-sm leading-relaxed text-ink-muted">
            Cara pakai bot di WhatsApp dan fitur di website.
          </p>
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Pilih platform panduan"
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
              {p.label}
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
          Siap mulai?
        </h3>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-soft">
          Kirim <span className="font-mono font-semibold text-ink">/lapor</span>{" "}
          pertamamu di grup WhatsApp, lalu kembali ke sini untuk melihat namamu
          naik di klasemen.
        </p>
        <button
          type="button"
          onClick={onNavigateHome}
          className="brutal-press mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-none border border-border bg-accent px-4 py-2.5 text-sm font-bold text-accent-fg shadow-sm hover:bg-accent/90"
        >
          <Trophy size={14} aria-hidden="true" />
          Lihat Klasemen
        </button>
      </div>
    </div>
  );
}
