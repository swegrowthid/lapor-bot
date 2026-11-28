package usecase

import (
	"fmt"
	"math/rand"
)

// wellnessTips holds one short, actionable health tip per entry. The group
// reminder appends one random tip, so the message stays short while the
// topics still rotate across sends.
type wellnessTip struct {
	icon  string
	topic string
	text  string
}

var wellnessTips = []wellnessTip{
	{"🏃", "Olahraga", "Gerak 30 menit: jalan, lari, atau workout."},
	{"🏋️", "Olahraga", "Push-up, squat, dan stretching di rumah juga hitung."},
	{"🚶", "Olahraga", "Tiap jam, berdiri dan jalan sebentar."},
	{"💪", "Olahraga", "Seminggu: kardio, strength, dan mobility."},
	{"🦵", "Olahraga", "Pemanasan 5 menit, cooldown setelah latihan."},

	{"🥗", "Makan", "Real food: sayur, buah, protein, karbo utuh."},
	{"🍱", "Makan", "Piring seimbang: 1/2 sayur, 1/4 protein, 1/4 karbo."},
	{"🥚", "Makan", "Protein tiap makan: telur, ikan, tempe, tahu."},
	{"🌾", "Makan", "Karbo utuh: nasi, kentang, oats, atau ubi."},
	{"🛒", "Makan", "Belanja bahan segar dulu, snack kemasan belakangan."},

	{"💧", "Minum", "Minum sebelum haus. Bawa botol ke mana-mana."},
	{"🚰", "Minum", "Cek warna urine: kuning muda berarti cukup."},
	{"🥤", "Minum", "Kurangi soda, boba, dan minuman manis harian."},

	{"😴", "Tidur", "Tidur 7-8 jam. Otot pulih saat kamu tidur."},
	{"🌙", "Tidur", "Jauhkan HP 30 menit sebelum tidur."},
	{"🕗", "Tidur", "Tidur dan bangun di jam yang sama tiap hari."},
	{"⏰", "Tidur", "Kurang tidur? Turunkan intensitas latihan besok."},

	{"🧘", "Stres", "Tarik napas dalam, hembuskan pelan. Ulang 3x."},
	{"🌳", "Stres", "Sisihkan 10 menit untuk hal yang kamu suka."},
	{"💬", "Stres", "Cerita ke teman kalau pikiran sedang penuh."},
	{"📵", "Stres", "Matikan notifikasi sebentar, beri ruang bernapas."},
	{"🚶", "Stres", "Jalan santai 10 menit tanpa scroll."},
}

// BuildWellnessReminder returns one random health tip as a short block. It is
// appended to scheduled notifications.
func BuildWellnessReminder() string {
	tip := wellnessTips[rand.Intn(len(wellnessTips))]
	return fmt.Sprintf("\n\n%s *%s*\n%s", tip.icon, tip.topic, tip.text)
}
