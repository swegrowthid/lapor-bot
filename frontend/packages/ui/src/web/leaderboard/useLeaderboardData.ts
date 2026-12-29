import { useMemo, useState } from "react";
import type {
  EnrichedReport,
  LeaderboardTab,
  AttributeTab,
  StreakTab,
  WalkTab,
  LeaderboardSortKey,
} from "@lapor-bot/shared";
import {
  sortLeaderboard,
  hasSeasonActivity,
  hasStreakActivity,
  hasAttributeActivity,
  hasWalkActivity,
  hasWalkDistanceActivity,
  currentDailyStreak,
  longestDailyStreak,
  getAttributeAverage,
  getAttributeValue,
  ATTRIBUTE_TAB_TO_SORT_KEY,
} from "@lapor-bot/shared";

const PAGE_SIZE = 15;

const TAB_SORT_KEY: Record<LeaderboardTab, LeaderboardSortKey> = {
  seasonal: "season_rank",
  streak: "weekly_streak",
  week: "weekly_activity",
  walk: "walk_steps",
  attributes: "attribute_overall",
};

const TAB_FILTER: Record<LeaderboardTab, (r: EnrichedReport) => boolean> = {
  seasonal: hasSeasonActivity,
  streak: hasStreakActivity,
  week: (r) => r.week_active_days > 0,
  walk: hasWalkActivity,
  attributes: hasAttributeActivity,
};

export type SortDir = "desc" | "asc";

/**
 * Stable sort column ids. The header labels are translated, so the ids - not
 * the labels - are what the table and the sort getters agree on.
 */
export type LeaderboardSortColumn =
  | "streak"
  | "seasonDays"
  | "seasonBestStreak"
  | "freeze"
  | "seasonPoints"
  | "currentStreak"
  | "bestStreak"
  | "totalDays"
  | "comeback"
  | "centurion"
  | "weekDays"
  | "weekStreak"
  | "estimatedPoints"
  | "walkWeekSteps"
  | "walkSeasonSteps"
  | "walkTotalSteps"
  | "walkWeekDistance"
  | "walkSeasonDistance"
  | "walkTotalDistance"
  | "attributeValue"
  | "str"
  | "sta"
  | "agi"
  | "vit"
  | "end"
  | "luk";

/**
 * Sort getters keyed by the column id they sort (see LeaderboardTable
 * columnsFor). Getters that depend on a sub-tab are rebuilt reactively, so an
 * active sort survives weekly <-> daily and attribute sub-tab switches.
 */
function buildSortGetters(
  activeTab: LeaderboardTab,
  streakTab: StreakTab,
  attributeTab: AttributeTab,
  walkTab: WalkTab,
): Partial<Record<LeaderboardSortColumn, (r: EnrichedReport) => number>> {
  switch (activeTab) {
    case "seasonal":
      return {
        streak: (r) => r.streak,
        seasonDays: (r) => r.seasonal_activity_count,
        seasonBestStreak: (r) => r.seasonal_max_streak,
        freeze: (r) => r.streak_freezes,
        seasonPoints: (r) => r.seasonal_points,
      };
    case "streak":
      return {
        currentStreak: (r) =>
          streakTab === "daily" ? currentDailyStreak(r) : r.streak,
        bestStreak: (r) =>
          streakTab === "daily" ? longestDailyStreak(r) : r.max_streak,
        totalDays: (r) => r.total_active_days,
        comeback: (r) => r.comeback_streak,
        centurion: (r) => r.centurion_cycles,
      };
    case "week":
      return {
        weekDays: (r) => r.week_active_days,
        weekStreak: (r) => r.streak,
        estimatedPoints: (r) => r.estimated_weekly_points,
      };
    case "walk":
      if (walkTab === "distance") {
        return {
          walkWeekDistance: (r) => r.week_walk_distance_km ?? 0,
          walkSeasonDistance: (r) => r.seasonal_walk_distance_km ?? 0,
          walkTotalDistance: (r) => r.walk_distance_total_km ?? 0,
        };
      }
      return {
        walkWeekSteps: (r) => r.week_walk_steps ?? 0,
        walkSeasonSteps: (r) => r.seasonal_walk_steps ?? 0,
        walkTotalSteps: (r) => r.walk_steps_total ?? 0,
      };
    case "attributes":
      return {
        attributeValue: (r) =>
          attributeTab === "overall"
            ? getAttributeAverage(r)
            : getAttributeValue(r, attributeTab),
        str: (r) => r.str,
        sta: (r) => r.sta,
        agi: (r) => r.agi,
        vit: (r) => r.vit,
        end: (r) => r.end,
        luk: (r) => r.luk,
      };
  }
}

export interface LeaderboardData {
  search: string;
  setSearch: (v: string) => void;
  selectedJob: string;
  setSelectedJob: (v: string) => void;
  activeTab: LeaderboardTab;
  setActiveTab: (tab: LeaderboardTab) => void;
  attributeTab: AttributeTab;
  setAttributeTab: (tab: AttributeTab) => void;
  streakTab: StreakTab;
  setStreakTab: (tab: StreakTab) => void;
  walkTab: WalkTab;
  setWalkTab: (tab: WalkTab) => void;
  sortColumn: LeaderboardSortColumn | null;
  sortDir: SortDir;
  sortKeys: LeaderboardSortColumn[];
  toggleSort: (key: LeaderboardSortColumn) => void;
  clearSort: () => void;
  safePage: number;
  totalPages: number;
  pageStartRank: number;
  totalCount: number;
  visibleChallengers: EnrichedReport[];
  goToPage: (page: number) => void;
}

export function useLeaderboardData(
  challengers: EnrichedReport[],
): LeaderboardData {
  const [search, setSearch] = useState("");
  const [selectedJob, setSelectedJob] = useState("all");
  const [activeTab, setActiveTab] = useState<LeaderboardTab>("seasonal");
  const [attributeTab, setAttributeTab] = useState<AttributeTab>("overall");
  const [streakTab, setStreakTab] = useState<StreakTab>("weekly");
  const [walkTab, setWalkTab] = useState<WalkTab>("steps");
  const [sortColumn, setSortColumn] = useState<LeaderboardSortColumn | null>(
    null,
  );
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [page, setPage] = useState(1);

  const sortGetters = useMemo(
    () => buildSortGetters(activeTab, streakTab, attributeTab, walkTab),
    [activeTab, streakTab, attributeTab, walkTab],
  );
  const sortKeys = useMemo(
    () => Object.keys(sortGetters) as LeaderboardSortColumn[],
    [sortGetters],
  );

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const jobFilter = selectedJob.toLowerCase();

    const matchesSearch = (h: EnrichedReport) =>
      !q || h.name.toLowerCase().includes(q);

    const matchesJob = (h: EnrichedReport) =>
      jobFilter === "all" || h.job_class?.toLowerCase() === jobFilter;

    const sortKey =
      activeTab === "attributes"
        ? ATTRIBUTE_TAB_TO_SORT_KEY[attributeTab]
        : activeTab === "streak" && streakTab === "daily"
          ? "daily_streak"
          : activeTab === "walk" && walkTab === "distance"
            ? "walk_distance"
            : TAB_SORT_KEY[activeTab];

    const passesTabFilter =
      activeTab === "streak" && streakTab === "daily"
        ? (h: EnrichedReport) => currentDailyStreak(h) > 0
        : activeTab === "walk" && walkTab === "distance"
          ? hasWalkDistanceActivity
          : TAB_FILTER[activeTab];
    const filtered = challengers.filter(
      (h) => passesTabFilter(h) && matchesSearch(h) && matchesJob(h),
    );

    // Canonical tab ranking first; column sorting then stably reorders on
    // top of it, keeping the canonical order for ties.
    const canonical = sortLeaderboard(filtered, sortKey);
    if (!sortColumn) return canonical;
    const getter = sortGetters[sortColumn];
    if (!getter) return canonical;
    const dir = sortDir === "asc" ? 1 : -1;
    return [...canonical].sort((a, b) => dir * (getter(a) - getter(b)));
  }, [
    challengers,
    activeTab,
    attributeTab,
    streakTab,
    walkTab,
    search,
    selectedJob,
    sortColumn,
    sortDir,
    sortGetters,
  ]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredAndSorted.length / PAGE_SIZE),
  );
  const safePage = Math.min(page, totalPages);

  const visibleChallengers = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredAndSorted.slice(start, start + PAGE_SIZE);
  }, [filteredAndSorted, safePage]);

  const goToPage = (next: number) =>
    setPage(Math.min(Math.max(1, next), totalPages));

  // Cycle per column: desc -> asc -> back to the canonical tab ranking.
  const toggleSort = (key: LeaderboardSortColumn) => {
    if (sortColumn !== key) {
      setSortColumn(key);
      setSortDir("desc");
    } else if (sortDir === "desc") {
      setSortDir("asc");
    } else {
      setSortColumn(null);
    }
    setPage(1);
  };

  const clearSort = () => {
    setSortColumn(null);
    setPage(1);
  };

  return {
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
    totalCount: filteredAndSorted.length,
    pageStartRank: (safePage - 1) * PAGE_SIZE,
    visibleChallengers,
    goToPage,
  };
}
