package usecase

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/fardannozami/whatsapp-gateway/internal/domain"
)

type WeeklyHunterRanksAnnouncementUsecase struct {
	repo domain.ReportRepository
}

func NewWeeklyHunterRanksAnnouncementUsecase(repo domain.ReportRepository) *WeeklyHunterRanksAnnouncementUsecase {
	return &WeeklyHunterRanksAnnouncementUsecase{repo: repo}
}

func (u *WeeklyHunterRanksAnnouncementUsecase) ExecuteHighlight(ctx context.Context, now time.Time) (string, error) {
	reports, err := u.repo.GetAllReports(ctx)
	if err != nil {
		return "", fmt.Errorf("failed to get reports: %w", err)
	}
	domain.SortReports(reports, domain.SortBySeasonRank)
	rows := make([]string, 0, 3)
	for _, report := range reports {
		if !domain.HasSeasonActivity(report) {
			continue
		}
		rows = append(rows, fmt.Sprintf("%d. %s — %s (%s)", len(rows)+1, report.Name,
			domain.GetSeasonRank(report.SeasonalPoints).Name, domain.FormatStepsID(report.SeasonalPoints)))
		if len(rows) == 3 {
			break
		}
	}
	if len(rows) == 0 {
		return "", nil
	}
	return "🏹 *Top challenger season ini*\n" + strings.Join(rows, "\n"), nil
}

func (u *WeeklyHunterRanksAnnouncementUsecase) Execute(ctx context.Context, now time.Time) (string, error) {
	reports, err := u.repo.GetAllReports(ctx)
	if err != nil {
		return "", fmt.Errorf("failed to get reports: %w", err)
	}

	seasonNumber, _ := GetCurrentSessionInfo(now)
	nextReset := GetNextResetTime(now)

	domain.SortReports(reports, domain.SortBySeasonRank)

	var sb strings.Builder
	sb.WriteString("📢 *Rank Challenger Minggu Ini*\n")
	sb.WriteString(fmt.Sprintf("Season %d · reset %s", seasonNumber, nextReset.Format("02-01-2006")))

	rows := make([]string, 0, len(reports))
	for _, r := range reports {
		if !domain.HasSeasonActivity(r) {
			continue
		}

		marker := fmt.Sprintf("%d.", len(rows)+1)
		switch len(rows) {
		case 0:
			marker = "🥇"
		case 1:
			marker = "🥈"
		case 2:
			marker = "🥉"
		}

		rows = append(rows, fmt.Sprintf("%s %s · %s · %s",
			marker,
			r.Name,
			domain.GetSeasonRank(r.SeasonalPoints).Name,
			domain.FormatStepsID(r.SeasonalPoints),
		))
	}

	if len(rows) == 0 {
		sb.WriteString("\n\nBelum ada challenger aktif season ini.\nMulai dengan `/lapor`.")
		return AppendMotivation(sb.String()), nil
	}

	sb.WriteString("\n\n")
	sb.WriteString(strings.Join(rows, "\n"))
	sb.WriteString("\n\n🌐 Klasemen lengkap: lapor-bot.web.id")

	return AppendMotivation(sb.String()), nil
}
