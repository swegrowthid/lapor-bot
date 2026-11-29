package usecase

import (
	"math/rand/v2"
	"strings"
	"sync"
)

// recentWindow controls how many recently-shown quotes are remembered so the
// random picker can avoid repeating the same quote within a short window.
// With 422 quotes and a window of 30, the chance of an immediate repeat drops
// from 1/422 to <10% even under heavy notification traffic.
const recentWindow = 30

var (
	motivationalQuotes = []string{
		// === Pembuka: motivasi singkat ===
		"💪 Tubuh yang kuat dimulai dari kebiasaan kecil. Ayo bergerak hari ini!",
		"🏃‍♂️ Satu langkah kecil hari ini adalah investasi besar untuk masa depanmu!",
		"🔥 Jangan menunggu semangat datang. Mulai bergerak, dan semangat akan mengikuti!",
		"🌟 Setiap keringat adalah bukti bahwa kamu sedang bertransformasi menjadi versi terbaikmu!",
		"⏰ Waktumu terbatas, jangan sia-siakan untuk menunda. Mulai sekarang!",
		"🦾 Tidak ada yang namanya latihan sia-sia. Setiap repetisi berarti!",
		"🎯 Fokus pada proses, hasil akan mengikuti. Konsistensi adalah kuncinya!",
		"🌈 Hari ini adalah kesempatanmu untuk jadi lebih baik dari kemarin!",
		"⚡ Tenagamu lebih besar dari alasanmu untuk berhenti. Buktikan!",
		"🚀 Jangan bandingkan dirimu dengan orang lain. Kalahkan versi dirimu kemarin!",
		"🌱 Perubahan tidak terjadi dalam semalam, tapi setiap hari kamu sedang tumbuh!",
		"💥 Zona nyaman adalah musuh terbesar. Keluarlah dan berkembang!",
		"🌞 Setiap pagi adalah kesempatan baru untuk membuat dirimu lebih kuat!",
		"🔥 Jangan cari motivasi. Jadilah motivasi untuk orang-orang di sekitarmu!",
		"🦵 Kaki yang lelah adalah tanda bahwa kamu telah berusaha keras. Bangga!",
		"🧠 Pikiranmu akan menyerah sebelum tubuhmu. Jangan biarkan pikiran menang!",
		"⚔️ Kamu lawan kamu. Itu satu-satunya pertarungan yang benar-benar penting!",
		"🎊 Selesaikan latihanmu hari ini, dan besok kamu akan berterima kasih pada dirimu sendiri!",
		"🏃‍♀️ Lari dari alasanmu, bukan dari latihanmu!",
		"🦾 Tubuhmu bisa melakukan hampir semuanya. Yang membatasimu hanya pikiranmu!",
		"🔥 Tidak ada kata terlambat untuk mulai olahraga. Mulailah sekarang!",
		"🌅 Bangun, bergerak, syukuri. Rutinitas kecil yang mengubah hidup.",
		"🏋️ Latihan bukan beban, tapi hadiah yang kamu berikan untuk tubuhmu sendiri.",
		"⚡ Energi tidak datang dari motivasi, tapi dari aksi. Bergeraklah dulu!",
		"🚶 10.000 langkah terasa jauh, tapi kamu hanya perlu memulainya dengan satu langkah.",
		"💦 Keringat adalah bukti kerja keras yang tidak bisa dipalsukan.",
		"🧠 Tubuh yang bugar menopang pikiran yang jernih dan hati yang gembira.",
		"🦋 Metamorfosis butuh waktu. Prosesnya tidak nyaman, tapi hasilnya menakjubkan.",
		"🏔️ Setiap kali kamu merasa ingin menyerah, ingatlah kenapa kamu memulai.",
		"⛰️ Puncak gunung tidak dicapai dengan cara pintas. Sama seperti tubuh idealmu.",
		"🔥 Rasa sakit hari ini adalah kekuatan yang akan kamu syukuri besok.",
		"🪴 Tanam investasi di tubuh sehat hari ini, panen vitalitas di masa tua nanti.",
		"🎯 Targetnya bukan tubuh sempurna. Targetnya tubuh yang kuat, sehat, dan bisa diandalkan.",
		"🌤️ Jangan tunggu hari Senin, bulan baru, atau tahun baru. Hari ini adalah hari terbaik untuk mulai.",
		"🏃‍♀️ Kamu tidak harus cepat. Kamu hanya harus tidak berhenti.",
		"💎 Disiplin di gym adalah cermin disiplin di kehidupan. Bentuk tubuhmu, bentuk karaktermu.",
		"🎵 Buat olahragamu jadi bagian dari ritme hidup. Bukan paksaan, tapi kebutuhan.",
		"📆 Latihan 1 jam itu cuma 4% dari harimu. Sisanya 96% untuk semua hal lain.",
		"🛠️ Tubuhmu adalah kendaraanmu. Servis dia secara rutin dengan olahraga dan nutrisi.",

		// === Atlet & pelatih dunia ===
		"🥊 \"Aku benci setiap menit latihan, tapi aku bilang: jangan berhenti. Menderitalah sekarang dan jalani sisa hidupmu sebagai juara.\" - Muhammad Ali",
		"🥊 \"Juara tidak dibentuk di gym. Juara dibentuk dari sesuatu di dalam diri: hasrat, mimpi, dan visi.\" - Muhammad Ali",
		"🥊 \"Aku tidak menghitung sit-up-ku. Aku baru mulai menghitung saat mulai terasa sakit, karena hanya repetisi itu yang benar-benar berarti.\" - Muhammad Ali",
		"🥊 \"Jangan hitung hari-harimu. Buat hari-harimu berarti.\" - Muhammad Ali",
		"🏀 \"Aku gagal berkali-kali dalam hidupku, dan itulah sebabnya aku berhasil.\" - Michael Jordan",
		"🏀 \"Aku bisa menerima kegagalan; semua orang pernah gagal dalam sesuatu. Tapi aku tidak bisa menerima untuk tidak mencoba.\" - Michael Jordan",
		"🏀 \"Istirahatlah di garis akhir, bukan di tengah perjalanan.\" - Kobe Bryant (wawancara)",
		"⚽ \"Bakat tanpa kerja keras itu bukan apa-apa.\" - Cristiano Ronaldo",
		"⚽ \"Kamu harus berjuang untuk meraih mimpimu. Berkorban dan bekerja keras untuk itu.\" - Lionel Messi",
		"🏋️ \"Kekuatan tidak datang dari menang. Justru perjuanganmu yang membentuk kekuatanmu.\" - Arnold Schwarzenegger",
		"🏋️ \"Pikiran adalah batasnya. Selama pikiran bisa membayangkan bahwa kamu mampu melakukannya, kamu bisa melakukannya.\" - Arnold Schwarzenegger",
		"🥋 \"Aku tidak takut pada orang yang berlatih 10.000 tendangan sekali, tapi aku takut pada yang berlatih satu tendangan 10.000 kali.\" - Bruce Lee",
		"🥋 \"Jadilah seperti air, kawan.\" - Bruce Lee (wawancara)",
		"🏒 \"Kamu kehilangan 100% tembakan yang tidak pernah kamu coba.\" - Wayne Gretzky",
		"🏃 \"Sukses bukan kebetulan. Itu kerja keras, ketekunan, belajar, pengorbanan, dan cinta pada apa yang kamu lakukan.\" - Pelé",
		"🏀 \"Kerja keras mengalahkan bakat ketika bakat tidak bekerja keras.\" - Tim Notke",
		"🎾 \"Juara tidak ditentukan oleh kemenangannya, tapi oleh caranya bangkit saat terjatuh.\" - Serena Williams",
		"⚡ \"Aku tidak memikirkan batas.\" - Usain Bolt",
		"⚡ \"Bermimpi itu gratis. Tujuan punya harga yang harus dibayar.\" - Usain Bolt, Faster than Lightning",
		"🏈 \"Satu-satunya tempat sukses datang sebelum kerja keras hanyalah di kamus.\" - Vince Lombardi",
		"🏈 \"Bukan soal apakah kamu terjatuh, tapi apakah kamu bangkit kembali.\" - Vince Lombardi",
		"⚾ \"Sulit mengalahkan orang yang tidak pernah menyerah.\" - Babe Ruth",
		"⚽ \"Visi seorang juara adalah tubuh yang membungkuk, basah oleh keringat, di titik kelelahan, saat tidak ada orang lain yang melihat.\" - Mia Hamm",
		"🏃 \"Tidak ada manusia yang terbatas.\" - Eliud Kipchoge",
		"🏃 \"Hanya orang yang disiplin yang benar-benar bebas. Kalau kamu tidak disiplin, kamu adalah budak dari suasana hati dan nafsumu.\" - Eliud Kipchoge (wawancara)",
		"🏊 \"Kamu tidak bisa membatasi apa pun. Semakin besar kamu bermimpi, semakin jauh kamu melaju.\" - Michael Phelps",
		"🏃 \"Memberi sesuatu yang kurang dari kemampuan terbaikmu berarti mengorbankan anugerah yang kamu miliki.\" - Steve Prefontaine",
		"🏃 \"Kalau kamu ingin menang, larilah 100 meter. Kalau kamu ingin pengalaman hidup, larilah maraton.\" - Emil Zátopek",
		"🏃 \"Larilah saat kamu bisa, berjalanlah kalau harus, merangkaklah kalau perlu. Yang penting jangan pernah menyerah.\" - Dean Karnazes",
		"🏃 \"Kalau kamu mulai kehilangan kepercayaan pada kemanusiaan, pergilah menonton maraton.\" - Kathrine Switzer",
		"🏀 \"Jangan biarkan apa yang tidak bisa kamu lakukan mengganggu apa yang bisa kamu lakukan.\" - John Wooden",
		"🏃 \"Kita semua punya mimpi. Tapi untuk mewujudkannya butuh tekad, dedikasi, disiplin diri, dan usaha yang luar biasa.\" - Jesse Owens",
		"🥊 \"Juara adalah orang yang bangkit bahkan saat dia merasa tidak bisa.\" - Jack Dempsey",
		"🏃 \"Orang yang bisa mendorong dirinya lebih jauh saat usaha mulai menyakitkan adalah orang yang akan menang.\" - Roger Bannister",
		"🏊 \"Kamu tidak pernah terlalu tua untuk mengejar mimpimu. Jangan pernah, sekali-kali, menyerah.\" - Diana Nyad (pidato TED)",
		"🤸 \"Kekuatan tidak datang dari apa yang bisa kamu lakukan. Kekuatan datang dari mengatasi hal yang dulu kamu kira tidak bisa kamu lakukan.\" - Rikki Rogers",
		"🌟 \"Kamu tidak harus hebat untuk memulai, tapi kamu harus memulai untuk menjadi hebat.\" - Zig Ziglar",
		"🎾 \"Juara adalah orang yang terus bermain sampai berhasil melakukannya dengan benar.\" - Billie Jean King",
		"🥊 \"Disiplin adalah melakukan hal yang kamu benci, tapi melakukannya seolah-olah kamu menyukainya.\" - Mike Tyson",
		"🏋️ \"Semua orang ingin jadi binaragawan, tapi tidak semua orang mau mengangkat beban yang berat.\" - Ronnie Coleman",
		"💪 \"Rendah hati, tetap lapar, dan selalu jadi pekerja paling keras di ruangan.\" - Dwayne Johnson",
		"🏋️ \"Saat latihan, dengarkan tubuhmu. Saat bertanding, suruh tubuhmu diam dan bekerja.\" - Rich Froning",
		"🎾 \"Kalah bukanlah musuhku. Takut kalah, itulah musuhku.\" - Rafael Nadal",
		"🎾 \"Aku memenangkan hampir 80% pertandinganku, tapi hanya 54% dari total poin. Bahkan yang terbaik pun sering kehilangan poin. Teruslah melaju.\" - Roger Federer (pidato)",
		"🏀 \"Ada orang yang ingin sesuatu terjadi, ada yang berharap terjadi, dan ada yang membuatnya terjadi.\" - Michael Jordan",
		"🥊 \"Pertarungan dimenangkan jauh dari penonton: di gym, di jalanan, jauh sebelum aku menari di bawah lampu.\" - Muhammad Ali",
		"🥊 \"Orang yang tidak cukup berani mengambil risiko tidak akan mencapai apa-apa dalam hidup.\" - Muhammad Ali",
		"🏀 \"Setiap hal negatif, tekanan, dan tantangan adalah kesempatanku untuk bangkit.\" - Kobe Bryant",
		"🏋️ \"Tiga atau empat repetisi terakhir itulah yang menumbuhkan otot. Area rasa sakit itulah yang membedakan juara dari bukan juara.\" - Arnold Schwarzenegger",
		"🏃 \"Motivasi yang membuatmu mulai. Kebiasaan yang membuatmu terus berjalan.\" - Jim Ryun",
		"🌟 \"Orang sering bilang motivasi tidak awet. Mandi juga tidak awet. Makanya keduanya perlu diulang setiap hari.\" - Zig Ziglar",
		"🏀 \"Detail-detail kecil itu vital. Hal-hal kecil menghasilkan hal-hal besar.\" - John Wooden",
		"🏀 \"Sukses adalah ketenangan batin karena tahu bahwa kamu sudah berusaha menjadi versi terbaik yang kamu mampu.\" - John Wooden",
		"🏈 \"Menang bukanlah segalanya, tapi kemauan untuk menang adalah segalanya.\" - Vince Lombardi",
		"🏃 \"Dokter bilang aku tidak akan bisa berjalan lagi. Ibuku bilang aku bisa. Aku percaya ibuku.\" - Wilma Rudolph",
		"🏀 \"Kamu tidak bisa menang kalau kamu tidak belajar cara menerima kalah.\" - Kareem Abdul-Jabbar",
		"🎾 \"Mulai dari tempatmu berada. Gunakan apa yang kamu punya. Lakukan apa yang kamu bisa.\" - Arthur Ashe",

		// === Filsuf, dokter kuno & pemikir besar ===
		"🚶 \"Berjalan kaki adalah obat terbaik bagi manusia.\" - Hippocrates",
		"🩺 \"Bila kita bisa memberi setiap orang takaran gizi dan olahraga yang tepat, tak kurang tak lebih, kita telah menemukan jalan teraman menuju sehat.\" - Hippocrates",
		"🍎 \"Biarkan makanan menjadi obatmu dan obat menjadi makananmu.\" - Hippocrates",
		"🏛️ \"Kurangnya aktivitas merusak kondisi baik setiap manusia, sedangkan gerakan dan olahraga teratur menjaga dan memeliharanya.\" - Plato",
		"📜 \"Hanya olahraga yang mampu menopang semangat dan menjaga pikiran tetap bugar.\" - Cicero",
		"🏺 \"Sungguh memalukan bila seseorang menjadi tua tanpa pernah melihat keindahan dan kekuatan yang mampu dicapai tubuhnya.\" - Socrates",
		"🏛️ \"Berdoalah untuk jiwa yang sehat di dalam tubuh yang sehat.\" - Juvenal, Satires",
		"🩺 \"Tanpa kesehatan, kebijaksanaan tidak bisa menampakkan diri, seni tidak bisa terwujud, kekuatan tidak bisa bertarung, dan kekayaan menjadi sia-sia.\" - Herophilus",
		"💎 \"Kesehatan adalah kekayaan pertama.\" - Ralph Waldo Emerson",
		"🏠 \"Tubuh yang sehat adalah kamar tamu bagi jiwa; tubuh yang sakit adalah penjaranya.\" - Francis Bacon",
		"🕊️ \"Kekuatan tidak datang dari kapasitas fisik. Ia datang dari kemauan yang tidak terkalahkan.\" - Mahatma Gandhi",
		"☸️ \"Menjaga tubuh tetap sehat adalah sebuah kewajiban. Tanpa itu, kita tidak akan mampu menjaga pikiran tetap kuat dan jernih.\" - Buddha",
		"🏛️ \"Saat kamu bangun di pagi hari, pikirkan betapa berharganya hak istimewa untuk hidup: bernapas, berpikir, menikmati, dan mencintai.\" - Marcus Aurelius, Meditations",
		"🏛️ \"Apa yang menghalangi aksi justru mendorong aksi. Apa yang menghadang jalan justru menjadi jalan.\" - Marcus Aurelius, Meditations",
		"🏛️ \"Kesulitan memperkuat pikiran, seperti halnya kerja keras memperkuat tubuh.\" - Seneca",
		"🏛️ \"Katakan dulu pada dirimu sendiri orang seperti apa yang kamu inginkan, lalu lakukan apa yang harus kamu lakukan.\" - Epictetus",
		"🏛️ \"Tidak ada hal besar yang tercipta secara tiba-tiba. Buah ara pun butuh waktu: berbunga dulu, lalu berbuah, lalu matang.\" - Epictetus",
		"🐢 \"Tidak masalah seberapa lambat kamu melangkah, asalkan kamu tidak berhenti.\" - Confucius",
		"🚲 \"Hidup ini seperti mengendarai sepeda. Untuk menjaga keseimbangan, kamu harus terus bergerak.\" - Albert Einstein",
		"🌠 \"Kamu tidak pernah terlalu tua untuk menetapkan tujuan baru atau memimpikan mimpi baru.\" - C.S. Lewis",
		"🧭 \"Kamu tidak harus melihat seluruh tangga. Cukup ambil satu langkah pertama.\" - Martin Luther King Jr.",
		"💪 \"Apa pun yang bisa dibayangkan dan diyakini oleh pikiran, bisa dicapai oleh pikiran.\" - Napoleon Hill",
		"🧬 \"Jagalah tubuhmu. Itu satu-satunya tempat yang kamu punya untuk hidup.\" - Jim Rohn",
		"👥 \"Kamu adalah rata-rata dari lima orang yang paling sering menghabiskan waktu denganmu. Pilih yang bergerak, bukan yang malas.\" - Jim Rohn",
		"🔑 \"Satu-satunya perjalanan yang mustahil adalah perjalanan yang tidak pernah kamu mulai.\" - Tony Robbins",
		"🌬️ \"Saat kamu ingin sukses sekuat kamu ingin bernapas, saat itulah kamu akan sukses.\" - Eric Thomas (pidato)",
		"🥇 \"Kita adalah apa yang kita lakukan berulang kali. Karena itu keunggulan bukanlah tindakan, melainkan kebiasaan.\" - Will Durant, meringkas Aristoteles",
		"🤸 \"Gerakan adalah obat untuk menciptakan perubahan pada kondisi fisik, emosi, dan mental seseorang.\" - Carol Welch",
		"🧘 \"Kebugaran fisik adalah syarat pertama dari kebahagiaan.\" - Joseph Pilates",
		"👑 \"Olahraga adalah raja. Nutrisi adalah ratu. Satukan keduanya, dan kamu punya kerajaan.\" - Jack LaLanne",
		"🌅 \"Kebugaran bukan soal membangun tubuh yang lebih baik, tapi membangun hidup yang lebih baik.\" - Jillian Michaels",
		"🫀 \"Mereka yang tidak menyediakan waktu untuk berolahraga pada akhirnya harus menyediakan waktu untuk sakit.\" - Edward Stanley",
		"💊 \"Jika olahraga bisa dikemas dalam pil, itu akan menjadi obat yang paling banyak diresepkan di dunia.\" - Robert Butler",
		"🥗 \"Kesehatan memang bukan segalanya, tapi tanpa kesehatan segalanya bukan apa-apa.\" - Pepatah Jerman",
		"🏃‍♀️ \"Kebugaran fisik adalah kunci tubuh yang sehat sekaligus dasar dari aktivitas intelektual yang dinamis dan kreatif.\" - John F. Kennedy",
		"🏔️ \"Bukan gunung yang kita taklukkan, melainkan diri kita sendiri.\" - Edmund Hillary",
		"🥇 \"Kemenangan terbesar dalam hidup bukanlah tidak pernah jatuh, melainkan bangkit setiap kali kita jatuh.\" - Nelson Mandela",
		"⛸️ \"Olahraga menguji kita dalam banyak hal: keterampilan, hati, dan kemampuan bangkit setelah jatuh.\" - Peggy Fleming",
		"🛏️ \"Tidur dan bangun lebih awal membuat manusia sehat, berkecukupan, dan bijaksana.\" - Benjamin Franklin",
		"🚶 \"Begitu kakiku mulai bergerak, pikiranku mulai mengalir.\" - Henry David Thoreau",
		"🧠 \"Hidup kita, sejauh ia punya bentuk, adalah kumpulan kebiasaan.\" - William James",
		"🏛️ \"Jalan menuju puncak kebesaran memang terjal dan berat.\" - Seneca",
		"🏛️ \"Jangan buang waktu berdebat tentang seperti apa orang baik itu. Jadilah orang baik itu.\" - Marcus Aurelius, Meditations",
		"⚡ \"Energi, bukan waktu, adalah mata uang utama dari performa tinggi.\" - Jim Loehr & Tony Schwartz, The Power of Full Engagement",
		"🎯 \"Perhatikan arah lintasanmu, bukan cuma posisimu hari ini.\" - James Clear, Atomic Habits",
		"🔁 \"Absen sekali itu kecelakaan. Jangan sampai absen dua kali berturut-turut.\" - James Clear, Atomic Habits",
		"🩺 \"Kekuatan alami di dalam diri kita adalah penyembuh penyakit yang sesungguhnya.\" - Hippocrates",
		"🏺 \"Tidak sepantasnya warga negara menjadi amatir dalam urusan latihan fisik.\" - Socrates",
		"🔥 \"Angin memadamkan lilin, tapi mengobarkan api.\" - Nassim Taleb, Antifragile",

		// === Dari buku-buku terkenal ===
		"📚 \"Setiap tindakan yang kamu ambil adalah suara untuk tipe orang yang kamu inginkan.\" - James Clear, Atomic Habits",
		"📚 \"Kamu tidak naik ke level tujuanmu. Kamu jatuh ke level sistemmu.\" - James Clear, Atomic Habits",
		"📚 \"Kebiasaan adalah bunga majemuk dari perbaikan diri.\" - James Clear, Atomic Habits",
		"📚 \"1% lebih baik setiap hari terdengar kecil. Tapi dalam setahun, kamu menjadi 37 kali lebih baik.\" - James Clear, Atomic Habits",
		"📚 \"Semakin pendek tidurmu, semakin pendek umurmu.\" - Matthew Walker, Why We Sleep",
		"📚 \"Tidur adalah obat peningkat performa yang legal dan paling ampuh, tapi sering diabaikan kebanyakan orang.\" - Matthew Walker, Why We Sleep",
		"📚 \"Manusia adalah satu-satunya spesies yang dengan sengaja mengurangi tidurnya tanpa keuntungan apa pun.\" - Matthew Walker, Why We Sleep",
		"📚 \"Terjaga 19 jam berturut-turut membuat otakmu bekerja seperti sedang mabuk.\" - Matthew Walker, Why We Sleep",
		"📚 \"Saat pikiranmu bilang sudah selesai, tubuhmu sebenarnya baru mencapai 40% dari kemampuannya.\" - David Goggins, Can't Hurt Me",
		"📚 \"Kamu berisiko menjalani hidup yang begitu nyaman dan empuk, sampai kamu mati tanpa pernah menyadari potensi sejatimu.\" - David Goggins, Can't Hurt Me",
		"📚 \"Percakapan terpenting yang pernah kamu lakukan adalah percakapan dengan dirimu sendiri.\" - David Goggins, Can't Hurt Me",
		"📚 \"Disiplin sama dengan kebebasan.\" - Jocko Willink, Discipline Equals Freedom",
		"📚 \"Motivasi itu tidak bisa diandalkan; ia datang dan pergi. Disiplinlah yang menyelesaikan pekerjaan.\" - Jocko Willink, Discipline Equals Freedom",
		"📚 \"Olahraga adalah hal terbaik yang bisa kamu lakukan untuk otakmu, demi mood, memori, dan kemampuan belajar.\" - John Ratey, Spark",
		"📚 \"Makanlah makanan sungguhan. Tidak terlalu banyak. Sebagian besar sayuran.\" - Michael Pollan, In Defense of Food",
		"📚 \"Rasa sakit itu tidak terhindarkan. Penderitaan itu pilihan.\" - Haruki Murakami, What I Talk About When I Talk About Running",
		"📚 \"Mengerahkan seluruh tenaga sampai batas kemampuanmu: itulah esensi berlari, sekaligus metafora kehidupan.\" - Haruki Murakami, What I Talk About When I Talk About Running",
		"📚 \"Olahraga adalah obat umur panjang paling ampuh yang kita miliki.\" - Peter Attia, Outlive",
		"📚 \"Orang-orang paling panjang umur di dunia tidak angkat besi atau lari maraton. Mereka hidup di lingkungan yang membuat mereka terus bergerak tanpa memikirkannya.\" - Dan Buettner, The Blue Zones",
		"📚 \"Segalanya bisa dirampas dari manusia kecuali satu hal: kebebasan untuk memilih sikapnya dalam keadaan apa pun.\" - Viktor Frankl, Man's Search for Meaning",
		"📚 \"Ketika kita tidak lagi mampu mengubah situasi, kita ditantang untuk mengubah diri kita sendiri.\" - Viktor Frankl, Man's Search for Meaning",
		"📚 \"Grit adalah hasrat dan ketekunan untuk tujuan jangka panjang.\" - Angela Duckworth, Grit",
		"📚 \"Antusiasme itu umum. Ketahanan itu langka.\" - Angela Duckworth, Grit",
		"📚 \"Buat apa membuang waktu membuktikan betapa hebatnya kamu, kalau waktu itu bisa dipakai untuk menjadi lebih baik?\" - Carol Dweck, Mindset",
		"📚 \"Tidak peduli apa yang kamu makan atau seberapa rajin berolahraga, semuanya berkurang artinya jika caramu bernapas salah.\" - James Nestor, Breath",
		"📚 \"Rintangan itu sendiri adalah jalannya.\" - Ryan Holiday, The Obstacle Is the Way",
		"🍵 \"Berjalanlah seolah-olah kamu sedang mencium bumi dengan kakimu.\" - Thich Nhat Hanh",

		// === Pepatah & peribahasa dunia ===
		"🌾 \"Berakit-rakit ke hulu, berenang-renang ke tepian. Bersakit-sakit dahulu, bersenang-senang kemudian.\" - Pepatah Melayu",
		"🌾 \"Sedikit demi sedikit, lama-lama menjadi bukit.\" - Pepatah Indonesia",
		"🌾 \"Di mana ada kemauan, di situ ada jalan.\" - Pepatah Indonesia",
		"🌾 \"Sedia payung sebelum hujan. Jaga kesehatan sebelum sakit datang.\" - Pepatah Indonesia",
		"🎋 \"Jatuh tujuh kali, bangkit delapan kali.\" - Pepatah Jepang",
		"🌳 \"Waktu terbaik menanam pohon adalah dua puluh tahun lalu. Waktu terbaik kedua adalah sekarang.\" - Pepatah Tiongkok",
		"👑 \"Kesehatan adalah mahkota di kepala orang sehat, yang hanya bisa dilihat oleh orang sakit.\" - Pepatah Arab",
		"🌟 \"Siapa yang punya kesehatan, dia punya harapan. Siapa yang punya harapan, dia punya segalanya.\" - Pepatah Arab",
		"🥘 \"Jika pola makanmu salah, obat tidak berguna. Jika pola makanmu benar, obat tidak diperlukan.\" - Pepatah Ayurveda",
		"💊 \"Orang yang minum obat tapi mengabaikan pola makan menyia-nyiakan keahlian dokternya.\" - Pepatah Tiongkok",
		"🐘 \"Kalau ingin cepat, pergilah sendiri. Kalau ingin jauh, pergilah bersama.\" - Pepatah Afrika",
		"🍃 \"Saat berjalan, berjalanlah. Saat makan, makanlah.\" - Pepatah Zen",
		"🍎 \"Sebuah apel sehari menjauhkanmu dari dokter.\" - Pepatah Inggris",
		"🛡️ \"Mencegah lebih baik daripada mengobati.\" - Pepatah Barat",
		"🍚 \"Hara hachi bu: makanlah hanya sampai perutmu 80% penuh.\" - Ajaran Okinawa",
		"🕌 \"Sesungguhnya tubuhmu punya hak yang harus kamu tunaikan.\" - Hadits riwayat Bukhari",
		"🏮 \"Perjalanan seribu mil dimulai dengan satu langkah.\" - Lao Tzu, Tao Te Ching",
		"🏮 \"Pohon sebesar pelukan orang dewasa tumbuh dari tunas yang mungil.\" - Lao Tzu, Tao Te Ching",
		"🏮 \"Orang yang menaklukkan orang lain itu kuat. Orang yang menaklukkan dirinya sendiri itu perkasa.\" - Lao Tzu, Tao Te Ching",
		"🏮 \"Kesehatan adalah harta terbesar. Kepuasan adalah kekayaan terbesar.\" - Lao Tzu",
		"🏮 \"Tubuh yang lembut dan lentur adalah sahabat kehidupan. Tubuh yang kaku adalah sahabat kematian.\" - Lao Tzu, Tao Te Ching",
		"🏮 \"Air yang mengalir tidak pernah membusuk, engsel pintu tidak pernah berkarat. Tubuh yang bergerak pun demikian.\" - Lüshi Chunqiu",
		"🏮 \"Tabib agung mengobati penyakit sebelum penyakit itu muncul.\" - Huangdi Neijing",
		"🏮 \"Gerak langit kuat tanpa henti. Demikianlah orang bijak memperkuat dirinya tanpa henti.\" - I Ching",
		"🏮 \"Tetesan air bisa melubangi batu, bukan karena kekuatannya, tapi karena ketekunannya.\" - Pepatah Tiongkok",
		"🏮 \"Makan jangan sampai terlalu kenyang, bergerak jangan sampai terlalu lelah. Keseimbangan adalah kunci panjang umur.\" - Pepatah Tiongkok",
		"🐒 \"Bahkan monyet pun kadang jatuh dari pohon. Ahli pun pernah gagal; yang penting naik lagi.\" - Pepatah Jepang",
		"⛰️ \"Orang yang memindahkan gunung memulai dengan memikul batu-batu kecil.\" - Pepatah Tiongkok",
		"📖 \"Pengulangan adalah ibu dari segala pelajaran.\" - Pepatah Latin",
		"🌾 \"Alah bisa karena biasa. Terampil karena terus berlatih.\" - Pepatah Indonesia",
		"🐢 \"Pelan-pelan asal selamat. Tidak apa-apa lambat, yang penting sampai.\" - Pepatah Indonesia",
		"🪨 \"Bahkan batu yang dingin akan hangat bila diduduki selama tiga tahun. Ketekunan mengalahkan keadaan.\" - Pepatah Jepang",

		// === Mindset & kebiasaan sehat ===
		"🌅 Mulai hari ini dengan satu keputusan sehat. Besok akan terasa lebih mudah dari yang kamu kira.",
		"🔁 Konsistensi mengalahkan intensitas. Lebih baik 10 menit setiap hari daripada 2 jam sekali seminggu.",
		"📈 Kamu tidak akan melihat hasil di minggu pertama. Tapi di tahun pertama, semua orang akan melihatnya.",
		"🌟 Kebiasaan menentukan karakter. Karakter menentukan nasib. Mulailah dari satu kebiasaan sehat.",
		"🛌 Tidur cukup, makan benar, bergerak cukup, kelola stres. Itu saja. Itu sudah cukup.",
		"💆 Kebugaran adalah investasi paling tenang dan paling menguntungkan yang pernah ada.",
		"🏅 Jangan biarkan tubuhmu menjadi hambatan di usia tua. Rawat dia mulai sekarang.",
		"🪑 Duduk terlalu lama itu seperti merokok pelan-pelan. Berdiri, regangkan badanmu.",
		"📵 Letakkan HP-mu, matikan layar, dan jalan kaki 30 menit. Itu sudah cukup mengubah harimu.",
		"🌡️ Tubuhmu bicara lewat sinyal. Jangan abaikan lelah, lapar, dan rasa sakitnya.",
		"🫀 Jantungmu berdetak lebih dari 100.000 kali sehari tanpa cuti. Apa yang kamu lakukan untuknya hari ini?",
		"🛡️ Sistem imun tidak dibangun dalam sehari. Ia dibangun dari tidur, makan, gerak, dan pikiran yang tenang.",
		"🌤️ Sinar matahari pagi selama 10 menit: gratis, menyehatkan, dan memperbaiki mood.",
		"🪞 Cermin tidak berbohong, tapi angka di timbangan juga tidak menceritakan seluruh cerita.",
		"👖 Celana yang dulu sempit bukan musuhmu. Ia pengingat betapa jauh kamu sudah berjalan.",
		"🧠 Pertumbuhan terjadi di luar zona nyaman. Kalau kamu terlalu betah, kamu tidak berkembang.",
		"🎯 Tujuan bukan hanya untuk dicapai. Tujuan adalah kompas yang mengarahkan setiap langkah.",
		"🔄 Versi terbaik dirimu bukan yang sempurna. Versi terbaikmu adalah yang terus mencoba.",
		"💎 Karakter dibangun pelan-pelan, di saat tidak ada yang melihat.",
		"🪴 Seperti pohon yang butuh waktu tumbuh, tubuhmu juga butuh waktu. Sabar, konsisten, ulangi.",
		"🔁 Motivasi datang dan pergi. Rutinitas tetap. Bangun rutinitas, bukan ketergantungan pada mood.",
		"🎢 Hidup ini maraton, bukan sprint. Atur ritmemu.",
		"🌿 Setiap hari adalah halaman kosong. Tulis cerita yang membuatmu bangga.",
		"🎯 Fokus pada langkah, bukan pada gunung. Gunung akan terurai dengan setiap langkah.",
		"🧵 Kebiasaan sehat adalah benang halus. Sendiri tampak kecil, bersama-sama menjadi kain hidup yang kuat.",
		"🪙 Kesehatan adalah tabungan yang bunganya dibayar di usia tua. Setor sedikit hari ini.",
		"🌻 Sinar matahari, air putih, napas panjang, dan jalan kaki: obat lama yang masih bekerja.",
		"🏡 Tubuhmu adalah rumah pertamamu. Sebelum mengejar dunia, rapikan rumahmu sendiri.",
		"🦉 Orang kuat tahu kapan berlatih. Orang bijak tahu kapan istirahat. Orang sehat belajar keduanya.",
		"🥣 Makanlah untuk merawat, bukan untuk melampiaskan. Bergeraklah untuk bersyukur, bukan untuk menghukum.",
		"🪨 Disiplin sehat bukan rantai. Ia adalah pagar yang menjaga hidupmu tetap bebas.",
		"🌱 Hari tanpa gerak bukan kegagalan, tapi sinyal lembut untuk kembali menyiram akar.",
		"🕯️ Rawat energimu seperti api kecil: beri udara, beri bahan bakar, jangan biarkan padam.",
		"🧘 Pikiran yang tenang lebih mudah lahir dari tubuh yang dirawat daripada tubuh yang diabaikan.",
		"🪷 Sehat bukan proyek 30 hari. Sehat adalah cara kita menghormati hari-hari yang masih diberi.",
		"🧱 Tubuh sehat dibangun seperti rumah yang kokoh: satu bata kebiasaan kecil setiap hari.",
		"🙏 Syukuri tubuh yang masih bisa bergerak. Banyak orang rela menukar apa pun untuk bisa melangkah lagi.",
		"🌟 Jadilah orang yang di usia 70 masih bisa naik tangga tanpa ngos-ngosan. Itu dimulai dari hari ini.",
		"🧊 Masuk ke air dingin dan tubuhmu akan menjerit minta keluar. Bertahan 30 detik, dan kamu lebih kuat dari 10 menit lalu.",
		"🦴 Tulang yang kuat tidak terbentuk dari kenyamanan. Ia terbentuk dari tekanan yang tepat.",
		"🏃 Berlari itu jujur. Tidak ada topeng, tidak ada alasan, hanya kamu dan langkahmu.",
		"🧗 Mendaki itu seperti kehidupan: capek, jatuh, bangkit, dan terus naik.",
		"🧘‍♀️ Yoga bukan cuma soal lentur. Ini soal mengenal setiap inci tubuhmu dengan sadar.",
		"🤸 Stretching adalah percakapan jujur dengan tubuh. Dengarkan apa yang dia katakan.",
		"🏊 Berenang itu meditasi bergerak. Tubuh lelah, pikiran jernih.",

		// === Tidur, nutrisi & pemulihan ===
		"💤 Tidur bukan kemalasan. Tidur adalah perbaikan tubuh yang paling sering diremehkan.",
		"🛌 Kamu tidak tumbuh saat latihan. Kamu tumbuh saat tidur setelah latihan.",
		"🥦 Protein bahan bakar otot, sayur vitamin pemulihan, air pelumas sendi. Lengkapi semuanya.",
		"🍠 Karbo kompleks itu energi stabil. Karbo sederhana itu lonjakan singkat lalu jatuh.",
		"🥑 Lemak sehat dari alpukat, kacang, dan ikan adalah bahan bakar otak dan hormon.",
		"🍳 Sarapan berprotein membuatmu tidak lapar dua jam kemudian dan tidak ngemil sembarangan.",
		"🥗 Warna di piring adalah variasi nutrisi. Makin berwarna, makin lengkap.",
		"🧊 Mandi air dingin bukan siksaan. Untuk banyak orang, itu latihan ketahanan yang menyegarkan.",
		"🛁 Foam rolling dan stretching bukan kemewahan. Itu perawatan dasar tubuh.",
		"🚶 Active recovery seperti jalan kaki atau yoga ringan memperlancar darah tanpa menambah lelah.",
		"🌙 Matikan layar 30 menit sebelum tidur. Tidurmu adalah pemulihanmu, pemulihanmu adalah performa esok.",
		"☕ Kafein setelah jam 2 siang bisa merusak tidur malammu. Pilih dengan sadar.",
		"🧂 Keringat membawa elektrolit. Untuk latihan panjang di cuaca panas, isi ulang dengan bijak.",
		"🍫 Cokelat hitam 70% ke atas: antioksidan tinggi dan mood naik tanpa gula berlebihan.",
		"🥒 Lima porsi sayur dan buah per hari. Bukan diet, itu standar minimal tubuhmu.",
		"🐟 Omega-3 dari ikan adalah antiinflamasi alami untuk sendi dan jantung jangka panjang.",
		"🦴 Kalsium dan vitamin D adalah fondasi tulang kuat. Berjemur pagi 15 menit sudah membantu.",
		"🛏️ Kamar yang gelap dan sejuk membantu hormon tidur bekerja. Tidur optimal, bangun segar.",
		"🛀 Hari istirahat bukan kemalasan. Otot tumbuh justru saat kamu beristirahat.",
		"💆 Pemulihan itu bagian dari program: tidur, makan, dan hari ringan.",
		"🍽️ Makan perlahan. Otak butuh sekitar 20 menit untuk tahu bahwa tubuh sudah kenyang.",
		"🥤 Ganti satu minuman manis dengan air putih setiap hari. Perubahan kecil, dampak besar.",
		"🧂 Kurangi garam sedikit demi sedikit. Lidahmu akan menyesuaikan dalam beberapa minggu.",
		"🥦 Sayur beku tetap sayur. Yang penting masuk ke piring, bukan sempurna bentuknya.",
		"🍎 Buah utuh lebih baik daripada jus. Seratnya ikut bekerja untukmu.",
		"🍚 Nasi bukan musuh. Porsi berlebihan dan lauk minim serat yang perlu diatur.",
		"🥘 Masak sendiri satu kali lebih banyak minggu ini. Kamu yang pegang kendali garam, gula, dan minyak.",
		"🧃 Minuman kemasan sering menyembunyikan gula lebih dari yang kamu kira. Baca labelnya.",
		"🍵 Teh tawar hangat atau air putih adalah pendamping makan paling aman.",

		// === Tips praktis harian ===
		"🏋️ Mulai dari 10 menit. Tubuh tidak butuh sesi sempurna, hanya gerakan yang benar-benar dilakukan.",
		"🚶 Jalan kaki 20 menit setelah makan membantu gula darah tetap stabil. Murah, mudah, dan terbukti.",
		"🤸 Peregangan 5 menit setiap pagi membuat sendi lebih siap menghadapi hari.",
		"🏃 Kecepatan bukan target. Yang penting sepatu dipakai dan kaki melangkah.",
		"💪 Otot yang dipakai akan tumbuh. Otot yang diabaikan akan mengecil.",
		"🪜 Naik tangga lebih baik daripada lift. Latihan gratis yang sering terlupakan.",
		"🏊 Berenang melatih seluruh tubuh tanpa membebani sendi. Cocok untuk semua usia.",
		"🚴 Bersepeda 15 menit ke tempat kerja adalah olahraga yang tidak terasa seperti olahraga.",
		"🤾 Main bersama anak atau teman juga olahraga. Tertawa sambil bergerak itu bonus.",
		"🥊 Latihan kekuatan 2-3 kali seminggu menjaga massa otot seiring bertambahnya usia.",
		"🧘 Yoga atau mobility 10 menit mengurangi risiko cedera saat latihan berat.",
		"⛹️ Olahraga yang kamu nikmati adalah olahraga yang akan kamu ulangi.",
		"🦵 Squat dan push-up tidak butuh gym. Mereka butuh lantai dan niat.",
		"🏅 Catat latihanmu. Yang tercatat lebih mudah diulang dan ditingkatkan.",
		"🔥 Kemajuan muncul saat kamu menambah satu set lagi, padahal ingin berhenti.",
		"🧠 Latihan fisik meningkatkan fokus dan mood selama beberapa jam setelahnya.",
		"🌤️ Olahraga pagi membuat tidur malam lebih nyenyak.",
		"🏋️ Beban ringan dengan teknik benar mengalahkan beban berat dengan teknik asal.",
		"🚶 Target 7.000 sampai 8.000 langkah sehari sudah memberi manfaat besar bagi jantung.",
		"🏃 Pace-mu bulan lalu adalah lawanmu hari ini, bukan pace orang lain.",
		"🪑 Berdiri setiap jam. Duduk terlalu lama melemahkan otot punggung.",
		"🌳 15 menit di luar ruangan membantu mata dan pikiran beristirahat.",
		"🧘 Tarik napas 4 detik, tahan 4 detik, hembuskan 6 detik. Stres turun, fokus naik.",
		"💬 Ceritakan bebanmu ke orang yang kamu percaya. Kesehatan mental sama pentingnya dengan fisik.",
		"📵 Matikan notifikasi saat makan. Perhatikan makananmu, bukan layar.",
		"🩺 Cek tekanan darah dan gula darah secara rutin. Data mencegah kejutan.",
		"🦷 Kesehatan mulut terkait dengan kesehatan jantung. Sikat gigi dua kali sehari.",
		"🧴 Pakai tabir surya saat berolahraga di luar. Kulit juga bagian dari tubuh yang harus dirawat.",
		"📆 Jadwalkan olahraga seperti janji penting. Kalau tidak dijadwalkan, ia akan tergeser.",
		"🔁 Dua minggu konsisten lebih berharga daripada satu hari latihan berat.",
		"🌱 Hasil tidak datang di hari pertama. Ia datang pada hari kamu tetap datang.",
		"🧭 Kalau bingung mulai dari mana, jalan kaki dulu.",
		"🤸 Pemanasan 5 menit sebelum latihan berat adalah harga murah untuk sendi yang selamat.",
		"🏋️ Tambah beban sedikit demi sedikit. Progressive overload tidak harus drastis, yang penting naik.",
		"🧍 Postur tubuh adalah latihan yang tidak terlihat: tegakkan bahu setiap kali kamu ingat.",
		"👟 Sepatu yang tepat mengurangi cedera lebih dari suplemen mana pun.",
		"🥤 Minum sebelum haus. Saat haus terasa, dehidrasi ringan sudah mulai.",
		"🌡️ Cuaca panas tropis itu nyata: latihan pagi atau sore, bukan di terik tengah hari.",
		"🌧️ Musim hujan bukan alasan berhenti. Workout dalam ruangan tetap dihitung.",
		"🕌 Puasa bukan penghalang gerak. Jalan ringan sebelum berbuka atau setelah tarawih tetap bernilai.",
		"🏠 Tidak sempat ke gym? Tangga, lantai ruang tamu, dan berat badanmu sendiri sudah cukup.",
		"⏱️ Workout 20 menit yang dilakukan mengalahkan rencana workout 1 jam yang cuma jadi wacana.",
		"🎯 Latihan bukan hukuman untuk makanan. Latihan adalah perayaan kemampuan tubuhmu.",
		"🧗 Latih keseimbangan: berdiri satu kaki 30 detik. Modal penting untuk usia tua yang aman.",
		"🤝 Genggaman kuat, tubuh kuat. Latih grip dengan dead hang atau membawa beban.",
		"🫁 Napas dalam sebelum angkatan berat bukan ritual. Itu cara tubuh menstabilkan inti.",
		"🐢 Lebih lambat tapi benar lebih cepat sampai daripada lebih cepat tapi cedera.",
		"📸 Foto progres bulanan lebih jujur daripada timbangan harian.",
		"🎽 Pakai baju olahraga favoritmu. Hal kecil yang menurunkan hambatan untuk mulai.",
		"🧦 Siapkan sepatu dan baju olahraga malam sebelumnya. Pagi tidak perlu berpikir lagi.",
		"🗓️ Hari terbaik untuk latihan adalah hari yang sudah kamu jadwalkan, bukan hari yang sempurna.",
		"🚦 Badan pegal dan badan cedera itu beda. Belajar membedakannya adalah keterampilan penting.",
		"🩹 Cedera bukan akhir. Ia tikungan yang memintamu berlatih lebih cerdas.",
		"🥇 Tidak ada latihan yang terlalu kecil untuk dihitung. Semua gerakan masuk dalam tabungan.",
		"🧗‍♂️ Variasi itu penting, tapi fondasi lebih penting. Kuasai squat, push, pull, dan jalan dulu.",
		"🏃‍♂️ Lari pelan lebih lama membangun mesin aerobik yang menopang semua olahraga lain.",
		"💃 Menari itu olahraga. Zumba, poco-poco, atau joget di kamar, semuanya dihitung gerak.",
		"🧹 Beres-beres rumah, menyapu, mengepel: gerak fungsional yang tidak terasa seperti latihan.",
		"🌿 Jalan di taman atau di alam memberi bonus ketenangan yang tidak diberikan treadmill.",
		"👨‍👩‍👧 Ajak keluarga bergerak. Kebiasaan menular, termasuk kebiasaan sehat.",
		"🧓 Latihan di usia 40-an adalah tabungan untuk tubuh di usia 70-an.",
		"🦴 Latihan beban bukan cuma untuk otot. Ia juga untuk tulang yang padat di hari tua.",
		"⚖️ Berat badan naik turun itu normal. Tren mingguan lebih jujur daripada angka harian.",
		"🍽️ Tidak ada makanan terlarang selamanya. Ada porsi dan frekuensi yang perlu diatur.",
		"🧱 Plank 30 detik sehari lebih baik daripada plank 5 menit sekali seminggu.",
		"🤸 Wall sit saat menunggu sesuatu. Waktu tunggu berubah jadi latihan.",
		"🪢 Lompat tali 5 menit itu cardio padat, murah, dan bisa di mana saja.",
		"🌻 Berkebun itu gerak fungsional: jongkok, angkat, jalan. Bonusnya, dapat sayur.",
		"🧗 Latihan single-leg memperbaiki keseimbangan yang diam-diam menurun sejak usia 30.",
		"🏋️ Form dulu, baru beban. Ego yang diangkat di gym adalah tiket menuju cedera.",
		"🧤 Pemanasan itu surat izin untuk sendi. Jangan mulai kerja berat tanpa izin.",
		"💨 Hentakan napas saat latihan itu normal. Napas teratur adalah tanda kamu menguasai ritme.",
		"🏋️‍♀️ Otot inti bukan cuma perut six-pack. Ia penopang punggungmu setiap jam sepanjang hari.",
		"🚶‍♀️ Jalan santai setelah makan malam adalah ritual tidur yang lebih baik daripada scroll HP.",
		"📈 Naikkan satu variabel saja tiap minggu: durasi, beban, atau frekuensi. Jangan ketiganya sekaligus.",
		"🤲 Tangan yang kuat mencengkeram adalah tanda tubuh yang kuat keseluruhan.",
		"🫶 Latihan bersama teman membuat absen terasa seperti hutang. Pilih partner yang menagih.",
		"🌬️ Hidung untuk menghirup, mulut untuk menghembuskan. Ritme napas adalah rem dan gas tubuhmu.",
		"🧘‍♂️ Fleksibilitas itu dipinjamkan, bukan dimiliki. Berhenti stretching, maka ia pergi pelan-pelan.",
		"🦶 Kaki adalah fondasi. Latih telapak dan pergelangan, seluruh bangunan di atasnya ikut kuat.",
		"🧠 Latihan baru terasa canggung itu normal. Canggung adalah tanda otak sedang menulis program baru.",
		"🎯 Target yang realistis minggu ini mengalahkan target heroik yang mati minggu depan.",
		"🌗 Badan lelah perlu istirahat, badan malas perlu digerakkan. Bedakan keduanya dengan jujur.",
		"🏁 Garis finish hari ini adalah garis start esok hari. Begitu terus, dan itu kabar baik.",

		// === Micro-habits & lingkungan ===
		"🪥 Sikat gigi dua kali sehari jadi kebiasaan karena diulang. Olahraga pun begitu.",
		"☀️ Bangun tidur, langsung pakai sepatu. Jangan pikirkan. Pakai dan keluar.",
		"⏰ Alarm 30 menit lebih awal berarti 30 menit milikmu sebelum dunia menagih waktumu.",
		"🛏️ Taruh matras di tempat yang terlihat. Apa yang terlihat akan diingat.",
		"📱 Letakkan HP di luar kamar tidur. Sepuluh menit pertama pagimu adalah milikmu.",
		"🎒 Bawa perlengkapan olahraga di tas atau mobil. Kalau sudah siap, keputusan jadi mudah.",
		"🍎 Cuci dan potong buah setelah belanja. Camilan sehat jadi pilihan yang paling gampang.",
		"🚗 Parkir agak jauh dari pintu. Ratusan langkah tambahan tanpa terasa.",
		"📞 Walking meeting: diskusi sambil berjalan. Produktivitas plus gerakan.",
		"🎧 Buat playlist khusus olahraga. Musik jadi pemicu aksi.",
		"💧 Botol air 1 liter di meja kerja. Isi ulang 2-3 kali sehari, target minum tercapai.",
		"🧘 Lima menit napas atau meditasi sebelum cek HP. Pikiran lebih jernih sepanjang hari.",
		"📋 Malam ini, tulis rencana gerak untuk besok. Besok tinggal eksekusi.",
		"🧺 Sembunyikan camilan di tempat sulit dijangkau. Buat yang sehat mudah, yang kurang sehat butuh usaha.",
		"📺 Nonton sambil stretching. Dua hal jalan bersamaan, tidak perlu memilih.",
		"🚿 Jadikan mandi pagi sebagai tanda dimulainya hari yang bergerak.",
		"👟 Aturan sederhana: sepatu olahraga hanya untuk olahraga. Otakmu akan membaca sinyalnya.",
		"🕐 Kaitkan kebiasaan baru ke kebiasaan lama: setelah menyeduh kopi, lakukan peregangan 2 menit.",
		"📍 Pilih satu tempat di rumah sebagai zona gerak. Otak suka konteks yang konsisten.",
		"🧊 Siapkan air putih di meja sebelum mulai kerja. Hidrasi tidak menunggu diingatkan.",

		// === Mental toughness & ketahanan ===
		"🛡️ Kamu lebih tangguh dari yang kamu kira. Ujian terberat hidupmu sejauh ini belum berhasil membuatmu menyerah.",
		"🌊 Badai pasti datang. Pertanyaannya bukan apakah, tapi kapan. Siapkan dirimu, dan nikmati perjalanannya.",
		"🏔️ Pendaki yang sudah sampai puncak pun tetap merasa takut. Bedanya, mereka terus melangkah.",
		"🌪️ Tenang bukan berarti lemah. Tenang adalah kekuatan yang terkendali.",
		"🦅 Berani bukan berarti tidak takut. Berani adalah bertindak meskipun takut.",
		"🪨 Kapasitasmu menanggung beban jauh lebih besar dari yang kamu kira.",
		"🗻 Gunung di depanmu mungkin lebih kecil dari bayanganmu. Kamu hanya tahu setelah mulai mendaki.",
		"🐺 Suara di kepalamu yang bilang cukup itu bukan batas tubuhmu. Itu batas pikiranmu.",
		"🌋 Tekanan adalah bahan baku. Tanpa tekanan tidak ada berlian, tanpa beban tidak ada otot.",
		"🧗 Jatuh itu data, bukan vonis. Baca pelajarannya, lalu coba lagi.",
		"🎯 Target boleh jauh, tapi fokus cukup ke repetisi berikutnya.",
		"🚪 Pintu gym tidak peduli mood-mu. Datang saja, sisanya mengikuti.",
		"⚔️ Hari berat itu bukan tanda berhenti. Itu tanda kamu sedang di level yang menantang.",
		"🧠 Ragu itu wajar. Yang tidak boleh adalah membiarkan ragu yang memegang setir.",
		"🔥 Momentum tidak datang sebelum aksi. Momentum lahir dari aksi pertama.",

		// === Menua dengan kuat ===
		"🧓 Otot yang tidak dilatih menyusut seiring usia. Kabar baiknya: tidak ada kata terlambat untuk mulai melatihnya.",
		"🚶 Kecepatan jalanmu hari ini adalah prediksi kesehatanmu di hari tua. Jaga langkahmu tetap gesit.",
		"🧍 Latih keseimbangan sekarang, sebelum tubuhmu benar-benar membutuhkannya nanti.",
		"💪 Massa otot adalah dana pensiun tubuhmu. Setor secara rutin selagi bisa.",
		"🦴 Tulang merespons beban. Latihan beban hari ini adalah tulang yang padat dua puluh tahun lagi.",
		"🤸 Mobilitas itu seperti tabungan: sedikit demi sedikit, terasa besar saat dibutuhkan.",
		"🧠 Otak yang sehat tinggal di tubuh yang bergerak. Jalan kaki adalah vitamin otak termurah.",
		"👴 Tua itu pasti, lemah itu pilihan. Latih kekuatanmu selagi waktu masih berpihak.",
		"🌅 Usia hanya angka, tapi kebiasaan adalah keputusan. Pilih keputusan yang membuat angka itu tidak menakutkan.",
		"🏃 Kakek-nenek yang aktif bukan kebetulan. Mereka adalah kamu yang memutuskan untuk mulai hari ini.",

		// === Olahraga khas kita ===
		"🏸 Badminton itu latihan interval terselubung: sprint, lompat, smash. Olahraga favorit yang tidak terasa latihan.",
		"⚽ Futsal seminggu sekali menjaga jantung, refleks, dan silaturahmi sekaligus.",
		"🥋 Pencak silat melatih kekuatan, kelenturan, dan warisan budaya dalam satu gerakan.",
		"🚲 Car free day bukan acara tahunan. Minggu pagi adalah undangan rutin untuk bergerak.",
		"🤸 Senam pagi bersama tetangga itu murah, ceria, dan konsisten. Kombinasi yang sulit dikalahkan.",

		// === Penutup: aksi hari ini ===
		"🚀 Quote tidak menggerakkan tubuhmu. Kamu yang menggerakkannya. Mulai sekarang.",
		"👣 Satu langkah hari ini lebih berharga daripada seribu rencana besok.",
		"✅ Kamu tidak butuh motivasi baru. Kamu butuh mulai lagi dari yang terdekat.",
		"🎽 Hari ini adalah hari latihan. Sisanya hanya detail.",
		"💧 Setetes keringat hari ini lebih jujur daripada seratus quote tentang keringat.",
		"🔁 Tutup HP setelah membaca ini. Gerak 10 menit. Baru lanjutkan harimu.",
		"🌱 Kamu sudah membaca cukup banyak. Sekarang waktunya tubuhmu yang bicara.",
		"⏳ Lima tahun dari sekarang, kamu akan berharap sudah mulai hari ini. Jadi mulailah.",
		"🎁 Hadiah terbaik untuk dirimu di masa depan adalah gerakan yang kamu lakukan hari ini.",
		"🫵 Cukup scroll-nya. Satu set squat sekarang. Serius.",
	}
)

// rngMu guards recentIdx for the package-level picker. math/rand/v2 is itself
// safe for concurrent use, but the recent-shown buffer is a slice that needs
// explicit synchronization.
var (
	rngMu     sync.Mutex
	recentIdx []int
)

type GetMotivationUsecase struct{}

// NewGetMotivationUsecase returns a usecase that prints a single random
// motivational quote formatted for the #motivasi command.
func NewGetMotivationUsecase() *GetMotivationUsecase {
	return &GetMotivationUsecase{}
}

func (uc *GetMotivationUsecase) Execute() string {
	var sb strings.Builder
	sb.WriteString("✨ *Motivasi Harian* ✨\n\n")
	sb.WriteString(RandomQuote())
	sb.WriteString("\n\n_Ketik #motivasi untuk quote baru!_")
	return sb.String()
}

// RandomQuote returns a single random motivational quote without formatting.
// Safe for concurrent use; avoids repeating any of the last `recentWindow`
// quotes when more than `recentWindow+1` quotes are available.
func RandomQuote() string {
	n := len(motivationalQuotes)
	if n == 0 {
		return ""
	}

	rngMu.Lock()
	defer rngMu.Unlock()

	window := recentWindow
	if window >= n-1 {
		window = n - 1
	}
	if window < 1 {
		window = 1
	}

	// Try a handful of times to find a non-recent index before giving up and
	// falling back to any random pick. With 400+ quotes and a 30-quote window
	// the success rate per attempt is ~93%, so retries are rare.
	for attempt := 0; attempt < 5; attempt++ {
		idx := rand.IntN(n)
		if !containsInt(recentIdx, idx) {
			recordRecent(idx)
			return motivationalQuotes[idx]
		}
	}
	idx := rand.IntN(n)
	recordRecent(idx)
	return motivationalQuotes[idx]
}

func recordRecent(idx int) {
	recentIdx = append(recentIdx, idx)
	if len(recentIdx) > recentWindow {
		recentIdx = recentIdx[len(recentIdx)-recentWindow:]
	}
}

func containsInt(s []int, v int) bool {
	for _, x := range s {
		if x == v {
			return true
		}
	}
	return false
}
