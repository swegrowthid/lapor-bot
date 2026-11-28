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
} from "@lapor-bot/shared";
import { HunterCard } from "./HunterCard";
import { SeasonalRow } from "./leaderboard/rows/SeasonalRow";
import { StreakRow } from "./leaderboard/rows/StreakRow";
import { WalkRow } from "./leaderboard/rows/WalkRow";
import { WeekRow } from "./leaderboard/rows/WeekRow";
import { AttributeRow } from "./leaderboard/rows/AttributeRow";
import { useLeaderboardData } from "./leaderboard/useLeaderboardData";

interface LeaderboardTableProps {
  hunters: EnrichedReport[];
  onSelectHunter: (hunter: EnrichedReport) => void;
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

const TABLE_HEADERS: Record<LeaderboardTab, string[]> = {
  walk: [
    "Rank",
    "Hunter",
    "Job",
    "Langkah Minggu Ini",
    "Langkah Season",
    "Langkah Total",
  ],
  seasonal: [
    "Rank",
    "Hunter",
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
    "Hunter",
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
    "Hunter",
    "Job",
    "Hari Minggu Ini",
    "Kehadiran 7 Hari",
    "Streak Minggu",
    "Estimasi Poin",
  ],
  attributes: [
    "Rank",
    "Hunter",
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
        className="flex w-full flex-nowrap gap-0.5 overflow-x-auto rounded-md bg-page-sunken p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:w-auto lg:max-w-fit"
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
              className={`flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-sm px-3.5 py-2 text-sm font-medium transition-colors ${
                isActive
                  ? "bg-panel text-ink shadow-xs"
                  : "text-ink-muted hover:text-ink"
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
          className="pointer-events-none absolute inset-y-1 right-1 w-8 rounded-r-md bg-linear-to-l from-page-sunken via-page-sunken/85 to-transparent"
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
    className="flex max-w-fit flex-wrap gap-0.5 rounded-md bg-page-sunken p-1"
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
          className={`min-h-[36px] whitespace-nowrap rounded-sm px-3 py-1.5 text-xs font-medium transition-colors ${
            isActive
              ? "bg-panel text-ink shadow-xs"
              : "text-ink-muted hover:text-ink"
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
  return `group cursor-pointer border-b border-border last:border-0 transition-colors hover:bg-panel-raised ${podium}`;
};

function formatUpdatedAt(updatedAt: number) {
  if (!updatedAt) return null;
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(updatedAt));
}

export const LeaderboardTable: React.FC<LeaderboardTableProps> = ({
  hunters,
  onSelectHunter,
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
    sortColumn,
    sortDir,
    sortKeys,
    toggleSort,
    clearSort,
    safePage,
    totalPages,
    pageStartRank,
    totalCount,
    visibleHunters,
    goToPage,
  } = useLeaderboardData(hunters);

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

  const renderRows = () =>
    visibleHunters.map((hunter, idx) => {
      const rank = pageStartRank + idx;
      const rc = rowClass(rank);
      switch (activeTab) {
        case "seasonal":
          return (
            <SeasonalRow
              key={hunter.user_id}
              hunter={hunter}
              rank={rank}
              rowClass={rc}
              onSelectHunter={onSelectHunter}
            />
          );
        case "streak":
          return (
            <StreakRow
              key={hunter.user_id}
              hunter={hunter}
              rank={rank}
              rowClass={rc}
              streakTab={streakTab}
              onSelectHunter={onSelectHunter}
            />
          );
        case "walk":
          return (
            <WalkRow
              key={hunter.user_id}
              hunter={hunter}
              rank={rank}
              rowClass={rc}
              onSelectHunter={onSelectHunter}
            />
          );
        case "week":
          return (
            <WeekRow
              key={hunter.user_id}
              hunter={hunter}
              rank={rank}
              rowClass={rc}
              onSelectHunter={onSelectHunter}
            />
          );
        case "attributes":
          return (
            <AttributeRow
              key={hunter.user_id}
              hunter={hunter}
              rank={rank}
              rowClass={rc}
              attributeTab={attributeTab}
              onSelectHunter={onSelectHunter}
            />
          );
        default:
          return null;
      }
    });

  const tableHeaders = TABLE_HEADERS[activeTab];

  const renderTabStrip = (
    items: { id: string; label: string; icon?: typeof Trophy }[],
    active: string,
    onChange: (id: string) => void,
  ) => <TabStrip items={items} active={active} onChange={onChange} />;

  const renderPagination = (label: string) => {
    if (totalPages <= 1) return null;
    return (
      <nav
        className="flex flex-col items-center justify-between gap-3 border-t border-border p-4 sm:flex-row md:px-6"
        aria-label={`Navigasi halaman ${label}`}
      >
        <p className="text-xs text-ink-muted tabular-nums">
          Menampilkan {pageStartRank + 1}-
          {Math.min(pageStartRank + visibleHunters.length, totalCount)} dari{" "}
          {totalCount} hunter
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => goToPage(safePage - 1)}
            disabled={safePage <= 1}
            className="flex min-h-[44px] items-center gap-1 rounded-md border border-border bg-panel px-3 py-2 text-sm text-ink-soft transition-colors hover:bg-panel-raised disabled:opacity-40 disabled:hover:bg-panel"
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
            className="flex min-h-[44px] items-center gap-1 rounded-md border border-border bg-panel px-3 py-2 text-sm text-ink-soft transition-colors hover:bg-panel-raised disabled:opacity-40 disabled:hover:bg-panel"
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
        {visibleHunters.map((hunter, idx) => (
          <div
            key={hunter.user_id}
            style={{ "--stagger-i": idx } as CSSProperties}
            className="animate-fade-in-up"
          >
            <HunterCard
              hunter={hunter}
              rank={pageStartRank + idx}
              onClick={() => onSelectHunter(hunter)}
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
      className="rounded-lg border border-border bg-panel shadow-xs"
    >
      <div className="border-b border-border p-3 sm:p-4 md:px-6 md:pt-5">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex min-w-0 items-center gap-2">
            {renderTabStrip(
              LEADERBOARD_TABS,
              activeTab,
              (id) => handleTabChange(id as LeaderboardTab),
            )}

            <div
              className="hidden items-center gap-0.5 rounded-md bg-page-sunken p-1 lg:flex"
              role="group"
              aria-label="Mode tampilan klasemen"
            >
              <button
                type="button"
                onClick={() => setViewMode("table")}
                aria-pressed={viewMode === "table"}
                aria-label="Tampilan tabel"
                title="Tampilan tabel"
                className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-sm transition-colors ${
                  viewMode === "table"
                    ? "bg-panel text-ink shadow-xs"
                    : "text-ink-muted hover:text-ink"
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
                className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-sm transition-colors ${
                  viewMode === "cards"
                    ? "bg-panel text-ink shadow-xs"
                    : "text-ink-muted hover:text-ink"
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
                placeholder="Cari hunter..."
                aria-label="Cari hunter"
                className="min-h-[44px] w-full rounded-md border border-border bg-page-sunken pl-9 pr-3 py-2 text-sm text-ink transition-colors placeholder:text-ink-faint focus:border-border-strong focus:outline-none xl:w-48"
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
                className="min-h-[44px] cursor-pointer appearance-none rounded-md border border-border bg-page-sunken py-2 pl-9 pr-7 text-sm text-ink transition-colors focus:border-border-strong focus:outline-none"
              >
                {JOB_FILTER_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="mt-2 flex items-center justify-between gap-2 text-xs text-ink-muted">
          <span aria-live="polite">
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
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md px-2 text-xs font-medium text-ink-muted transition-colors hover:bg-panel-raised hover:text-ink disabled:opacity-50"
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

      {(activeTab === "attributes" || activeTab === "streak") && (
        <div className="flex flex-wrap gap-1 px-3 pt-4 sm:px-4 md:px-6">
          {activeTab === "attributes" &&
            renderSubStrip(ATTRIBUTE_SUB_TABS, attributeTab, (id) =>
              handleAttributeSubTabChange(id as AttributeTab),
            )}
          {activeTab === "streak" &&
            renderSubStrip(STREAK_SUB_TABS, streakTab, (id) =>
              handleStreakSubTabChange(id as StreakTab),
            )}
        </div>
      )}

      <div className={viewMode === "table" ? "hidden lg:block" : "hidden"}>
        <div className="p-2 md:p-4">
          <div key={activeTab} className="animate-fade-in overflow-x-auto">
            <table
              className="w-full min-w-[900px] tabular-nums [&_td]:pr-3"
              aria-label="Tabel klasemen"
            >
              <thead>
                <tr className="border-b border-border">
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
                        className={`whitespace-nowrap px-3 py-3 text-xs font-medium ${
                          isSorted ? "text-accent" : "text-ink-muted"
                        } ${i === 0 ? "text-center" : i <= 2 ? "text-left" : "text-right"}`}
                      >
                        {sortable ? (
                          <button
                            type="button"
                            onClick={() => toggleSort(header)}
                            title={`Urutkan ${header} (klik lagi untuk berbalik arah)`}
                            className={`inline-flex min-h-[36px] items-center gap-1 text-xs font-medium transition-colors ${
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
                ? "Tidak ada hunter yang cocok dengan filter ini."
                : "Belum ada hunter aktif untuk kategori ini."}
            </p>
            {(search || selectedJob !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setSelectedJob("all");
                }}
                className="mt-3 inline-flex min-h-[44px] items-center rounded-md border border-border bg-panel px-4 text-sm font-medium text-ink transition-colors hover:bg-panel-raised"
              >
                Hapus filter
              </button>
            )}
          </div>
        )}

        {renderPagination("klasemen")}
      </div>

      <div className={viewMode === "cards" ? "block" : "lg:hidden"}>
        {visibleHunters.length > 0 ? (
          renderCards()
        ) : (
          <div className="px-6 py-16 text-center text-sm text-ink-muted">
            <p>
              {search || selectedJob !== "all"
                ? "Tidak ada hunter yang cocok dengan filter ini."
                : "Belum ada hunter aktif untuk kategori ini."}
            </p>
            {(search || selectedJob !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setSelectedJob("all");
                }}
                className="mt-3 inline-flex min-h-[44px] items-center rounded-md border border-border bg-panel px-4 text-sm font-medium text-ink transition-colors hover:bg-panel-raised"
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
