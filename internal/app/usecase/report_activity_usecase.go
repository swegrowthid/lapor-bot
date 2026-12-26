package usecase

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"math"
	"math/rand"
	"strings"
	"sync"
	"time"

	"github.com/fardannozami/whatsapp-gateway/internal/domain"
)

const (
	MaxDailyRegularReports = 3
	MaxDailySideQuests     = 3
	MaxDailyReports        = MaxDailyRegularReports
	ReportEventLedgerYear  = 2026
	ReportEventLedgerMonth = time.June
	ReportEventLedgerDay   = 24
	AttributeGainPerReport = 1

	// Scoring model. Base points are fixed per trigger so every user earns the
	// same amount for the same command (lapor / lapor sidequest). Streak
	// bonuses are additive and capped so a long streak cannot dominate the
	// base reward (best practice: streak share stays ≤ ~30% of a report).
	baseReportPoints         = 10
	sideQuestFallbackPoints  = 5
	seasonalFirstReportBonus = 5

	// Weekly streak bonus is worth more per step than the daily one, but both
	// apply additively when a user keeps both streaks alive — so a user with
	// an active daily AND weekly streak always earns more than with either
	// alone, while the weekly component stays the larger of the two.
	weeklyStreakBonusPerStep = 2
	weeklyStreakBonusCap     = 5 // max +10 pts per report from weekly streak
	dailyStreakBonusPerStep  = 1
	dailyStreakBonusCap      = 5 // max +5 pts per report from daily streak

	// Newcomer boost: +5 pts per report for the first 2 weeks (14 days) to
	// help new users close the gap with long-streak veterans.
	newcomerBoostPoints   = 5
	newcomerDaysThreshold = 14

	// Season catch-up bonus: +5 pts per report for users who join mid-season
	// (first week of season activity). Helps late joiners stay competitive.
	seasonCatchUpBonus      = 5
	seasonCatchUpDaysWindow = 7

	// Diminishing returns on weekly streak bonus after 8 weeks.
	// The bonus multiplier decreases linearly from 100% to 50% between
	// week 8 and week 16, preventing runaway XP for very long streaks.
	diminishingReturnsStartWeek = 8
	diminishingReturnsFloorWeek = 16
	diminishingReturnsFloorPct  = 50
)

type typedActivityRepository interface {
	UpsertReportWithActivityKind(ctx context.Context, report *domain.Report, activityDate time.Time, kind string) error
	GetDailyActivityCountByKind(ctx context.Context, userID string, date time.Time, kind string) (int, error)
}

type eventActivityRepository interface {
	UpsertReportWithActivityEvent(ctx context.Context, report *domain.Report, event domain.ReportActivityEvent) error
}

type walkActivityRepository interface {
	AddWalkSteps(ctx context.Context, userID string, date time.Time, delta int) error
}

// GoalCompletionNotifier is called when a user's weekly goal is completed.
// userID and name identify the user; activity and targetDays describe the completed goal;
// totalCompleted is the cumulative goals_completed count.
type GoalCompletionNotifier func(ctx context.Context, userID string, name string, activity string, targetDays int, totalCompleted int)

type ReportActivityUsecase struct {
	repo         domain.ReportRepository
	goalNotifier GoalCompletionNotifier
	locks        sync.Map
}

type reportActivityOptions struct {
	sideQuestCount  int
	activityText    string
	now             time.Time
	sideQuestPoints int // total points from side quest difficulty multipliers (computed in DailyQuestUsecase)
	walkSteps       int // parsed from "jalan kaki N" messages; 0 means "not a walk-steps report"
	// walkDistanceKm is the user-reported distance paired with walkSteps
	// ("jalan kaki 8000 langkah 6,2 km"). Display + ledger metadata only;
	// explicit steps stay the credited value.
	walkDistanceKm float64
}

func NewReportActivityUsecase(repo domain.ReportRepository) *ReportActivityUsecase {
	return &ReportActivityUsecase{repo: repo}
}

// SetGoalNotifier sets a callback that fires when a user completes their weekly goal.
func (uc *ReportActivityUsecase) SetGoalNotifier(fn GoalCompletionNotifier) {
	uc.goalNotifier = fn
}

func (uc *ReportActivityUsecase) userLock(userID string) *sync.Mutex {
	lock, _ := uc.locks.LoadOrStore(userID, &sync.Mutex{})
	return lock.(*sync.Mutex)
}

func (uc *ReportActivityUsecase) Execute(ctx context.Context, userID, name string, workout *domain.HevyWorkout) (string, error) {
	return uc.execute(ctx, userID, name, workout, reportActivityOptions{})
}
func (uc *ReportActivityUsecase) ExecuteWithMessage(ctx context.Context, userID, name, message string, workout *domain.HevyWorkout) (string, error) {
	// Walk validation: if the message contains a walk trigger word (jalan kaki,
	// jalan, walk, langkah, steps) the step count is mandatory and must be in
	// [MinWalkSteps, MaxWalkStepsPerReport]. Without a valid count the report
	// is rejected — it must not silently fall through as a regular /lapor.
	// Position of /lapor/#lapor in the message is irrelevant (handled by
	// extractCommandArgument's "lapor anywhere" rule — e.g. "jalan kaki 5000
	// /lapor" or "/lapor jalan kaki 5000 extra text" both work); only the
	// presence of a walk keyword plus a valid number matters.
	if domain.HasWalkKeyword(message) {
		if walk, ok := domain.ParseWalkReportDetail(message); ok {
			return uc.execute(ctx, userID, name, workout, reportActivityOptions{
				activityText:   message,
				walkSteps:      walk.Steps,
				walkDistanceKm: walk.DistanceKm,
			})
		}
		candidate := domain.WalkCandidateSteps(message)
		// Explicit duration like "jalan 30 menit" / "jalan 2 jam" is a regular
		// activity report, not a steps report — let it fall through as normal
		// /lapor so we don't block ordinary "jalan pagi 30 menit" reports.
		lowerMsg := strings.ToLower(message)
		isDuration := strings.Contains(lowerMsg, "menit") || strings.Contains(lowerMsg, "jam") || strings.Contains(lowerMsg, "detik") || strings.Contains(lowerMsg, "minute") || strings.Contains(lowerMsg, "hour")
		if candidate > 0 && candidate < domain.MinWalkSteps {
			if isDuration {
				return uc.execute(ctx, userID, name, workout, reportActivityOptions{
					activityText: message,
					walkSteps:    0,
				})
			}
			return fmt.Sprintf("⚠️ *Langkah di bawah minimum*\nKamu menulis %s langkah, minimal %s.\nCoba: `/lapor jalan kaki 5000`", domain.FormatStepsID(candidate), domain.FormatStepsID(domain.MinWalkSteps)), nil
		}
		if candidate > domain.MaxWalkStepsPerReport {
			return fmt.Sprintf("⚠️ *Langkah terlalu banyak*\nKamu menulis %s langkah, maksimal %s.\nContoh: `/lapor jalan kaki 12.500`", domain.FormatStepsID(candidate), domain.FormatStepsID(domain.MaxWalkStepsPerReport)), nil
		}
		if candidate == 0 && isDuration {
			return uc.execute(ctx, userID, name, workout, reportActivityOptions{
				activityText: message,
				walkSteps:    0,
			})
		}
		// No parseable count at all (or only non-step numbers like link IDs).
		return "⚠️ *Jumlah langkah belum ada*\nTulis langkah atau jarak setelah kata jalan:\n`/lapor jalan kaki 5000`\n`/lapor jalan kaki 2,5 km`\n`/lapor jalan kaki 8000 langkah 6,2 km`\nMinimal 100 langkah, maksimal 250.000.", nil
	}
	return uc.execute(ctx, userID, name, workout, reportActivityOptions{
		activityText: message,
		walkSteps:    0,
	})
}

// ExecuteSideQuest records a completed side quest batch. walkSteps and
// walkDistanceKm carry the walk earned through the easy cardio quest so they
// join the same walk ledger used by the main /lapor (leaderboard + totals).
func (uc *ReportActivityUsecase) ExecuteSideQuest(ctx context.Context, userID, name, activityText string, completedCount, sideQuestPoints, walkSteps int, walkDistanceKm float64, now time.Time) (string, error) {
	if completedCount < 1 {
		completedCount = 1
	}
	return uc.execute(ctx, userID, name, nil, reportActivityOptions{
		sideQuestCount:  completedCount,
		activityText:    activityText,
		now:             now,
		sideQuestPoints: sideQuestPoints,
		walkSteps:       walkSteps,
		walkDistanceKm:  walkDistanceKm,
	})
}

func (uc *ReportActivityUsecase) execute(ctx context.Context, userID, name string, workout *domain.HevyWorkout, opts reportActivityOptions) (string, error) {
	lock := uc.userLock(userID)
	lock.Lock()
	defer lock.Unlock()

	report, err := uc.repo.GetReport(ctx, userID)
	if err != nil {
		return "", err
	}

	now := opts.now
	if now.IsZero() {
		now = time.Now()
	}
	today := domain.GetToday(now)
	isSideQuest := opts.sideQuestCount > 0
	activityKind := domain.ActivityKindRegularReport
	if isSideQuest {
		activityKind = domain.ActivityKindSideQuest
	}

	var dailyCount int
	dailyCount, err = uc.getDailyActivityCount(ctx, userID, today, activityKind)
	if err != nil {
		return "", err
	}

	dailyLimit := MaxDailyRegularReports
	if isSideQuest {
		dailyLimit = MaxDailySideQuests
	}
	if dailyCount >= dailyLimit {
		displayName := name
		if report != nil {
			displayName = report.Name
		}
		if isSideQuest {
			return fmt.Sprintf("⚠️ *Batas side quest tercapai*\n%s sudah %dx side quest hari ini.\nLaporan utama masih terbuka: `/lapor`", displayName, dailyLimit), nil
		}
		return fmt.Sprintf("⚠️ *Batas laporan tercapai*\n%s sudah lapor %dx hari ini.\nSlot side quest terpisah: `/lapor sidequest`\nHapus yang salah: `/cancel` atau `/cancel-all`", displayName, dailyLimit), nil
	}

	// One calendar day yields at most one active day on the leaderboard. A
	// regular report starts a new active day only when the day has no regular
	// reports yet AND the stored last-report date is not already today.
	// Requiring both makes the invariant fail closed: if the activity ledger
	// and LastReportDate ever disagree, the report is treated as a repeat
	// (halved XP, no counters/bonuses) instead of awarding a second active day
	// for the same calendar day.
	lastReportIsToday := report != nil && domain.GetToday(report.LastReportDate).Equal(today)
	isFullReport := !isSideQuest && dailyCount == 0 && !lastReportIsToday
	isRepeatReport := !isSideQuest && !isFullReport

	streakFreezeUsed := false

	if report != nil {
		storedName := report.Name
		name = reportName(storedName, name)
		shouldUpdateStoredName := isUnknownName(storedName) && strings.TrimSpace(storedName) != name
		if shouldUpdateStoredName {
			report.Name = name
		}

		lastReportDate := domain.GetToday(report.LastReportDate)

		if isSideQuest {
			if shouldUpdateStoredName {
				if err := uc.repo.UpsertReport(ctx, report); err != nil {
					return "", err
				}
			}
			name = report.Name
		} else if isRepeatReport {
			// Repeat report on the same active day (2nd/3rd report, or a
			// fail-closed state where the ledger and LastReportDate disagree):
			// never touch active-day counters or streaks; XP is halved in the
			// scoring section below.
			if shouldUpdateStoredName {
				if err := uc.repo.UpsertReport(ctx, report); err != nil {
					return "", err
				}
			}
			report.LastReportDate = now
			name = report.Name
		} else {
			daysSinceLastReport := int(math.Round(today.Sub(lastReportDate).Hours() / 24))

			currentWeekStart := domain.GetStartOfISOWeek(today)
			lastWeekStart := domain.GetStartOfISOWeek(lastReportDate)
			weeksSinceLastReport := int(math.Round(currentWeekStart.Sub(lastWeekStart).Hours() / (24 * 7)))

			if currentWeekStart.Equal(lastWeekStart) {
			} else if weeksSinceLastReport == 1 {
				report.Streak++
				report.ComebackStreak++
			} else if weeksSinceLastReport == 2 && report.StreakFreezes > 0 {
				report.StreakFreezes--
				report.Streak++
				report.ComebackStreak++
				streakFreezeUsed = true
			} else {
				report.InactiveDays = daysSinceLastReport
				report.ComebackStreak = 1
				report.Streak = 1
			}
			report.ActivityCount++
			report.SeasonalActivityCount++
			if report.Streak > report.SeasonalMaxStreak {
				report.SeasonalMaxStreak = report.Streak
			}

			if report.ActivityCount > 100 {
				report.ActivityCount = 1
				report.CenturionCycles++
			}

			report.LastReportDate = now
			name = report.Name
		}
	} else {
		name = reportName("", name)
		if isSideQuest {
			// A side quest must never create a profile: that would bypass the
			// registration/job requirement and seed an active day (Streak=1,
			// ActivityCount=1) without any main report. Fail closed before any
			// mutation.
			return fmt.Sprintf("⚠️ *Belum terdaftar*\n%s, mulai dengan `/lapor` dulu.", name), nil
		}
		report = &domain.Report{
			UserID:                userID,
			Name:                  name,
			Streak:                1,
			ActivityCount:         1,
			SeasonalActivityCount: 1,
			SeasonalMaxStreak:     1,
			LastReportDate:        now,
			MaxStreak:             0,
			SeasonalPoints:        0,
			Achievements:          "",
			SeasonalAchievements:  "",
			ComebackStreak:        1,
			InactiveDays:          0,
			StreakFreezes:         1,
		}
	}

	if report.MaxStreak == 0 {
		report.MaxStreak = 1
	}
	oldSeasonRank := domain.GetSeasonRank(report.SeasonalPoints)

	newRecord := false
	if isFullReport && report.Streak > report.MaxStreak {
		report.MaxStreak = report.Streak
		if report.Streak > 1 {
			newRecord = true
		}
	}

	basePoints := baseReportPoints
	weeklyStreakBonus := 0
	dailyStreakBonus := 0
	seasonalFirstBonus := 0
	newcomerBonus := 0
	catchUpBonus := 0
	if isFullReport {
		weeklyStreakBonus = cappedStreakBonus(int64(report.Streak)-1, weeklyStreakBonusCap, weeklyStreakBonusPerStep)
		weeklyStreakBonus = applyDiminishingReturns(weeklyStreakBonus, report.Streak)
		dailyStreak := uc.computeDailyStreak(ctx, userID, today)
		dailyStreakBonus = cappedStreakBonus(int64(dailyStreak)-1, dailyStreakBonusCap, dailyStreakBonusPerStep)
		if report.SeasonalActivityCount == 1 {
			seasonalFirstBonus = seasonalFirstReportBonus
		}
		newcomerBonus = computeNewcomerBonus(report.ActivityCount)
		catchUpBonus = computeSeasonCatchUpBonus(report.SeasonalActivityCount)
	}
	if isSideQuest {
		if opts.sideQuestPoints > 0 {
			basePoints = opts.sideQuestPoints
		} else {
			basePoints = sideQuestFallbackPoints // fallback for callers that don't pass difficulty points
		}
		weeklyStreakBonus = 0
		dailyStreakBonus = 0
		seasonalFirstBonus = 0
		newcomerBonus = 0
		catchUpBonus = 0
		report.SeasonalSideQuests += opts.sideQuestCount
	}
	// streakBonus is the additive sum of weekly + daily components. Weekly
	// per-step (2) > daily per-step (1), and both caps apply, so the weekly
	// bonus is always the larger contributor and the two stack when both
	// streaks are active.
	streakBonus := weeklyStreakBonus + dailyStreakBonus
	reportPoints := basePoints + streakBonus + seasonalFirstBonus + newcomerBonus + catchUpBonus
	if isRepeatReport && !isSideQuest {
		reportPoints = reportPoints / 2
	}
	report.SeasonalPoints += reportPoints

	activityForParse := opts.activityText
	if workout != nil {
		activityForParse += " " + workout.Title
		for _, ex := range workout.Exercises {
			activityForParse += " " + ex
		}
	}
	attributesActive := hasSelectedJob(report)
	var statGains []string
	chosenAttribute := ""
	if attributesActive {
		// A report grants attribute points fairly. Non-Mage jobs get exactly
		// one attribute per report (the job specialty or the keyword match).
		// Mage gets 1-2 attributes randomly from the matched set, giving
		// them diversity while preventing them from outpacing specialists.
		attrs, _ := domain.ResolveReportAttributes(activityForParse, report.JobClass)
		chosenAttrs := selectMageAttributes(attrs, report.JobClass,
			attributeSelectionSeed(userID, activityKind, today.Format(time.DateOnly), dailyCount+1, activityForParse))
		if len(chosenAttrs) > 0 {
			chosenAttribute = string(chosenAttrs[0])
		}
		statGains = applyAttributeGains(report, chosenAttrs, AttributeGainPerReport)
	}

	var newAchievements []domain.Achievement
	var comebackAchievements []domain.ComebackAchievement
	var partialAchievements []domain.PartialAchievement
	pointsGained := 0

	if isFullReport && !isSideQuest {
		newAchievements = domain.CheckNewSeasonAchievements(report)
		for _, ach := range newAchievements {
			report.SeasonalAchievements = domain.AddAchievement(report.SeasonalAchievements, ach.ID)
			if !domain.HasAchievement(report.Achievements, ach.ID) {
				report.Achievements = domain.AddAchievement(report.Achievements, ach.ID)
			}
			report.SeasonalPoints += ach.Points
			pointsGained += ach.Points
		}

		comebackAchievements = domain.CheckComebackAchievements(report)
		for _, ach := range comebackAchievements {
			report.Achievements = domain.AddAchievement(report.Achievements, ach.ID)
			report.SeasonalPoints += ach.Points
			pointsGained += ach.Points
		}

		// Partial achievements: 25% points at 75% progress
		partialAchievements = domain.CheckPartialAchievements(report)
		for _, ach := range partialAchievements {
			report.Achievements = domain.AddAchievement(report.Achievements, ach.ID)
			report.SeasonalPoints += ach.Points
			pointsGained += ach.Points
		}
	}

	freezeAwarded := false
	if isFullReport && !isSideQuest {
		for _, ach := range newAchievements {
			if ach.ID == "streak_4" && report.StreakFreezes < 2 {
				report.StreakFreezes++
				freezeAwarded = true
			}
		}
	}

	newSeasonRank := domain.GetSeasonRank(report.SeasonalPoints)
	seasonRankUp := newSeasonRank.Tier > oldSeasonRank.Tier
	totalPointsGained := reportPoints + pointsGained

	if err := uc.upsertReportWithActivity(ctx, report, reportActivityEventInput{
		activityDate:        today,
		kind:                activityKind,
		occurredAt:          now,
		pointsDelta:         totalPointsGained,
		regularCountDelta:   boolToInt(!isSideQuest),
		sideQuestCountDelta: opts.sideQuestCount,
		activityText:        goalActivityTextWithFallback(workout, opts.activityText),
		jobClass:            report.JobClass,
		walkSteps:           opts.walkSteps,
		walkDistanceKm:      opts.walkDistanceKm,
		attribute:           chosenAttribute,
	}); err != nil {
		return "", err
	}
	// Walk steps: the step count is accumulated onto activity_logs
	// (walk_steps) for the walk leaderboard and the user's profile totals.
	// Regular /lapor jalan kaki and the easy walk side quest both credit the
	// ledger; cancel reverses the latest entry. Best-effort so the report
	// never fails for a steps error.
	if opts.walkSteps > 0 {
		if wa, ok := uc.repo.(walkActivityRepository); ok {
			_ = wa.AddWalkSteps(ctx, userID, today, opts.walkSteps)
		}
		report.WalkStepsTotal += opts.walkSteps
		report.SeasonalWalkSteps += opts.walkSteps
		_ = uc.repo.UpsertReport(ctx, report)
	}
	goalCompleted := false
	if !isSideQuest {
		goalCompleted, err = NewGoalUsecase(uc.repo).RecordActivity(ctx, userID, now, goalActivityTextWithFallback(workout, opts.activityText))
		if err != nil {
			return "", err
		}
	}

	isComeback := isFullReport && report.InactiveDays > 3 && report.Streak == 1
	var response string

	if isComeback {
		response = fmt.Sprintf("🎉 *Welcome back, %s*\nAbsen %d hari · streak mulai dari 1", name, report.InactiveDays)
		response += fmt.Sprintf("\n\n🗓️ Total hari aktif %d", report.ActivityCount)
		if report.JobClass != "" {
			response += fmt.Sprintf("\n🧭 %s", domain.JobClassName(report.JobClass))
		}
		gained := reportPoints
		if totalPointsGained > gained {
			gained = totalPointsGained
		}
		response += fmt.Sprintf("\n\n⭐ +%d poin · season %d", gained, report.SeasonalPoints)

		response += "\n\n🔥 *Comeback Challenge*"
		if nextComebackAch := uc.getNextComebackTarget(report); nextComebackAch != nil {
			response += fmt.Sprintf("\nTarget %d minggu untuk \"%s\"", nextComebackAch.MinComebackStreak, nextComebackAch.Name)
		} else {
			response += "\nBangun streak-mu kembali minggu ini."
		}
	} else {
		title := "Laporan diterima"
		if isSideQuest {
			title = "Side quest diterima"
		} else if isRepeatReport && dailyCount > 0 {
			title = fmt.Sprintf("Laporan ke-%d diterima", dailyCount+1)
		}

		cyclePrefix := ""
		if report.CenturionCycles > 0 {
			cyclePrefix = fmt.Sprintf("C%d · ", report.CenturionCycles+1)
		}

		response = fmt.Sprintf("✅ *%s*\n", title)
		response += fmt.Sprintf("%s%s\n", cyclePrefix, name)
		if !isSideQuest {
			response += fmt.Sprintf("📅 Hari aktif %d · streak %d minggu", report.ActivityCount, report.Streak)
		}

		// Only the final point result is shown; the per-component breakdown
		// (base / weekly / daily / seasonal / repeat ½) stays hidden.
		gained := reportPoints
		if totalPointsGained > gained {
			gained = totalPointsGained
		}
		response += fmt.Sprintf("\n\n⭐ +%d poin · season %d", gained, report.SeasonalPoints)
		if len(statGains) > 0 {
			response += fmt.Sprintf("\n💪 %s", strings.Join(statGains, " · "))
		}
		if report.JobClass != "" {
			response += fmt.Sprintf("\n🧭 %s", domain.JobClassName(report.JobClass))
		}
		if opts.walkSteps > 0 {
			response += "\n🚶 " + formatWalkCreditID(opts.walkSteps, opts.walkDistanceKm) +
				fmt.Sprintf(" · total %s", domain.FormatStepsID(report.WalkStepsTotal))
		}
		if !attributesActive {
			response += "\n\nℹ️ *Atribut belum aktif*\nPilih Job di lapor-bot.web.id agar atribut naik."
		}
	}

	if isFullReport && report.ActivityCount == 1 && report.CenturionCycles > 0 && !isComeback {
		response = fmt.Sprintf("🔥 *Siklus %d dimulai*\nHari pertama setelah 100 hari.\n\n", report.CenturionCycles+1) + response
	} else if isFullReport && report.ActivityCount == 100 {
		response = fmt.Sprintf("🎊 *Hari ke-100!*\n%s resmi menyandang Centurion.\n\n", name) + response
	}

	if workout != nil {
		response += "\n\n" + uc.formatWorkout(workout)
	}

	if streakFreezeUsed {
		response += fmt.Sprintf("\n\n❄️ Streak Freeze dipakai · sisa %d", report.StreakFreezes)
	}

	if newRecord {
		response += fmt.Sprintf("\n\n🏆 Rekor streak baru · %d minggu", report.MaxStreak)
	}

	if goalCompleted {
		response += "\n\n🎯 *Goal minggu ini tercapai*"
		if uc.goalNotifier != nil {
			goalsCompleted := 1
			if report.GoalsCompleted > 0 {
				goalsCompleted = report.GoalsCompleted + 1
			}
			uc.goalNotifier(ctx, userID, name, "", 0, goalsCompleted)
		}
	}

	if seasonRankUp {
		response += fmt.Sprintf("\n\n🏹 *Rank naik* · %s → %s", oldSeasonRank.Name, newSeasonRank.Name)
	}

	if len(newAchievements)+len(comebackAchievements)+len(partialAchievements) > 0 {
		response += "\n\n🏅 *Badge baru*"
		for _, ach := range newAchievements {
			response += fmt.Sprintf("\n%s %s +%d", ach.DisplayEmoji, ach.Name, ach.Points)
		}
		for _, ach := range comebackAchievements {
			response += fmt.Sprintf("\n%s %s +%d", ach.DisplayEmoji, ach.Name, ach.Points)
		}
		for _, ach := range partialAchievements {
			response += fmt.Sprintf("\n🎯 %s +%d", ach.Name, ach.Points)
		}

		if freezeAwarded {
			response += fmt.Sprintf("\n\n❄️ Bonus Streak Freeze · total %d", report.StreakFreezes)
		}

		response += "\n\n🌐 lapor-bot.web.id"
	}

	return AppendMotivation(response), nil
}

func (uc *ReportActivityUsecase) ExecuteYesterday(ctx context.Context, userID, name string, workout *domain.HevyWorkout) (string, error) {
	now := time.Now()
	return uc.executePast(ctx, userID, name, "", workout, domain.WalkReport{}, domain.GetToday(now).AddDate(0, 0, -1), now)
}

// ExecuteYesterdayWithMessage handles "/lapor-kemarin [DD-MM-YYYY] aktivitas".
// The optional date token backfills any of the last 7 days (not today);
// without a date token the target defaults to yesterday for backward
// compatibility. Walk validation mirrors the main /lapor flow, including
// the duration fallthrough ("jalan 30 menit" stays a regular report).
func (uc *ReportActivityUsecase) ExecuteYesterdayWithMessage(ctx context.Context, userID, name, message string, workout *domain.HevyWorkout) (string, error) {
	now := time.Now()
	today := domain.GetToday(now)
	targetDate, activityText, errText := parseBackfillDate(message, today)
	if errText != "" {
		return errText, nil
	}
	exampleDate := today.AddDate(0, 0, -1).Format(backfillDateLayout)
	if domain.HasWalkKeyword(activityText) {
		if walk, ok := domain.ParseWalkReportDetail(activityText); ok {
			return uc.executePast(ctx, userID, name, activityText, workout, walk, targetDate, now)
		}
		candidate := domain.WalkCandidateSteps(activityText)
		lowerMsg := strings.ToLower(activityText)
		isDuration := strings.Contains(lowerMsg, "menit") || strings.Contains(lowerMsg, "jam") || strings.Contains(lowerMsg, "detik") || strings.Contains(lowerMsg, "minute") || strings.Contains(lowerMsg, "hour")
		if candidate > 0 && candidate < domain.MinWalkSteps {
			if isDuration {
				return uc.executePast(ctx, userID, name, activityText, workout, domain.WalkReport{}, targetDate, now)
			}
			return fmt.Sprintf("⚠️ *Langkah di bawah minimum*\nKamu menulis %s langkah, minimal %s.\nCoba: `/lapor-kemarin %s jalan kaki 5000`", domain.FormatStepsID(candidate), domain.FormatStepsID(domain.MinWalkSteps), exampleDate), nil
		}
		if candidate > domain.MaxWalkStepsPerReport {
			return fmt.Sprintf("⚠️ *Langkah terlalu banyak*\nKamu menulis %s langkah, maksimal %s.\nContoh: `/lapor-kemarin %s jalan kaki 12.500`", domain.FormatStepsID(candidate), domain.FormatStepsID(domain.MaxWalkStepsPerReport), exampleDate), nil
		}
		if candidate == 0 && isDuration {
			return uc.executePast(ctx, userID, name, activityText, workout, domain.WalkReport{}, targetDate, now)
		}
		return fmt.Sprintf("⚠️ *Jumlah langkah belum ada*\nTulis langkah atau jarak setelah kata jalan:\n`/lapor-kemarin %s jalan kaki 5000`\n`/lapor-kemarin %s jalan kaki 2,5 km`\n`/lapor-kemarin %s jalan kaki 8000 langkah 6,2 km`\nMinimal 100 langkah, maksimal 250.000.", exampleDate, exampleDate, exampleDate), nil
	}
	return uc.executePast(ctx, userID, name, activityText, workout, domain.WalkReport{}, targetDate, now)
}

const backfillDateLayout = "02-01-2006"

// MaxBackfillDays is how many previous days /lapor-kemarin may target,
// counted back from today (today-7 .. today-1 inclusive).
const MaxBackfillDays = 7

// parseBackfillDate reads an optional leading DD-MM-YYYY token from a
// /lapor-kemarin message. Returns the target date, the remaining message
// (date token removed), and a user-facing error text when the date is
// malformed or outside the 7-day window. A message whose first token is
// not date-like defaults to yesterday (old format kept working).
func parseBackfillDate(message string, today time.Time) (targetDate time.Time, activityText string, errText string) {
	trimmed := strings.TrimSpace(message)
	fields := strings.Fields(trimmed)
	// Skip a leading command token so "#lapor-kemarin 20-12-2026 gym" and
	// "20-12-2026 gym" (HTTP handler) parse the same way.
	start := 0
	if len(fields) > 0 {
		first := strings.ToLower(fields[0])
		if first == "/lapor-kemarin" || first == "#lapor-kemarin" {
			start = 1
		}
	}
	rest := strings.Join(fields[start:], " ")
	if start >= len(fields) {
		return today.AddDate(0, 0, -1), rest, ""
	}
	// Scan every remaining token for a strict DD-MM-YYYY date so both
	// "/lapor-kemarin 20-12-2026 lari" and the position-flexible
	// "lari /lapor-kemarin 20-12-2026" (command already stripped by the
	// WA router) land on the intended day instead of silently yesterday.
	dateIdx := -1
	var parsed time.Time
	for i := start; i < len(fields); i++ {
		token := strings.TrimRight(fields[i], ",.;")
		if p, ok := parseBackfillDateToken(token); ok {
			dateIdx = i
			parsed = p
			break
		}
	}
	if dateIdx == -1 {
		if looksLikeBackfillDate(strings.TrimRight(fields[start], ",.;")) {
			return time.Time{}, "", fmt.Sprintf("⚠️ *Format tanggal salah*\nTulis tanggal seperti `20-12-2026` (DD-MM-YYYY):\n`/lapor-kemarin 20-12-2026 lari pagi`\nTanpa tanggal, laporan masuk untuk kemarin.")
		}
		return today.AddDate(0, 0, -1), rest, ""
	}
	remaining := make([]string, 0, len(fields)-start-1)
	remaining = append(remaining, fields[start:dateIdx]...)
	remaining = append(remaining, fields[dateIdx+1:]...)
	rest = strings.Join(remaining, " ")
	// Parse at midday UTC so GetToday's cutoff shift can never move the
	// intended calendar date.
	target := domain.GetToday(time.Date(parsed.Year(), parsed.Month(), parsed.Day(), 12, 0, 0, 0, time.UTC))
	if target.Equal(today) {
		return time.Time{}, "", "⚠️ *Tanggal hari ini*\nUntuk laporan hari ini pakai `/lapor`.\n`/lapor-kemarin` hanya untuk 7 hari sebelumnya."
	}
	if target.After(today) {
		return time.Time{}, "", "⚠️ *Tanggal di masa depan*\n`/lapor-kemarin` hanya untuk 7 hari sebelumnya, contoh:\n`/lapor-kemarin 20-12-2026 lari pagi`"
	}
	earliest := today.AddDate(0, 0, -MaxBackfillDays)
	if target.Before(earliest) {
		return time.Time{}, "", fmt.Sprintf("⚠️ *Sudah lewat 7 hari*\nTanggal %s tidak bisa dilaporkan lagi.\n`/lapor-kemarin` hanya untuk %s sampai %s.", target.Format(backfillDateLayout), earliest.Format(backfillDateLayout), today.AddDate(0, 0, -1).Format(backfillDateLayout))
	}
	return target, rest, ""
}

func parseBackfillDateToken(token string) (time.Time, bool) {
	parsed, err := time.Parse(backfillDateLayout, token)
	if err != nil {
		return time.Time{}, false
	}
	return parsed, true
}

// looksLikeBackfillDate reports whether token is shaped like a date attempt
// in day-first or ISO order ("20/12/2026", "2026-12-20", "32-13-2026")
// rather than plain activity text ("0812345678", "12.500").
func looksLikeBackfillDate(token string) bool {
	parts := strings.FieldsFunc(token, func(r rune) bool {
		return r == '-' || r == '/' || r == '.'
	})
	if len(parts) != 3 {
		return false
	}
	for _, part := range parts {
		if len(part) == 0 {
			return false
		}
		for _, r := range part {
			if r < '0' || r > '9' {
				return false
			}
		}
	}
	// Day-first with a 2-4 digit year, or ISO order with a 4-digit year.
	return (len(parts[0]) <= 2 && len(parts[1]) <= 2 && len(parts[2]) >= 2 && len(parts[2]) <= 4) ||
		(len(parts[0]) == 4 && len(parts[1]) <= 2 && len(parts[2]) <= 2)
}

// formatWalkCreditID renders the credited walk line shared by /lapor and
// /lapor-kemarin replies: steps, plus the reported distance when given.
func formatWalkCreditID(steps int, distanceKm float64) string {
	text := fmt.Sprintf("%s langkah", domain.FormatStepsID(steps))
	if distanceKm > 0 {
		text += fmt.Sprintf(" · %s km", domain.FormatKmID(distanceKm))
	}
	return text
}

func (uc *ReportActivityUsecase) executePast(ctx context.Context, userID, name, activityText string, workout *domain.HevyWorkout, walk domain.WalkReport, targetDate time.Time, now time.Time) (string, error) {
	lock := uc.userLock(userID)
	lock.Lock()
	defer lock.Unlock()

	report, err := uc.repo.GetReport(ctx, userID)
	if err != nil {
		return "", err
	}

	today := domain.GetToday(now)
	// Pin the target to midday UTC. Midnight would shift back a day
	// wherever GetToday's cutoff is applied later (LastReportDate reads,
	// goal logging, ISO week math); midday reads back as the intended
	// calendar date everywhere, and Format(DateOnly) stays correct.
	targetDate = time.Date(targetDate.Year(), targetDate.Month(), targetDate.Day(), 12, 0, 0, 0, time.UTC)
	walkSteps := walk.Steps

	dailyCount, err := uc.getDailyActivityCount(ctx, userID, targetDate, domain.ActivityKindRegularReport)
	if err != nil {
		return "", err
	}
	if dailyCount >= MaxDailyReports {
		displayName := name
		if report != nil {
			displayName = report.Name
		}
		return fmt.Sprintf("⚠️ *Batas laporan tanggal ini tercapai*\n%s sudah %dx laporan untuk %s.", displayName, MaxDailyReports, targetDate.Format(backfillDateLayout)), nil
	}
	// Same one-active-day invariant as /lapor: the first report for the
	// target date counts the active day; the 2nd/3rd are repeats (halved
	// points, no counters) instead of a second active day. Fail closed
	// like the main flow: if LastReportDate already is the target date
	// while the ledger count is 0, treat it as a repeat too.
	isFullReport := dailyCount == 0
	if isFullReport && report != nil &&
		domain.GetToday(report.LastReportDate).Format(time.DateOnly) == targetDate.Format(time.DateOnly) {
		isFullReport = false
	}

	streakFreezeUsed := false

	if report != nil && !isFullReport {
		// Repeat backfill: never touch counters or streaks.
		storedName := report.Name
		name = reportName(storedName, name)
		if isUnknownName(storedName) && strings.TrimSpace(storedName) != name {
			report.Name = name
			_ = uc.repo.UpsertReport(ctx, report)
		} else {
			name = report.Name
		}
	} else if report != nil {
		storedName := report.Name
		name = reportName(storedName, name)
		shouldUpdateStoredName := isUnknownName(storedName) && strings.TrimSpace(storedName) != name
		if shouldUpdateStoredName {
			report.Name = name
		}

		lastReportDate := domain.GetToday(report.LastReportDate)
		if targetDate.Format(time.DateOnly) > lastReportDate.Format(time.DateOnly) {
			// Forward backfill (target is the newest active day): advance
			// streak by ISO weeks between last report and target, exactly
			// like the old yesterday-only flow, and move LastReportDate
			// to the target date.
			currentWeekStart := domain.GetStartOfISOWeek(targetDate)
			lastWeekStart := domain.GetStartOfISOWeek(lastReportDate)
			weeksSinceLastReport := int(math.Round(currentWeekStart.Sub(lastWeekStart).Hours() / (24 * 7)))

			if currentWeekStart.Equal(lastWeekStart) {
			} else if weeksSinceLastReport == 1 {
				report.Streak++
				report.ComebackStreak++
			} else if weeksSinceLastReport == 2 && report.StreakFreezes > 0 {
				report.StreakFreezes--
				report.Streak++
				report.ComebackStreak++
				streakFreezeUsed = true
			} else {
				// Keep the old yesterday-flow formula (today-based) so
				// comeback thresholds behave exactly as before.
				report.InactiveDays = int(math.Round(today.Sub(lastReportDate).Hours()/24)) - 1
				report.ComebackStreak = 1
				report.Streak = 1
			}
			report.LastReportDate = targetDate
		}
		// targetDate <= lastReportDate: backfill into an earlier gap. The
		// day still counts as active (counters below) but streak and
		// LastReportDate keep pointing at the newest report — rewriting
		// them backwards would corrupt later streak math.
		report.ActivityCount++
		report.SeasonalActivityCount++
		if report.Streak > report.SeasonalMaxStreak {
			report.SeasonalMaxStreak = report.Streak
		}

		if report.ActivityCount > 100 {
			report.ActivityCount = 1
			report.CenturionCycles++
		}

		name = report.Name
	} else {
		name = reportName("", name)
		report = &domain.Report{
			UserID:                userID,
			Name:                  name,
			Streak:                1,
			ActivityCount:         1,
			SeasonalActivityCount: 1,
			SeasonalMaxStreak:     1,
			LastReportDate:        targetDate,
			MaxStreak:             0,
			SeasonalPoints:        0,
			Achievements:          "",
			SeasonalAchievements:  "",
			ComebackStreak:        1,
			InactiveDays:          0,
			StreakFreezes:         1,
		}
	}

	if report.MaxStreak == 0 {
		report.MaxStreak = 1
	}

	newRecord := false
	if isFullReport && report.Streak > report.MaxStreak {
		report.MaxStreak = report.Streak
		if report.Streak > 1 {
			newRecord = true
		}
	}

	basePoints := 5
	weeklyStreakBonus := 0
	seasonalFirstBonus := 0
	if isFullReport && report.Streak > 1 {
		// Backfill reports earn ½ XP: halve the (already capped) weekly
		// streak bonus so inflation stays bounded here too.
		weeklyStreakBonus = cappedStreakBonus(int64(report.Streak)-1, weeklyStreakBonusCap, weeklyStreakBonusPerStep) / 2
		if weeklyStreakBonus < 0 {
			weeklyStreakBonus = 0
		}
	}
	if isFullReport && report.SeasonalActivityCount == 1 {
		seasonalFirstBonus = 2
	}
	streakBonus := weeklyStreakBonus
	reportPoints := basePoints + streakBonus + seasonalFirstBonus
	if !isFullReport {
		// Repeat backfill mirrors /lapor repeats: halved base points.
		reportPoints = basePoints / 2
	}
	report.SeasonalPoints += reportPoints

	activityForParse := activityText
	if workout != nil {
		activityForParse += " " + workout.Title
		for _, ex := range workout.Exercises {
			activityForParse += " " + ex
		}
	}
	attributesActive := hasSelectedJob(report)
	var statGains []string
	chosenAttribute := ""
	if attributesActive {
		// A report grants attribute points fairly. Non-Mage jobs get exactly
		// one attribute per report (the job specialty or the keyword match).
		// Mage gets 1-2 attributes randomly from the matched set, giving
		// them diversity while preventing them from outpacing specialists.
		attrs, _ := domain.ResolveReportAttributes(activityForParse, report.JobClass)
		chosenAttrs := selectMageAttributes(attrs, report.JobClass,
			attributeSelectionSeed(userID, domain.ActivityKindRegularReport, targetDate.Format(time.DateOnly), dailyCount+1, activityForParse))
		if len(chosenAttrs) > 0 {
			chosenAttribute = string(chosenAttrs[0])
		}
		statGains = applyAttributeGains(report, chosenAttrs, AttributeGainPerReport)
	}

	// Achievements are full-report only, mirroring /lapor repeats.
	var newAchievements []domain.Achievement
	var comebackAchievements []domain.ComebackAchievement
	var partialAchievements []domain.PartialAchievement
	pointsGained := 0
	if isFullReport {
		newAchievements = domain.CheckNewSeasonAchievements(report)
		for _, ach := range newAchievements {
			report.SeasonalAchievements = domain.AddAchievement(report.SeasonalAchievements, ach.ID)
			if !domain.HasAchievement(report.Achievements, ach.ID) {
				report.Achievements = domain.AddAchievement(report.Achievements, ach.ID)
			}
			report.SeasonalPoints += ach.Points
			pointsGained += ach.Points
		}

		comebackAchievements = domain.CheckComebackAchievements(report)
		for _, ach := range comebackAchievements {
			report.Achievements = domain.AddAchievement(report.Achievements, ach.ID)
			report.SeasonalPoints += ach.Points
			pointsGained += ach.Points
		}

		// Partial achievements: 25% points at 75% progress
		partialAchievements = domain.CheckPartialAchievements(report)
		for _, ach := range partialAchievements {
			report.Achievements = domain.AddAchievement(report.Achievements, ach.ID)
			report.SeasonalPoints += ach.Points
			pointsGained += ach.Points
		}
	}

	freezeAwarded := false
	if isFullReport {
		for _, ach := range newAchievements {
			if ach.ID == "streak_4" && report.StreakFreezes < 2 {
				report.StreakFreezes++
				freezeAwarded = true
			}
		}
	}

	totalPointsGained := reportPoints + pointsGained

	if err := uc.upsertReportWithActivity(ctx, report, reportActivityEventInput{
		activityDate:        targetDate,
		kind:                domain.ActivityKindRegularReport,
		occurredAt:          now,
		pointsDelta:         totalPointsGained,
		regularCountDelta:   1,
		sideQuestCountDelta: 0,
		activityText:        goalActivityTextWithFallback(workout, activityText),
		jobClass:            report.JobClass,
		walkSteps:           walkSteps,
		walkDistanceKm:      walk.DistanceKm,
		attribute:           chosenAttribute,
	}); err != nil {
		return "", err
	}
	// Walk steps are credited ONLY here, on the accepted path, after the
	// report is persisted. Rejections above (limit reached for the target
	// date) return before this point, so a rejected /lapor-kemarin can
	// never credit steps. Mirrors the main /lapor flow: best-effort so the
	// report never fails for a steps error.
	if walkSteps > 0 {
		if wa, ok := uc.repo.(walkActivityRepository); ok {
			_ = wa.AddWalkSteps(ctx, userID, targetDate, walkSteps)
		}
		report.WalkStepsTotal += walkSteps
		report.SeasonalWalkSteps += walkSteps
		_ = uc.repo.UpsertReport(ctx, report)
	}
	goalCompleted, err := NewGoalUsecase(uc.repo).RecordActivity(ctx, userID, targetDate, goalActivityTextWithFallback(workout, activityText))
	if err != nil {
		return "", err
	}

	isComeback := isFullReport && report.InactiveDays > 3 && report.Streak == 1
	var response string

	if isComeback {
		response = fmt.Sprintf("🎉 *Welcome back, %s*\nAbsen %d hari · streak mulai dari 1", name, report.InactiveDays)
		response += fmt.Sprintf("\n\n🗓️ Total hari aktif %d", report.ActivityCount)
		if report.JobClass != "" {
			response += fmt.Sprintf("\n🧭 %s", domain.JobClassName(report.JobClass))
		}
		gained := reportPoints
		if totalPointsGained > gained {
			gained = totalPointsGained
		}
		response += fmt.Sprintf("\n\n⭐ +%d poin · season %d", gained, report.SeasonalPoints)

		response += "\n\n🔥 *Comeback Challenge*"
		if nextComebackAch := uc.getNextComebackTarget(report); nextComebackAch != nil {
			response += fmt.Sprintf("\nTarget %d minggu untuk \"%s\"", nextComebackAch.MinComebackStreak, nextComebackAch.Name)
		} else {
			response += "\nBangun streak-mu kembali minggu ini."
		}
	} else {
		cyclePrefix := ""
		if report.CenturionCycles > 0 {
			cyclePrefix = fmt.Sprintf("C%d · ", report.CenturionCycles+1)
		}

		// Only the final point result is shown; the per-component breakdown is
		// intentionally hidden from the user-facing message.
		gained := reportPoints
		if totalPointsGained > gained {
			gained = totalPointsGained
		}

		title := "Laporan kemarin diterima"
		if targetDate.Format(time.DateOnly) != today.AddDate(0, 0, -1).Format(time.DateOnly) {
			title = fmt.Sprintf("Laporan %s diterima", targetDate.Format(backfillDateLayout))
		}
		if !isFullReport {
			title = fmt.Sprintf("Laporan ke-%d (%s) diterima", dailyCount+1, targetDate.Format(backfillDateLayout))
		}
		response = fmt.Sprintf("✅ *%s*\n", title)
		response += fmt.Sprintf("%s%s\n", cyclePrefix, name)
		response += fmt.Sprintf("📅 Hari aktif %d · streak %d minggu\n", report.ActivityCount, report.Streak)
		response += fmt.Sprintf("⭐ +%d poin · season %d", gained, report.SeasonalPoints)
		if len(statGains) > 0 {
			response += fmt.Sprintf("\n💪 %s", strings.Join(statGains, " · "))
		}
		if report.JobClass != "" {
			response += fmt.Sprintf("\n🧭 %s", domain.JobClassName(report.JobClass))
		}
		if walkSteps > 0 {
			response += "\n🚶 " + formatWalkCreditID(walkSteps, walk.DistanceKm) +
				fmt.Sprintf(" · total %s", domain.FormatStepsID(report.WalkStepsTotal))
		}
	}
	if !attributesActive {
		response += "\n\nℹ️ *Atribut belum aktif*\nPilih Job di lapor-bot.web.id agar atribut naik."
	}

	if report.ActivityCount == 1 && report.CenturionCycles > 0 && !isComeback {
		response = fmt.Sprintf("🔥 *Siklus %d dimulai*\nHari pertama setelah 100 hari.\n\n", report.CenturionCycles+1) + response
	} else if report.ActivityCount == 100 {
		response = fmt.Sprintf("🎊 *Hari ke-100!*\n%s resmi menyandang Centurion.\n\n", name) + response
	}

	if workout != nil {
		response += "\n\n" + uc.formatWorkout(workout)
	}

	if streakFreezeUsed {
		response += fmt.Sprintf("\n\n❄️ Streak Freeze dipakai · sisa %d", report.StreakFreezes)
	}

	if newRecord {
		response += fmt.Sprintf("\n\n🏆 Rekor streak baru · %d minggu", report.MaxStreak)
	}

	if goalCompleted {
		response += "\n\n🎯 *Goal minggu ini tercapai*"
		if uc.goalNotifier != nil {
			goalsCompleted := 1
			if report.GoalsCompleted > 0 {
				goalsCompleted = report.GoalsCompleted + 1
			}
			uc.goalNotifier(ctx, userID, name, "", 0, goalsCompleted)
		}
	}

	if len(newAchievements)+len(comebackAchievements)+len(partialAchievements) > 0 {
		response += "\n\n🏅 *Badge baru*"
		for _, ach := range newAchievements {
			response += fmt.Sprintf("\n%s %s +%d", ach.DisplayEmoji, ach.Name, ach.Points)
		}
		for _, ach := range comebackAchievements {
			response += fmt.Sprintf("\n%s %s +%d", ach.DisplayEmoji, ach.Name, ach.Points)
		}
		for _, ach := range partialAchievements {
			response += fmt.Sprintf("\n🎯 %s +%d", ach.Name, ach.Points)
		}

		if freezeAwarded {
			response += fmt.Sprintf("\n\n❄️ Bonus Streak Freeze · total %d", report.StreakFreezes)
		}

		response += "\n\n🌐 lapor-bot.web.id"
	}

	return AppendMotivation(response), nil
}

func (uc *ReportActivityUsecase) getDailyActivityCount(ctx context.Context, userID string, date time.Time, kind string) (int, error) {
	if repo, ok := uc.repo.(typedActivityRepository); ok {
		return repo.GetDailyActivityCountByKind(ctx, userID, date, kind)
	}
	return uc.repo.GetDailyActivityCount(ctx, userID, date)
}

type reportActivityEventInput struct {
	activityDate        time.Time
	kind                string
	occurredAt          time.Time
	pointsDelta         int
	regularCountDelta   int
	sideQuestCountDelta int
	activityText        string
	jobClass            string
	walkSteps           int
	walkDistanceKm      float64
	// attribute is the chosen attribute granted by this report ("" when the
	// user has no job). Recorded in event metadata so a future cancellation
	// can reverse the exact attribute gain instead of guessing.
	attribute string
}

func (uc *ReportActivityUsecase) upsertReportWithActivity(ctx context.Context, report *domain.Report, input reportActivityEventInput) error {
	if repo, ok := uc.repo.(eventActivityRepository); ok && ReportEventLedgerEnabled(input.occurredAt) {
		seasonNumber, _ := GetCurrentSessionInfo(input.occurredAt)
		metadata := "{}"
		meta := make(map[string]any, 2)
		if input.walkSteps > 0 {
			meta["walk_steps"] = input.walkSteps
		}
		if input.walkDistanceKm > 0 {
			meta["walk_distance_km"] = input.walkDistanceKm
		}
		if input.attribute != "" {
			meta["attr"] = input.attribute
		}
		if len(meta) > 0 {
			if b, err := json.Marshal(meta); err == nil {
				metadata = string(b)
			}
		}
		event := domain.ReportActivityEvent{
			EventID:             reportActivityEventID(report.UserID, input.kind, input.activityDate, input.occurredAt, input.pointsDelta, input.regularCountDelta, input.sideQuestCountDelta),
			UserID:              report.UserID,
			SeasonNumber:        seasonNumber,
			Kind:                input.kind,
			ActivityDate:        input.activityDate,
			OccurredAt:          input.occurredAt,
			PointsDelta:         input.pointsDelta,
			RegularCountDelta:   input.regularCountDelta,
			SideQuestCountDelta: input.sideQuestCountDelta,
			RuleVersion:         1,
			Source:              "whatsapp",
			ActivityText:        input.activityText,
			JobClass:            input.jobClass,
			MetadataJSON:        metadata,
		}
		return repo.UpsertReportWithActivityEvent(ctx, report, event)
	}
	if repo, ok := uc.repo.(typedActivityRepository); ok {
		return repo.UpsertReportWithActivityKind(ctx, report, input.activityDate, input.kind)
	}
	return uc.repo.UpsertReportWithActivity(ctx, report, input.activityDate)
}

// ReportEventLedgerEnabled gates the Season 2 ledger/projection dual-write.
// Schema can be deployed earlier, but event capture starts on the configured
// date in WIB so we avoid partial-day data.
func ReportEventLedgerEnabled(now time.Time) bool {
	loc := time.FixedZone("WIB", 7*3600)
	start := time.Date(ReportEventLedgerYear, ReportEventLedgerMonth, ReportEventLedgerDay, 0, 0, 0, 0, loc)
	return !now.In(loc).Before(start)
}

func reportActivityEventID(userID, kind string, activityDate, occurredAt time.Time, pointsDelta, regularCountDelta, sideQuestCountDelta int) string {
	seed := fmt.Sprintf("%s|%s|%s|%s|%d|%d|%d",
		userID,
		kind,
		activityDate.Format(time.DateOnly),
		occurredAt.UTC().Format(time.RFC3339Nano),
		pointsDelta,
		regularCountDelta,
		sideQuestCountDelta,
	)
	sum := sha256.Sum256([]byte(seed))
	return hex.EncodeToString(sum[:])
}

func boolToInt(v bool) int {
	if v {
		return 1
	}
	return 0
}

// cappedStreakBonus computes a capped linear streak bonus.
// steps is the streak length minus one (the number of "extra" periods), clamped
// to [0, cap]; the bonus is steps * perStep. Capping prevents a long streak
// from dominating the fixed base reward (runaway XP).
func cappedStreakBonus(steps, cap, perStep int64) int {
	if steps < 0 {
		steps = 0
	}
	if steps > cap {
		steps = cap
	}
	return int(steps * perStep)
}

// attributeSelectionSeed builds a stable, per-report-slot seed used to
// distribute attribute gains fairly for jobs without a single primary
// attribute (Mage). The same report context always yields the same seed, so
// the chosen attribute is deterministic; varying the slot/date/activity
// spreads Mage's gains across its candidate attributes over time.
func attributeSelectionSeed(userID, kind, date string, slot int, activityText string) string {
	return fmt.Sprintf("%s|%s|%s|%d|%s", userID, kind, date, slot, activityText)
}

// computeDailyStreak returns the number of consecutive days (ending at today)
// the user has logged any activity. today is counted even though the
// activity_log row for the current report is upserted after scoring, so the
// bonus reflects the streak this report is extending.
func (uc *ReportActivityUsecase) computeDailyStreak(ctx context.Context, userID string, today time.Time) int {
	dates, err := uc.repo.GetUserActivityDates(ctx, userID)
	if err != nil {
		// Fail open: treat as the first day so we never block a report on a
		// read error. The bonus is simply not awarded.
		return 1
	}
	return dailyStreakFromDates(dates, today)
}

// dailyStreakFromDates counts consecutive calendar days ending at today,
// including today itself. priorDates are the user's historical activity
// dates (which do not yet contain today for the current report).
func dailyStreakFromDates(priorDates []time.Time, today time.Time) int {
	active := make(map[string]bool, len(priorDates)+1)
	for _, d := range priorDates {
		active[d.Format(time.DateOnly)] = true
	}
	active[today.Format(time.DateOnly)] = true

	streak := 0
	for d := today; active[d.Format(time.DateOnly)]; d = d.AddDate(0, 0, -1) {
		streak++
	}
	return streak
}

func reportName(storedName, incomingName string) string {
	storedName = strings.TrimSpace(storedName)
	incomingName = strings.TrimSpace(incomingName)

	if !isUnknownName(storedName) {
		return storedName
	}
	if !isUnknownName(incomingName) {
		return incomingName
	}
	return "Teman"
}

func isUnknownName(name string) bool {
	clean := strings.TrimSpace(name)
	return clean == "" ||
		clean == "-" ||
		strings.EqualFold(clean, "unknown") ||
		strings.EqualFold(clean, "teman") ||
		strings.EqualFold(clean, "user")
}

func (uc *ReportActivityUsecase) formatWorkout(workout *domain.HevyWorkout) string {
	if workout == nil {
		return ""
	}

	res := fmt.Sprintf("🏋️ *%s*", workout.Title)
	for _, ex := range workout.Exercises {
		res += fmt.Sprintf("\n%s", ex)
	}
	if workout.Time != "" {
		res += fmt.Sprintf("\n⏱️ %s", workout.Time)
	}
	return res
}

func (uc *ReportActivityUsecase) getNextComebackTarget(report *domain.Report) *domain.ComebackAchievement {
	for i := range domain.AllComebackAchievements {
		a := &domain.AllComebackAchievements[i]
		if !domain.HasAchievement(report.Achievements, a.ID) &&
			report.InactiveDays >= a.MinInactiveDays {
			return a
		}
	}
	return nil
}

func applyAttributeGains(report *domain.Report, attrs []domain.AttributeType, statPoints int) []string {
	if report == nil || statPoints <= 0 || len(attrs) == 0 {
		return nil
	}

	var statGains []string
	for _, attr := range attrs {
		switch attr {
		case domain.AttrStr:
			report.Str = domain.ClampedAttribute(report.Str) + statPoints
			statGains = append(statGains, fmt.Sprintf("STR +%d", statPoints))
		case domain.AttrSta:
			report.Sta = domain.ClampedAttribute(report.Sta) + statPoints
			statGains = append(statGains, fmt.Sprintf("STA +%d", statPoints))
		case domain.AttrAgi:
			report.Agi = domain.ClampedAttribute(report.Agi) + statPoints
			statGains = append(statGains, fmt.Sprintf("AGI +%d", statPoints))
		case domain.AttrVit:
			report.Vit = domain.ClampedAttribute(report.Vit) + statPoints
			statGains = append(statGains, fmt.Sprintf("VIT +%d", statPoints))
		case domain.AttrEnd:
			report.End = domain.ClampedAttribute(report.End) + statPoints
			statGains = append(statGains, fmt.Sprintf("END +%d", statPoints))
		case domain.AttrLuk:
			report.Luk = domain.ClampedAttribute(report.Luk) + statPoints
			statGains = append(statGains, fmt.Sprintf("LUK +%d", statPoints))
		}
	}
	return statGains
}

func hasSelectedJob(report *domain.Report) bool {
	return report != nil && strings.TrimSpace(report.JobClass) != ""
}

// computeNewcomerBonus returns newcomerBoostPoints if the user is within their
// first 2 weeks of activity, helping new users close the gap with veterans.
func computeNewcomerBonus(activityCount int) int {
	if activityCount <= newcomerDaysThreshold {
		return newcomerBoostPoints
	}
	return 0
}

// computeSeasonCatchUpBonus returns seasonCatchUpBonus if the user joined
// mid-season (within the first 7 days of season activity count). This helps
// late joiners stay competitive on the seasonal leaderboard.
func computeSeasonCatchUpBonus(seasonalActivityCount int) int {
	if seasonalActivityCount > 0 && seasonalActivityCount <= seasonCatchUpDaysWindow {
		return seasonCatchUpBonus
	}
	return 0
}

// applyDiminishingReturns reduces the weekly streak bonus after 8 weeks to
// prevent runaway XP. The multiplier decreases linearly from 100% at week 8
// to 50% at week 16, then stays at 50%.
func applyDiminishingReturns(bonus, streak int) int {
	if streak <= diminishingReturnsStartWeek {
		return bonus
	}
	weeks := streak - diminishingReturnsStartWeek
	span := diminishingReturnsFloorWeek - diminishingReturnsStartWeek
	if weeks >= span {
		// At or beyond the floor: bonus is reduced to 50%
		return bonus * diminishingReturnsFloorPct / 100
	}
	// Linear interpolation from 100% to 50%
	pct := 100 - (weeks * (100 - diminishingReturnsFloorPct) / span)
	return bonus * pct / 100
}

// selectMageAttributes handles attribute selection for Mage (who has no single
// primary attribute). Mage gets 1-2 random attributes from the matched set,
// giving them diversity while preventing them from outpacing specialists.
// Non-Mage jobs always get exactly 1 attribute via domain.SelectReportAttribute.
func selectMageAttributes(attrs []domain.AttributeType, jobClass, seed string) []domain.AttributeType {
	if len(attrs) == 0 {
		return nil
	}
	primary := domain.JobClassPrimaryAttribute(jobClass)
	if primary != "" {
		// Non-Mage: always exactly 1 attribute (job specialty or first match)
		chosen := domain.SelectReportAttribute(attrs, jobClass, seed)
		return []domain.AttributeType{chosen}
	}
	// Mage: pick 1-2 random attributes from the matched set
	n := len(attrs)
	maxAttrs := 2
	if n < maxAttrs {
		maxAttrs = n
	}
	// Use the seed to create a deterministic random source for reproducibility
	h := uint32(2166136261)
	for i := 0; i < len(seed); i++ {
		h ^= uint32(seed[i])
		h *= 16777619
	}
	rng := rand.New(rand.NewSource(int64(h)))
	shuffled := make([]domain.AttributeType, len(attrs))
	copy(shuffled, attrs)
	rng.Shuffle(len(shuffled), func(i, j int) {
		shuffled[i], shuffled[j] = shuffled[j], shuffled[i]
	})
	return shuffled[:maxAttrs]
}
