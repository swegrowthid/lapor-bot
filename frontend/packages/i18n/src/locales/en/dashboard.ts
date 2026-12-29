export const dashboard = {
  page: {
    seasonDay: "Season {{season}} - Day {{day}}",
    loadingSeason: "Loading season...",
    title: "Leaderboard",
    subtitle:
      "Consistency becomes ranking. Report your activity on WhatsApp, then check your position here.",
    reportNow: "Report now",
    howToReport: "How to report",
    loadError: "Could not load the leaderboard",
    loading: "Loading the leaderboard...",
    empty: {
      title: "No report yet",
      bodyBefore: "Send",
      bodyAfter: "in the WhatsApp group to enter the first leaderboard.",
    },
  },
  stats: {
    sectionLabel: "Season summary",
    activeChallengers: "Active challengers",
    activeStreaks: "Active streaks",
    totalReports: "Total reports",
    season: "Season {{season}}",
    day: "Day {{day}}",
  },
  card: {
    ariaLabel:
      "{{name}}, rank {{rank}}, {{points}} points, {{streak}} week streak",
    activeToday: "Active today",
    streakWeeks: "week streak",
    activeDays: "active days",
    seasonPoints: "season points",
    maxRank: "Top rank this season",
    pointsToNext: "{{points}} points to {{next}}",
  },
  guildWar: {
    title: "Guild War",
    subtitle: "Average points per active challenger this month",
    monthLabel: "Choose Guild War month",
    loading: "Loading Guild War results...",
    loadError: "Could not load Guild War: {{message}}",
    empty: "No job contribution is logged for this month yet.",
    winner: "Top job:",
    tied: "Tied on the highest average points",
    averagePoints: "{{points}} avg points",
    totalLine_one: "{{total}} total · {{count}} challenger",
    totalLine_other: "{{total}} total · {{count}} challengers",
  },
  hallOfFame: {
    title: "Hall of Fame",
    subtitle: "Challengers with the best season record",
    seasonLabel: "Choose Hall of Fame season",
    seasonOption: "Season {{season}}",
    loading: "Loading Hall of Fame...",
    loadError: "Could not load Hall of Fame: {{message}}",
    empty:
      "No season is archived yet. Hall of Fame opens after the first full season.",
    entryMeta: "{{job}} · {{days}} days · streak {{streak}}",
    points: "{{points}} pts",
  },
  motivation: {
    label: "Motivation for today",
  },
};
