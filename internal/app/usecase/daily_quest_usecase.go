package usecase

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"regexp"
	"strings"
	"time"

	"github.com/fardannozami/whatsapp-gateway/internal/domain"
	"github.com/fardannozami/whatsapp-gateway/internal/queue"
	"go.mau.fi/whatsmeow"
	"go.mau.fi/whatsmeow/proto/waE2E"
	"go.mau.fi/whatsmeow/types"
)

type DailyQuestUsecase struct {
	repo domain.ReportRepository
}

// Easy cardio thresholds, shared with the morning prompt and display text.
const (
	easyCardioWalkSteps = 4000
	easyCardioBikeKm    = 5
)

// sideQuestLockedMessage is the one wording used when a profile has no Job.
const sideQuestLockedMessage = "🔒 *Side quest belum terbuka*\nPilih Job dulu di lapor-bot.web.id."

func NewDailyQuestUsecase(repo domain.ReportRepository) *DailyQuestUsecase {
	return &DailyQuestUsecase{repo: repo}
}

// GetOrGenerateQuestList retrieves today's quest list from database, or generates a new one.
func (u *DailyQuestUsecase) GetOrGenerateQuestList(ctx context.Context, userID, jobClass string, level int, now time.Time) ([]domain.QuestTask, error) {
	todayStr := domain.GetToday(now).Format("2006-01-02")
	tasksJSON, err := u.repo.GetDailyQuest(ctx, userID, todayStr)
	if err != nil {
		return nil, err
	}

	if tasksJSON != "" {
		var tasks []domain.QuestTask
		if err := json.Unmarshal([]byte(tasksJSON), &tasks); err == nil {
			return tasks, nil
		}
	}

	// Generate and save new quest
	tasks := domain.GenerateDailyQuestForUser(userID, jobClass, level, now)
	bytes, err := json.Marshal(tasks)
	if err != nil {
		return nil, err
	}

	if err := u.repo.SaveDailyQuest(ctx, userID, todayStr, string(bytes)); err != nil {
		return nil, err
	}

	return tasks, nil
}

// SendDailyQuests prepares today's side quests and sends the group prompt. The
// scheduler no longer calls it on a timer; it is reachable from the manual
// !check_daily_quest command.
func (u *DailyQuestUsecase) SendDailyQuests(ctx context.Context, now time.Time, client *whatsmeow.Client, sender *queue.MessageSender, groupID string) error {
	_ = client
	if groupID == "" {
		return fmt.Errorf("group ID is not configured")
	}

	reports, err := u.repo.GetAllReports(ctx)
	if err != nil {
		return fmt.Errorf("failed to get reports: %w", err)
	}

	eligibleCount := 0

	for _, r := range reports {
		if r == nil || strings.TrimSpace(r.JobClass) == "" {
			continue
		}

		tasks, err := u.GetOrGenerateQuestList(ctx, r.UserID, r.JobClass, 0, now)
		if err != nil {
			log.Printf("[SIDE-QUEST] Failed to generate quest for %s: %v", r.UserID, err)
			continue
		}
		if len(tasks) > 0 {
			eligibleCount++
		}
	}

	if eligibleCount == 0 {
		return nil
	}

	dateStr := domain.GetToday(now).Format("02 Jan 2006")
	msgText := AppendMotivation(fmt.Sprintf("🌅 *Side quest hari ini*\nSelamat pagi, Challengers.\n%d challenger sudah punya job.\n\nLihat pilihan: `/lapor sidequest`\n%s · lapor-bot.web.id", eligibleCount, dateStr))

	targetJID, err := types.ParseJID(groupID)
	if err != nil {
		return fmt.Errorf("invalid group ID: %w", err)
	}

	msg := &waE2E.Message{
		Conversation: &msgText,
	}

	// Send to group
	if err := sender.SendHighPriority(ctx, targetJID, msg); err != nil {
		return fmt.Errorf("failed to send daily quest to group: %w", err)
	}

	return nil
}

// ViewQuest displays the user's quest checklist.
func (u *DailyQuestUsecase) ViewQuest(ctx context.Context, userID, name string, now time.Time) (string, error) {
	report, err := u.repo.GetReport(ctx, userID)
	if err != nil {
		return "", err
	}

	if report == nil {
		return fmt.Sprintf("🔒 *Belum terdaftar*\nHalo %s, kamu belum terdaftar.\nLapor pertama dulu: `/lapor`", name), nil
	}
	if strings.TrimSpace(report.JobClass) == "" {
		return sideQuestLockedMessage, nil
	}

	tasks, err := u.GetOrGenerateQuestList(ctx, userID, report.JobClass, 0, now)
	if err != nil {
		return "", err
	}

	completed := 0
	for _, task := range tasks {
		if task.Progress >= task.Target {
			completed++
		}
	}

	var sb strings.Builder
	sb.WriteString("📜 *Side Quest Hari Ini*\n")
	sb.WriteString(fmt.Sprintf("%s · %d/%d selesai · %d season\n", report.Name, completed, len(tasks), report.SeasonalSideQuests))
	sb.WriteString("\n")
	for _, task := range tasks {
		sb.WriteString(fmt.Sprintf("%s *%s* · %s\n", questStatusEmoji(task), questDifficultyLabel(task.Difficulty), task.Name))
		sb.WriteString(fmt.Sprintf("  %s\n", formatQuestProgressLine(task)))
	}

	sb.WriteString("\n")
	if example := firstQuestExample(tasks); example != "" {
		sb.WriteString(fmt.Sprintf("Lapor: `%s`\n", example))
	}
	sb.WriteString("🌐 lapor-bot.web.id")

	return sb.String(), nil
}

// UpdateProgress updates the progressive reps or minutes for matched tasks.
func (u *DailyQuestUsecase) UpdateProgress(ctx context.Context, userID, name string, inputLines []string, reportUC *ReportActivityUsecase, now time.Time) (string, error) {
	report, err := u.repo.GetReport(ctx, userID)
	if err != nil {
		return "", err
	}

	if report == nil {
		return fmt.Sprintf("🔒 *Belum terdaftar*\nHalo %s, kamu belum terdaftar.\nLapor pertama dulu: `/lapor`", name), nil
	}
	if strings.TrimSpace(report.JobClass) == "" {
		return sideQuestLockedMessage, nil
	}
	today := domain.GetToday(now)
	dailyCount, err := getDailySideQuestCount(ctx, u.repo, userID, today)
	if err != nil {
		return "", err
	}
	if dailyCount >= MaxDailySideQuests {
		return fmt.Sprintf("⚠️ *Batas side quest penuh*\nSudah %dx hari ini.\nSlot laporan utama masih terbuka: `/lapor`", MaxDailySideQuests), nil
	}

	tasks, err := u.GetOrGenerateQuestList(ctx, userID, report.JobClass, 0, now)
	if err != nil {
		return "", err
	}

	// Evaluate specific quests before the broad easy-cardio matcher. Otherwise
	// an input such as "exploration walk 4000" can complete both quests.
	taskOrder := make([]int, 0, len(tasks))
	for idx, task := range tasks {
		if task.ID != "easycardio" {
			taskOrder = append(taskOrder, idx)
		}
	}
	for idx, task := range tasks {
		if task.ID == "easycardio" {
			taskOrder = append(taskOrder, idx)
		}
	}

	var completedTasks []string
	var rejected []string
	retryExample := ""
	totalSideQuestPoints := 0
	// Walk steps completed through the easy cardio quest are credited to the
	// same walk-step ledger used by the main /lapor (leaderboard + totals),
	// so side-quest walking shows up on the walk ranking.
	walkStepsForCredit := 0
	walkDistanceKm := 0.0

	for _, line := range inputLines {
		namePart, val := parseLineFloat(line)
		if namePart == "" || val <= 0 {
			continue
		}

		matched := false
		for _, idx := range taskOrder {
			task := tasks[idx]
			if task.ID == "easycardio" && matched {
				continue
			}
			if domain.MatchTask(namePart, task.ID) {
				matched = true
				added := 0
				if task.ID == "easycardio" {
					if !completeEasyCardio(namePart, line, val, &walkStepsForCredit, &walkDistanceKm) {
						rejected = append(rejected, fmt.Sprintf("%s: %s dari %s.", easyCardioLabel(namePart), formatEasyCardioReport(namePart, val), easyCardioTarget(namePart)))
						if retryExample == "" {
							retryExample = questExampleCommand(task)
						}
						continue
					}
					added = task.Target
				} else if task.Unit == "100m" {
					if val < 50.0 {
						added = int(val * 10.0)
					} else {
						added = int(val)
					}
				} else {
					added = int(val)
				}

				if task.Progress >= task.Target {
					return fmt.Sprintf("✅ *Sudah selesai*\n%s selesai hari ini.\nPilih quest lain: `/lapor sidequest`", task.Name), nil
				}
				if added < task.Target {
					rejected = append(rejected, fmt.Sprintf("%s: %s dari %s.", questShortName(task), formatQuestValue(task, added), formatQuestTarget(task)))
					if retryExample == "" {
						retryExample = questExampleCommand(task)
					}
					continue
				}

				tasks[idx].Progress = task.Target
				completedTasks = append(completedTasks, task.Name)
				totalSideQuestPoints += sideQuestPoints(task.Difficulty)
				break
			}
		}
		if !matched {
			rejected = append(rejected, fmt.Sprintf("%s bukan side quest hari ini.", namePart))
		}
	}

	if len(completedTasks) == 0 {
		if len(rejected) > 0 {
			title := "Target belum tercapai"
			fix := "Cek daftar: `/lapor sidequest`"
			if retryExample != "" {
				fix = fmt.Sprintf("Ulangi: `%s`", retryExample)
			} else {
				title = "Nama quest tidak cocok"
			}
			return fmt.Sprintf("⚠️ *%s*\n%s\n\n%s", title, strings.Join(rejected, "\n"), fix), nil
		}
		return fmt.Sprintf("⚠️ *Laporan tidak terbaca*\nTulis nama kegiatan dan jumlahnya.\nContoh: `/lapor sidequest jalan %s`", domain.FormatStepsID(easyCardioWalkSteps)), nil
	}
	if dailyCount+len(completedTasks) > MaxDailySideQuests {
		remaining := MaxDailySideQuests - dailyCount
		if remaining < 0 {
			remaining = 0
		}
		return fmt.Sprintf("⚠️ *Slot side quest tidak cukup*\nSisa %d slot, laporanmu %d quest.\nLaporan utama terpisah: `/lapor`", remaining, len(completedTasks)), nil
	}

	// Save updated tasks list
	bytes, err := json.Marshal(tasks)
	if err != nil {
		return "", err
	}
	todayStr := today.Format("2006-01-02")
	if err := u.repo.SaveDailyQuest(ctx, userID, todayStr, string(bytes)); err != nil {
		return "", err
	}

	activityText := "Side quest: " + strings.Join(completedTasks, ", ")
	if walkStepsForCredit > 0 || walkDistanceKm > 0 {
		var walkParts []string
		if walkStepsForCredit > 0 {
			walkParts = append(walkParts, fmt.Sprintf("%s langkah", domain.FormatStepsID(walkStepsForCredit)))
		}
		if walkDistanceKm > 0 {
			walkParts = append(walkParts, fmt.Sprintf("%s km", domain.FormatKmID(walkDistanceKm)))
		}
		activityText += fmt.Sprintf(" (%s)", strings.Join(walkParts, ", "))
	}
	reportResult, err := reportUC.ExecuteSideQuest(ctx, userID, name, activityText, len(completedTasks), totalSideQuestPoints, walkStepsForCredit, walkDistanceKm, now)
	if err != nil {
		return "", err
	}

	// Read the report again: the side quest counters changed during execute.
	if updated, err := u.repo.GetReport(ctx, userID); err == nil && updated != nil {
		report = updated
	}

	completed := 0
	for _, task := range tasks {
		if task.Progress >= task.Target {
			completed++
		}
	}
	completedNames := make([]string, 0, len(completedTasks))
	for _, completedName := range completedTasks {
		completedNames = append(completedNames, "*"+completedName+"*")
	}

	// The caller appends the report body after this block, so it ends on the
	// counter line instead of repeating the quest list.
	var sb strings.Builder
	sb.WriteString(fmt.Sprintf("✅ %s selesai\n", strings.Join(completedNames, ", ")))
	sb.WriteString(fmt.Sprintf("%d/%d side quest hari ini · total season %d\n\n", completed, len(tasks), report.SeasonalSideQuests))
	sb.WriteString(reportResult)

	return sb.String(), nil
}

// sideQuestPoints returns the base points for a completed side quest task
// based on its difficulty. These multipliers are computed behind the scenes;
// the user-facing notification does not show the raw multiplier values.
//
//	Easy:   2 pts
//	Medium: 3 pts
//	Hard:   5 pts (0.5 × 10 base)
func sideQuestPoints(difficulty string) int {
	switch strings.ToLower(strings.TrimSpace(difficulty)) {
	case "easy":
		return 2
	case "medium":
		return 3
	case "hard":
		return 5
	default:
		return 5
	}
}

func getDailySideQuestCount(ctx context.Context, repo domain.ReportRepository, userID string, date time.Time) (int, error) {
	if typedRepo, ok := repo.(typedActivityRepository); ok {
		return typedRepo.GetDailyActivityCountByKind(ctx, userID, date, domain.ActivityKindSideQuest)
	}
	return repo.GetDailyActivityCount(ctx, userID, date)
}

func parseLineFloat(line string) (string, float64) {
	line = strings.TrimSpace(line)
	line = strings.TrimPrefix(line, "-")
	line = strings.TrimPrefix(line, "*")
	line = strings.TrimPrefix(line, "•")
	line = strings.TrimSpace(line)

	re := regexp.MustCompile(`([0-9]+(?:\.[0-9]+)?)`)
	matches := re.FindStringSubmatch(line)
	if len(matches) == 0 {
		return "", 0
	}

	numStr := matches[1]
	namePart := strings.Replace(line, numStr, "", 1)
	namePart = strings.TrimSpace(namePart)
	for _, suffix := range []string{"x", "menit", "km", "m", "detik", "langkah", "steps", "ml", "ronde", "round"} {
		namePart = strings.TrimSuffix(namePart, suffix)
	}
	namePart = strings.TrimSpace(namePart)

	var val float64
	fmt.Sscanf(numStr, "%f", &val)
	return namePart, val
}

func formatQuestTarget(task domain.QuestTask) string {
	if task.ID == "easycardio" {
		return fmt.Sprintf("%s langkah / %d km", domain.FormatStepsID(easyCardioWalkSteps), easyCardioBikeKm)
	}
	return formatQuestValue(task, task.Target)
}

func formatQuestValue(task domain.QuestTask, value int) string {
	if task.ID == "easycardio" {
		if value >= task.Target {
			return "selesai"
		}
		return "belum selesai"
	}
	if task.Unit == "100m" {
		return fmt.Sprintf("%s km", formatKm(float64(value)/10.0))
	}
	return fmt.Sprintf("%d %s", value, task.Unit)
}

// completeEasyCardio reports whether an easy-cardio line satisfies the quest
// and records the earned walk steps and distance. Walking uses the robust walk
// parser (thousand separators, rb/ribu/k suffixes, Strava links) so "jalan
// 4.000", "jalan 4rb" and pasted links all parse; the step count and distance
// are credited to the walk ledger. Cycling stays all-or-nothing at 5 km with
// no step credit.
func completeEasyCardio(namePart, line string, val float64, walkSteps *int, walkDistanceKm *float64) bool {
	if domain.MatchTask(namePart, "sepeda") {
		return val >= easyCardioBikeKm
	}
	if walk, ok := domain.ParseWalkReportDetail(line); ok {
		if walk.Steps >= easyCardioWalkSteps {
			*walkSteps += walk.Steps
			if walk.DistanceKm > 0 {
				*walkDistanceKm += walk.DistanceKm
			}
			return true
		}
		return false
	}
	// Not a parseable step count (e.g. "jalan 30 menit"): fall back to the
	// raw value so a plain step number still works.
	if val >= easyCardioWalkSteps {
		*walkSteps += int(val)
		return true
	}
	return false
}

func formatEasyCardioReport(namePart string, value float64) string {
	if domain.MatchTask(namePart, "sepeda") {
		return fmt.Sprintf("%s km", formatKm(value))
	}
	return fmt.Sprintf("%s langkah", domain.FormatStepsID(int(value)))
}

// formatKm renders a distance with the Indonesian decimal comma, dropping
// trailing zeros ("5" not "5,0").
func formatKm(km float64) string {
	return strings.Replace(fmt.Sprintf("%g", km), ".", ",", 1)
}

// formatKm1 renders a distance with exactly one decimal and the Indonesian
// comma ("5,2 km").
func formatKm1(km float64) string {
	return strings.Replace(fmt.Sprintf("%.1f", km), ".", ",", 1)
}

// easyCardioTarget is the target text that pairs with formatEasyCardioReport
// on the same rejection line.
func easyCardioTarget(namePart string) string {
	if domain.MatchTask(namePart, "sepeda") {
		return formatEasyCardioReport(namePart, easyCardioBikeKm)
	}
	return formatEasyCardioReport(namePart, easyCardioWalkSteps)
}

func easyCardioLabel(namePart string) string {
	if domain.MatchTask(namePart, "sepeda") {
		return "Sepeda"
	}
	return "Jalan Kaki"
}

// questShortName trims the alternative names off a quest name so a rejection
// line fits one phone line: "Wall Push-up / Desk Push-up" -> "Wall Push-up".
func questShortName(task domain.QuestTask) string {
	name := task.Name
	if i := strings.Index(name, " / "); i > 0 {
		name = name[:i]
	}
	if i := strings.Index(name, " ("); i > 0 {
		name = name[:i]
	}
	return strings.TrimSpace(name)
}

// questExampleCommand renders one ready-to-send command for a task.
func questExampleCommand(task domain.QuestTask) string {
	if task.ID == "easycardio" {
		return fmt.Sprintf("/lapor sidequest jalan kaki %s", domain.FormatStepsID(easyCardioWalkSteps))
	}
	if task.Unit == "100m" {
		return fmt.Sprintf("/lapor sidequest %s %s km", strings.ToLower(questShortName(task)), formatKm(float64(task.Target)/10.0))
	}
	return fmt.Sprintf("/lapor sidequest %s %s", strings.ToLower(questShortName(task)), formatQuestValue(task, task.Target))
}

// firstQuestExample picks the first specific quest so the view shows one
// concrete command instead of a list of five.
func firstQuestExample(tasks []domain.QuestTask) string {
	for _, task := range tasks {
		if task.ID != "easycardio" {
			return questExampleCommand(task)
		}
	}
	if len(tasks) > 0 {
		return questExampleCommand(tasks[0])
	}
	return ""
}

func questStatusEmoji(task domain.QuestTask) string {
	if task.Progress >= task.Target {
		return "✅"
	}
	switch strings.ToLower(strings.TrimSpace(task.Difficulty)) {
	case "easy":
		return "🟢"
	case "medium":
		return "🟡"
	case "hard":
		return "🔴"
	default:
		return "⏳"
	}
}

func questDifficultyLabel(difficulty string) string {
	switch strings.ToLower(strings.TrimSpace(difficulty)) {
	case "easy":
		return "Easy"
	case "medium":
		return "Medium"
	case "hard":
		return "Hard"
	default:
		return "Quest"
	}
}

// formatQuestProgressLine keeps the progress, the target, and the unit on one
// line under the quest name. The easy quest lists both options with the same
// separator so the line still fits a phone line.
func formatQuestProgressLine(task domain.QuestTask) string {
	if task.ID == "easycardio" {
		return fmt.Sprintf("%d/%d · jalan kaki %s langkah · sepeda %d km", task.Progress, task.Target, domain.FormatStepsID(easyCardioWalkSteps), easyCardioBikeKm)
	}
	if task.Unit == "100m" {
		return fmt.Sprintf("%d/%d · %s km", task.Progress, task.Target, formatKm(float64(task.Target)/10.0))
	}
	return fmt.Sprintf("%d/%d %s", task.Progress, task.Target, task.Unit)
}
