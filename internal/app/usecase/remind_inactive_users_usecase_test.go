package usecase

import (
	"fmt"
	"strings"
	"testing"
	"time"

	"github.com/fardannozami/whatsapp-gateway/internal/domain"
)

func TestBuildReminderMessage(t *testing.T) {
	now := time.Now()

	// Simulate the same users from the real announcement
	testUsers := []struct {
		id           string
		name         string
		maxStreak    int
		daysInactive int
	}{
		// Critical tier (60+ days)
		{"6281289281245", "S.Pratama", 1, 80},
		{"6282340599539", "Deimos", 1, 80},
		{"6283157206433", "Dea", 1, 80},
		{"6281334228595", "Aufa Wibowo", 1, 80},
		{"6287765797036", "Ydh", 1, 80},
		{"6287791194987", "Anwar Abdullah", 1, 80},
		{"628977275056", "Zainal", 1, 80},
		{"6285211486365", "Agus W", 1, 80},
		{"62895352983939", "Day", 1, 80},
		{"6281274429667", "Ahmad Amri", 1, 78},
		{"6285695744459", "Fauzan Azhari", 1, 77},
		{"6281383287559", "enjangsetiawan", 1, 75},
		{"6282231878575", "Novi", 1, 75},
		{"6285795094888", "Finn Christoffer", 1, 75},
		{"6282153481251", "Rakhel", 1, 74},
		{"628119292778", "M Fauzi", 2, 73},
		{"628978574686", "Fadli Asyhari", 1, 70},
		{"6281276307723", "Maulana", 1, 70},
		{"6285156354193", "cecep wandy", 1, 70},
		{"6285171231336", "Naufal Fawwaz", 1, 67},
		{"6289643373386", "Risa", 2, 60},
		// Warning tier (30-59 days)
		{"6281398447822", "yusnar", 1, 59},
		{"6285846132417", "Taupik Pirdian", 1, 58},
		{"6282293119116", "Fadli Rusandy", 4, 54},
		{"6281277753811", "Rezki Nasrullah", 1, 49},
		{"6287878970037", "Iqbal M", 2, 46},
		{"6282121455132", "Asep Ardi", 4, 45},
		{"6285237264054", "Ahmad Sufyan", 4, 44},
		{"6281919101990", "naufal nazaruddin", 5, 44},
		{"6285866473926", "nuribnuu", 3, 43},
		{"6285817110632", "Bayu Santoso", 4, 42},
		{"6285719602421", "Ismail S", 4, 41},
		{"628996423135", "Faqih Nur Fahmi", 6, 37},
		{"6282338588078", "swegrowthid", 3, 35},
		{"6282127070014", "Muhammad Syarifudin", 4, 34},
		{"6287868126244", "Mochammad Rizqi", 4, 33},
		{"6281264808425", "fajar setiawan", 1, 33},
		{"628986389685", "Agus Setyawan", 1, 32},
		{"6285769476484", "M Idrus Salam", 1, 28}, // actually mild (< 30)
		// Mild tier (7-29 days)
		{"6281329262095", "Haddawi", 2, 21},
		{"6285724230162", "fajardsutera", 4, 20},
		{"6282121632543", "aabar", 1, 18},
		{"628115420582", "Kasjful Kurniawan", 1, 16},
		{"6285740482440", "Arif Faizin", 3, 15},
		{"6287875228746", "Otniel", 1, 14},
		{"6289634879461", "fauzandp", 1, 11},
	}

	// Build inactiveUserInfo slice
	var users []inactiveUserInfo
	for _, tu := range testUsers {
		users = append(users, inactiveUserInfo{
			user: &domain.Report{
				UserID:         tu.id,
				Name:           tu.name,
				MaxStreak:      tu.maxStreak,
				LastReportDate: now.AddDate(0, 0, -tu.daysInactive),
				Achievements:   "", // no achievements yet
			},
			daysInactive: tu.daysInactive,
		})
	}

	weeklyGroups := groupInactiveUsersByWeeks(users)

	// Hall of fame
	var hallOfFame []inactiveUserInfo
	for _, u := range users {
		if u.user.MaxStreak >= 4 {
			hallOfFame = append(hallOfFame, u)
		}
	}

	// Comeback counts
	comebackCounts := make(map[string]int)
	for _, u := range users {
		for _, a := range domain.AllComebackAchievements {
			if u.daysInactive >= a.MinInactiveDays && !domain.HasAchievement(u.user.Achievements, a.ID) {
				comebackCounts[a.Name]++
				break
			}
		}
	}

	activeToday := []*domain.Report{
		{UserID: "628111111111", Name: "Active One", LastReportDate: now},
		{UserID: "628222222222", Name: "Active Two", LastReportDate: now},
	}

	msg := BuildReminderMessage(users, weeklyGroups, hallOfFame, comebackCounts, activeToday)

	// Print the actual message so you can see it
	fmt.Println("=== GENERATED MESSAGE ===")
	fmt.Println(msg)
	fmt.Println("=== END MESSAGE ===")
	fmt.Printf("Weekly groups: %d, Hall of Fame: %d\n", len(weeklyGroups), len(hallOfFame))

	// Basic assertions
	if strings.Contains(msg, "@") {
		t.Error("reminder must not contain @mentions")
	}
	for _, u := range users {
		if strings.Contains(msg, u.user.UserID) {
			t.Errorf("reminder must not contain phone number %s", u.user.UserID)
		}
	}
	if msg == "" {
		t.Error("expected message to be non-empty")
	}
	if len(weeklyGroups) == 0 {
		t.Error("expected weekly groups to have users")
	}
	for _, want := range []string{"1 minggu belum lapor", "2 minggu belum lapor", "3+ minggu belum lapor"} {
		if !strings.Contains(msg, want) {
			t.Errorf("expected weekly reminder to contain %q, got %q", want, msg)
		}
	}
	if len(hallOfFame) == 0 {
		t.Error("expected hall of fame to have users")
	}
	if !strings.Contains(msg, "⭐ *Mantan juara streak:* Faqih Nur Fahmi (6 mgg)") {
		t.Errorf("hall of fame should lead with the longest streak, got %q", msg)
	}
	if !strings.Contains(msg, "+7 lain") {
		t.Errorf("hall of fame should cap its name list, got %q", msg)
	}
	if !strings.Contains(msg, "👏 *2 challenger* sudah olahraga hari ini.") {
		t.Error("expected reminder to appreciate active users collectively")
	}
	if !strings.Contains(msg, "/lapor sidequest") {
		t.Error("expected 15:15 reminder to include /lapor sidequest info")
	}
	for _, active := range activeToday {
		if strings.Contains(msg, active.Name) || strings.Contains(msg, active.UserID) {
			t.Errorf("active user %s should be appreciated collectively without name or ID", active.UserID)
		}
	}
}

func TestDisplayNameNeverReturnsPhoneNumber(t *testing.T) {
	cases := []struct {
		name string
		want string
	}{
		{"Kyomel", "Kyomel"},
		{"  Aufa Wibowo  ", "Aufa Wibowo"},
		{"", "challenger tanpa nama"},
		{"6281234567890", "challenger tanpa nama"},
	}
	for _, tc := range cases {
		got := displayName(&domain.Report{Name: tc.name})
		if got != tc.want {
			t.Errorf("displayName(%q) = %q, want %q", tc.name, got, tc.want)
		}
	}
}

func TestReminderMentionsOnlyOptedInInactiveUsers(t *testing.T) {
	now := time.Now()
	users := []inactiveUserInfo{
		{
			user: &domain.Report{
				UserID: "628111111111", Name: "Opted In", AllowMention: true,
				LastReportDate: now.AddDate(0, 0, -10),
			},
			daysInactive: 10,
		},
		{
			user: &domain.Report{
				UserID: "628222222222", Name: "Plain Name", AllowMention: false,
				LastReportDate: now.AddDate(0, 0, -10),
			},
			daysInactive: 10,
		},
	}
	groups := groupInactiveUsersByWeeks(users)

	text, jids := BuildReminderContent(users, groups, nil, nil, nil)

	if !strings.Contains(text, "@628111111111") {
		t.Fatalf("opted-in user must appear as @phone token, got: %s", text)
	}
	if strings.Contains(text, "@628222222222") {
		t.Fatalf("non-opted user must not appear as @phone token, got: %s", text)
	}
	if !strings.Contains(text, "Plain Name") {
		t.Fatalf("non-opted user must stay a plain display name, got: %s", text)
	}
	if len(jids) != 1 || jids[0] != "628111111111@s.whatsapp.net" {
		t.Fatalf("MentionedJID payload = %v, want opted-in JID only", jids)
	}

	msg := buildReminderWAMessage(text, jids)
	if msg.ExtendedTextMessage == nil || msg.Conversation != nil {
		t.Fatalf("opted-in reminder must use ExtendedTextMessage, got %+v", msg)
	}
	if msg.ExtendedTextMessage.GetText() != text {
		t.Fatalf("ExtendedTextMessage text mismatch")
	}
	if got := msg.ExtendedTextMessage.GetContextInfo().GetMentionedJID(); len(got) != 1 || got[0] != jids[0] {
		t.Fatalf("ContextInfo.MentionedJID = %v, want %v", got, jids)
	}
}

func TestReminderWithoutOptInKeepsPlainConversation(t *testing.T) {
	now := time.Now()
	users := []inactiveUserInfo{
		{
			user: &domain.Report{
				UserID: "628333333333", Name: "Plain Only", AllowMention: false,
				LastReportDate: now.AddDate(0, 0, -10),
			},
			daysInactive: 10,
		},
	}
	groups := groupInactiveUsersByWeeks(users)

	text, jids := BuildReminderContent(users, groups, nil, nil, nil)

	if len(jids) != 0 {
		t.Fatalf("no opted-in user should produce no JIDs, got %v", jids)
	}
	if strings.Contains(text, "@") {
		t.Fatalf("no opted-in user must keep text free of @ tokens, got: %s", text)
	}

	msg := buildReminderWAMessage(text, jids)
	if msg.Conversation == nil || msg.ExtendedTextMessage != nil {
		t.Fatalf("empty mention payload must use plain Conversation, got %+v", msg)
	}
	if msg.GetConversation() != text {
		t.Fatalf("Conversation text mismatch")
	}
}

func TestReminderMentionsAreCapped(t *testing.T) {
	now := time.Now()
	users := make([]inactiveUserInfo, 0, maxReminderMentions+5)
	for i := 0; i < maxReminderMentions+5; i++ {
		users = append(users, inactiveUserInfo{
			user: &domain.Report{
				UserID: fmt.Sprintf("6289000%05d", i), Name: fmt.Sprintf("User %d", i),
				AllowMention: true, LastReportDate: now.AddDate(0, 0, -10),
			},
			daysInactive: 10,
		})
	}
	groups := groupInactiveUsersByWeeks(users)

	text, jids := BuildReminderContent(users, groups, nil, nil, nil)

	if len(jids) != maxReminderMentions {
		t.Fatalf("mentioned JIDs = %d, want cap %d", len(jids), maxReminderMentions)
	}
	if strings.Contains(text, "@"+users[maxReminderMentions].user.UserID) {
		t.Fatalf("users beyond the mention cap must stay plain display names")
	}
}
