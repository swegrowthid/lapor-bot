package http

import (
	"bytes"
	"context"
	"database/sql"
	"encoding/json"
	"io"
	"math"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	_ "github.com/mattn/go-sqlite3"

	"github.com/fardannozami/whatsapp-gateway/internal/app/usecase"
	"github.com/fardannozami/whatsapp-gateway/internal/domain"
	"github.com/fardannozami/whatsapp-gateway/internal/infra/sqlite"
)

func setupHTTPTestServer(t *testing.T) (*Server, *sqlite.ReportRepository) {
	t.Helper()
	db, err := sql.Open("sqlite3", ":memory:")
	if err != nil {
		t.Fatalf("open db: %v", err)
	}
	t.Cleanup(func() { db.Close() })
	repo := sqlite.NewReportRepository(db)
	if err := repo.InitTable(context.Background()); err != nil {
		t.Fatalf("init table: %v", err)
	}
	return &Server{repo: repo, jwtSecret: "test-secret", jwtExpiryHours: 1}, repo
}

func authRequest(t *testing.T, s *Server, method, path string, body any, phone string) (*http.Request, *httptest.ResponseRecorder) {
	t.Helper()
	reader := bytes.NewReader(nil)
	if body != nil {
		raw, err := json.Marshal(body)
		if err != nil {
			t.Fatalf("marshal body: %v", err)
		}
		reader = bytes.NewReader(raw)
	}
	req := httptest.NewRequest(method, path, reader)
	token, _, err := s.generateToken(phone)
	if err != nil {
		t.Fatalf("generate token: %v", err)
	}
	req.Header.Set("Authorization", "Bearer "+token)
	return req, httptest.NewRecorder()
}

func TestHandleMentionPreference_OnlyAuthenticatedUserResponse(t *testing.T) {
	s, repo := setupHTTPTestServer(t)
	ctx := context.Background()
	phone := "628123456789"
	report := &domain.Report{
		UserID: phone, Name: "Alice",
		LastReportDate: time.Now().Truncate(time.Second),
	}
	if err := repo.UpsertReport(ctx, report); err != nil {
		t.Fatalf("UpsertReport() error = %v", err)
	}

	getReq, getRec := authRequest(t, s, http.MethodGet, "/api/user", nil, phone)
	s.AuthMiddleware(s.HandleGetUser).ServeHTTP(getRec, getReq)
	var before map[string]any
	if err := json.Unmarshal(getRec.Body.Bytes(), &before); err != nil {
		t.Fatalf("decode GET /api/user: %v", err)
	}
	if v, ok := before["allow_mention"]; ok && v != false {
		t.Fatalf("default allow_mention should be omitted or false, got %v", v)
	}

	body := map[string]any{"allow_mention": true}
	raw, _ := json.Marshal(body)
	patchReq := httptest.NewRequest(http.MethodPatch, "/api/user/mention", bytes.NewReader(raw))
	token, _, _ := s.generateToken(phone)
	patchReq.Header.Set("Authorization", "Bearer "+token)
	patchRec := httptest.NewRecorder()
	s.AuthMiddleware(s.HandleUpdateMention).ServeHTTP(patchRec, patchReq)
	if patchRec.Code != http.StatusOK {
		t.Fatalf("PATCH /api/user/mention status = %d body=%s", patchRec.Code, patchRec.Body.String())
	}
	var patchResp struct {
		Success      bool   `json:"success"`
		Message      string `json:"message"`
		AllowMention bool   `json:"allow_mention"`
	}
	if err := json.Unmarshal(patchRec.Body.Bytes(), &patchResp); err != nil {
		t.Fatalf("decode PATCH response: %v", err)
	}
	if !patchResp.Success || !patchResp.AllowMention || patchResp.Message == "" {
		t.Fatalf("unexpected PATCH response: %+v", patchResp)
	}

	getReq, getRec = authRequest(t, s, http.MethodGet, "/api/user", nil, phone)
	s.AuthMiddleware(s.HandleGetUser).ServeHTTP(getRec, getReq)
	var after map[string]any
	if err := json.Unmarshal(getRec.Body.Bytes(), &after); err != nil {
		t.Fatalf("decode GET /api/user after patch: %v", err)
	}
	if after["allow_mention"] != true {
		t.Fatalf("GET /api/user allow_mention = %v, want true", after["allow_mention"])
	}

	rows, err := s.AssemblePublicLeaderboard(ctx)
	if err != nil {
		t.Fatalf("AssemblePublicLeaderboard() error = %v", err)
	}
	if len(rows) != 1 {
		t.Fatalf("expected 1 leaderboard row, got %d", len(rows))
	}
	encoded, err := json.Marshal(rows)
	if err != nil {
		t.Fatalf("marshal leaderboard: %v", err)
	}
	var publicRows []map[string]any
	if err := json.Unmarshal(encoded, &publicRows); err != nil {
		t.Fatalf("decode leaderboard: %v", err)
	}
	if _, ok := publicRows[0]["allow_mention"]; ok {
		t.Fatalf("public leaderboard must not expose allow_mention: %s", string(encoded))
	}
}

func TestEnrichedDistanceTotals(t *testing.T) {
	s, repo := setupHTTPTestServer(t)
	ctx := context.Background()
	phone := "628123456789"
	now := time.Now()
	today := domain.GetToday(now)
	_, seasonStart := usecase.GetCurrentSessionInfo(now)
	weekStart := domain.GetStartOfISOWeek(now)
	oldDate := seasonStart.AddDate(0, 0, -1)
	if !oldDate.Before(weekStart) {
		// A mid-week season start (e.g. 1 Jan 2027, a Friday) leaves the day
		// before it inside the current ISO week. Move the fixture before the
		// week start so the old event stays outside season and week totals.
		oldDate = weekStart.AddDate(0, 0, -1)
	}

	report := &domain.Report{
		UserID: phone, Name: "Alice",
		LastReportDate: now.Truncate(time.Second),
	}
	if err := repo.UpsertReport(ctx, report); err != nil {
		t.Fatalf("UpsertReport() error = %v", err)
	}
	for _, ev := range []domain.ReportActivityEvent{
		{
			EventID: "old-dist", UserID: phone, SeasonNumber: 1,
			Kind: domain.ActivityKindRegularReport, ActivityDate: oldDate,
			OccurredAt: oldDate, PointsDelta: 10, RegularCountDelta: 1,
			Source: "whatsapp", MetadataJSON: `{"walk_distance_km": 2.0}`,
		},
		{
			EventID: "today-dist", UserID: phone, SeasonNumber: 2,
			Kind: domain.ActivityKindRegularReport, ActivityDate: today,
			OccurredAt: now, PointsDelta: 10, RegularCountDelta: 1,
			Source: "whatsapp", MetadataJSON: `{"walk_distance_km": 3.5}`,
		},
	} {
		if err := repo.UpsertReportWithActivityEvent(ctx, report, ev); err != nil {
			t.Fatalf("UpsertReportWithActivityEvent(%s) error = %v", ev.EventID, err)
		}
	}

	rows, err := s.AssemblePublicLeaderboard(ctx)
	if err != nil {
		t.Fatalf("AssemblePublicLeaderboard() error = %v", err)
	}
	if len(rows) != 1 {
		t.Fatalf("expected 1 leaderboard row, got %d", len(rows))
	}
	row := rows[0]
	if math.Abs(row.WalkDistanceTotalKm-5.5) > 1e-9 {
		t.Fatalf("all-time distance = %v, want 5.5", row.WalkDistanceTotalKm)
	}
	if math.Abs(row.SeasonalWalkDistanceKm-3.5) > 1e-9 {
		t.Fatalf("season distance = %v, want 3.5", row.SeasonalWalkDistanceKm)
	}
	if math.Abs(row.WeekWalkDistanceKm-3.5) > 1e-9 {
		t.Fatalf("week distance = %v, want 3.5", row.WeekWalkDistanceKm)
	}

	getReq, getRec := authRequest(t, s, http.MethodGet, "/api/user", nil, phone)
	s.AuthMiddleware(s.HandleGetUser).ServeHTTP(getRec, getReq)
	var userResp EnrichedReport
	if err := json.Unmarshal(getRec.Body.Bytes(), &userResp); err != nil {
		t.Fatalf("decode GET /api/user: %v", err)
	}
	if math.Abs(userResp.WalkDistanceTotalKm-5.5) > 1e-9 ||
		math.Abs(userResp.SeasonalWalkDistanceKm-3.5) > 1e-9 ||
		math.Abs(userResp.WeekWalkDistanceKm-3.5) > 1e-9 {
		t.Fatalf("GET /api/user distance fields wrong: total=%v season=%v week=%v",
			userResp.WalkDistanceTotalKm, userResp.SeasonalWalkDistanceKm, userResp.WeekWalkDistanceKm)
	}
}

func TestHandleGetUserByPhone_ReturnsMentionAndDistanceFields(t *testing.T) {
	s, repo := setupHTTPTestServer(t)
	ctx := context.Background()
	phone := "628123456789"
	now := time.Now()
	today := domain.GetToday(now)
	_, seasonStart := usecase.GetCurrentSessionInfo(now)
	preSeason := seasonStart.AddDate(0, 0, -8)

	report := &domain.Report{
		UserID: phone, Name: "Alice",
		LastReportDate: now.Truncate(time.Second),
	}
	if err := repo.UpsertReport(ctx, report); err != nil {
		t.Fatalf("UpsertReport() error = %v", err)
	}
	for _, ev := range []domain.ReportActivityEvent{
		{
			EventID: "pre-season-dist", UserID: phone, SeasonNumber: 1,
			Kind: domain.ActivityKindRegularReport, ActivityDate: preSeason,
			OccurredAt: preSeason, PointsDelta: 10, RegularCountDelta: 1,
			Source: "whatsapp", MetadataJSON: `{"walk_distance_km": 2.0}`,
		},
		{
			EventID: "today-dist", UserID: phone, SeasonNumber: 2,
			Kind: domain.ActivityKindRegularReport, ActivityDate: today,
			OccurredAt: now, PointsDelta: 10, RegularCountDelta: 1,
			Source: "whatsapp", MetadataJSON: `{"walk_distance_km": 3.5}`,
		},
	} {
		if err := repo.UpsertReportWithActivityEvent(ctx, report, ev); err != nil {
			t.Fatalf("UpsertReportWithActivityEvent(%s) error = %v", ev.EventID, err)
		}
	}
	if err := repo.AddWalkSteps(ctx, phone, preSeason, 2000); err != nil {
		t.Fatalf("AddWalkSteps(preSeason) error = %v", err)
	}
	if err := repo.AddWalkSteps(ctx, phone, today, 4000); err != nil {
		t.Fatalf("AddWalkSteps(today) error = %v", err)
	}

	patchReq, patchRec := authRequest(t, s, http.MethodPatch, "/api/user/mention", map[string]any{"allow_mention": true}, phone)
	s.AuthMiddleware(s.HandleUpdateMention).ServeHTTP(patchRec, patchReq)
	if patchRec.Code != http.StatusOK {
		t.Fatalf("PATCH /api/user/mention status = %d body=%s", patchRec.Code, patchRec.Body.String())
	}

	req, rec := authRequest(t, s, http.MethodPost, "/api/user", nil, phone)
	s.AuthMiddleware(s.HandleGetUserByPhone).ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("POST /api/user status = %d body=%s", rec.Code, rec.Body.String())
	}
	var resp EnrichedReport
	if err := json.Unmarshal(rec.Body.Bytes(), &resp); err != nil {
		t.Fatalf("decode POST /api/user: %v", err)
	}
	if !resp.AllowMention {
		t.Fatal("POST /api/user allow_mention = false, want true")
	}
	if math.Abs(resp.WalkDistanceTotalKm-5.5) > 1e-9 ||
		math.Abs(resp.SeasonalWalkDistanceKm-3.5) > 1e-9 ||
		math.Abs(resp.WeekWalkDistanceKm-3.5) > 1e-9 {
		t.Fatalf("POST /api/user distance fields wrong: total=%v season=%v week=%v",
			resp.WalkDistanceTotalKm, resp.SeasonalWalkDistanceKm, resp.WeekWalkDistanceKm)
	}
	if resp.WalkStepsTotal != 6000 || resp.SeasonalWalkSteps != 4000 || resp.WeekWalkSteps != 4000 {
		t.Fatalf("POST /api/user step fields wrong: total=%d season=%d week=%d",
			resp.WalkStepsTotal, resp.SeasonalWalkSteps, resp.WeekWalkSteps)
	}
}

func TestBuildDailyActivityUsesRealDailyCounts(t *testing.T) {
	today := time.Date(2026, time.September, 10, 0, 0, 0, 0, time.UTC)
	dates := []time.Time{today.AddDate(0, 0, -2), today.AddDate(0, 0, -1), today}
	counts := map[string]int{
		dates[0].Format(time.DateOnly): 1,
		dates[1].Format(time.DateOnly): 2,
		dates[2].Format(time.DateOnly): 3,
	}
	activity, activeDays, _, _ := buildDailyActivity(dates, today, 3, counts)
	if activeDays != 3 {
		t.Fatalf("activeDays = %d, want 3", activeDays)
	}
	if len(activity) != 3 || activity[0].Count != 1 || activity[1].Count != 2 || activity[2].Count != 3 {
		t.Fatalf("daily counts wrong: %+v", activity)
	}
}

func TestHandleStaticCachePolicy(t *testing.T) {
	dist := t.TempDir()
	if err := os.MkdirAll(filepath.Join(dist, "assets"), 0o755); err != nil {
		t.Fatalf("mkdir assets: %v", err)
	}
	writeFile := func(rel, content string) {
		t.Helper()
		if err := os.WriteFile(filepath.Join(dist, rel), []byte(content), 0o644); err != nil {
			t.Fatalf("write %s: %v", rel, err)
		}
	}
	writeFile("index.html", "<html>index</html>")
	writeFile(filepath.Join("assets", "index-abc123.js"), "console.log(1)")
	writeFile("favicon.svg", "<svg/>")

	server := &Server{StaticDir: dist}
	srv := httptest.NewServer(http.HandlerFunc(server.HandleStatic))
	t.Cleanup(srv.Close)

	cases := []struct {
		path       string
		wantCache  string
		wantSubset string
	}{
		{path: "/", wantCache: "no-cache", wantSubset: "index"},
		{path: "/some/spa/route", wantCache: "no-cache", wantSubset: "index"},
		{path: "/assets/index-abc123.js", wantCache: "public, max-age=31536000, immutable", wantSubset: "console.log"},
		{path: "/favicon.svg", wantCache: "public, max-age=3600, must-revalidate", wantSubset: "<svg"},
	}
	for _, tc := range cases {
		resp, err := srv.Client().Get(srv.URL + tc.path)
		if err != nil {
			t.Fatalf("GET %s: %v", tc.path, err)
		}
		body, _ := io.ReadAll(resp.Body)
		resp.Body.Close()
		if got := resp.Header.Get("Cache-Control"); got != tc.wantCache {
			t.Errorf("GET %s Cache-Control = %q, want %q", tc.path, got, tc.wantCache)
		}
		if !strings.Contains(string(body), tc.wantSubset) {
			t.Errorf("GET %s body missing %q", tc.path, tc.wantSubset)
		}
	}
}
