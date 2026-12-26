package usecase

import (
	"context"
	"strings"
	"testing"

	"github.com/fardannozami/whatsapp-gateway/internal/domain"
)

type mentionRepoStub struct {
	domain.ReportRepository
	report       *domain.Report
	upsertCalled bool
}

func (r *mentionRepoStub) GetReport(ctx context.Context, userID string) (*domain.Report, error) {
	return r.report, nil
}

func (r *mentionRepoStub) UpsertReport(ctx context.Context, report *domain.Report) error {
	r.upsertCalled = true
	r.report = report
	return nil
}

func (r *mentionRepoStub) UpdateAllowMention(ctx context.Context, userID string, allowMention bool) (bool, error) {
	if r.report == nil || r.report.UserID != userID {
		return false, nil
	}
	r.report.AllowMention = allowMention
	return true, nil
}

func TestUpdateMentionUsecase_TogglesPreference(t *testing.T) {
	repo := &mentionRepoStub{report: &domain.Report{UserID: "user1", Name: "Budi"}}
	uc := NewUpdateMentionUsecase(repo)
	ctx := context.Background()

	msg, err := uc.Execute(ctx, "user1", true)
	if err != nil {
		t.Fatalf("Execute(true) error = %v", err)
	}
	if repo.upsertCalled {
		t.Fatal("mention update must not rewrite the full report snapshot")
	}
	if !repo.report.AllowMention {
		t.Fatal("AllowMention must be true after enabling")
	}
	if strings.TrimSpace(msg) == "" {
		t.Fatal("expected confirmation message")
	}

	msg, err = uc.Execute(ctx, "user1", false)
	if err != nil {
		t.Fatalf("Execute(false) error = %v", err)
	}
	if repo.report.AllowMention {
		t.Fatal("AllowMention must be false after disabling")
	}
	if strings.TrimSpace(msg) == "" {
		t.Fatal("expected confirmation message")
	}
}

func TestUpdateMentionUsecase_MissingReport(t *testing.T) {
	uc := NewUpdateMentionUsecase(&mentionRepoStub{})
	if _, err := uc.Execute(context.Background(), "missing", true); err == nil {
		t.Fatal("expected error when user report is missing")
	}
}
