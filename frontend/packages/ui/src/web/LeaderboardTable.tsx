import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  Search,
  SlidersHorizontal,
  Flame,
  Trophy,
  CalendarDays,
  Swords,
  Footprints,
  ChevronLeft,
  ChevronRight,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  LayoutGrid,
  Table2,
  RefreshCw,
} from "lucide-react";
import type {
  EnrichedReport,
  LeaderboardTab,
  AttributeTab,
  StreakTab,
  WalkTab,
} from "@lapor-bot/shared";
import { ChallengerCard } from "./ChallengerCard";
import { SeasonalRow } from "./leaderboard/rows/SeasonalRow";
import { StreakRow } from "./leaderboard/rows/StreakRow";
import { WalkRow } from "./leaderboard/rows/WalkRow";
import { WeekRow } from "./leaderboard/rows/WeekRow";
import { AttributeRow } from "./leaderboard/rows/AttributeRow";
import { useLeaderboardData } from "./leaderboard/useLeaderboardData";

interface LeaderboardTableProps {
  challengers: EnrichedReport[];
  onSelectChallenger: (challenger: EnrichedReport) => void;
  refreshing: boolean;
  onRefresh: () => void;
  updatedAt: number;
}

const JOB_FILTER_OPTIONS = [
  { id: "all", name: "Semua job" },
  { id: "fighter", name: "Fighter" },
  { id: "tank", name: "Tanker" },
  { id: "assassin", name: "Assassin" },
  { id: "mage", name: "Mage" },
  { id: "ranger", name: "Ranger" },
  { id: "healer", name: "Healer" },
  { id: "necromancer", name: "Necromancer" },
] as const;

const LEADERBOARD_TABS: {
  id: LeaderboardTab;
  label: string;
  icon: typeof Trophy;
}[] = [
  { id: "seasonal", label: "Peringkat", icon: Trophy },
  { id: "streak", label: "Streak", icon: Flame },
  { id: "walk", label: "Langkah", icon: Footprints },
  { id: "week", label: "Minggu Ini", icon: CalendarDays },
  { id: "attributes", label: "Atribut", icon: Swords },
];

const ATTRIBUTE_SUB_TABS: { id: AttributeTab; label: string }[] = [
  { id: "overall", label: "Overall" },
  { id: "str", label: "STR" },
  { id: "sta", label: "STA" },
  { id: "agi", label: "AGI" },
  { id: "vit", label: "VIT" },
  { id: "end", label: "END" },
  { id: "luk", label: "LUK" },
];

const STREAK_SUB_TABS: { id: StreakTab; label: string }[] = [
  { id: "weekly", label: "Mingguan" },
  { id: "daily", label: "Harian" },
];

const WALK_SUB_TABS: { id: WalkTab; label: string }[] = [
  { id: "steps", label: "Langkah" },
  { id: "distance", label: "Jarak" },
];

const WALK_DISTANCE_HEADERS = [
  "Rank",
  "Challenger",
  "Job",
  "Jarak Minggu Ini",
  "Jarak Season",
  "Jarak Total",
];

const TABLE_HEADERS: Record<LeaderboardTab, string[]> = {
  walk: [
    "Rank",
    "Challenger",
    "Job",
    "Langkah Minggu Ini",
    "Langkah Season",
    "Langkah Total",
  ],
  seasonal: [
    "Rank",
    "Challenger",
    "Job",
    "Rank Season",
    "Streak",
    "Hari Aktif",
    "Streak Terbaik",
    "Freeze",
    "Poin Season",
  ],
  streak: [
    "Rank",
    "Challenger",
    "Job",
    "Streak Saat Ini",
    "Streak Terbaik",
    "Total Hari",
    "Comeback",
    "Centurion",
    "Status",
  ],
  week: [
    "Rank",
    "Challenger",
    "Job",
    "Hari Minggu Ini",
    "Kehadiran 7 Hari",
    "Streak Minggu",
    "Estimasi Poin",
  ],
  attributes: [
    "Rank",
    "Challenger",
    "Job",
    "Nilai Atribut",
    "STR",
    "STA",
    "AGI",
    "VIT",
    "END",
    "LUK",
  ],
};

function TabStrip({
  items,
  active,
  onChange,
}: {
  items: { id: string; label: string; icon?: typeof Trophy }[];
  active: string;
  onChange: (id: string) => void;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [hasMore, setHasMore] = useState(false);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const update = () =>
      setHasMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
    update();
    el.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, []);

  return (
    <div className="relative w-full min-w-0 lg:w-auto">
      <div
        ref={scrollerRef}
        className="flex w-full flex-nowrap gap-1.5 overflow-x-auto rounded-none border border-border bg-page-sunken p-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:w-auto lg:max-w-fit"
        role="tablist"
      >
        {items.map((tab) => {
          const Icon = tab.icon;
          const isActive = active === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={(e) => {
                onChange(tab.id);
                e.currentTarget.scrollIntoView({
                  behavior: "smooth",
                  inline: "center",
                  block: "nearest",
                });
              }}
              className={`brutal-press flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-none border border-border px-3.5 py-2 text-sm font-bold shadow-sm ${
                isActive
                  ? "bg-accent text-accent-fg"
                  : "bg-panel text-ink hover:bg-panel-raised"
              }`}
            >
              {Icon && <Icon size={14} aria-hidden="true" />}
              {tab.label}
            </button>
          );
        })}
      </div>
      {hasMore && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-2 right-2 w-8 bg-linear-to-l from-page-sunken via-page-sunken/85 to-transparent"
        />
      )}
    </div>
  );
}

const renderSubStrip = (
  items: { id: string; label: string }[],
  active: string,
  onChange: (id: string) => void,
) => (
  <div
    className="flex max-w-fit flex-wrap gap-1.5 rounded-none border border-border bg-page-sunken p-1.5"
    role="group"
  >
    {items.map((sub) => {
      const isActive = active === sub.id;
      return (
        <button
          key={sub.id}
          type="button"
          aria-pressed={isActive}
          onClick={() => onChange(sub.id)}
          className={`brutal-press min-h-[36px] whitespace-nowrap rounded-none border border-border px-3 py-1.5 text-xs font-bold shadow-sm ${
            isActive
              ? "bg-accent text-accent-fg"
              : "bg-panel text-ink hover:bg-panel-raised"
          }`}
        >
          {sub.label}
        </button>
      );
    })}
  </div>
);

const rowClass = (rank: number) => {
  const podium =
    rank === 0
      ? "tr-podium-1"
      : rank === 1
        ? "tr-podium-2"
        : rank === 2
          ? "tr-podium-3"
          : "";
  return `group cursor-pointer border-b border-border-soft last:border-0 transition-colors hover:bg-accent-soft/60 ${podium}`;
};

function formatUpdatedAt(updatedAt: number) {
  if (!updatedAt) return null;
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(updatedAt));
}

export const LeaderboardTable: React.FC<LeaderboardTableProps> = ({
  challengers,
  onSelectChallenger,
  refreshing,
  onRefresh,
  updatedAt,
}) => {
  const {
    search,
    setSearch,
    selectedJob,
    setSelectedJob,
    activeTab,
    setActiveTab,
    attributeTab,
    setAttributeTab,
    streakTab,
    setStreakTab,
    walkTab,
    setWalkTab,
    sortColumn,
    sortDir,
    sortKeys,
    toggleSort,
    clearSort,
    safePage,
    totalPages,
    pageStartRank,
    totalCount,
    visibleChallengers,
    goToPage,
  } = useLeaderboardData(challengers);

  const [viewMode, setViewMode] = useState<"table" | "cards">("table");
  const updatedLabel = formatUpdatedAt(updatedAt);

  const handleTabChange = useCallback(
    (tab: LeaderboardTab) => {
      setActiveTab(tab);
      setSearch("");
      setSelectedJob("all");
      clearSort();
    },
    [setActiveTab, setSearch, setSelectedJob, clearSort],
  );

  const handleAttributeSubTabChange = useCallback(
    (sub: AttributeTab) => {
      setAttributeTab(sub);
      goToPage(1);
    },
    [setAttributeTab, goToPage],
  );

  const handleStreakSubTabChange = useCallback(
    (sub: StreakTab) => {
      setStreakTab(sub);
      goToPage(1);
    },
    [setStreakTab, goToPage],
  );

  const handleWalkSubTabChange = useCallback(
    (sub: WalkTab) => {
      setWalkTab(sub);
      goToPage(1);
    },
    [setWalkTab, goToPage],
  );

  const renderRows = () =>
    visibleChallengers.map((challenger, idx) => {
      const rank = pageStartRank + idx;
      const rc = rowClass(rank);
      switch (activeTab) {
        case "seasonal":
          return (
            <SeasonalRow
              key={challenger.user_id}
              challenger={challenger}
              rank={rank}
              rowClass={rc}
              onSelectChallenger={onSelectChallenger}
            />
          );
        case "streak":
          return (
            <StreakRow
              key={challenger.user_id}
              challenger={challenger}
              rank={rank}
              rowClass={rc}
              streakTab={streakTab}
              onSelectChallenger={onSelectChallenger}
            />
          );
        case "walk":
          return (
            <WalkRow
              key={challenger.user_id}
              challenger={challenger}
              rank={rank}
              rowClass={rc}
              walkTab={walkTab}
              onSelectChallenger={onSelectChallenger}
            />
          );
        case "week":
          return (
            <WeekRow
              key={challenger.user_id}
              challenger={challenger}
              rank={rank}
              rowClass={rc}
              onSelectChallenger={onSelectChallenger}
            />
          );
        case "attributes":
          return (
            <AttributeRow
              key={challenger.user_id}
              challenger={challenger}
              rank={rank}
              rowClass={rc}
              attributeTab={attributeTab}
              onSelectChallenger={onSelectChallenger}
            />
          );
        default:
          return null;
      }
    });

  const tableHeaders =
    activeTab === "walk" && walkTab === "distance"
      ? WALK_DISTANCE_HEADERS
      : TABLE_HEADERS[activeTab];

  const renderTabStrip = (
    items: { id: string; label: string; icon?: typeof Trophy }[],
    active: string,
    onChange: (id: string) => void,
  ) => <TabStrip items={items} active={active} onChange={onChange} />;

  const renderPagination = (label: string) => {
    if (totalPages <= 1) return null;
    return (
      <nav
        className="flex flex-col items-center justify-between gap-3 border-t border-border-soft p-4 sm:flex-row md:px-6"
        aria-label={`Navigasi halaman ${label}`}
      >
        <p className="text-xs text-ink-muted tabular-nums">
          Menampilkan {pageStartRank + 1}-
          {Math.min(pageStartRank + visibleChallengers.length, totalCount)} dari{" "}
          {totalCount} challenger
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => goToPage(safePage - 1)}
            disabled={safePage <= 1}
            className="brutal-press flex min-h-[44px] items-center gap-1 rounded-none border border-border bg-panel px-3 py-2 text-sm font-bold text-ink shadow-sm hover:bg-panel-raised disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ChevronLeft size={14} aria-hidden="true" />
            Sebelumnya
          </button>
          <span className="px-2 text-xs text-ink-muted tabular-nums">
            Halaman {safePage} / {totalPages}
          </span>
          <button
            type="button"
            onClick={() => goToPage(safePage + 1)}
            disabled={safePage >= totalPages}
            className="brutal-press flex min-h-[44px] items-center gap-1 rounded-none border border-border bg-panel px-3 py-2 text-sm font-bold text-ink shadow-sm hover:bg-panel-raised disabled:cursor-not-allowed disabled:opacity-50"
          >
            Selanjutnya
            <ChevronRight size={14} aria-hidden="true" />
          </button>
        </div>
      </nav>
    );
  };

  const renderCards = () => (
    <>
      <div className="stagger-children grid grid-cols-1 gap-3 p-3 sm:grid-cols-2 sm:p-4 lg:grid-cols-3 xl:grid-cols-4">
        {visibleChallengers.map((challenger, idx) => (
          <div
            key={challenger.user_id}
            style={{ "--stagger-i": idx } as CSSProperties}
            className="animate-fade-in-up"
          >
            <ChallengerCard
              challenger={challenger}
              rank={pageStartRank + idx}
              onClick={() => onSelectChallenger(challenger)}
            />
          </div>
        ))}
      </div>
      {renderPagination("kartu")}
    </>
  );

  return (
    <section
      aria-label="Klasemen"
      className="rounded-lg border border-border bg-panel shadow-md"
    >
      <div className="border-b border-border-soft p-3 sm:p-4 md:px-6 md:pt-5">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex min-w-0 items-center gap-2">
            {renderTabStrip(LEADERBOARD_TABS, activeTab, (id) =>
              handleTabChange(id as LeaderboardTab),
            )}

            <div
              className="hidden items-center gap-1.5 lg:flex"
              role="group"
              aria-label="Mode tampilan klasemen"
            >
              <button
                type="button"
                onClick={() => setViewMode("table")}
                aria-pressed={viewMode === "table"}
                aria-label="Tampilan tabel"
                title="Tampilan tabel"
                className={`brutal-press flex min-h-[44px] min-w-[44px] items-center justify-center rounded-none border border-border shadow-sm ${
                  viewMode === "table"
                    ? "bg-accent text-accent-fg"
                    : "bg-panel text-ink hover:bg-panel-raised"
                }`}
              >
                <Table2 size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                aria-pressed={viewMode === "cards"}
                aria-label="Tampilan kartu"
                title="Tampilan kartu"
                className={`brutal-press flex min-h-[44px] min-w-[44px] items-center justify-center rounded-none border border-border shadow-sm ${
                  viewMode === "cards"
                    ? "bg-accent text-accent-fg"
                    : "bg-panel text-ink hover:bg-panel-raised"
                }`}
              >
                <LayoutGrid size={16} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative min-w-0 flex-1 xl:flex-none">
              <Search
                size={14}
                aria-hidden="true"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint"
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari challenger..."
                aria-label="Cari challenger"
                className="min-h-[44px] w-full rounded-none border border-border bg-panel pl-9 pr-3 py-2 text-sm text-ink shadow-sm transition-colors placeholder:text-ink-faint focus:border-accent xl:w-48"
              />
            </div>
            <div className="relative shrink-0">
              <SlidersHorizontal
                size={14}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint"
              />
              <select
                value={selectedJob}
                onChange={(e) => setSelectedJob(e.target.value)}
                aria-label="Filter job"
                className="min-h-[44px] cursor-pointer appearance-none rounded-none border border-border bg-panel py-2 pl-9 pr-7 text-sm text-ink shadow-sm transition-colors focus:border-accent"
              >
                {JOB_FILTER_OPTIONS.map((opt) => (
                  <option
                    key={opt.id}
                    value={opt.id}
                    className="bg-panel text-ink"
                  >
                    {opt.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="mt-2 flex items-center justify-between gap-2">
          <span aria-live="polite" className="label-mono text-ink-muted">
            {updatedLabel ? (
              <>
                Diperbarui{" "}
                <time dateTime={new Date(updatedAt).toISOString()}>
                  {updatedLabel}
                </time>
              </>
            ) : (
              "Memuat data..."
            )}
          </span>
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            aria-label="Muat ulang klasemen"
            className="brutal-press inline-flex min-h-[44px] items-center gap-1.5 rounded-none border border-border bg-panel px-2.5 text-xs font-bold text-ink shadow-sm hover:bg-panel-raised disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw
              size={13}
              aria-hidden="true"
              className={refreshing ? "animate-spin" : ""}
            />
            Muat ulang
          </button>
        </div>
      </div>

      {(activeTab === "attributes" ||
        activeTab === "streak" ||
        activeTab === "walk") && (
        <div className="flex flex-wrap gap-1 px-3 pt-4 sm:px-4 md:px-6">
          {activeTab === "attributes" &&
            renderSubStrip(ATTRIBUTE_SUB_TABS, attributeTab, (id) =>
              handleAttributeSubTabChange(id as AttributeTab),
            )}
          {activeTab === "streak" &&
            renderSubStrip(STREAK_SUB_TABS, streakTab, (id) =>
              handleStreakSubTabChange(id as StreakTab),
            )}
          {activeTab === "walk" &&
            renderSubStrip(WALK_SUB_TABS, walkTab, (id) =>
              handleWalkSubTabChange(id as WalkTab),
            )}
        </div>
      )}

      <div className={viewMode === "table" ? "hidden lg:block" : "hidden"}>
        <div className="p-2 md:p-3">
          <div
            key={`${activeTab}-${walkTab}`}
            className="animate-fade-in overflow-x-auto"
          >
            <table
              className="w-full min-w-[900px] tabular-nums"
              aria-label="Tabel klasemen"
            >
              <thead>
                <tr className="border-b border-border bg-page-sunken">
                  {tableHeaders.map((header, i) => {
                    const sortable = i > 0 && sortKeys.includes(header);
                    const isSorted = sortColumn === header;
                    return (
                      <th
                        key={`${activeTab}-${i}`}
                        scope="col"
                        aria-sort={
                          sortable
                            ? isSorted
                              ? sortDir === "desc"
                                ? "descending"
                                : "ascending"
                              : "none"
                            : undefined
                        }
                        className={`label-mono whitespace-nowrap px-3 lg:px-2.5 py-3 text-[10px] tracking-[0.04em] ${
                          isSorted ? "text-accent" : "text-ink-muted"
                        } ${i === 0 ? "text-center" : i <= 2 ? "text-left" : "text-right"}`}
                      >
                        {sortable ? (
                          <button
                            type="button"
                            onClick={() => toggleSort(header)}
                            title={`Urutkan ${header} (klik lagi untuk berbalik arah)`}
                            className={`label-mono inline-flex min-h-[36px] items-center gap-1 text-[10px] tracking-[0.04em] transition-colors ${
                              isSorted
                                ? "text-accent hover:text-accent"
                                : "text-ink-muted hover:text-ink"
                            }`}
                          >
                            {header}
                            {isSorted ? (
                              sortDir === "desc" ? (
                                <ArrowDown size={12} aria-hidden="true" />
                              ) : (
                                <ArrowUp size={12} aria-hidden="true" />
                              )
                            ) : (
                              <ArrowUpDown
                                size={12}
                                className="opacity-40"
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        ) : (
                          header
                        )}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>{renderRows()}</tbody>
            </table>
          </div>
        </div>

        {totalCount === 0 && (
          <div className="px-6 py-16 text-center text-sm text-ink-muted">
            <p>
              {search || selectedJob !== "all"
                ? "Tidak ada challenger yang cocok dengan filter ini."
                : "Belum ada challenger aktif untuk kategori ini."}
            </p>
            {(search || selectedJob !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setSelectedJob("all");
                }}
                className="brutal-press mt-3 inline-flex min-h-[44px] items-center rounded-none border border-border bg-panel px-4 text-sm font-bold text-ink shadow-sm hover:bg-panel-raised"
              >
                Hapus filter
              </button>
            )}
          </div>
        )}

        {renderPagination("klasemen")}
      </div>

      <div className={viewMode === "cards" ? "block" : "lg:hidden"}>
        {visibleChallengers.length > 0 ? (
          renderCards()
        ) : (
          <div className="px-6 py-16 text-center text-sm text-ink-muted">
            <p>
              {search || selectedJob !== "all"
                ? "Tidak ada challenger yang cocok dengan filter ini."
                : "Belum ada challenger aktif untuk kategori ini."}
            </p>
            {(search || selectedJob !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setSelectedJob("all");
                }}
                className="brutal-press mt-3 inline-flex min-h-[44px] items-center rounded-none border border-border bg-panel px-4 text-sm font-bold text-ink shadow-sm hover:bg-panel-raised"
              >
                Hapus filter
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
