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
		"`/lapor-kemarin` - laporan untuk kemarin",
		"`/lapor sidequest` - side quest hari ini",
		"",
		"*Lapor langkah*",
		"`/lapor jalan kaki 5000`",
		"`/lapor jalan kaki 8rb`",
		"`/lapor jalan kaki 2,5 km`",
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
		"`/lapor-kemarin` - laporan untuk kemarin",
		"`/strava` - hubungkan Strava",
		"",
		"*Lapor langkah*",
		"`/lapor jalan kaki 5000`",
		"`/lapor jalan kaki 8rb`",
		"`/lapor jalan kaki 2,5 km`",
		"Angka langkah atau jarak (km) wajib ada.",
		"1 km dihitung 1.300 langkah.",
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
