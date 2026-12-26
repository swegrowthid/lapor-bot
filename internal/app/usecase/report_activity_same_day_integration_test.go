package usecase_test

import (
	"context"
	"database/sql"
	"encoding/json"
	"math"
	"strings"
	"testing"
	"time"

	_ "github.com/mattn/go-sqlite3"

	"github.com/fardannozami/whatsapp-gateway/internal/app/usecase"
	"github.com/fardannozami/whatsapp-gateway/internal/domain"
	"github.com/fardannozami/whatsapp-gateway/internal/infra/sqlite"
)

// Integration test (real SQLite, real event-ledger write path) for the
// same-day fairness invariant: multiple accepted reports on one calendar day
// must yield exactly one active day, with repeat reports earning half XP.

func setupSameDayDB(t *testing.T) (*sql.DB, *sqlite.ReportRepository) {
	t.Helper()
	db, err := sql.Open("sqlite3", ":memory:")
	if err != nil {
		t.Fatalf("open db: %v", err)
	}
	repo := sqlite.NewReportRepository(db)
	if err := repo.InitTable(context.Background()); err != nil {
		t.Fatalf("init: %v", err)
	}
	t.Cleanup(func() { db.Close() })
	return db, repo
}

func activityLogCounts(t *testing.T, ctx context.Context, db *sql.DB, userID string, date time.Time) (reportCount, regular, sidequest int) {
	t.Helper()
	err := db.QueryRowContext(ctx, `
		SELECT report_count, regular_report_count, sidequest_count
		FROM activity_logs WHERE user_id = ? AND activity_date = ?
	`, userID, date.Format(time.DateOnly)).Scan(&reportCount, &regular, &sidequest)
	if err == sql.ErrNoRows {
		return 0, 0, 0
	}
	if err != nil {
		t.Fatalf("query activity_logs: %v", err)
	}
	return reportCount, regular, sidequest
}

func TestIntegration_SameDayTripleReport_OneActiveDay(t *testing.T) {
	ctx := context.Background()
	db, repo := setupSameDayDB(t)
	uc := usecase.NewReportActivityUsecase(repo)

	for i := 1; i <= 3; i++ {
		if _, err := uc.ExecuteWithMessage(ctx, "u1", "Alice", "lari pagi", nil); err != nil {
			t.Fatalf("report %d: %v", i, err)
		}
	}

	r, err := repo.GetReport(ctx, "u1")
	if err != nil {
		t.Fatalf("get report: %v", err)
	}
	if r.ActivityCount != 1 || r.SeasonalActivityCount != 1 {
		t.Errorf("same-day repeats must yield one active day, got ActivityCount=%d Seasonal=%d", r.ActivityCount, r.SeasonalActivityCount)
	}
	if r.Streak != 1 {
		t.Errorf("same-day repeats must not change streak, got %d", r.Streak)
	}

	today := domain.GetToday(time.Now())
	reportCount, regular, sidequest := activityLogCounts(t, ctx, db, "u1", today)
	if reportCount != 3 || regular != 3 || sidequest != 0 {
		t.Errorf("expected one activity_logs row with report_count=3 regular=3, got rc=%d reg=%d sq=%d", reportCount, regular, sidequest)
	}

	// Weekly leaderboard counts distinct active days, not reports.
	weekStart := domain.GetStartOfISOWeekStrict(time.Now())
	entries, err := repo.GetActivityCountsByDateRange(ctx, weekStart, weekStart.AddDate(0, 0, 7))
	if err != nil {
		t.Fatalf("weekly counts: %v", err)
	}
	if len(entries) != 1 || entries[0].ActivityCount != 1 {
		t.Errorf("weekly leaderboard must count 1 active day, got %+v", entries)
	}
}

func TestIntegration_SameDayReportAndSideQuests_FairPoints(t *testing.T) {
	ctx := context.Background()
	db, repo := setupSameDayDB(t)
	uc := usecase.NewReportActivityUsecase(repo)

	if _, err := uc.ExecuteWithMessage(ctx, "u2", "Bob", "gym", nil); err != nil {
		t.Fatalf("regular report: %v", err)
	}
	first, err := repo.GetReport(ctx, "u2")
	if err != nil {
		t.Fatalf("get report: %v", err)
	}

	now := time.Now()
	if _, err := uc.ExecuteSideQuest(ctx, "u2", "Bob", "Side quest: Jalan Kaki", 1, 2, 0, 0, now); err != nil {
		t.Fatalf("side quest 1: %v", err)
	}
	if _, err := uc.ExecuteSideQuest(ctx, "u2", "Bob", "Side quest: Chair Squat", 1, 3, 0, 0, now); err != nil {
		t.Fatalf("side quest 2: %v", err)
	}

	r, err := repo.GetReport(ctx, "u2")
	if err != nil {
		t.Fatalf("get report: %v", err)
	}
	if r.ActivityCount != 1 || r.SeasonalActivityCount != 1 {
		t.Errorf("side quests must not add active days, got ActivityCount=%d Seasonal=%d", r.ActivityCount, r.SeasonalActivityCount)
	}
	if got := r.SeasonalPoints - first.SeasonalPoints; got != 5 {
		t.Errorf("side quests award difficulty points only (2+3=5), got +%d", got)
	}
	if r.SeasonalSideQuests != 2 {
		t.Errorf("expected 2 side quests, got %d", r.SeasonalSideQuests)
	}

	today := domain.GetToday(now)
	reportCount, regular, sidequest := activityLogCounts(t, ctx, db, "u2", today)
	if reportCount != 3 || regular != 1 || sidequest != 2 {
		t.Errorf("expected rc=3 reg=1 sq=2, got rc=%d reg=%d sq=%d", reportCount, regular, sidequest)
	}
}

func TestIntegration_SideQuestWalkDistanceMetadataAndCancelReverses(t *testing.T) {
	ctx := context.Background()
	_, repo := setupSameDayDB(t)
	now := time.Now()
	today := domain.GetToday(now)

	report := &domain.Report{
		UserID:         "walker",
		Name:           "Walker",
		JobClass:       "fighter",
		LastReportDate: now.AddDate(0, 0, -1),
	}
	if err := repo.UpsertReport(ctx, report); err != nil {
		t.Fatalf("UpsertReport: %v", err)
	}
	tasks := []domain.QuestTask{{
		ID: "easycardio", Name: "Jalan Kaki / Bersepeda",
		Difficulty: "easy", Target: 1, Unit: "opsi", RewardPoints: 5,
	}}
	tasksJSON, err := json.Marshal(tasks)
	if err != nil {
		t.Fatalf("marshal tasks: %v", err)
	}
	if err := repo.SaveDailyQuest(ctx, "walker", today.Format(time.DateOnly), string(tasksJSON)); err != nil {
		t.Fatalf("SaveDailyQuest: %v", err)
	}

	questUC := usecase.NewDailyQuestUsecase(repo)
	reportUC := usecase.NewReportActivityUsecase(repo)
	if _, err := questUC.UpdateProgress(ctx, "walker", "Walker", []string{"jalan 4000 langkah 3 km"}, reportUC, now); err != nil {
		t.Fatalf("UpdateProgress: %v", err)
	}

	events, err := repo.GetReportEvents(ctx, "walker", today, domain.ActivityKindSideQuest)
	if err != nil {
		t.Fatalf("GetReportEvents: %v", err)
	}
	if len(events) != 1 {
		t.Fatalf("expected 1 side quest event, got %d", len(events))
	}
	ev := events[0]
	if !strings.Contains(ev.MetadataJSON, `"walk_steps":4000`) ||
		!strings.Contains(ev.MetadataJSON, `"walk_distance_km":3`) {
		t.Fatalf("side quest event must store walk steps and distance metadata, got %s", ev.MetadataJSON)
	}
	if !strings.Contains(ev.ActivityText, "(4.000 langkah, 3 km)") {
		t.Fatalf("side quest activity text must include steps and distance, got %q", ev.ActivityText)
	}

	totals, err := repo.GetWalkDistanceTotals(ctx, time.Time{})
	if err != nil {
		t.Fatalf("GetWalkDistanceTotals: %v", err)
	}
	if len(totals) != 1 || math.Abs(totals[0].DistanceKm-3) > 1e-9 {
		t.Fatalf("distance total = %+v, want 3 km", totals)
	}

	cancelUC := usecase.NewCancelReportUsecase(repo)
	if _, err := cancelUC.ExecuteSideQuest(ctx, "walker", "Walker"); err != nil {
		t.Fatalf("ExecuteSideQuest cancel: %v", err)
	}
	events, err = repo.GetReportEvents(ctx, "walker", today, domain.ActivityKindSideQuest)
	if err != nil {
		t.Fatalf("GetReportEvents after cancel: %v", err)
	}
	foundCancel := false
	for _, event := range events {
		if event.Source != "cancel" {
			continue
		}
		foundCancel = true
		if !strings.Contains(event.MetadataJSON, `"walk_distance_km":-3`) ||
			!strings.Contains(event.MetadataJSON, `"walk_steps":-4000`) {
			t.Fatalf("cancel event must negate walk steps and distance, got %s", event.MetadataJSON)
		}
	}
	if !foundCancel {
		t.Fatal("expected a compensating cancel event")
	}
	totals, err = repo.GetWalkDistanceTotals(ctx, time.Time{})
	if err != nil {
		t.Fatalf("GetWalkDistanceTotals after cancel: %v", err)
	}
	if len(totals) != 0 {
		t.Fatalf("distance total after cancel = %+v, want empty", totals)
	}
	steps, err := repo.GetWalkStepsTotals(ctx, time.Time{})
	if err != nil {
		t.Fatalf("GetWalkStepsTotals after cancel: %v", err)
	}
	if len(steps) != 0 {
		t.Fatalf("step total after cancel = %+v, want empty", steps)
	}
}
