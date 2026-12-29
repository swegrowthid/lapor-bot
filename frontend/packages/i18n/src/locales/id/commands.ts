import type { Translation, TranslationShape } from "../en";

export const commands: TranslationShape<Translation["commands"]> = {
  page: {
    title: "Panduan",
    subtitle: "Cara pakai bot di WhatsApp dan fitur di website.",
    pickPlatform: "Pilih platform panduan",
  },
  platform: {
    whatsapp: "Bot WhatsApp",
    website: "Website",
  },
  chip: {
    copied: "Tersalin!",
    copy: "Salin {{text}}",
    copyCommand: "Salin perintah {{text}}",
  },
  card: {
    examples: "Contoh",
  },
  quickStart: {
    title: "Mulai cepat",
    send: "Kirim",
    inGroup: "di grup WhatsApp",
    step2: "Bot membalas dan progresmu tercatat",
    step3: "Cek peringkatmu di klasemen web",
    prefixA: "Semua perintah bisa pakai awalan",
    or: "atau",
    prefixB: "- fungsinya identik. Bot hanya merespons di grup yang sudah dikonfigurasi.",
  },
  category: {
    lapor: {
      title: "Melaporkan Aktivitas",
      summary:
        "Cara utama mencatat workout. Laporan valid menambah streak mingguan, poin season, dan total hari aktif.",
      report: {
        description:
          "Laporkan workout atau aktivitas harianmu. Posisi perintah fleksibel - bisa di awal, tengah, atau akhir kalimat.",
        note: "Maksimal 3 laporan per hari. Laporan ke-2 dan ke-3 tetap dihitung 1 hari, tapi poin dibagi 2. Kamu punya 1 Streak Freeze gratis per season, +1 lagi setiap mencapai 4 minggu streak.",
      },
      backReport: {
        description:
          "Laporan susulan kalau lupa lapor, untuk 7 hari sebelumnya. Tulis tanggalnya dulu: /lapor-kemarin 20-12-2026 lari pagi. Tanpa tanggal, laporan masuk untuk kemarin.",
        note: "Tanggal wajib format DD-MM-YYYY dan hanya bisa 7 hari ke belakang (hari ini pakai /lapor). Maksimal 3 laporan per hari tujuan - laporan ke-2/3 tetap 1 hari aktif dengan poin dibagi 2. Di web, pilih tanggalnya lewat pemilih tanggal di form Lapor. Laporan tanggal lalu tidak bisa dibatalkan dengan /cancel (khusus hari ini).",
      },
      walk: {
        description:
          "Catat langkah harian sebagai laporan utama - masuk streak, poin, dan klasemen langkah di web. Bisa langkah saja, jarak saja, atau keduanya sekaligus.",
        note: "Langkah atau jarak WAJIB (min 100 langkah, max 250.000) - tanpa angka valid laporan tidak tercatat. Format bebas: 12.500, 12,500, 8rb, 8k, atau nempel 12500langkah. Jarak saja dihitung 1 km = 1.300 langkah. Pakai keduanya: langkah yang dihitung, jarak ditampilkan di balasan. Durasi seperti `jalan 30 menit` dianggap laporan biasa.",
      },
    },
    sidequest: {
      title: "Side Quest Harian",
      summary:
        "Quest bonus harian untuk challenger yang sudah punya job - mudah, sedang, dan sulit dengan poin bonus per tingkat kesulitan.",
      view: {
        description:
          "Lihat daftar side quest easy, medium, dan hard hari ini untuk profilmu.",
        note: "Mudah: jalan kaki min 4.000 langkah atau sepeda 5 km. Sedang/sulit: latihan ringan yang naik sedikit sesuai rank job.",
      },
      complete: {
        description:
          "Lapor penyelesaian side quest. Nama kegiatan harus sama persis dengan yang tertera di daftar quest, dan target harus tercapai.",
        note: "Slot side quest terpisah (3x/hari) dari laporan utama. Langkah dari side quest easy ikut masuk akumulasi jalan kaki di web.",
      },
    },
    cancel: {
      title: "Membatalkan Laporan",
      summary:
        "Salah input? Batalkan laporanmu - hanya bisa pada hari yang sama dengan laporan.",
      latest: {
        description:
          "Batalkan laporan utama terakhir hari ini. Kalau ada 2-3 laporan, hanya yang paling akhir yang dihapus.",
      },
      all: {
        description:
          "Hapus semua laporan utama hari ini dan hitung ulang progresmu.",
      },
      latestSidequest: {
        description: "Batalkan side quest terakhir hari ini.",
      },
      allSidequest: {
        description: "Hapus semua side quest hari ini.",
      },
    },
    strava: {
      title: "Integrasi Strava",
      summary:
        "Hubungkan Strava sekali, aktivitas larimu otomatis terlapor tanpa perintah.",
      connect: {
        description:
          "Dapatkan link otorisasi Strava. Kalau dikirim di grup, bot akan mengarahkanmu ke chat pribadi demi keamanan.",
        note: "Setelah terhubung, aktivitas Strava otomatis dilaporkan bot.",
      },
      disconnect: {
        description: "Putuskan koneksi akun Strava dari profilmu.",
      },
    },
    help: {
      title: "Bantuan",
      summary: "Panduan langsung dari bot di dalam chat.",
      help: {
        description: "Tampilkan daftar perintah ringkas.",
      },
      tutorial: {
        description:
          "Tampilkan panduan lengkap penggunaan bot, termasuk atribut RPG dan alur side quest.",
      },
    },
  },
  website: {
    fromViewer: "Dari Penonton Jadi Challenger",
    intro: "{{url}} - semua fitur di bawah berbagi data yang sama dengan bot WhatsApp.",
    steps: {
      openLeaderboard: {
        title: "Buka Klasemen",
        description:
          "Peringkat season, streak, dan klasemen langkah bisa dilihat siapa saja - tanpa perlu masuk.",
      },
      login: {
        title: "Masuk dengan Nomor WhatsApp",
        description:
          "Klik tombol Masuk di kanan atas, lalu isi nomor WhatsApp yang kamu gunakan untuk lapor di grup.",
      },
      completeProfile: {
        title: "Lengkapi Profil dan Pilih Job",
        description:
          "Atur nama tampilan dan pilih job RPG-mu. Job menentukan atribut yang naik dan isi side quest harianmu.",
      },
      reportOnWeb: {
        title: "Lapor lewat Website",
        description:
          "Panel Lapor Hari Ini di halaman Profil bekerja persis seperti /lapor - termasuk lapor sidequest. Berbagi kuota 3 kali per hari dengan WhatsApp.",
      },
      weeklyGoal: {
        title: "Atur Target Mingguan",
        description:
          "Tentukan target aktivitas mingguanmu. Saat target tercapai, bot mengirim notifikasi selebrasi ke grup WhatsApp.",
      },
      connectStrava: {
        title: "Hubungkan Strava",
        description:
          "Dari halaman Profil, hubungkan Strava agar aktivitas lari/sepedamu terlapor otomatis tanpa perlu perintah.",
      },
    },
    oneAccountTitle: "Satu Akun, Dua Pintu",
    oneAccountBody:
      "Laporan dari web dan WhatsApp masuk ke streak, poin, dan klasemen yang sama. Kuota 3 kali per hari juga dibagi - lapor lewat mana pun, progresnya tetap satu.",
  },
  cta: {
    title: "Siap mulai?",
    bodyA: "Kirim",
    bodyB:
      "pertamamu di grup WhatsApp, lalu kembali ke sini untuk melihat namamu naik di klasemen.",
    viewLeaderboard: "Lihat Klasemen",
  },
};
