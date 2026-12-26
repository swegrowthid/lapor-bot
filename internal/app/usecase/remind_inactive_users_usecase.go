package usecase

import (
	"context"
	"fmt"
	"log"
	"math"
	"sort"
	"strings"
	"time"

	"github.com/fardannozami/whatsapp-gateway/internal/domain"
	"go.mau.fi/whatsmeow"
	"go.mau.fi/whatsmeow/proto/waE2E"
	"go.mau.fi/whatsmeow/types"
)

// hallOfFamePreview is the number of streak champions named in the reminder.
const hallOfFamePreview = 3

// maxReminderMentions stays well below WhatsApp's 256 MentionedJID limit.
const maxReminderMentions = 200

type RemindInactiveUsersUsecase struct {
	repo domain.ReportRepository
}

func NewRemindInactiveUsersUsecase(repo domain.ReportRepository) *RemindInactiveUsersUsecase {
	return &RemindInactiveUsersUsecase{repo: repo}
}

// inactiveUserInfo holds pre-computed info for an inactive user.
type inactiveUserInfo struct {
	user         *domain.Report
	daysInactive int
}

func (u *RemindInactiveUsersUsecase) Execute(ctx context.Context, client *whatsmeow.Client, groupID string) (string, error) {
	return u.ExecuteAt(ctx, client, groupID, time.Now())
}

func (u *RemindInactiveUsersUsecase) ExecuteAt(ctx context.Context, client *whatsmeow.Client, groupID string, now time.Time) (string, error) {
	if groupID == "" {
		return "", fmt.Errorf("group ID is not configured")
	}

	inactiveUsers, err := u.repo.GetInactiveUsers(ctx, 7)
	if err != nil {
		return "", fmt.Errorf("failed to get inactive users: %w", err)
	}

	if len(inactiveUsers) == 0 {
		return "Tidak ada user yang tidak laporan lebih dari seminggu. Mantap! 👍", nil
	}

	todayDate := domain.GetToday(now)
	allReports, err := u.repo.GetAllReports(ctx)
	if err != nil {
		return "", fmt.Errorf("failed to get all reports for active appreciation: %w", err)
	}
	activeToday, _ := splitReportsByToday(allReports, now)

	// Pre-compute days inactive for each user
	users := make([]inactiveUserInfo, 0, len(inactiveUsers))
	for _, user := range inactiveUsers {
		lastReportDate := domain.GetToday(user.LastReportDate)
		daysInactive := int(math.Round(todayDate.Sub(lastReportDate).Hours() / 24))
		users = append(users, inactiveUserInfo{user: user, daysInactive: daysInactive})
	}

	weeklyGroups := groupInactiveUsersByWeeks(users)

	// Collect hall of fame - users with max streak >= 4 weeks (notable achievers)
	var hallOfFame []inactiveUserInfo
	for _, u := range users {
		if u.user.MaxStreak >= 4 {
			hallOfFame = append(hallOfFame, u)
		}
	}

	// Count users eligible for each comeback achievement
	comebackCounts := make(map[string]int)
	for _, u := range users {
		for _, a := range domain.AllComebackAchievements {
			if u.daysInactive >= a.MinInactiveDays && !domain.HasAchievement(u.user.Achievements, a.ID) {
				comebackCounts[a.Name]++
				break
			}
		}
	}

	messageText, mentionedJIDs := BuildReminderContent(users, weeklyGroups, hallOfFame, comebackCounts, activeToday)
	messageText = AppendMotivation(messageText)

	targetJID, err := types.ParseJID(groupID)
	if err != nil {
		return "", fmt.Errorf("invalid group ID: %w", err)
	}
	msg := buildReminderWAMessage(messageText, mentionedJIDs)

	_, err = client.SendMessage(ctx, targetJID, msg)
	if err != nil {
		return "", fmt.Errorf("failed to send reminder message: %w", err)
	}

	log.Printf("Sent inactivity reminder to %d users in group %s", len(inactiveUsers), groupID)
	return fmt.Sprintf("Berhasil mengirim pengingat ke %d user.", len(inactiveUsers)), nil
}

// BuildReminderMessage builds the formatted reminder message.
// Extracted as a pure function for testability.
func BuildReminderMessage(
	users []inactiveUserInfo,
	weeklyGroups map[int][]inactiveUserInfo,
	hallOfFame []inactiveUserInfo,
	comebackCounts map[string]int,
	activeToday []*domain.Report,
) string {
	text, _ := BuildReminderContent(users, weeklyGroups, hallOfFame, comebackCounts, activeToday)
	return text
}

// BuildReminderContent returns the reminder text and the MentionedJID payload.
// Opted-in inactive users appear as @<phone> tokens and their JIDs are returned;
// all other users stay plain display names.
func BuildReminderContent(
	users []inactiveUserInfo,
	weeklyGroups map[int][]inactiveUserInfo,
	hallOfFame []inactiveUserInfo,
	comebackCounts map[string]int,
	activeToday []*domain.Report,
) (string, []string) {
	mentionSet, mentionedJIDs := reminderMentions(users)
	var sb strings.Builder

	sb.WriteString(fmt.Sprintf("📢 *%d challenger belum lapor seminggu*\n", len(users)))
	sb.WriteString("Cukup ketik `/lapor` untuk mulai lagi.\n")

	// Hall of fame callout: the longest streaks first, capped so the line stays readable.
	if len(hallOfFame) > 0 {
		sorted := append([]inactiveUserInfo(nil), hallOfFame...)
		sort.SliceStable(sorted, func(i, j int) bool {
			return sorted[i].user.MaxStreak > sorted[j].user.MaxStreak
		})
		shown := min(hallOfFamePreview, len(sorted))
		names := make([]string, 0, shown)
		for _, u := range sorted[:shown] {
			names = append(names, fmt.Sprintf("%s (%d mgg)", reminderName(u.user, mentionSet), u.user.MaxStreak))
		}
		sb.WriteString("\n⭐ *Mantan juara streak:* ")
		sb.WriteString(strings.Join(names, ", "))
		if rest := len(sorted) - shown; rest > 0 {
			sb.WriteString(fmt.Sprintf(" +%d lain", rest))
		}
		sb.WriteString("\n")
	}

	writeWeeklyInactiveGroups(&sb, weeklyGroups, mentionSet)
	writeActiveTodayAppreciation(&sb, activeToday)

	// Grouped comeback achievement hint
	comebackEligible := 0
	for _, count := range comebackCounts {
		comebackEligible += count
	}
	if comebackEligible > 0 {
		sb.WriteString(fmt.Sprintf("\n💡 *%d challenger* bisa unlock badge comeback.\nLapor hari ini untuk mulai.\n", comebackEligible))
	}

	sb.WriteString("\n✨ Punya job? Cek side quest: `/lapor sidequest`.")

	// Append health pillar reminders (olahraga, makanan, istirahat, kelola stres)
	sb.WriteString(BuildWellnessReminder())
	sb.WriteString("\n\n🌐 Klasemen & stats: lapor-bot.web.id")

	return sb.String(), mentionedJIDs
}

func reminderMentions(users []inactiveUserInfo) (map[string]bool, []string) {
	mentionSet := make(map[string]bool)
	mentionedJIDs := make([]string, 0)
	for _, u := range users {
		if u.user == nil || !u.user.AllowMention || u.user.UserID == "" || mentionSet[u.user.UserID] {
			continue
		}
		if len(mentionedJIDs) >= maxReminderMentions {
			break
		}
		mentionSet[u.user.UserID] = true
		mentionedJIDs = append(mentionedJIDs, types.NewJID(u.user.UserID, types.DefaultUserServer).ToNonAD().String())
	}
	return mentionSet, mentionedJIDs
}

func buildReminderWAMessage(text string, mentionedJIDs []string) *waE2E.Message {
	if len(mentionedJIDs) == 0 {
		return &waE2E.Message{Conversation: &text}
	}
	return &waE2E.Message{
		ExtendedTextMessage: &waE2E.ExtendedTextMessage{
			Text: &text,
			ContextInfo: &waE2E.ContextInfo{
				MentionedJID: mentionedJIDs,
			},
		},
	}
}

func groupInactiveUsersByWeeks(users []inactiveUserInfo) map[int][]inactiveUserInfo {
	groups := make(map[int][]inactiveUserInfo)
	for _, user := range users {
		weeksInactive := user.daysInactive / 7
		if weeksInactive < 1 {
			weeksInactive = 1
		}
		if weeksInactive > 3 {
			weeksInactive = 3
		}
		groups[weeksInactive] = append(groups[weeksInactive], user)
	}
	return groups
}

func writeActiveTodayAppreciation(sb *strings.Builder, activeToday []*domain.Report) {
	if len(activeToday) == 0 {
		return
	}

	sb.WriteString(fmt.Sprintf("\n👏 *%d challenger* sudah olahraga hari ini.\n", len(activeToday)))
}

func writeWeeklyInactiveGroups(sb *strings.Builder, groups map[int][]inactiveUserInfo, mentionSet map[string]bool) {
	if len(groups) == 0 {
		return
	}

	weeks := make([]int, 0, len(groups))
	for week := range groups {
		weeks = append(weeks, week)
	}
	sort.Ints(weeks)

	for _, week := range weeks {
		users := groups[week]
		sb.WriteString(fmt.Sprintf("\n*%s* (%d)\n", weeklyReminderTitle(week), len(users)))
		writeNameList(sb, users, mentionSet)
	}
}

func weeklyReminderTitle(week int) string {
	switch {
	case week <= 1:
		return "1 minggu belum lapor"
	case week == 2:
		return "2 minggu belum lapor"
	default:
		return "3+ minggu belum lapor"
	}
}

// writeNameList writes a compact comma-separated list of display names.
func writeNameList(sb *strings.Builder, users []inactiveUserInfo, mentionSet map[string]bool) {
	for i, u := range users {
		if i > 0 {
			sb.WriteString(", ")
		}
		sb.WriteString(reminderName(u.user, mentionSet))
	}
	sb.WriteString("\n")
}

func reminderName(report *domain.Report, mentionSet map[string]bool) string {
	if report != nil && report.AllowMention && mentionSet[report.UserID] {
		return "@" + report.UserID
	}
	return displayName(report)
}

// displayName returns the challenger's chosen name, never the phone number.
func displayName(report *domain.Report) string {
	name := strings.TrimSpace(report.Name)
	if name == "" || isPhoneNumber(name) {
		return "challenger tanpa nama"
	}
	return name
}

// isPhoneNumber reports whether the name is only digits (a raw WhatsApp number).
func isPhoneNumber(name string) bool {
	for _, r := range name {
		if r < '0' || r > '9' {
			return false
		}
	}
	return name != ""
}
