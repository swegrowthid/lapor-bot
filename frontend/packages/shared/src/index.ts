export * from "./types";
export * from "./domain/repositories";
export * from "./providers/RepositoryProvider";
export * from "./providers/AuthProvider";
export * from "./hooks/useReports";
export * from "./hooks/useGamification";
export * from "./hooks/useAuth";

export { ATTRIBUTE_MIN, clampAttribute, attributeBarWidth } from "./attributes";
export type { StreakStatus } from "./leaderboard-sort";
export {
  LEADERBOARD_SORT_KEYS,
  ATTRIBUTE_SORT_KEYS,
  ATTRIBUTE_TAB_TO_SORT_KEY,
  sortLeaderboard,
  filterLeaderboard,
  compareReports,
  getStreakStatus,
  getActiveAttributeTab,
  hasSeasonActivity,
  hasStreakActivity,
  hasAttributeActivity,
  hasWalkActivity,
  hasWalkDistanceActivity,
  walkStepsTotal,
  walkDistanceTotal,
  walkDistanceSeason,
  walkDistanceWeek,
  formatSteps,
  formatDistance,
  totalActiveDays,
  currentDailyStreak,
  longestDailyStreak,
  attributeAverage,
  attributeValueByKey,
} from "./leaderboard-sort";
export {
  ATTRIBUTE_META,
  ATTRIBUTE_LIST,
  getAttributeAverage,
  getAttributeValue,
  formatAttributeValue,
  getAttributeBarPercent,
} from "./leaderboard-attributes";
