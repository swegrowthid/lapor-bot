package usecase

import (
	"context"
	"strings"
	"testing"
	"time"

	"github.com/fardannozami/whatsapp-gateway/internal/domain"
)

type guildWarRepoStub struct {
	entries []domain.GuildWarEntry
	start   time.Time
	end     time.Time
}

func (s *guildWarRepoStub) GetGuildWarEntries(_ context.Context, start, end time.Time) ([]domain.GuildWarEntry, error) {
	s.start, s.end = start, end
	return s.entries, nil
}

type weeklyWrappedRepoStub struct {
	entriesByStart map[string][]domain.WeeklyWrappedEntry
}

func (s *weeklyWrappedRepoStub) GetWeeklyWrappedEntries(_ context.Context, start, _ time.Time) ([]domain.WeeklyWrappedEntry, error) {
	return s.entriesByStart[start.Format(time.DateOnly)], nil
}

func TestGuildWarUsecase_AverageScoreAndTies(t *testing.T) {
	loc := time.FixedZone("WIB", 7*60*60)
	repo := &guildWarRepoStub{entries: []domain.GuildWarEntry{
		{JobClass: "ranger", Points: 200, ActiveContributors: 2},
		{JobClass: "fighter", Points: 100, ActiveContributors: 1},
	}}
	result, err := NewGuildWarUsecase(repo).Execute(context.Background(), 2026, time.September, loc)
	if err != nil {
		t.Fatalf("Execute() error = %v", err)
	}
	if result.Month != "2026-09" || result.Winner != "ranger" || result.Tied {
		t.Fatalf("unexpected result: %+v", result)
	}
	if repo.start.Format(time.RFC3339) != "2026-09-01T00:00:00+07:00" || repo.end.Format(time.RFC3339) != "2026-10-01T00:00:00+07:00" {
		t.Fatalf("unexpected month bounds: %s .. %s", repo.start, repo.end)
	}

	repo.entries = []domain.GuildWarEntry{
		{JobClass: "ranger", Points: 200, ActiveContributors: 2},
		{JobClass: "fighter", Points: 100, ActiveContributors: 1},
		{JobClass: "assassin", Points: 200, ActiveContributors: 2},
	}
	result, err = NewGuildWarUsecase(repo).Execute(context.Background(), 2026, time.September, loc)
	if err != nil {
		t.Fatalf("Execute() tie error = %v", err)
	}
	if !result.Tied || result.Winner != "" {
		t.Fatalf("expected a tie for top average and total, got %+v", result)
	}

	repo.entries = []domain.GuildWarEntry{
		{JobClass: "ranger", Points: 200, ActiveContributors: 2},
		{JobClass: "assassin", Points: 300, ActiveContributors: 3},
	}
	result, err = NewGuildWarUsecase(repo).Execute(context.Background(), 2026, time.September, loc)
	if err != nil {
		t.Fatalf("Execute() tie-break error = %v", err)
	}
	if result.Tied || result.Winner != "assassin" {
		t.Fatalf("expected total points to break equal-average tie, got %+v", result)
	}
}

func TestWeeklyWrappedUsecase_UsesCompletedWeekAndHighlights(t *testing.T) {
	loc := time.FixedZone("WIB", 7*60*60)
	now := time.Date(2026, time.November, 30, 7, 0, 0, 0, loc)
	start, end := domain.GetPreviousISOWeek(now)
	repo := &weeklyWrappedRepoStub{entriesByStart: map[string][]domain.WeeklyWrappedEntry{
		start.Format(time.DateOnly): {
			{UserID: "alice", Name: "Alice", ActiveDays: 5, SidequestReports: 3, Points: 45},
			{UserID: "bob", Name: "Bob", ActiveDays: 3, SidequestReports: 1, Points: 25},
		},
		start.AddDate(0, 0, -7).Format(time.DateOnly): {
			{UserID: "alice", Name: "Alice", ActiveDays: 2},
			{UserID: "bob", Name: "Bob", ActiveDays: 4},
		},
	}}
	message, err := NewWeeklyWrappedUsecase(repo).Execute(context.Background(), now)
	if err != nil {
		t.Fatalf("Execute() error = %v", err)
	}
	for _, expected := range []string{"Weekly Wrapped", start.Format("02"), end.AddDate(0, 0, -1).Format("02"), "Alice", "5 hari", "3 quest", "+3 hari", "45 poin"} {
		if !strings.Contains(message, expected) {
			t.Errorf("expected %q in message:\n%s", expected, message)
		}
	}
}

func TestJobPointsForCancellation_PreservesEventAndJobAttribution(t *testing.T) {
	events := []domain.ReportActivityEvent{
		{EventID: "ranger-1", JobClass: "ranger", PointsDelta: 20, RegularCountDelta: 1, Source: "whatsapp"},
		{EventID: "fighter-1", JobClass: "fighter", PointsDelta: 30, RegularCountDelta: 1, Source: "whatsapp"},
		{EventID: "cancel-1", Source: cancelEventSource, MetadataJSON: `{"job_points":{"fighter":-30},"event_points":{"fighter-1":-30}}`},
	}
	reversal := jobPointsForCancellation(events, false)
	if reversal.byEvent["ranger-1"] != -20 || reversal.byJob["ranger"] != -20 {
		t.Fatalf("expected only the live ranger report to reverse, got %+v", reversal)
	}
	if _, ok := reversal.byEvent["fighter-1"]; ok {
		t.Fatalf("already-cancelled fighter report was reversed twice: %+v", reversal)
	}

	all := jobPointsForCancellation(events, true)
	if all.byEvent["ranger-1"] != -20 || all.byEvent["fighter-1"] != 0 || all.byJob["ranger"] != -20 {
		t.Fatalf("unexpected cancel-all attribution: %+v", all)
	}
}

func TestWeeklyWrappedUsecase_EmptyWeek(t *testing.T) {
	repo := &weeklyWrappedRepoStub{entriesByStart: map[string][]domain.WeeklyWrappedEntry{}}
	message, err := NewWeeklyWrappedUsecase(repo).Execute(context.Background(), time.Date(2026, time.November, 30, 7, 0, 0, 0, time.UTC))
	if err != nil {
		t.Fatalf("Execute() error = %v", err)
	}
	if !strings.Contains(message, "Belum ada aktivitas") {
		t.Fatalf("expected empty-week message, got %q", message)
	}
}
