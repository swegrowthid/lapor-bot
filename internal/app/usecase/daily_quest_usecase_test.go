package usecase

import (
	"context"
	"encoding/json"
	"strings"
	"testing"
	"time"

	"github.com/fardannozami/whatsapp-gateway/internal/domain"
	"github.com/fardannozami/whatsapp-gateway/internal/queue"
	"go.mau.fi/whatsmeow"
	"go.mau.fi/whatsmeow/proto/waE2E"
	"go.mau.fi/whatsmeow/types"
)

type mockQuestRepo struct {
	domain.ReportRepository
	report         *domain.Report
	reports        []*domain.Report
	quests         map[string]string
	dailyCount     int
	upsertedReport *domain.Report
}

func (m *mockQuestRepo) GetReport(ctx context.Context, userID string) (*domain.Report, error) {
	return m.report, nil
}

func (m *mockQuestRepo) UpsertReport(ctx context.Context, report *domain.Report) error {
	m.upsertedReport = report
	m.report = report
	return nil
}

func (m *mockQuestRepo) UpsertReportWithActivity(ctx context.Context, report *domain.Report, activityDate time.Time) error {
	m.upsertedReport = report
	m.report = report
	return nil
}

func (m *mockQuestRepo) GetDailyQuest(ctx context.Context, userID, questDate string) (string, error) {
	return m.quests[userID+":"+questDate], nil
}

func (m *mockQuestRepo) SaveDailyQuest(ctx context.Context, userID, questDate, tasksJSON string) error {
	if m.quests == nil {
		m.quests = make(map[string]string)
	}
	m.quests[userID+":"+questDate] = tasksJSON
	return nil
}

func (m *mockQuestRepo) GetDailyActivityCount(ctx context.Context, userID string, date time.Time) (int, error) {
	return m.dailyCount, nil
}

func (m *mockQuestRepo) AddWalkSteps(ctx context.Context, userID string, date time.Time, delta int) error {
	return nil
}

func (m *mockQuestRepo) DeleteLatestWalkSteps(ctx context.Context, userID string, date time.Time) error {
	return nil
}

func (m *mockQuestRepo) ResolveLIDToPhone(ctx context.Context, lid string) string {
	return lid
}

func (m *mockQuestRepo) GetAllReports(ctx context.Context) ([]*domain.Report, error) {
	if len(m.reports) > 0 {
		return m.reports, nil
	}
	if m.report != nil {
		return []*domain.Report{m.report}, nil
	}
	return nil, nil
}

func (m *mockQuestRepo) GetActiveGoal(ctx context.Context, userID string, now time.Time) (*domain.WeeklyGoal, error) {
	return nil, nil
}

func (m *mockQuestRepo) GetGoalActivities(ctx context.Context, userID string, startDate, endDate time.Time) ([]domain.GoalActivity, error) {
	return nil, nil
}

func (m *mockQuestRepo) RecordGoalActivity(ctx context.Context, userID string, activityDate time.Time, activityText string) (bool, error) {
	return false, nil
}

func TestDailyQuestViewAndComplete(t *testing.T) {
	now := time.Date(2026, 6, 15, 7, 0, 0, 0, time.UTC)
	todayStr := domain.GetToday(now).Format("2006-01-02")

	// Pre-populate report
	rep := &domain.Report{
		UserID:         "user1",
		Name:           "Alice",
		JobClass:       "fighter",
		LastReportDate: now.AddDate(0, 0, -2), // Has not reported today yet
	}

	repo := &mockQuestRepo{
		report: rep,
		quests: make(map[string]string),
	}

	// Initialize use cases
	questUC := NewDailyQuestUsecase(repo)
	reportUC := NewReportActivityUsecase(repo)

	// 1. View Quest (generates first time)
	viewMsg, err := questUC.ViewQuest(context.Background(), "user1", "Alice", now)
	if err != nil {
		t.Fatalf("unexpected view quest error: %v", err)
	}
	if !strings.Contains(viewMsg, "Side Quest Hari Ini") {
		t.Errorf("expected view message to contain the title, got %q", viewMsg)
	}
	if !strings.Contains(viewMsg, "Alice · 0/3 selesai") {
		t.Errorf("expected view message to contain the progress line, got %q", viewMsg)
	}

	// Retrieve generated quest list
	qJSON, err := repo.GetDailyQuest(context.Background(), "user1", todayStr)
	if err != nil {
		t.Fatalf("failed to get stored quest JSON: %v", err)
	}
	var tasks []domain.QuestTask
	if err := json.Unmarshal([]byte(qJSON), &tasks); err != nil {
		t.Fatalf("failed to parse stored quest tasks: %v", err)
	}
	if len(tasks) != 3 {
		t.Fatalf("expected 3 generated tasks, got %d", len(tasks))
	}

	t.Logf("Generated tasks: %+v", tasks)

	// 2. Report below target should be rejected.
	progressMsg, err := questUC.UpdateProgress(context.Background(), "user1", "Alice", []string{"jalan 3999"}, reportUC, now)
	if err != nil {
		t.Fatalf("unexpected update progress error: %v", err)
	}
	if !strings.Contains(progressMsg, "Target belum tercapai") {
		t.Errorf("expected below-target side quest to be rejected, got %q", progressMsg)
	}
	if !strings.Contains(progressMsg, "Jalan Kaki: 3.999 langkah dari 4.000 langkah.") {
		t.Errorf("expected below-target reason with Indonesian numbers, got %q", progressMsg)
	}

	// 3. Complete walking side quest.
	compMsg, err := questUC.UpdateProgress(context.Background(), "user1", "Alice", []string{"jalan 4000"}, reportUC, now)
	if err != nil {
		t.Fatalf("unexpected complete task error: %v", err)
	}

	if !strings.Contains(compMsg, "*Jalan Kaki / Bersepeda* selesai") {
		t.Errorf("expected success line, got %q", compMsg)
	}
	if !strings.Contains(compMsg, "1/3 side quest hari ini") {
		t.Errorf("expected side quest counter line, got %q", compMsg)
	}
	if strings.Contains(compMsg, "Daftar Quest") || strings.Contains(compMsg, "━━") {
		t.Errorf("success message must not repeat the quest list, got %q", compMsg)
	}
	if repo.upsertedReport.SeasonalSideQuests != 1 {
		t.Errorf("expected side quest counter to increase, got season=%d", repo.upsertedReport.SeasonalSideQuests)
	}
	if repo.upsertedReport.SeasonalPoints != 2 {
		t.Errorf("expected side quest (easy) to add 2 points, got season=%d (expected 2)", repo.upsertedReport.SeasonalPoints)
	}
}

func TestDailyQuestUpdateProgress_CompletesOnlySpecificQuest(t *testing.T) {
	now := time.Date(2026, 6, 15, 7, 0, 0, 0, time.UTC)
	todayStr := domain.GetToday(now).Format("2006-01-02")
	tasks := []domain.QuestTask{
		{ID: "easycardio", Name: "Jalan Kaki", Difficulty: "easy", Target: 4000, Unit: "langkah", RewardPoints: 2},
		{ID: "explorationwalk", Name: "Exploration Walk", Difficulty: "medium", Target: 15, Unit: "menit", RewardPoints: 5},
	}
	tasksJSON, err := json.Marshal(tasks)
	if err != nil {
		t.Fatalf("marshal tasks: %v", err)
	}

	repo := &mockQuestRepo{
		report: &domain.Report{
			UserID:         "user1",
			Name:           "Alice",
			JobClass:       "necromancer",
			LastReportDate: now.AddDate(0, 0, -1),
		},
		quests: map[string]string{"user1:" + todayStr: string(tasksJSON)},
	}
	questUC := NewDailyQuestUsecase(repo)
	reportUC := NewReportActivityUsecase(repo)

	if _, err := questUC.UpdateProgress(context.Background(), "user1", "Alice", []string{"exploration walk 4000"}, reportUC, now); err != nil {
		t.Fatalf("UpdateProgress: %v", err)
	}

	var saved []domain.QuestTask
	if err := json.Unmarshal([]byte(repo.quests["user1:"+todayStr]), &saved); err != nil {
		t.Fatalf("unmarshal saved tasks: %v", err)
	}
	if saved[0].Progress != 0 || saved[1].Progress != saved[1].Target {
		t.Fatalf("quest progress = easy:%d specific:%d, want easy:0 specific:%d", saved[0].Progress, saved[1].Progress, saved[1].Target)
	}
	if repo.upsertedReport.SeasonalSideQuests != 1 {
		t.Fatalf("completed sidequests = %d, want 1", repo.upsertedReport.SeasonalSideQuests)
	}
}

type fakeMessageClient struct {
	sentJID types.JID
	sentMsg *waE2E.Message
}

func (f *fakeMessageClient) SendMessage(ctx context.Context, to types.JID, msg *waE2E.Message, extra ...whatsmeow.SendRequestExtra) (whatsmeow.SendResponse, error) {
	f.sentJID = to
	f.sentMsg = msg
	return whatsmeow.SendResponse{}, nil
}

func TestSendDailyQuests(t *testing.T) {
	now := time.Date(2026, 6, 15, 7, 0, 0, 0, time.UTC)
	groupJID := types.NewJID("1234567890", types.GroupServer)

	reps := []*domain.Report{
		{
			UserID:         "628123456789",
			Name:           "Alice",
			JobClass:       "fighter",
			LastReportDate: now.AddDate(0, 0, -2),
		},
		{
			UserID:         "628987654321",
			Name:           "Bob",
			JobClass:       "", // General
			LastReportDate: now.AddDate(0, 0, -2),
		},
		{
			UserID:         "628111222333",
			Name:           "Charlie",
			JobClass:       "fighter",
			LastReportDate: now.AddDate(0, 0, -2),
		},
	}

	repo := &mockQuestRepo{
		reports: reps,
		quests:  make(map[string]string),
	}

	questUC := NewDailyQuestUsecase(repo)

	fakeClient := &fakeMessageClient{}
	sender := queue.NewTestSender(fakeClient, context.Background())
	sender.Start()
	defer sender.Shutdown(100 * time.Millisecond)

	err := questUC.SendDailyQuests(context.Background(), now, nil, sender, groupJID.String())
	if err != nil {
		t.Fatalf("unexpected SendDailyQuests error: %v", err)
	}

	// Wait a bit for the sender queue worker to process and call SendMessage
	time.Sleep(50 * time.Millisecond)

	if fakeClient.sentJID.String() != groupJID.String() {
		t.Errorf("expected JID %s, got %s", groupJID.String(), fakeClient.sentJID.String())
	}

	if fakeClient.sentMsg == nil || fakeClient.sentMsg.Conversation == nil {
		t.Fatalf("sent message does not contain conversation text")
	}

	text := *fakeClient.sentMsg.Conversation
	if !strings.Contains(text, "Selamat pagi, Challengers") {
		t.Errorf("expected text to contain title, got: %s", text)
	}
	if !strings.Contains(text, "/lapor sidequest") {
		t.Errorf("expected text to prompt /lapor sidequest, got: %s", text)
	}
	if strings.Contains(text, "@") || strings.Contains(text, "Alice") || strings.Contains(text, "Bob") || strings.Contains(text, "Charlie") {
		t.Errorf("daily side quest prompt should not mention or name users, got: %s", text)
	}
	if !strings.Contains(text, "2 challenger") {
		t.Errorf("expected only users with job to be counted, got: %s", text)
	}
}

func TestParseLineFloat_StripsUnitsAfterTarget(t *testing.T) {
	tests := []struct {
		input     string
		wantName  string
		wantValue float64
	}{
		{"resilience circuit 3 ronde", "resilience circuit", 3},
		{"Jalan Jauh / Long Walk 45 menit", "Jalan Jauh / Long Walk", 45},
	}
	for _, tt := range tests {
		name, value := parseLineFloat(tt.input)
		if name != tt.wantName || value != tt.wantValue {
			t.Errorf("parseLineFloat(%q) = (%q, %v), want (%q, %v)", tt.input, name, value, tt.wantName, tt.wantValue)
		}
	}
}

// sideQuestLayoutLimit is the longest line a reply may use on a phone at the
// largest font. The layout standard for the rest of the bot uses the same cap.
const sideQuestLayoutLimit = 48

func assertSideQuestLayout(t *testing.T, label, msg string) []string {
	t.Helper()
	lines := strings.Split(msg, "\n")
	for i, line := range lines {
		t.Logf("%s line %d (%d): %s", label, i+1, len([]rune(line)), line)
		if width := len([]rune(line)); width > sideQuestLayoutLimit {
			t.Errorf("%s line %d is %d chars, max %d: %q", label, i+1, width, sideQuestLayoutLimit, line)
		}
	}
	for _, banned := range []string{"—", "|", "━━", "SIDE QUEST BERHASIL", "Daftar Quest", "Selamat, kamu menyelesaikan"} {
		if strings.Contains(msg, banned) {
			t.Errorf("%s still contains %q", label, banned)
		}
	}
	return lines
}

func TestSideQuestRepliesPhoneLayout(t *testing.T) {
	now := time.Date(2026, 6, 15, 7, 0, 0, 0, time.UTC)
	todayStr := domain.GetToday(now).Format("2006-01-02")

	tasks := []domain.QuestTask{
		{ID: "easycardio", Name: "Jalan Kaki / Bersepeda", Difficulty: "easy", Target: 1, Unit: "opsi"},
		{ID: "deskplank", Name: "Desk Plank", Difficulty: "medium", Target: 30, Unit: "detik"},
		{ID: "reversecrunch", Name: "Reverse Crunch", Difficulty: "hard", Target: 10, Unit: "x", Progress: 10},
	}
	tasksJSON, err := json.Marshal(tasks)
	if err != nil {
		t.Fatalf("marshal tasks: %v", err)
	}

	newRepo := func() *mockQuestRepo {
		return &mockQuestRepo{
			report: &domain.Report{
				UserID:             "user1",
				Name:               "Budi",
				JobClass:           "fighter",
				SeasonalSideQuests: 5,
				LastReportDate:     now.AddDate(0, 0, -1),
			},
			quests: map[string]string{"user1:" + todayStr: string(tasksJSON)},
		}
	}

	t.Run("view", func(t *testing.T) {
		uc := NewDailyQuestUsecase(newRepo())
		msg, err := uc.ViewQuest(context.Background(), "user1", "Budi", now)
		if err != nil {
			t.Fatalf("ViewQuest: %v", err)
		}
		lines := assertSideQuestLayout(t, "view", msg)
		if len(lines) > 12 {
			t.Errorf("view has %d lines, want at most 12", len(lines))
		}
		for _, want := range []string{"🟢 *Easy* · Jalan Kaki / Bersepeda", "  0/1 · jalan kaki 4.000 langkah · sepeda 5 km", "🟡 *Medium* · Desk Plank", "  0/30 detik", "✅ *Hard* · Reverse Crunch", "  10/10 x"} {
			if !strings.Contains(msg, want) {
				t.Errorf("view missing %q, got:\n%s", want, msg)
			}
		}
		if examples := strings.Count(msg, "/lapor sidequest"); examples != 1 {
			t.Errorf("view has %d example commands, want 1", examples)
		}
	})

	t.Run("below target", func(t *testing.T) {
		uc := NewDailyQuestUsecase(newRepo())
		msg, err := uc.UpdateProgress(context.Background(), "user1", "Budi", []string{"desk plank 12"}, NewReportActivityUsecase(newRepo()), now)
		if err != nil {
			t.Fatalf("UpdateProgress: %v", err)
		}
		assertSideQuestLayout(t, "below target", msg)
		for _, want := range []string{"⚠️ *Target belum tercapai*", "Desk Plank: 12 detik dari 30 detik.", "Ulangi: `/lapor sidequest desk plank 30 detik`"} {
			if !strings.Contains(msg, want) {
				t.Errorf("below-target reply missing %q, got:\n%s", want, msg)
			}
		}
	})

	t.Run("unknown activity", func(t *testing.T) {
		uc := NewDailyQuestUsecase(newRepo())
		msg, err := uc.UpdateProgress(context.Background(), "user1", "Budi", []string{"push up 20"}, NewReportActivityUsecase(newRepo()), now)
		if err != nil {
			t.Fatalf("UpdateProgress: %v", err)
		}
		assertSideQuestLayout(t, "unknown activity", msg)
		if !strings.Contains(msg, "push up bukan side quest hari ini.") {
			t.Errorf("unknown activity reply missing plain reason, got:\n%s", msg)
		}
		if strings.Contains(msg, `"push up"`) {
			t.Errorf("unknown activity reply must not quote the input, got:\n%s", msg)
		}
	})

	t.Run("no job", func(t *testing.T) {
		repo := newRepo()
		repo.report.JobClass = ""
		uc := NewDailyQuestUsecase(repo)
		viewMsg, err := uc.ViewQuest(context.Background(), "user1", "Budi", now)
		if err != nil {
			t.Fatalf("ViewQuest: %v", err)
		}
		assertSideQuestLayout(t, "no job view", viewMsg)
		reportMsg, err := uc.UpdateProgress(context.Background(), "user1", "Budi", []string{"jalan 4000"}, NewReportActivityUsecase(repo), now)
		if err != nil {
			t.Fatalf("UpdateProgress: %v", err)
		}
		assertSideQuestLayout(t, "no job report", reportMsg)
		if viewMsg != reportMsg {
			t.Errorf("no-job reply differs between view and report:\n%q\n%q", viewMsg, reportMsg)
		}
	})

	t.Run("daily limit", func(t *testing.T) {
		repo := newRepo()
		repo.dailyCount = MaxDailySideQuests
		uc := NewDailyQuestUsecase(repo)
		msg, err := uc.UpdateProgress(context.Background(), "user1", "Budi", []string{"desk plank 30"}, NewReportActivityUsecase(repo), now)
		if err != nil {
			t.Fatalf("UpdateProgress: %v", err)
		}
		assertSideQuestLayout(t, "daily limit", msg)
		if !strings.Contains(msg, "⚠️ *Batas side quest penuh*") {
			t.Errorf("daily limit reply missing title, got:\n%s", msg)
		}
	})

	t.Run("success", func(t *testing.T) {
		repo := newRepo()
		uc := NewDailyQuestUsecase(repo)
		msg, err := uc.UpdateProgress(context.Background(), "user1", "Budi", []string{"desk plank 30"}, NewReportActivityUsecase(repo), now)
		if err != nil {
			t.Fatalf("UpdateProgress: %v", err)
		}
		block := strings.SplitN(msg, "\n\n", 2)[0]
		lines := assertSideQuestLayout(t, "success", block)
		if len(lines) != 2 {
			t.Errorf("success block has %d lines, want 2:\n%s", len(lines), block)
		}
		if !strings.Contains(block, "✅ *Desk Plank* selesai") {
			t.Errorf("success block missing selesai line, got:\n%s", block)
		}
		if !strings.Contains(block, "2/3 side quest hari ini · total season 6") {
			t.Errorf("success block missing counter line, got:\n%s", block)
		}
	})
}
