package sqlite_test

import (
	"context"
	"database/sql"
	"math"
	"testing"
	"time"

	_ "github.com/mattn/go-sqlite3"

	"github.com/fardannozami/whatsapp-gateway/internal/domain"
	"github.com/fardannozami/whatsapp-gateway/internal/infra/sqlite"
)

// =============================================================================
// SQLITE REPORT REPOSITORY TESTS
// =============================================================================
//
// Tests the SQLite implementation of ReportRepository using in-memory database.
// Each test gets a fresh database to ensure isolation.
//
// =============================================================================

func setupTestDB(t *testing.T) (*sql.DB, *sqlite.ReportRepository, func()) {
	t.Helper()

	db, err := sql.Open("sqlite3", ":memory:")
	if err != nil {
		t.Fatalf("Failed to open in-memory database: %v", err)
	}

	repo := sqlite.NewReportRepository(db)
	if err := repo.InitTable(context.Background()); err != nil {
		t.Fatalf("Failed to initialize table: %v", err)
	}

	cleanup := func() {
		db.Close()
	}

	return db, repo, cleanup
}

func TestReportRepository_GetReport_NotFound(t *testing.T) {
	_, repo, cleanup := setupTestDB(t)
	defer cleanup()

	ctx := context.Background()
	report, err := repo.GetReport(ctx, "nonexistent")
	if err != nil {
		t.Fatalf("Unexpected error: %v", err)
	}
	if report != nil {
		t.Errorf("Expected nil for nonexistent user, got %+v", report)
	}
}

func TestReportRepository_UpsertReport_Insert(t *testing.T) {
	_, repo, cleanup := setupTestDB(t)
	defer cleanup()

	ctx := context.Background()
	now := time.Now().Truncate(time.Second)

	report := &domain.Report{
		UserID:         "user123",
		Name:           "Alice",
		Streak:         5,
		ActivityCount:  10,
		LastReportDate: now,
	}

	// Insert new report
	err := repo.UpsertReport(ctx, report)
	if err != nil {
		t.Fatalf("Failed to insert report: %v", err)
	}

	// Verify it was inserted
	got, err := repo.GetReport(ctx, "user123")
	if err != nil {
		t.Fatalf("Failed to get report: %v", err)
	}
	if got == nil {
		t.Fatal("Expected report to be found")
	}

	if got.UserID != "user123" {
		t.Errorf("UserID: expected 'user123', got '%s'", got.UserID)
	}
	if got.Name != "Alice" {
		t.Errorf("Name: expected 'Alice', got '%s'", got.Name)
	}
	if got.Streak != 5 {
		t.Errorf("Streak: expected 5, got %d", got.Streak)
	}
	if got.ActivityCount != 10 {
		t.Errorf("ActivityCount: expected 10, got %d", got.ActivityCount)
	}
}

// TestReportRepository_UpsertReport_AttributeBaseline verifies the "start from 1"
// invariant: a new Report with zero-valued attributes is persisted with each
// attribute at MinAttributeValue (1), not 0.
func TestReportRepository_UpsertReport_AttributeBaseline(t *testing.T) {
	_, repo, cleanup := setupTestDB(t)
	defer cleanup()

	ctx := context.Background()
	report := &domain.Report{
		UserID:         "baseline-user",
		Name:           "Baseline",
		Streak:         1,
		ActivityCount:  1,
		LastReportDate: time.Now().Truncate(time.Second),
		// Attributes intentionally left at Go zero value (0).
	}

	if err := repo.UpsertReport(ctx, report); err != nil {
		t.Fatalf("Failed to insert report: %v", err)
	}

	got, err := repo.GetReport(ctx, "baseline-user")
	if err != nil || got == nil {
		t.Fatalf("Failed to get report: %v", err)
	}

	for _, attr := range []struct {
		name string
		val  int
	}{
		{"Str", got.Str}, {"Sta", got.Sta}, {"Agi", got.Agi},
		{"Vit", got.Vit}, {"End", got.End}, {"Luk", got.Luk},
	} {
		if attr.val != domain.MinAttributeValue {
			t.Errorf("%s: expected baseline %d, got %d", attr.name, domain.MinAttributeValue, attr.val)
		}
	}
}

func TestReportRepository_UpsertReportWithActivityEvent_WritesLedgerAndProjections(t *testing.T) {
	db, repo, cleanup := setupTestDB(t)
	defer cleanup()

	ctx := context.Background()
	now := time.Date(2026, time.September, 2, 10, 0, 0, 0, time.UTC)
	report := &domain.Report{
		UserID:                "user123",
		Name:                  "Alice",
		Streak:                1,
		ActivityCount:         1,
		SeasonalActivityCount: 1,
		LastReportDate:        now,
		SeasonalPoints:        7,
	}
	event := domain.ReportActivityEvent{
		EventID:             "event-1",
		UserID:              "user123",
		SeasonNumber:        2,
		Kind:                domain.ActivityKindSideQuest,
		ActivityDate:        domain.GetToday(now),
		OccurredAt:          now,
		PointsDelta:         7,
		RegularCountDelta:   0,
		SideQuestCountDelta: 2,
		RuleVersion:         1,
		Source:              "whatsapp",
		ActivityText:        "Side quest: pushup, walk",
		JobClass:            "ranger",
		MetadataJSON:        "{}",
	}

	if err := repo.UpsertReportWithActivityEvent(ctx, report, event); err != nil {
		t.Fatalf("UpsertReportWithActivityEvent() error = %v", err)
	}

	var ledgerCount, pointsDelta, sideQuestDelta int
	var storedJob string
	if err := db.QueryRowContext(ctx, `
		SELECT COUNT(*), COALESCE(SUM(points_delta), 0), COALESCE(SUM(sidequest_count_delta), 0), MAX(job_class)
		FROM report_events
		WHERE user_id = ? AND season_number = ?
	`, "user123", 2).Scan(&ledgerCount, &pointsDelta, &sideQuestDelta, &storedJob); err != nil {
		t.Fatalf("query report_events: %v", err)
	}
	if ledgerCount != 1 || pointsDelta != 7 || sideQuestDelta != 2 || storedJob != "ranger" {
		t.Fatalf("unexpected ledger values count=%d points=%d sidequests=%d job=%q", ledgerCount, pointsDelta, sideQuestDelta, storedJob)
	}

	var activitySideQuests int
	if err := db.QueryRowContext(ctx, `
		SELECT sidequest_count
		FROM activity_logs
		WHERE user_id = ? AND activity_date = ?
	`, "user123", event.ActivityDate.Format(time.DateOnly)).Scan(&activitySideQuests); err != nil {
		t.Fatalf("query activity_logs: %v", err)
	}
	if activitySideQuests != 2 {
		t.Fatalf("expected activity_logs sidequest_count=2, got %d", activitySideQuests)
	}

	var dailyPoints, dailySideQuests int
	if err := db.QueryRowContext(ctx, `
		SELECT total_points, sidequest_count
		FROM user_daily_activity
		WHERE user_id = ? AND season_number = ? AND activity_date = ?
	`, "user123", 2, event.ActivityDate.Format(time.DateOnly)).Scan(&dailyPoints, &dailySideQuests); err != nil {
		t.Fatalf("query user_daily_activity: %v", err)
	}
	if dailyPoints != 7 || dailySideQuests != 2 {
		t.Fatalf("unexpected daily projection points=%d sidequests=%d", dailyPoints, dailySideQuests)
	}

	var seasonPoints, seasonSideQuests, activeDays int
	if err := db.QueryRowContext(ctx, `
		SELECT total_points, sidequest_reports, active_days
		FROM user_season_stats
		WHERE user_id = ? AND season_number = ?
	`, "user123", 2).Scan(&seasonPoints, &seasonSideQuests, &activeDays); err != nil {
		t.Fatalf("query user_season_stats: %v", err)
	}
	if seasonPoints != 7 || seasonSideQuests != 2 || activeDays != 1 {
		t.Fatalf("unexpected season projection points=%d sidequests=%d activeDays=%d", seasonPoints, seasonSideQuests, activeDays)
	}

	if err := repo.UpsertReportWithActivityEvent(ctx, report, event); err != nil {
		t.Fatalf("duplicate UpsertReportWithActivityEvent() error = %v", err)
	}

	if err := db.QueryRowContext(ctx, `
		SELECT COUNT(*), COALESCE(SUM(points_delta), 0), COALESCE(SUM(sidequest_count_delta), 0)
		FROM report_events
		WHERE user_id = ? AND season_number = ?
	`, "user123", 2).Scan(&ledgerCount, &pointsDelta, &sideQuestDelta); err != nil {
		t.Fatalf("query duplicate report_events: %v", err)
	}
	if ledgerCount != 1 || pointsDelta != 7 || sideQuestDelta != 2 {
		t.Fatalf("duplicate event should not change ledger count=%d points=%d sidequests=%d", ledgerCount, pointsDelta, sideQuestDelta)
	}

	if err := db.QueryRowContext(ctx, `
		SELECT sidequest_count
		FROM activity_logs
		WHERE user_id = ? AND activity_date = ?
	`, "user123", event.ActivityDate.Format(time.DateOnly)).Scan(&activitySideQuests); err != nil {
		t.Fatalf("query duplicate activity_logs: %v", err)
	}
	if activitySideQuests != 2 {
		t.Fatalf("duplicate event should not inflate activity_logs sidequest_count, got %d", activitySideQuests)
	}

	if err := db.QueryRowContext(ctx, `
		SELECT total_points, sidequest_count
		FROM user_daily_activity
		WHERE user_id = ? AND season_number = ? AND activity_date = ?
	`, "user123", 2, event.ActivityDate.Format(time.DateOnly)).Scan(&dailyPoints, &dailySideQuests); err != nil {
		t.Fatalf("query duplicate user_daily_activity: %v", err)
	}
	if dailyPoints != 7 || dailySideQuests != 2 {
		t.Fatalf("duplicate event should not inflate daily projection points=%d sidequests=%d", dailyPoints, dailySideQuests)
	}
}

// TestReportRepository_CancelActivityEvents_ReversesLedgerAndProjections covers
// the atomic cancel path end to end: the activity counter drops, the
// compensating event is appended to the ledger (net zero), the projections are
// reversed (active_days included), the walk metadata reverses the day's
// steps, and the caller-adjusted report is persisted.
func TestReportRepository_CancelActivityEvents_ReversesLedgerAndProjections(t *testing.T) {
	db, repo, cleanup := setupTestDB(t)
	defer cleanup()

	ctx := context.Background()
	now := time.Date(2026, time.September, 2, 10, 0, 0, 0, time.UTC)
	activityDate := domain.GetToday(now)

	// Forward grant: one regular report worth 17 points carrying 4000 steps.
	report := &domain.Report{
		UserID: "user123", Name: "Alice",
		Streak: 1, ActivityCount: 1, SeasonalActivityCount: 1,
		LastReportDate: now, SeasonalPoints: 17,
		WalkStepsTotal: 4000, SeasonalWalkSteps: 4000,
	}
	forward := domain.ReportActivityEvent{
		EventID: "ev-forward", UserID: "user123", SeasonNumber: 2,
		Kind: domain.ActivityKindRegularReport, ActivityDate: activityDate,
		OccurredAt: now, PointsDelta: 17, RegularCountDelta: 1,
		RuleVersion: 1, Source: "whatsapp", ActivityText: "gym",
		MetadataJSON: `{"walk_steps": 4000}`,
	}
	if err := repo.UpsertReportWithActivityEvent(ctx, report, forward); err != nil {
		t.Fatalf("forward UpsertReportWithActivityEvent() error = %v", err)
	}
	if err := repo.AddWalkSteps(ctx, "user123", activityDate, 4000); err != nil {
		t.Fatalf("AddWalkSteps() error = %v", err)
	}

	// Cancel: caller-adjusted report (points/steps already reversed) + the
	// compensating event with negated deltas.
	cancelled := &domain.Report{
		UserID: "user123", Name: "Alice",
		Streak: 0, ActivityCount: 0, SeasonalActivityCount: 0,
		SeasonalPoints: 0,
	}
	cancelEvent := domain.ReportActivityEvent{
		EventID: "ev-cancel", UserID: "user123", SeasonNumber: 2,
		Kind: domain.ActivityKindRegularReport, ActivityDate: activityDate,
		OccurredAt: now.Add(time.Minute), PointsDelta: -17, RegularCountDelta: -1,
		RuleVersion: 1, Source: "cancel", ActivityText: "gym",
		MetadataJSON: `{"walk_steps": -4000}`,
	}
	remaining, err := repo.CancelActivityEvents(ctx, cancelled, cancelEvent, domain.ActivityKindRegularReport, true)
	if err != nil {
		t.Fatalf("CancelActivityEvents() error = %v", err)
	}
	if remaining != 0 {
		t.Fatalf("remaining = %d, want 0", remaining)
	}

	// activity_logs row is gone (all counters hit zero).
	var logCount int
	if err := db.QueryRowContext(ctx, `
		SELECT COUNT(*) FROM activity_logs WHERE user_id = ? AND activity_date = ?
	`, "user123", activityDate.Format(time.DateOnly)).Scan(&logCount); err != nil {
		t.Fatalf("query activity_logs: %v", err)
	}
	if logCount != 0 {
		t.Fatalf("expected activity_logs row deleted, got %d rows", logCount)
	}

	// Ledger nets to zero across forward + compensation.
	var ledgerCount, pointsSum, regularSum int
	if err := db.QueryRowContext(ctx, `
		SELECT COUNT(*), COALESCE(SUM(points_delta), 0), COALESCE(SUM(regular_count_delta), 0)
		FROM report_events WHERE user_id = ? AND season_number = ?
	`, "user123", 2).Scan(&ledgerCount, &pointsSum, &regularSum); err != nil {
		t.Fatalf("query report_events: %v", err)
	}
	if ledgerCount != 2 || pointsSum != 0 || regularSum != 0 {
		t.Fatalf("ledger should net to zero, got count=%d points=%d regular=%d", ledgerCount, pointsSum, regularSum)
	}

	// GetReportEvents returns both entries oldest-first.
	events, err := repo.GetReportEvents(ctx, "user123", activityDate, domain.ActivityKindRegularReport)
	if err != nil {
		t.Fatalf("GetReportEvents() error = %v", err)
	}
	if len(events) != 2 || events[0].EventID != "ev-forward" || events[1].EventID != "ev-cancel" {
		t.Fatalf("GetReportEvents order/content wrong: %+v", events)
	}

	// Daily projection reversed to zero (row stays, counters floored).
	var dailyPoints, dailyRegular int
	if err := db.QueryRowContext(ctx, `
		SELECT total_points, regular_count FROM user_daily_activity
		WHERE user_id = ? AND season_number = ? AND activity_date = ?
	`, "user123", 2, activityDate.Format(time.DateOnly)).Scan(&dailyPoints, &dailyRegular); err != nil {
		t.Fatalf("query user_daily_activity: %v", err)
	}
	if dailyPoints != 0 || dailyRegular != 0 {
		t.Fatalf("daily projection should be zeroed, got points=%d regular=%d", dailyPoints, dailyRegular)
	}

	// Season projection reversed; the cancelled day is no longer active.
	var seasonPoints, seasonRegular, activeDays int
	if err := db.QueryRowContext(ctx, `
		SELECT total_points, regular_reports, active_days FROM user_season_stats
		WHERE user_id = ? AND season_number = ?
	`, "user123", 2).Scan(&seasonPoints, &seasonRegular, &activeDays); err != nil {
		t.Fatalf("query user_season_stats: %v", err)
	}
	if seasonPoints != 0 || seasonRegular != 0 || activeDays != 0 {
		t.Fatalf("season projection should be zeroed, got points=%d regular=%d activeDays=%d", seasonPoints, seasonRegular, activeDays)
	}

	// Caller-adjusted report persisted.
	got, err := repo.GetReport(ctx, "user123")
	if err != nil || got == nil {
		t.Fatalf("GetReport() error = %v", err)
	}
	if got.SeasonalPoints != 0 || got.ActivityCount != 0 {
		t.Fatalf("cancelled report wrong: points=%d count=%d", got.SeasonalPoints, got.ActivityCount)
	}
}

// TestReportRepository_CancelActivityEvents_PreLedgerDayWritesNoProjections
// verifies the UPDATE-only reversal contract: cancelling a day that predates
// the ledger (no projection rows) must not create projection rows.
func TestReportRepository_CancelActivityEvents_PreLedgerDayWritesNoProjections(t *testing.T) {
	db, repo, cleanup := setupTestDB(t)
	defer cleanup()

	ctx := context.Background()
	now := time.Date(2026, time.June, 1, 10, 0, 0, 0, time.UTC) // before the ledger start
	activityDate := domain.GetToday(now)

	// Pre-ledger day: activity log written the old way (no event, no projections).
	report := &domain.Report{
		UserID: "user123", Name: "Alice",
		Streak: 1, ActivityCount: 1, LastReportDate: now, SeasonalPoints: 10,
	}
	if err := repo.UpsertReportWithActivity(ctx, report, activityDate); err != nil {
		t.Fatalf("UpsertReportWithActivity() error = %v", err)
	}

	cancelled := &domain.Report{UserID: "user123", Name: "Alice"}
	cancelEvent := domain.ReportActivityEvent{
		EventID: "ev-cancel-pre", UserID: "user123", SeasonNumber: 1,
		Kind: domain.ActivityKindRegularReport, ActivityDate: activityDate,
		OccurredAt: now.Add(time.Minute), PointsDelta: -10, RegularCountDelta: -1,
		RuleVersion: 1, Source: "cancel",
	}
	if _, err := repo.CancelActivityEvents(ctx, cancelled, cancelEvent, domain.ActivityKindRegularReport, true); err != nil {
		t.Fatalf("CancelActivityEvents() error = %v", err)
	}

	var dailyRows, seasonRows int
	if err := db.QueryRowContext(ctx, `SELECT COUNT(*) FROM user_daily_activity WHERE user_id = ?`, "user123").Scan(&dailyRows); err != nil {
		t.Fatalf("query user_daily_activity: %v", err)
	}
	if err := db.QueryRowContext(ctx, `SELECT COUNT(*) FROM user_season_stats WHERE user_id = ?`, "user123").Scan(&seasonRows); err != nil {
		t.Fatalf("query user_season_stats: %v", err)
	}
	if dailyRows != 0 || seasonRows != 0 {
		t.Fatalf("pre-ledger cancel must not create projection rows, got daily=%d season=%d", dailyRows, seasonRows)
	}

	// The log is gone and the compensating event still lands in the ledger.
	var logCount, ledgerCount int
	if err := db.QueryRowContext(ctx, `SELECT COUNT(*) FROM activity_logs WHERE user_id = ?`, "user123").Scan(&logCount); err != nil {
		t.Fatalf("query activity_logs: %v", err)
	}
	if err := db.QueryRowContext(ctx, `SELECT COUNT(*) FROM report_events WHERE user_id = ?`, "user123").Scan(&ledgerCount); err != nil {
		t.Fatalf("query report_events: %v", err)
	}
	if logCount != 0 || ledgerCount != 1 {
		t.Fatalf("expected log deleted + 1 compensating event, got logs=%d events=%d", logCount, ledgerCount)
	}
}

// TestReportRepository_CancelActivityEvents_RepeatCancelKeepsActiveDay covers
// the decrement path: cancelling one of two same-day reports keeps the day
// active (active_days untouched) and reverses only that report's delta.
func TestReportRepository_CancelActivityEvents_RepeatCancelKeepsActiveDay(t *testing.T) {
	db, repo, cleanup := setupTestDB(t)
	defer cleanup()

	ctx := context.Background()
	now := time.Date(2026, time.September, 2, 10, 0, 0, 0, time.UTC)
	activityDate := domain.GetToday(now)

	report := &domain.Report{
		UserID: "user123", Name: "Alice",
		Streak: 1, ActivityCount: 1, SeasonalActivityCount: 1,
		LastReportDate: now, SeasonalPoints: 15,
	}
	first := domain.ReportActivityEvent{
		EventID: "ev-1", UserID: "user123", SeasonNumber: 2,
		Kind: domain.ActivityKindRegularReport, ActivityDate: activityDate,
		OccurredAt: now, PointsDelta: 10, RegularCountDelta: 1,
		RuleVersion: 1, Source: "whatsapp",
	}
	if err := repo.UpsertReportWithActivityEvent(ctx, report, first); err != nil {
		t.Fatalf("first report: %v", err)
	}
	report.SeasonalPoints = 15
	second := domain.ReportActivityEvent{
		EventID: "ev-2", UserID: "user123", SeasonNumber: 2,
		Kind: domain.ActivityKindRegularReport, ActivityDate: activityDate,
		OccurredAt: now.Add(time.Minute), PointsDelta: 5, RegularCountDelta: 1,
		RuleVersion: 1, Source: "whatsapp",
	}
	if err := repo.UpsertReportWithActivityEvent(ctx, report, second); err != nil {
		t.Fatalf("second report: %v", err)
	}

	// Cancel the repeat: report adjusted to 10 points, event carries -5/-1.
	report.SeasonalPoints = 10
	cancelEvent := domain.ReportActivityEvent{
		EventID: "ev-cancel", UserID: "user123", SeasonNumber: 2,
		Kind: domain.ActivityKindRegularReport, ActivityDate: activityDate,
		OccurredAt: now.Add(2 * time.Minute), PointsDelta: -5, RegularCountDelta: -1,
		RuleVersion: 1, Source: "cancel",
	}
	remaining, err := repo.CancelActivityEvents(ctx, report, cancelEvent, domain.ActivityKindRegularReport, false)
	if err != nil {
		t.Fatalf("CancelActivityEvents() error = %v", err)
	}
	if remaining != 1 {
		t.Fatalf("remaining = %d, want 1", remaining)
	}

	var dailyPoints, dailyRegular int
	if err := db.QueryRowContext(ctx, `
		SELECT total_points, regular_count FROM user_daily_activity
		WHERE user_id = ? AND season_number = ? AND activity_date = ?
	`, "user123", 2, activityDate.Format(time.DateOnly)).Scan(&dailyPoints, &dailyRegular); err != nil {
		t.Fatalf("query user_daily_activity: %v", err)
	}
	if dailyPoints != 10 || dailyRegular != 1 {
		t.Fatalf("daily projection should keep the first report, got points=%d regular=%d", dailyPoints, dailyRegular)
	}

	var seasonPoints, activeDays int
	if err := db.QueryRowContext(ctx, `
		SELECT total_points, active_days FROM user_season_stats
		WHERE user_id = ? AND season_number = ?
	`, "user123", 2).Scan(&seasonPoints, &activeDays); err != nil {
		t.Fatalf("query user_season_stats: %v", err)
	}
	if seasonPoints != 10 || activeDays != 1 {
		t.Fatalf("season projection should keep 10 points and 1 active day, got points=%d activeDays=%d", seasonPoints, activeDays)
	}
}

func TestReportRepository_UpsertReport_Update(t *testing.T) {
	_, repo, cleanup := setupTestDB(t)
	defer cleanup()

	ctx := context.Background()
	now := time.Now().Truncate(time.Second)

	// Insert initial report
	report := &domain.Report{
		UserID:         "user123",
		Name:           "Alice",
		Streak:         5,
		ActivityCount:  10,
		LastReportDate: now,
	}
	if err := repo.UpsertReport(ctx, report); err != nil {
		t.Fatalf("Failed to insert: %v", err)
	}

	// Update the report
	report.Streak = 6
	report.ActivityCount = 11
	report.Name = "Alice Updated"
	if err := repo.UpsertReport(ctx, report); err != nil {
		t.Fatalf("Failed to update: %v", err)
	}

	// Verify update
	got, err := repo.GetReport(ctx, "user123")
	if err != nil {
		t.Fatalf("Failed to get report: %v", err)
	}

	if got.Streak != 6 {
		t.Errorf("Streak: expected 6, got %d", got.Streak)
	}
	if got.ActivityCount != 11 {
		t.Errorf("ActivityCount: expected 11, got %d", got.ActivityCount)
	}
	if got.Name != "Alice Updated" {
		t.Errorf("Name: expected 'Alice Updated', got '%s'", got.Name)
	}
}

func TestReportRepository_GetAllReports_Empty(t *testing.T) {
	_, repo, cleanup := setupTestDB(t)
	defer cleanup()

	ctx := context.Background()
	reports, err := repo.GetAllReports(ctx)
	if err != nil {
		t.Fatalf("Unexpected error: %v", err)
	}
	if len(reports) != 0 {
		t.Errorf("Expected empty slice, got %d reports", len(reports))
	}
}

func TestReportRepository_GetAllReports_OrderByActivityCount(t *testing.T) {
	_, repo, cleanup := setupTestDB(t)
	defer cleanup()

	ctx := context.Background()
	now := time.Now().Truncate(time.Second)

	// Insert reports with different activity counts (out of order)
	reports := []*domain.Report{
		{UserID: "user1", Name: "Low", Streak: 1, ActivityCount: 5, LastReportDate: now},
		{UserID: "user2", Name: "High", Streak: 3, ActivityCount: 30, LastReportDate: now},
		{UserID: "user3", Name: "Medium", Streak: 2, ActivityCount: 15, LastReportDate: now},
	}

	for _, r := range reports {
		if err := repo.UpsertReport(ctx, r); err != nil {
			t.Fatalf("Failed to insert: %v", err)
		}
	}

	// Get all reports (should be ordered by activity_count DESC)
	got, err := repo.GetAllReports(ctx)
	if err != nil {
		t.Fatalf("Failed to get all reports: %v", err)
	}

	if len(got) != 3 {
		t.Fatalf("Expected 3 reports, got %d", len(got))
	}

	// Verify order: High (30) > Medium (15) > Low (5)
	if got[0].Name != "High" || got[0].ActivityCount != 30 {
		t.Errorf("First should be 'High' with 30, got '%s' with %d", got[0].Name, got[0].ActivityCount)
	}
	if got[1].Name != "Medium" || got[1].ActivityCount != 15 {
		t.Errorf("Second should be 'Medium' with 15, got '%s' with %d", got[1].Name, got[1].ActivityCount)
	}
	if got[2].Name != "Low" || got[2].ActivityCount != 5 {
		t.Errorf("Third should be 'Low' with 5, got '%s' with %d", got[2].Name, got[2].ActivityCount)
	}
}

func TestReportRepository_GetActivityCountsByDateRange(t *testing.T) {
	_, repo, cleanup := setupTestDB(t)
	defer cleanup()

	ctx := context.Background()
	base := time.Date(2026, time.April, 26, 0, 0, 0, 0, time.UTC)

	reports := []*domain.Report{
		{UserID: "user1", Name: "Alice", LastReportDate: base},
		{UserID: "user2", Name: "Budi", LastReportDate: base},
	}
	for _, report := range reports {
		if err := repo.UpsertReport(ctx, report); err != nil {
			t.Fatalf("Failed to insert report: %v", err)
		}
	}

	activityDates := []struct {
		userID string
		date   time.Time
	}{
		{userID: "user1", date: base},
		{userID: "user1", date: base.AddDate(0, 0, 2)},
		{userID: "user2", date: base.AddDate(0, 0, 3)},
		{userID: "user2", date: base.AddDate(0, 0, 7)},
	}
	for _, activity := range activityDates {
		if err := repo.LogActivity(ctx, activity.userID, activity.date); err != nil {
			t.Fatalf("Failed to log activity: %v", err)
		}
	}

	entries, err := repo.GetActivityCountsByDateRange(ctx, base, base.AddDate(0, 0, 7))
	if err != nil {
		t.Fatalf("Failed to get activity counts: %v", err)
	}
	if len(entries) != 2 {
		t.Fatalf("Expected 2 entries, got %d", len(entries))
	}
	if entries[0].Name != "Alice" || entries[0].ActivityCount != 2 {
		t.Fatalf("Expected Alice with 2 activities first, got %+v", entries[0])
	}
	if entries[1].Name != "Budi" || entries[1].ActivityCount != 1 {
		t.Fatalf("Expected Budi with 1 activity second, got %+v", entries[1])
	}
}

func TestReportRepository_GuildWarAndSeasonArchive(t *testing.T) {
	db, repo, cleanup := setupTestDB(t)
	defer cleanup()
	ctx := context.Background()

	activityDate := time.Date(2026, time.September, 12, 0, 0, 0, 0, time.UTC)
	reports := []*domain.Report{
		{UserID: "r1", Name: "Ranger One", JobClass: "ranger", SeasonalPoints: 120, SeasonalActivityCount: 4, SeasonalMaxStreak: 3, LastReportDate: activityDate},
		{UserID: "r2", Name: "Ranger Two", JobClass: "ranger", SeasonalPoints: 60, SeasonalActivityCount: 2, SeasonalMaxStreak: 1, LastReportDate: activityDate},
		{UserID: "f1", Name: "Fighter One", JobClass: "fighter", SeasonalPoints: 50, SeasonalActivityCount: 3, SeasonalMaxStreak: 2, LastReportDate: activityDate},
	}
	for _, report := range reports {
		if err := repo.UpsertReport(ctx, report); err != nil {
			t.Fatalf("UpsertReport() error = %v", err)
		}
	}
	events := []domain.ReportActivityEvent{
		{EventID: "gw-r1", UserID: "r1", SeasonNumber: 2, Kind: domain.ActivityKindRegularReport, ActivityDate: activityDate, OccurredAt: activityDate, PointsDelta: 120, RegularCountDelta: 1, Source: "whatsapp", JobClass: "ranger", MetadataJSON: "{}"},
		{EventID: "gw-r2", UserID: "r2", SeasonNumber: 2, Kind: domain.ActivityKindRegularReport, ActivityDate: activityDate, OccurredAt: activityDate, PointsDelta: 60, RegularCountDelta: 1, Source: "whatsapp", JobClass: "ranger", MetadataJSON: "{}"},
		{EventID: "gw-f1", UserID: "f1", SeasonNumber: 2, Kind: domain.ActivityKindRegularReport, ActivityDate: activityDate, OccurredAt: activityDate, PointsDelta: 50, RegularCountDelta: 1, Source: "whatsapp", JobClass: "fighter", MetadataJSON: "{}"},
		{EventID: "gw-cancel", UserID: "f1", SeasonNumber: 2, Kind: domain.ActivityKindRegularReport, ActivityDate: activityDate, OccurredAt: activityDate.Add(time.Hour), PointsDelta: -50, RegularCountDelta: -1, Source: "cancel", MetadataJSON: `{"job_points":{"fighter":-50}}`},
	}
	reportByUser := map[string]*domain.Report{"r1": reports[0], "r2": reports[1], "f1": reports[2]}
	for _, event := range events[:3] {
		report := *reportByUser[event.UserID]
		if err := repo.UpsertReportWithActivityEvent(ctx, &report, event); err != nil {
			t.Fatalf("UpsertReportWithActivityEvent() error = %v", err)
		}
	}
	if _, err := db.ExecContext(ctx, `INSERT INTO report_events (event_id, user_id, season_number, kind, activity_date, occurred_at_utc, recorded_at_utc, points_delta, regular_count_delta, source, job_class, metadata_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		events[3].EventID, events[3].UserID, events[3].SeasonNumber, events[3].Kind, events[3].ActivityDate.Format(time.DateOnly),
		events[3].OccurredAt.Format(time.RFC3339), events[3].OccurredAt.Format(time.RFC3339), events[3].PointsDelta, events[3].RegularCountDelta,
		events[3].Source, events[3].JobClass, events[3].MetadataJSON); err != nil {
		t.Fatalf("insert cancellation event: %v", err)
	}
	warEntries, err := repo.GetGuildWarEntries(ctx, time.Date(2026, time.September, 1, 0, 0, 0, 0, time.UTC), time.Date(2026, time.October, 1, 0, 0, 0, 0, time.UTC))
	if err != nil {
		t.Fatalf("GetGuildWarEntries() error = %v", err)
	}
	if len(warEntries) != 2 {
		t.Fatalf("expected 2 job entries, got %+v", warEntries)
	}
	for _, entry := range warEntries {
		if entry.JobClass == "ranger" && (entry.Points != 180 || entry.ActiveContributors != 2) {
			t.Fatalf("unexpected ranger score: %+v", entry)
		}
		if entry.JobClass == "fighter" && (entry.Points != 0 || entry.ActiveContributors != 0) {
			t.Fatalf("cancelled fighter contribution should net to zero: %+v", entry)
		}
	}

	if err := repo.ArchiveSeasonAndReset(ctx, 2); err != nil {
		t.Fatalf("ArchiveSeasonAndReset() error = %v", err)
	}
	for _, report := range reports {
		resetReport, err := repo.GetReport(ctx, report.UserID)
		if err != nil {
			t.Fatalf("GetReport() after reset: %v", err)
		}
		if resetReport.SeasonalPoints != 0 || resetReport.SeasonalActivityCount != 0 {
			t.Fatalf("report was not reset: %+v", resetReport)
		}
	}
	entries, err := repo.GetHallOfFame(ctx, 2)
	if err != nil {
		t.Fatalf("GetHallOfFame() error = %v", err)
	}
	if len(entries) != 3 || entries[0].Name != "Ranger One" || entries[0].Points != 120 || entries[0].Rank != 1 {
		t.Fatalf("unexpected season snapshot: %+v", entries)
	}
	if _, err := db.ExecContext(ctx, `UPDATE user_reports SET name = 'Changed', job_class = 'healer' WHERE user_id = 'r1'`); err != nil {
		t.Fatalf("change current profile: %v", err)
	}
	entries, err = repo.GetHallOfFame(ctx, 2)
	if err != nil {
		t.Fatalf("GetHallOfFame() after profile change error = %v", err)
	}
	if entries[0].Name != "Ranger One" || entries[0].JobClass != "ranger" {
		t.Fatalf("snapshot changed with current profile: %+v", entries[0])
	}
	if err := repo.ArchiveSeasonAndReset(ctx, 2); err != nil {
		t.Fatalf("repeated archive should be idempotent: %v", err)
	}
	entries, err = repo.GetHallOfFame(ctx, 2)
	if err != nil || len(entries) != 3 || entries[0].Name != "Ranger One" {
		t.Fatalf("repeated archive changed snapshot entries=%+v err=%v", entries, err)
	}
}

func TestReportRepository_InitTable_Idempotent(t *testing.T) {
	db, repo, cleanup := setupTestDB(t)
	defer cleanup()

	ctx := context.Background()

	// InitTable was already called in setup, call it again
	if err := repo.InitTable(ctx); err != nil {
		t.Fatalf("Second InitTable should not fail: %v", err)
	}

	// Insert a report and verify table still works
	report := &domain.Report{
		UserID:         "user1",
		Name:           "Test",
		Streak:         1,
		ActivityCount:  1,
		LastReportDate: time.Now(),
	}
	if err := repo.UpsertReport(ctx, report); err != nil {
		t.Fatalf("Insert after double InitTable failed: %v", err)
	}

	// Check that we can use a fresh repo with the same db
	repo2 := sqlite.NewReportRepository(db)
	got, err := repo2.GetReport(ctx, "user1")
	if err != nil {
		t.Fatalf("Get with new repo failed: %v", err)
	}
	if got == nil {
		t.Error("Report should exist")
	}
}

func TestReportRepository_InitTable_AddsGuildWarAndHallOfFameSchema(t *testing.T) {
	db, repo, cleanup := setupTestDB(t)
	defer cleanup()
	ctx := context.Background()
	if err := repo.UpsertReport(ctx, &domain.Report{UserID: "legacy", Name: "Legacy", LastReportDate: time.Now()}); err != nil {
		t.Fatalf("insert legacy report: %v", err)
	}
	if _, err := db.ExecContext(ctx, `INSERT INTO report_events (event_id, user_id, season_number, kind, activity_date, occurred_at_utc, recorded_at_utc, points_delta, regular_count_delta, source, metadata_json) VALUES ('legacy-event', 'legacy', 2, 'regular_report', '2026-09-01', '2026-09-01T10:00:00Z', '2026-09-01T10:00:00Z', 10, 1, 'whatsapp', '{}')`); err != nil {
		t.Fatalf("insert legacy event: %v", err)
	}
	if _, err := db.ExecContext(ctx, `ALTER TABLE report_events DROP COLUMN job_class`); err != nil {
		t.Fatalf("simulate old schema: %v", err)
	}
	if err := repo.InitTable(ctx); err != nil {
		t.Fatalf("upgrade old schema: %v", err)
	}
	var jobClass string
	if err := db.QueryRowContext(ctx, `SELECT job_class FROM report_events WHERE event_id = 'legacy-event'`).Scan(&jobClass); err != nil {
		t.Fatalf("read migrated job_class: %v", err)
	}
	if jobClass != "" {
		t.Fatalf("new column should default to empty string, got %q", jobClass)
	}
	var tables int
	if err := db.QueryRowContext(ctx, `SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name IN ('season_hall_of_fame', 'season_archive_markers')`).Scan(&tables); err != nil {
		t.Fatalf("check archive tables: %v", err)
	}
	if tables != 2 {
		t.Fatalf("expected both archive tables, got %d", tables)
	}
}

func TestReportRepository_InitTable_RefreshesJobMetadata(t *testing.T) {
	db, repo, cleanup := setupTestDB(t)
	defer cleanup()

	ctx := context.Background()
	if _, err := db.ExecContext(ctx, `UPDATE job_classes SET trait = 'stale', icon = 'stale' WHERE id = 'necromancer'`); err != nil {
		t.Fatalf("seed stale job metadata: %v", err)
	}
	if err := repo.InitTable(ctx); err != nil {
		t.Fatalf("refresh job metadata: %v", err)
	}

	const want = "cocok untuk movement challenge, exploration, comeback workout, dan adaptability — LUK"
	var got, icon string
	if err := db.QueryRowContext(ctx, `SELECT trait, icon FROM job_classes WHERE id = 'necromancer'`).Scan(&got, &icon); err != nil {
		t.Fatalf("read refreshed job metadata: %v", err)
	}
	if got != want {
		t.Fatalf("necromancer trait = %q, want %q", got, want)
	}
	if icon != "💀" {
		t.Fatalf("necromancer icon = %q, want %q", icon, "💀")
	}
}

func TestReportRepository_DatePersistence(t *testing.T) {
	_, repo, cleanup := setupTestDB(t)
	defer cleanup()

	ctx := context.Background()

	// Use a specific date to test RFC3339 parsing
	testDate := time.Date(2026, 2, 6, 15, 30, 45, 0, time.UTC)

	report := &domain.Report{
		UserID:         "user1",
		Name:           "Test",
		Streak:         1,
		ActivityCount:  1,
		LastReportDate: testDate,
	}
	if err := repo.UpsertReport(ctx, report); err != nil {
		t.Fatalf("Failed to insert: %v", err)
	}

	got, err := repo.GetReport(ctx, "user1")
	if err != nil {
		t.Fatalf("Failed to get: %v", err)
	}

	// Compare times (allow for timezone normalization)
	if !got.LastReportDate.Equal(testDate) {
		t.Errorf("Date not preserved: expected %v, got %v", testDate, got.LastReportDate)
	}
}

func TestReportRepository_ResolveLIDToPhone_NotFound(t *testing.T) {
	_, repo, cleanup := setupTestDB(t)
	defer cleanup()

	ctx := context.Background()

	// LID not in mapping should return the input unchanged
	result := repo.ResolveLIDToPhone(ctx, "some_lid_12345")
	if result != "some_lid_12345" {
		t.Errorf("Expected input returned unchanged, got '%s'", result)
	}
}

func TestReportRepository_ResolveLIDToPhone_Found(t *testing.T) {
	db, repo, cleanup := setupTestDB(t)
	defer cleanup()

	ctx := context.Background()

	// Create the lid_map table and insert a mapping
	_, err := db.ExecContext(ctx, `
		CREATE TABLE IF NOT EXISTS whatsmeow_lid_map (
			lid TEXT PRIMARY KEY,
			pn TEXT
		)
	`)
	if err != nil {
		t.Fatalf("Failed to create lid_map table: %v", err)
	}

	_, err = db.ExecContext(ctx, `INSERT INTO whatsmeow_lid_map (lid, pn) VALUES (?, ?)`, "lid123", "628123456789")
	if err != nil {
		t.Fatalf("Failed to insert mapping: %v", err)
	}

	// Now resolve should return the phone number
	result := repo.ResolveLIDToPhone(ctx, "lid123")
	if result != "628123456789" {
		t.Errorf("Expected '628123456789', got '%s'", result)
	}
}

func TestReportRepository_ConcurrentAccess(t *testing.T) {
	_, repo, cleanup := setupTestDB(t)
	defer cleanup()

	ctx := context.Background()
	now := time.Now()

	// Insert initial report
	report := &domain.Report{
		UserID:         "user1",
		Name:           "Test",
		Streak:         0,
		ActivityCount:  0,
		LastReportDate: now,
	}
	if err := repo.UpsertReport(ctx, report); err != nil {
		t.Fatalf("Initial insert failed: %v", err)
	}

	// Simulate concurrent increments (in-memory SQLite is not truly concurrent,
	// but this tests the upsert behavior)
	for i := 0; i < 10; i++ {
		got, err := repo.GetReport(ctx, "user1")
		if err != nil {
			t.Fatalf("Get failed: %v", err)
		}
		got.ActivityCount++
		if err := repo.UpsertReport(ctx, got); err != nil {
			t.Fatalf("Update failed: %v", err)
		}
	}

	final, err := repo.GetReport(ctx, "user1")
	if err != nil {
		t.Fatalf("Final get failed: %v", err)
	}
	if final.ActivityCount != 10 {
		t.Errorf("Expected ActivityCount=10, got %d", final.ActivityCount)
	}
}

func TestReportRepository_RecordGoalActivity_CompletesOncePerRollingWindow(t *testing.T) {
	_, repo, cleanup := setupTestDB(t)
	defer cleanup()

	ctx := context.Background()
	startAt := time.Date(2026, time.June, 8, 16, 30, 0, 0, time.UTC)
	endAt := startAt.AddDate(0, 0, 7)
	report := &domain.Report{
		UserID:         "user1",
		Name:           "Budi",
		LastReportDate: startAt,
		StreakFreezes:  1,
	}
	if err := repo.UpsertReport(ctx, report); err != nil {
		t.Fatalf("upsert report: %v", err)
	}
	if err := repo.SetGoal(ctx, &domain.WeeklyGoal{
		UserID:     "user1",
		TargetDays: 2,
		Activity:   "Olahraga",
		StartAt:    startAt,
		EndAt:      endAt,
		CreatedAt:  startAt,
	}); err != nil {
		t.Fatalf("set goal: %v", err)
	}

	if err := repo.LogActivity(ctx, "user1", domain.GetToday(startAt)); err != nil {
		t.Fatalf("log day 1: %v", err)
	}
	completed, err := repo.RecordGoalActivity(ctx, "user1", startAt, "Lari 5km")
	if err != nil {
		t.Fatalf("record day 1: %v", err)
	}
	if completed {
		t.Fatal("goal should not complete after one active day")
	}

	secondDay := startAt.AddDate(0, 0, 1)
	if err := repo.LogActivity(ctx, "user1", domain.GetToday(secondDay)); err != nil {
		t.Fatalf("log day 2: %v", err)
	}
	completed, err = repo.RecordGoalActivity(ctx, "user1", secondDay, "Gym 45min")
	if err != nil {
		t.Fatalf("record day 2: %v", err)
	}
	if !completed {
		t.Fatal("goal should complete after two unique active days")
	}

	completed, err = repo.RecordGoalActivity(ctx, "user1", secondDay.Add(10*time.Minute), "Laporan kedua")
	if err != nil {
		t.Fatalf("record repeat: %v", err)
	}
	if completed {
		t.Fatal("goal completion should only be counted once")
	}

	updated, err := repo.GetReport(ctx, "user1")
	if err != nil {
		t.Fatalf("get report: %v", err)
	}
	if updated.GoalsCompleted != 1 {
		t.Fatalf("expected GoalsCompleted=1, got %d", updated.GoalsCompleted)
	}

	activities, err := repo.GetGoalActivities(ctx, "user1", startAt, endAt)
	if err != nil {
		t.Fatalf("get goal activities: %v", err)
	}
	if len(activities) != 2 {
		t.Fatalf("expected 2 goal activity days, got %d", len(activities))
	}
	if activities[0].Activity != "Lari 5km" || activities[1].Activity != "Gym 45min" {
		t.Fatalf("unexpected activities: %+v", activities)
	}
}

func TestReportRepository_SetGoal_RejectsSecondActiveGoal(t *testing.T) {
	_, repo, cleanup := setupTestDB(t)
	defer cleanup()

	ctx := context.Background()
	startAt := time.Date(2026, time.June, 8, 16, 30, 0, 0, time.UTC)
	first := &domain.WeeklyGoal{
		UserID:     "user1",
		TargetDays: 2,
		Activity:   "Olahraga",
		StartAt:    startAt,
		EndAt:      startAt.AddDate(0, 0, 7),
		CreatedAt:  startAt,
	}
	if err := repo.SetGoal(ctx, first); err != nil {
		t.Fatalf("set first goal: %v", err)
	}

	secondStart := startAt.Add(time.Minute)
	err := repo.SetGoal(ctx, &domain.WeeklyGoal{
		UserID:     "user1",
		TargetDays: 3,
		Activity:   "Gym",
		StartAt:    secondStart,
		EndAt:      secondStart.AddDate(0, 0, 7),
		CreatedAt:  secondStart,
	})
	if err != domain.ErrActiveGoalExists {
		t.Fatalf("expected ErrActiveGoalExists, got %v", err)
	}
}

func TestReportRepository_RecordGoalActivity_UsesUTCReportDate(t *testing.T) {
	_, repo, cleanup := setupTestDB(t)
	defer cleanup()

	ctx := context.Background()
	wib := time.FixedZone("WIB", 7*60*60)
	startAt := time.Date(2026, time.June, 8, 20, 0, 0, 0, wib)
	activityAt := time.Date(2026, time.June, 9, 1, 0, 0, 0, wib)
	if err := repo.SetGoal(ctx, &domain.WeeklyGoal{
		UserID:     "user1",
		TargetDays: 1,
		Activity:   "Olahraga",
		StartAt:    startAt,
		EndAt:      startAt.AddDate(0, 0, 7),
		CreatedAt:  startAt,
	}); err != nil {
		t.Fatalf("set goal: %v", err)
	}
	completed, err := repo.RecordGoalActivity(ctx, "user1", activityAt, "Lari malam")
	if err != nil || !completed {
		t.Fatalf("expected completion, completed=%v err=%v", completed, err)
	}

	activities, err := repo.GetGoalActivities(ctx, "user1", startAt, startAt.AddDate(0, 0, 7))
	if err != nil {
		t.Fatalf("get goal activities: %v", err)
	}
	if len(activities) != 1 {
		t.Fatalf("expected 1 activity, got %d", len(activities))
	}
	want := time.Date(2026, time.June, 8, 0, 0, 0, 0, time.UTC)
	if !activities[0].Date.Equal(want) {
		t.Fatalf("expected UTC report date %v, got %v", want, activities[0].Date)
	}
}

func TestReportRepository_RecordGoalActivity_CountsFinalPartialDayBeforeEnd(t *testing.T) {
	_, repo, cleanup := setupTestDB(t)
	defer cleanup()

	ctx := context.Background()
	wib := time.FixedZone("WIB", 7*60*60)
	startAt := time.Date(2026, time.June, 8, 16, 30, 0, 0, wib)
	endAt := startAt.AddDate(0, 0, 7)
	if err := repo.SetGoal(ctx, &domain.WeeklyGoal{
		UserID:     "user1",
		TargetDays: 1,
		Activity:   "Olahraga",
		StartAt:    startAt,
		EndAt:      endAt,
		CreatedAt:  startAt,
	}); err != nil {
		t.Fatalf("set goal: %v", err)
	}

	completed, err := repo.RecordGoalActivity(ctx, "user1", endAt.Add(-time.Hour), "Lari final")
	if err != nil || !completed {
		t.Fatalf("expected final partial day to count, completed=%v err=%v", completed, err)
	}
	completed, err = repo.RecordGoalActivity(ctx, "user1", endAt, "Terlambat")
	if err != nil {
		t.Fatalf("record at end: %v", err)
	}
	if completed {
		t.Fatal("activity exactly at end_at should not count as a new completion")
	}
}

func TestReportRepository_DeleteActiveGoal_DecrementsCompletedGoal(t *testing.T) {
	_, repo, cleanup := setupTestDB(t)
	defer cleanup()

	ctx := context.Background()
	startAt := time.Date(2026, time.June, 8, 16, 30, 0, 0, time.UTC)
	endAt := startAt.AddDate(0, 0, 7)
	report := &domain.Report{
		UserID:         "user1",
		Name:           "Budi",
		LastReportDate: startAt,
		StreakFreezes:  1,
	}
	if err := repo.UpsertReport(ctx, report); err != nil {
		t.Fatalf("upsert report: %v", err)
	}
	if err := repo.SetGoal(ctx, &domain.WeeklyGoal{
		UserID:     "user1",
		TargetDays: 1,
		Activity:   "Olahraga",
		StartAt:    startAt,
		EndAt:      endAt,
		CreatedAt:  startAt,
	}); err != nil {
		t.Fatalf("set goal: %v", err)
	}
	completed, err := repo.RecordGoalActivity(ctx, "user1", startAt.Add(time.Minute), "Lari")
	if err != nil || !completed {
		t.Fatalf("expected completion, completed=%v err=%v", completed, err)
	}

	if err := repo.DeleteActiveGoal(ctx, "user1", startAt.Add(time.Hour)); err != nil {
		t.Fatalf("delete active goal: %v", err)
	}
	goal, err := repo.GetActiveGoal(ctx, "user1", startAt.Add(time.Hour))
	if err != nil {
		t.Fatalf("get active goal: %v", err)
	}
	if goal != nil {
		t.Fatalf("expected goal deleted, got %+v", goal)
	}
	updated, err := repo.GetReport(ctx, "user1")
	if err != nil {
		t.Fatalf("get report: %v", err)
	}
	if updated.GoalsCompleted != 0 {
		t.Fatalf("expected GoalsCompleted=0 after reset, got %d", updated.GoalsCompleted)
	}
}

func TestReportRepository_DeleteActivityLog_ReopensCompletedGoalWhenBelowTarget(t *testing.T) {
	_, repo, cleanup := setupTestDB(t)
	defer cleanup()

	ctx := context.Background()
	startAt := time.Date(2026, time.June, 8, 16, 30, 0, 0, time.UTC)
	endAt := startAt.AddDate(0, 0, 7)
	report := &domain.Report{
		UserID:         "user1",
		Name:           "Budi",
		LastReportDate: startAt,
		StreakFreezes:  1,
	}
	if err := repo.UpsertReport(ctx, report); err != nil {
		t.Fatalf("upsert report: %v", err)
	}
	if err := repo.SetGoal(ctx, &domain.WeeklyGoal{
		UserID:     "user1",
		TargetDays: 2,
		Activity:   "Olahraga",
		StartAt:    startAt,
		EndAt:      endAt,
		CreatedAt:  startAt,
	}); err != nil {
		t.Fatalf("set goal: %v", err)
	}
	if err := repo.LogActivity(ctx, "user1", domain.GetToday(startAt)); err != nil {
		t.Fatalf("log day 1: %v", err)
	}
	if _, err := repo.RecordGoalActivity(ctx, "user1", startAt, "Lari"); err != nil {
		t.Fatalf("record day 1: %v", err)
	}
	secondDay := startAt.AddDate(0, 0, 1)
	if err := repo.LogActivity(ctx, "user1", domain.GetToday(secondDay)); err != nil {
		t.Fatalf("log day 2: %v", err)
	}
	completed, err := repo.RecordGoalActivity(ctx, "user1", secondDay, "Gym")
	if err != nil || !completed {
		t.Fatalf("expected goal completion, completed=%v err=%v", completed, err)
	}

	if err := repo.DeleteActivityLog(ctx, "user1", domain.GetToday(secondDay)); err != nil {
		t.Fatalf("delete activity: %v", err)
	}
	goal, err := repo.GetActiveGoal(ctx, "user1", startAt.Add(time.Hour))
	if err != nil {
		t.Fatalf("get active goal: %v", err)
	}
	if goal == nil || goal.CompletedAt != nil {
		t.Fatalf("expected goal reopened after falling below target, got %+v", goal)
	}
	updated, err := repo.GetReport(ctx, "user1")
	if err != nil {
		t.Fatalf("get report: %v", err)
	}
	if updated.GoalsCompleted != 0 {
		t.Fatalf("expected GoalsCompleted=0 after cancel, got %d", updated.GoalsCompleted)
	}
}

func TestReportRepository_DeleteActivityLogByKind_KeepsOtherKind(t *testing.T) {
	db, repo, cleanup := setupTestDB(t)
	defer cleanup()

	ctx := context.Background()
	today := domain.GetToday(time.Now())
	report := &domain.Report{UserID: "user1", Name: "Budi", LastReportDate: today, StreakFreezes: 1}
	if err := repo.UpsertReport(ctx, report); err != nil {
		t.Fatalf("upsert report: %v", err)
	}
	if err := repo.UpsertReportWithActivityKind(ctx, report, today, domain.ActivityKindRegularReport); err != nil {
		t.Fatalf("log regular: %v", err)
	}
	if err := repo.UpsertReportWithActivityKind(ctx, report, today, domain.ActivityKindSideQuest); err != nil {
		t.Fatalf("log sidequest: %v", err)
	}

	if err := repo.DeleteActivityLogByKind(ctx, "user1", today, domain.ActivityKindRegularReport); err != nil {
		t.Fatalf("delete regular: %v", err)
	}

	var totalCount, regularCount, sideQuestCount int
	err := db.QueryRowContext(ctx, `
		SELECT report_count, regular_report_count, sidequest_count
		FROM activity_logs
		WHERE user_id = ? AND activity_date = ?
	`, "user1", today.Format(time.DateOnly)).Scan(&totalCount, &regularCount, &sideQuestCount)
	if err != nil {
		t.Fatalf("query activity log: %v", err)
	}
	if totalCount != 1 || regularCount != 0 || sideQuestCount != 1 {
		t.Fatalf("expected only sidequest remaining, got total=%d regular=%d sidequest=%d", totalCount, regularCount, sideQuestCount)
	}

	if err := repo.DeleteActivityLogByKind(ctx, "user1", today, domain.ActivityKindSideQuest); err != nil {
		t.Fatalf("delete sidequest: %v", err)
	}
	err = db.QueryRowContext(ctx, `SELECT COUNT(*) FROM activity_logs WHERE user_id = ? AND activity_date = ?`, "user1", today.Format(time.DateOnly)).Scan(&totalCount)
	if err != nil {
		t.Fatalf("count activity log: %v", err)
	}
	if totalCount != 0 {
		t.Fatalf("expected activity log deleted after both kinds removed, got %d rows", totalCount)
	}
}

func TestReportRepository_DeleteLatestActivityLogByKind_DecrementsOnlyRequestedKind(t *testing.T) {
	db, repo, cleanup := setupTestDB(t)
	defer cleanup()

	ctx := context.Background()
	today := domain.GetToday(time.Now())
	report := &domain.Report{UserID: "user1", Name: "Budi", LastReportDate: today, StreakFreezes: 1}
	if err := repo.UpsertReport(ctx, report); err != nil {
		t.Fatalf("upsert report: %v", err)
	}
	if err := repo.UpsertReportWithActivityKind(ctx, report, today, domain.ActivityKindRegularReport); err != nil {
		t.Fatalf("log regular: %v", err)
	}
	for i := 0; i < 2; i++ {
		if err := repo.UpsertReportWithActivityKind(ctx, report, today, domain.ActivityKindSideQuest); err != nil {
			t.Fatalf("log sidequest %d: %v", i+1, err)
		}
	}

	remaining, err := repo.DeleteLatestActivityLogByKind(ctx, "user1", today, domain.ActivityKindSideQuest)
	if err != nil {
		t.Fatalf("delete latest sidequest: %v", err)
	}
	if remaining != 1 {
		t.Fatalf("expected 1 sidequest remaining, got %d", remaining)
	}

	var totalCount, regularCount, sideQuestCount int
	err = db.QueryRowContext(ctx, `
		SELECT report_count, regular_report_count, sidequest_count
		FROM activity_logs
		WHERE user_id = ? AND activity_date = ?
	`, "user1", today.Format(time.DateOnly)).Scan(&totalCount, &regularCount, &sideQuestCount)
	if err != nil {
		t.Fatalf("query activity log: %v", err)
	}
	if totalCount != 2 || regularCount != 1 || sideQuestCount != 1 {
		t.Fatalf("expected one regular and one sidequest remaining, got total=%d regular=%d sidequest=%d", totalCount, regularCount, sideQuestCount)
	}
}

func TestReportRepository_AllowMention_DefaultAndToggle(t *testing.T) {
	_, repo, cleanup := setupTestDB(t)
	defer cleanup()
	ctx := context.Background()

	report := &domain.Report{
		UserID:         "user1",
		Name:           "Alice",
		LastReportDate: time.Now().Truncate(time.Second),
	}
	if err := repo.UpsertReport(ctx, report); err != nil {
		t.Fatalf("UpsertReport() error = %v", err)
	}
	got, err := repo.GetReport(ctx, "user1")
	if err != nil || got == nil {
		t.Fatalf("GetReport() error = %v", err)
	}
	if got.AllowMention {
		t.Fatal("new report must default AllowMention=false")
	}

	report.AllowMention = true
	if err := repo.UpsertReport(ctx, report); err != nil {
		t.Fatalf("UpsertReport(true) error = %v", err)
	}
	got, err = repo.GetReport(ctx, "user1")
	if err != nil || got == nil || !got.AllowMention {
		t.Fatalf("AllowMention=true was not persisted: %+v err=%v", got, err)
	}

	report.AllowMention = false
	if err := repo.UpsertReport(ctx, report); err != nil {
		t.Fatalf("UpsertReport(false) error = %v", err)
	}
	got, err = repo.GetReport(ctx, "user1")
	if err != nil || got == nil || got.AllowMention {
		t.Fatalf("AllowMention=false was not persisted: %+v err=%v", got, err)
	}
}

func TestReportRepository_ResetPreservesAllowMention(t *testing.T) {
	_, repo, cleanup := setupTestDB(t)
	defer cleanup()
	ctx := context.Background()

	now := time.Now().Truncate(time.Second)
	report := &domain.Report{
		UserID:                "user1",
		Name:                  "Alice",
		AllowMention:          true,
		LastReportDate:        now,
		ActivityCount:         3,
		SeasonalActivityCount: 3,
		SeasonalPoints:        30,
	}
	if err := repo.UpsertReport(ctx, report); err != nil {
		t.Fatalf("UpsertReport() error = %v", err)
	}

	if err := repo.ResetAllReports(ctx); err != nil {
		t.Fatalf("ResetAllReports() error = %v", err)
	}
	got, err := repo.GetReport(ctx, "user1")
	if err != nil || got == nil {
		t.Fatalf("GetReport() after ResetAllReports error = %v", err)
	}
	if !got.AllowMention || got.SeasonalPoints != 0 {
		t.Fatalf("ResetAllReports must preserve AllowMention and clear progress: %+v", got)
	}

	report.SeasonalPoints = 20
	report.SeasonalActivityCount = 2
	if err := repo.UpsertReport(ctx, report); err != nil {
		t.Fatalf("UpsertReport() before archive error = %v", err)
	}
	if err := repo.ArchiveSeasonAndReset(ctx, 2); err != nil {
		t.Fatalf("ArchiveSeasonAndReset() error = %v", err)
	}
	got, err = repo.GetReport(ctx, "user1")
	if err != nil || got == nil {
		t.Fatalf("GetReport() after ArchiveSeasonAndReset error = %v", err)
	}
	if !got.AllowMention || got.SeasonalPoints != 0 {
		t.Fatalf("ArchiveSeasonAndReset must preserve AllowMention and clear progress: %+v", got)
	}
}

func insertTestEvent(t *testing.T, db *sql.DB, eventID, userID string, activityDate time.Time, source, metadataJSON string) {
	t.Helper()
	_, err := db.Exec(`
		INSERT INTO report_events (
			event_id, user_id, season_number, kind, activity_date,
			occurred_at_utc, recorded_at_utc, points_delta,
			regular_count_delta, sidequest_count_delta, source, metadata_json
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
	`, eventID, userID, 2, domain.ActivityKindRegularReport, activityDate.Format(time.DateOnly),
		activityDate.UTC().Format(time.RFC3339), activityDate.UTC().Format(time.RFC3339),
		10, 1, 0, source, metadataJSON)
	if err != nil {
		t.Fatalf("insert report_events %s: %v", eventID, err)
	}
}

func TestReportRepository_GetWalkDistanceTotals_AggregatesAndOrders(t *testing.T) {
	db, repo, cleanup := setupTestDB(t)
	defer cleanup()
	ctx := context.Background()

	base := time.Date(2026, time.September, 10, 0, 0, 0, 0, time.UTC)
	for _, report := range []*domain.Report{
		{UserID: "u1", Name: "Alice", LastReportDate: base},
		{UserID: "u2", Name: "Budi", LastReportDate: base},
	} {
		if err := repo.UpsertReport(ctx, report); err != nil {
			t.Fatalf("UpsertReport() error = %v", err)
		}
	}
	insertTestEvent(t, db, "e1", "u1", base, "whatsapp", `{"walk_steps": 4000, "walk_distance_km": 3.5}`)
	insertTestEvent(t, db, "e2", "u1", base.AddDate(0, 0, 1), "whatsapp", `{"walk_distance_km": 1.5}`)
	insertTestEvent(t, db, "e3", "u2", base, "whatsapp", `{"walk_distance_km": 4.0}`)
	insertTestEvent(t, db, "e4", "u2", base, "whatsapp", `{"walk_steps": 4000}`)

	entries, err := repo.GetWalkDistanceTotals(ctx, time.Time{})
	if err != nil {
		t.Fatalf("GetWalkDistanceTotals() error = %v", err)
	}
	if len(entries) != 2 {
		t.Fatalf("expected 2 entries, got %+v", entries)
	}
	if entries[0].UserID != "u1" || entries[0].Name != "Alice" || math.Abs(entries[0].DistanceKm-5.0) > 1e-9 {
		t.Fatalf("unexpected first entry: %+v", entries[0])
	}
	if entries[1].UserID != "u2" || entries[1].Name != "Budi" || math.Abs(entries[1].DistanceKm-4.0) > 1e-9 {
		t.Fatalf("unexpected second entry: %+v", entries[1])
	}
}

func TestReportRepository_GetWalkDistanceTotals_FiltersBySince(t *testing.T) {
	db, repo, cleanup := setupTestDB(t)
	defer cleanup()
	ctx := context.Background()

	if err := repo.UpsertReport(ctx, &domain.Report{
		UserID: "u1", Name: "Alice",
		LastReportDate: time.Date(2026, time.September, 10, 0, 0, 0, 0, time.UTC),
	}); err != nil {
		t.Fatalf("UpsertReport() error = %v", err)
	}
	oldDate := time.Date(2026, time.August, 30, 0, 0, 0, 0, time.UTC)
	seasonDate := time.Date(2026, time.September, 1, 0, 0, 0, 0, time.UTC)
	weekDate := time.Date(2026, time.September, 10, 0, 0, 0, 0, time.UTC)
	insertTestEvent(t, db, "old", "u1", oldDate, "whatsapp", `{"walk_distance_km": 1.0}`)
	insertTestEvent(t, db, "season", "u1", seasonDate, "whatsapp", `{"walk_distance_km": 2.0}`)
	insertTestEvent(t, db, "week", "u1", weekDate, "whatsapp", `{"walk_distance_km": 4.0}`)

	all, err := repo.GetWalkDistanceTotals(ctx, time.Time{})
	if err != nil || len(all) != 1 || math.Abs(all[0].DistanceKm-7.0) > 1e-9 {
		t.Fatalf("all-time total wrong: %+v err=%v", all, err)
	}
	season, err := repo.GetWalkDistanceTotals(ctx, seasonDate)
	if err != nil || len(season) != 1 || math.Abs(season[0].DistanceKm-6.0) > 1e-9 {
		t.Fatalf("season total wrong: %+v err=%v", season, err)
	}
	week, err := repo.GetWalkDistanceTotals(ctx, weekDate)
	if err != nil || len(week) != 1 || math.Abs(week[0].DistanceKm-4.0) > 1e-9 {
		t.Fatalf("week total wrong: %+v err=%v", week, err)
	}
}

func TestReportRepository_GetWalkDistanceTotals_CancelNetsToZero(t *testing.T) {
	db, repo, cleanup := setupTestDB(t)
	defer cleanup()
	ctx := context.Background()

	base := time.Date(2026, time.September, 10, 0, 0, 0, 0, time.UTC)
	for _, report := range []*domain.Report{
		{UserID: "u1", Name: "Alice", LastReportDate: base},
		{UserID: "u2", Name: "Budi", LastReportDate: base},
	} {
		if err := repo.UpsertReport(ctx, report); err != nil {
			t.Fatalf("UpsertReport() error = %v", err)
		}
	}
	insertTestEvent(t, db, "f1", "u1", base, "whatsapp", `{"walk_distance_km": 5.0}`)
	insertTestEvent(t, db, "c1", "u1", base, "cancel", `{"walk_distance_km": -5.0}`)
	insertTestEvent(t, db, "f2", "u2", base, "whatsapp", `{"walk_distance_km": 3.0}`)
	insertTestEvent(t, db, "c2", "u2", base, "cancel", `{"walk_distance_km": -1.0}`)

	entries, err := repo.GetWalkDistanceTotals(ctx, time.Time{})
	if err != nil {
		t.Fatalf("GetWalkDistanceTotals() error = %v", err)
	}
	if len(entries) != 1 || entries[0].UserID != "u2" || math.Abs(entries[0].DistanceKm-2.0) > 1e-9 {
		t.Fatalf("expected cancelled u1 omitted and u2 net 2.0, got %+v", entries)
	}
}

func TestReportRepository_BackfillHistoricalWalkCancelDistance(t *testing.T) {
	db, repo, cleanup := setupTestDB(t)
	defer cleanup()
	ctx := context.Background()

	base := time.Date(2026, time.September, 10, 0, 0, 0, 0, time.UTC)
	for _, report := range []*domain.Report{
		{UserID: "u1", Name: "Alice", LastReportDate: base},
		{UserID: "u2", Name: "Budi", LastReportDate: base},
	} {
		if err := repo.UpsertReport(ctx, report); err != nil {
			t.Fatalf("UpsertReport() error = %v", err)
		}
	}
	insertTestEvent(t, db, "hf1", "u1", base, "whatsapp", `{"walk_steps": 6500, "walk_distance_km": 5.0}`)
	insertTestEvent(t, db, "hc1", "u1", base, "cancel", `{"walk_steps": -6500}`)
	insertTestEvent(t, db, "hf2", "u2", base, "whatsapp", `{"walk_steps": 4000, "walk_distance_km": 3.1}`)
	insertTestEvent(t, db, "hf3", "u2", base, "whatsapp", `{"walk_steps": 3000, "walk_distance_km": 2.4}`)
	insertTestEvent(t, db, "hc2", "u2", base, "cancel", `{"walk_steps": -3000}`)

	if err := repo.InitTable(ctx); err != nil {
		t.Fatalf("InitTable() backfill error = %v", err)
	}
	entries, err := repo.GetWalkDistanceTotals(ctx, time.Time{})
	if err != nil {
		t.Fatalf("GetWalkDistanceTotals() error = %v", err)
	}
	if len(entries) != 1 || entries[0].UserID != "u2" || math.Abs(entries[0].DistanceKm-3.1) > 1e-9 {
		t.Fatalf("expected historical cancel netting to leave only u2 at 3.1 km, got %+v", entries)
	}

	var cancelDistance float64
	if err := db.QueryRowContext(ctx, `SELECT CAST(json_extract(metadata_json, '$.walk_distance_km') AS REAL) FROM report_events WHERE event_id = 'hc1'`).Scan(&cancelDistance); err != nil {
		t.Fatalf("read backfilled cancel distance: %v", err)
	}
	if math.Abs(cancelDistance+5.0) > 1e-9 {
		t.Fatalf("backfilled cancel distance = %v, want -5", cancelDistance)
	}
}
