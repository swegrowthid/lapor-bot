package usecase

import (
	"context"
	"fmt"
	"sort"
	"strings"
	"time"

	"github.com/fardannozami/whatsapp-gateway/internal/domain"
)

type GuildWarUsecase struct {
	repo domain.GuildWarRepository
}

func NewGuildWarUsecase(repo domain.GuildWarRepository) *GuildWarUsecase {
	return &GuildWarUsecase{repo: repo}
}

func (u *GuildWarUsecase) Execute(ctx context.Context, year int, month time.Month, loc *time.Location) (domain.GuildWarResult, error) {
	startLocal := time.Date(year, month, 1, 0, 0, 0, 0, loc)
	endLocal := startLocal.AddDate(0, 1, 0)
	entries, err := u.repo.GetGuildWarEntries(ctx, startLocal, endLocal)
	if err != nil {
		return domain.GuildWarResult{}, err
	}

	byJob := make(map[string]domain.GuildWarScore, len(domain.AllJobClasses))
	for _, job := range domain.AllJobClasses {
		byJob[job.ID] = domain.GuildWarScore{JobClass: job.ID, JobName: job.Name, JobIcon: job.Icon}
	}
	for _, entry := range entries {
		score, ok := byJob[entry.JobClass]
		if !ok {
			continue
		}
		score.TotalPoints = entry.Points
		score.ActiveContributors = entry.ActiveContributors
		if entry.ActiveContributors > 0 {
			score.AveragePoints = float64(entry.Points) / float64(entry.ActiveContributors)
		}
		byJob[entry.JobClass] = score
	}

	result := domain.GuildWarResult{Month: startLocal.Format("2006-01"), Scores: make([]domain.GuildWarScore, 0, len(byJob))}
	for _, score := range byJob {
		result.Scores = append(result.Scores, score)
	}
	sort.Slice(result.Scores, func(i, j int) bool {
		if result.Scores[i].AveragePoints != result.Scores[j].AveragePoints {
			return result.Scores[i].AveragePoints > result.Scores[j].AveragePoints
		}
		if result.Scores[i].TotalPoints != result.Scores[j].TotalPoints {
			return result.Scores[i].TotalPoints > result.Scores[j].TotalPoints
		}
		return result.Scores[i].JobClass < result.Scores[j].JobClass
	})
	if len(result.Scores) > 0 && result.Scores[0].ActiveContributors > 0 {
		result.Winner = result.Scores[0].JobClass
		if len(result.Scores) > 1 && result.Scores[1].ActiveContributors > 0 &&
			result.Scores[1].AveragePoints == result.Scores[0].AveragePoints &&
			result.Scores[1].TotalPoints == result.Scores[0].TotalPoints {
			result.Winner = ""
			result.Tied = true
		}
	}
	return result, nil
}

type WeeklyWrappedUsecase struct {
	repo domain.WeeklyWrappedRepository
}

func NewWeeklyWrappedUsecase(repo domain.WeeklyWrappedRepository) *WeeklyWrappedUsecase {
	return &WeeklyWrappedUsecase{repo: repo}
}

func (u *WeeklyWrappedUsecase) Execute(ctx context.Context, now time.Time) (string, error) {
	start, end := domain.GetPreviousISOWeek(now)
	current, err := u.repo.GetWeeklyWrappedEntries(ctx, start, end)
	if err != nil {
		return "", err
	}
	previous, err := u.repo.GetWeeklyWrappedEntries(ctx, start.AddDate(0, 0, -7), start)
	if err != nil {
		return "", err
	}

	var sb strings.Builder
	weekLastDay := end.AddDate(0, 0, -1)
	sb.WriteString(fmt.Sprintf("📊 *Weekly Wrapped*\n%s–%s\n\n", start.Format("02 Jan 2006"), weekLastDay.Format("02 Jan 2006")))
	if len(current) == 0 {
		sb.WriteString("Belum ada aktivitas tercatat minggu lalu. Yuk mulai lagi minggu ini dengan target yang realistis 💪")
		return sb.String(), nil
	}

	sort.Slice(current, func(i, j int) bool {
		if current[i].ActiveDays != current[j].ActiveDays {
			return current[i].ActiveDays > current[j].ActiveDays
		}
		return current[i].Name < current[j].Name
	})
	sb.WriteString("*Paling konsisten*\n")
	count := min(3, len(current))
	for i := 0; i < count; i++ {
		sb.WriteString(fmt.Sprintf("%d. %s — %d hari aktif\n", i+1, current[i].Name, current[i].ActiveDays))
	}

	sort.Slice(current, func(i, j int) bool {
		if current[i].SidequestReports != current[j].SidequestReports {
			return current[i].SidequestReports > current[j].SidequestReports
		}
		return current[i].Name < current[j].Name
	})
	if current[0].SidequestReports > 0 {
		sb.WriteString(fmt.Sprintf("\n*Side quest terbanyak*\n%s — %d quest\n", current[0].Name, current[0].SidequestReports))
	}

	sort.Slice(current, func(i, j int) bool {
		if current[i].Points != current[j].Points {
			return current[i].Points > current[j].Points
		}
		return current[i].Name < current[j].Name
	})
	ledgerStart := time.Date(ReportEventLedgerYear, ReportEventLedgerMonth, ReportEventLedgerDay, 0, 0, 0, 0, time.FixedZone("WIB", 7*60*60))
	if !start.Before(ledgerStart) && current[0].Points > 0 {
		sb.WriteString(fmt.Sprintf("\n*Poin terbanyak*\n%s — %d poin\n", current[0].Name, current[0].Points))
	}

	previousByUser := make(map[string]domain.WeeklyWrappedEntry, len(previous))
	for _, entry := range previous {
		previousByUser[entry.UserID] = entry
	}
	var improvedName string
	bestImprovement := 0
	for _, entry := range current {
		prior := previousByUser[entry.UserID]
		improvement := entry.ActiveDays - prior.ActiveDays
		if prior.ActiveDays > 0 && improvement > bestImprovement {
			improvedName = entry.Name
			bestImprovement = improvement
		}
	}
	if improvedName != "" {
		sb.WriteString(fmt.Sprintf("\n*Progres terbesar*\n%s — +%d hari aktif dari minggu sebelumnya\n", improvedName, bestImprovement))
	}
	sb.WriteString("\nTerima kasih sudah menjaga ritme. Minggu baru, kesempatan baru 🌱")
	return sb.String(), nil
}
