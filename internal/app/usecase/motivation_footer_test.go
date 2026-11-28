package usecase

import (
	"context"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/fardannozami/whatsapp-gateway/internal/domain"
)

func TestAppendMotivationAddsOneQuoteBlock(t *testing.T) {
	body := "✅ *Laporan diterima*\nAlice\n📅 Hari aktif 1 · streak 1 minggu"

	got := AppendMotivation(body)

	if !strings.HasPrefix(got, body+"\n\n") {
		t.Fatalf("motivation must follow the body after one blank line, got %q", got)
	}
	quote := strings.TrimPrefix(got, body+"\n\n")
	if !slices.Contains(motivationalQuotes, quote) {
		t.Fatalf("appended line must come from the shared pool, got %q", quote)
	}
	if strings.Contains(quote, "\n") {
		t.Fatalf("appended quote must stay on one line, got %q", quote)
	}
}

func TestAppendMotivationKeepsBodyWhenQuoteMissing(t *testing.T) {
	// The pool is never empty in production. This guards the empty-pool branch
	// so a future refactor cannot turn a response into a blank line.
	body := "body"
	if got := appendMotivationWithQuote(body, ""); got != body {
		t.Fatalf("empty quote must leave the body untouched, got %q", got)
	}
}

func TestAppendMotivationEmptyBodyReturnsQuote(t *testing.T) {
	got := AppendMotivation("")

	if !slices.Contains(motivationalQuotes, got) {
		t.Fatalf("empty body must return a pool quote, got %q", got)
	}
}

func TestAppendMotivationTrimsTrailingNewlines(t *testing.T) {
	got := AppendMotivation("body\n\n")

	if strings.Count(got, "\n\n") != 1 {
		t.Fatalf("expected exactly one blank line before the quote, got %q", got)
	}
	if !strings.HasPrefix(got, "body\n\n") {
		t.Fatalf("body must stay first, got %q", got)
	}
}

func TestMotivationPoolIsLargeSingleLineAndUnique(t *testing.T) {
	if len(motivationalQuotes) < 400 {
		t.Fatalf("quote pool must stay large (>=400 entries), got %d", len(motivationalQuotes))
	}

	seen := make(map[string]struct{}, len(motivationalQuotes))
	for i, quote := range motivationalQuotes {
		if strings.TrimSpace(quote) == "" {
			t.Fatalf("quote %d is empty", i)
		}
		if strings.Contains(quote, "\n") {
			t.Fatalf("quote %d must be a single line: %q", i, quote)
		}
		if _, dup := seen[quote]; dup {
			t.Fatalf("quote %d duplicates an earlier entry: %q", i, quote)
		}
		seen[quote] = struct{}{}
	}
}

func TestMorningMotivationsStaySingleLineAndUnique(t *testing.T) {
	seen := make(map[string]struct{}, len(morningWorkoutMotivations))
	for i, quote := range morningWorkoutMotivations {
		if strings.TrimSpace(quote) == "" {
			t.Fatalf("morning motivation %d is empty", i)
		}
		if strings.Contains(quote, "\n") {
			t.Fatalf("morning motivation %d must be a single line: %q", i, quote)
		}
		if _, dup := seen[quote]; dup {
			t.Fatalf("morning motivation %d duplicates an earlier entry: %q", i, quote)
		}
		seen[quote] = struct{}{}
	}
}

// motivationReplyRepo is the smallest repository that can score one fresh
// /lapor. Unused methods stay on the embedded interface, so the test follows
// the live scoring path instead of re-implementing it.
type motivationReplyRepo struct {
	domain.ReportRepository
	report *domain.Report
}

func (m *motivationReplyRepo) GetReport(context.Context, string) (*domain.Report, error) {
	return m.report, nil
}

func (m *motivationReplyRepo) GetDailyActivityCount(context.Context, string, time.Time) (int, error) {
	return 0, nil
}

func (m *motivationReplyRepo) GetDailyActivityCountByKind(context.Context, string, time.Time, string) (int, error) {
	return 0, nil
}

func (m *motivationReplyRepo) GetUserActivityDates(context.Context, string) ([]time.Time, error) {
	return nil, nil
}

func (m *motivationReplyRepo) UpsertReport(_ context.Context, report *domain.Report) error {
	m.report = report
	return nil
}

func (m *motivationReplyRepo) UpsertReportWithActivityKind(_ context.Context, report *domain.Report, _ time.Time, _ string) error {
	m.report = report
	return nil
}

func (m *motivationReplyRepo) RecordGoalActivity(context.Context, string, time.Time, string) (bool, error) {
	return false, nil
}

func TestLaporSuccessReplyEndsWithPoolQuote(t *testing.T) {
	uc := NewReportActivityUsecase(&motivationReplyRepo{})

	msg, err := uc.ExecuteWithMessage(context.Background(), "motiv-user", "Probe", "lari pagi", nil)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	parts := strings.Split(msg, "\n\n")
	last := strings.TrimSpace(parts[len(parts)-1])
	if !slices.Contains(motivationalQuotes, last) {
		t.Fatalf("last paragraph must be a pool quote, got %q in message %q", last, msg)
	}
}

func TestLaporRejectionReplyHasNoQuote(t *testing.T) {
	uc := NewReportActivityUsecase(&motivationReplyRepo{})

	msg, err := uc.ExecuteWithMessage(context.Background(), "motiv-user", "Probe", "jalan kaki", nil)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if !strings.Contains(msg, "⚠️") {
		t.Fatalf("expected a rejection message, got %q", msg)
	}
	for _, quote := range motivationalQuotes {
		if strings.Contains(msg, quote) {
			t.Fatalf("rejection reply must not carry motivation, found %q", quote)
		}
	}
}
func TestLaporKemarinSuccessReplyEndsWithPoolQuote(t *testing.T) {
	repo := &motivationReplyRepo{report: &domain.Report{
		UserID:         "motiv-user",
		Name:           "Probe",
		Streak:         1,
		ActivityCount:  3,
		MaxStreak:      2,
		StreakFreezes:  1,
		LastReportDate: time.Now().AddDate(0, 0, -4),
	}}
	uc := NewReportActivityUsecase(repo)

	msg, err := uc.ExecuteYesterdayWithMessage(context.Background(), "motiv-user", "Probe", "lari pagi", nil)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if !strings.Contains(msg, "✅ *Laporan kemarin diterima*") {
		t.Fatalf("expected a catch-up acceptance message, got %q", msg)
	}

	parts := strings.Split(msg, "\n\n")
	last := strings.TrimSpace(parts[len(parts)-1])
	if !slices.Contains(motivationalQuotes, last) {
		t.Fatalf("last paragraph must be a pool quote, got %q in message %q", last, msg)
	}
}
