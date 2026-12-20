package usecase

import (
	"strings"
)

type GetHelpUsecase struct{}

func NewGetHelpUsecase() *GetHelpUsecase {
	return &GetHelpUsecase{}
}

func (uc *GetHelpUsecase) Execute() string {
	return strings.Join([]string{
		"🤖 *Lapor Bot*",
		"",
		"Awalan `/` atau `#` sama saja.",
		"Contoh: `/lapor` atau `#lapor`.",
		"",
		"*Lapor*",
		"`/lapor` - aktivitas hari ini (maks 3x)",
		"`/lapor-kemarin 20-12-2026 lari pagi` - laporan s.d. 7 hari lalu",
		"Tanpa tanggal: `/lapor-kemarin` = laporan kemarin.",
		"Maks 3 laporan per hari tujuan.",
		"`/lapor sidequest` - side quest hari ini",
		"",
		"*Lapor langkah*",
		"`/lapor jalan kaki 5000`",
		"`/lapor jalan kaki 8rb`",
		"`/lapor jalan kaki 2,5 km`",
		"`/lapor jalan kaki 8000 langkah 6,2 km`",
		"Angka langkah atau jarak (km) wajib diisi.",
		"",
		"*Batalkan*",
		"`/cancel` - batalkan laporan terakhir",
		"`/cancel-all` - batalkan semua hari ini",
		"`/cancel sidequest` - batalkan quest",
		"`/cancel-all sidequest` - semua quest",
		"",
		"*Lainnya*",
		"`/strava` - hubungkan Strava",
		"`/tutorial` - panduan lengkap",
		"`/help` - daftar perintah",
		"",
		"🌐 lapor-bot.web.id",
	}, "\n")
}

func (uc *GetHelpUsecase) ExecuteTutorial() string {
	return strings.Join([]string{
		"📚 *Panduan Lapor Bot*",
		"",
		"Awalan `/` atau `#` sama saja.",
		"Detail lengkap ada di lapor-bot.web.id",
		"",
		"*Lapor*",
		"`/lapor` - aktivitas hari ini, maks 3x",
		"`/lapor-kemarin 20-12-2026 lari pagi` - lupa lapor?",
		"Format: `/lapor-kemarin DD-MM-YYYY aktivitas`.",
		"Berlaku untuk 7 hari sebelumnya, maks 3 laporan per hari tujuan.",
		"Tanpa tanggal, laporan masuk untuk kemarin.",
		"Laporan ke-2/3 di hari yang sama: poin dibagi 2, tetap 1 hari aktif.",
		"`/strava` - hubungkan Strava",
		"",
		"*Lapor langkah*",
		"`/lapor jalan kaki 5000`",
		"`/lapor jalan kaki 8rb`",
		"`/lapor jalan kaki 2,5 km`",
		"`/lapor jalan kaki 8000 langkah 6,2 km`",
		"Angka langkah atau jarak (km) wajib ada.",
		"1 km dihitung 1.300 langkah.",
		"Pakai langkah + jarak sekaligus: langkah yang dihitung.",
		"",
		"*Side Quest*",
		"`/lapor sidequest` - lihat quest hari ini",
		"`/lapor sidequest jalan kaki 4000`",
		"Slot terpisah dari laporan utama.",
		"",
		"*Batal*",
		"`/cancel` - batalkan laporan terakhir",
		"`/cancel-all` - batalkan semua hari ini",
		"`/cancel sidequest` - batalkan quest",
		"`/cancel-all sidequest` - semua quest",
		"",
		"*Atribut*",
		"Tiap laporan valid menaikkan 1 atribut.",
		"Contoh: STR, STA, AGI, VIT, END, LUK.",
		"",
		"*Streak & Badge*",
		"Laporan valid menambah Streak mingguan.",
		"Badge baru tampil di balasan `/lapor`.",
		"",
		"*Lainnya*",
		"`/help` - daftar perintah",
		"`/tutorial` - panduan ini",
	}, "\n")
}
