import type { Translation, TranslationShape } from "../en";

export const common: TranslationShape<Translation["common"]> = {
  brand: "SWEG Healthy Club",
  tagline: "Lapor Bot - konsistensi jadi peringkat",
  skipToContent: "Lompat ke konten",
  mainNav: "Navigasi utama",
  bottomNav: "Navigasi bawah",
  nav: {
    leaderboard: "Klasemen",
    guide: "Panduan",
    profile: "Profil",
    login: "Masuk",
  },
  strip: {
    cta: "Lapor lewat WhatsApp - kirim /lapor di grup",
    guide: "Panduan",
  },
  theme: {
    toDark: "Aktifkan tema gelap",
    toLight: "Aktifkan tema terang",
  },
  language: {
    label: "Ganti bahasa",
    switchTo: "Ganti bahasa ke {{language}}",
  },
  profile: {
    open: "Buka profil saya",
    openNamed: "Buka profil {{name}}",
    fallbackName: "Profil",
  },
  brandLink: "SWEG Healthy Club - ke klasemen",
  footer: {
    rights: "SWEG Healthy Club",
    tagline: "Lapor Bot - konsistensi jadi peringkat",
  },
  pageTitle: {
    leaderboard: "Klasemen",
    guide: "Panduan",
    profile: "Profil",
    login: "Masuk",
    profileSetup: "Lengkapi Profil",
  },
  toast: {
    close: "Tutup notifikasi",
  },
  actions: {
    save: "Simpan",
    cancel: "Batal",
    close: "Tutup",
    back: "Kembali",
    retry: "Coba lagi",
    loading: "Memuat...",
  },
};
