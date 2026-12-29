import type { Translation, TranslationShape } from "../en";

export const dashboard: TranslationShape<Translation["dashboard"]> = {
  page: {
    seasonDay: "Season {{season}} - Hari {{day}}",
    loadingSeason: "Memuat season...",
    title: "Klasemen",
    subtitle:
      "Konsistensi jadi peringkat. Lapor aktivitasmu lewat WhatsApp, lalu lihat posisimu di sini.",
    reportNow: "Lapor sekarang",
    howToReport: "Cara lapor",
    loadError: "Gagal memuat klasemen",
    loading: "Memuat klasemen...",
    empty: {
      title: "Belum ada laporan",
      bodyBefore: "Kirim",
      bodyAfter: "di grup WhatsApp untuk masuk klasemen pertama.",
    },
  },
  stats: {
    sectionLabel: "Ringkasan season",
    activeChallengers: "Challenger aktif",
    activeStreaks: "Streak aktif",
    totalReports: "Total laporan",
    season: "Season {{season}}",
    day: "Hari {{day}}",
  },
  card: {
    ariaLabel:
      "{{name}}, peringkat {{rank}}, {{points}} poin, streak {{streak}} minggu",
    activeToday: "Aktif hari ini",
    streakWeeks: "minggu streak",
    activeDays: "hari aktif",
    seasonPoints: "poin season",
    maxRank: "Peringkat maksimal season ini",
    pointsToNext: "{{points}} poin ke {{next}}",
  },
  guildWar: {
    title: "Guild War",
    subtitle: "Rata-rata poin per challenger aktif bulan ini",
    monthLabel: "Pilih bulan Guild War",
    loading: "Memuat hasil Guild War...",
    loadError: "Gagal memuat Guild War: {{message}}",
    empty: "Belum ada kontribusi job tercatat untuk bulan ini.",
    winner: "Job unggulan:",
    tied: "Seri pada poin rata-rata tertinggi",
    averagePoints: "{{points}} poin rata-rata",
    totalLine_one: "{{total}} total · {{count}} challenger",
    totalLine_other: "{{total}} total · {{count}} challenger",
  },
  hallOfFame: {
    title: "Hall of Fame",
    subtitle: "Challenger yang menorehkan season terbaik",
    seasonLabel: "Pilih season Hall of Fame",
    seasonOption: "Season {{season}}",
    loading: "Memuat Hall of Fame...",
    loadError: "Gagal memuat Hall of Fame: {{message}}",
    empty:
      "Belum ada season yang diarsipkan. Hall of Fame terbuka setelah season lengkap pertama.",
    entryMeta: "{{job}} · {{days}} hari · streak {{streak}}",
    points: "{{points}} poin",
  },
  motivation: {
    label: "Penyemangat hari ini",
  },
};
