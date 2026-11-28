package usecase

import (
	"strings"
	"testing"
	"time"

	"github.com/fardannozami/whatsapp-gateway/internal/domain"
)

func TestFormatGoalStatusRendersAlignedBlock(t *testing.T) {
	start := time.Date(2026, 11, 23, 15, 0, 0, 0, goalLocation)
	goal := &domain.WeeklyGoal{
		TargetDays: 3,
		Activity:   "Olahraga",
		StartAt:    start,
		EndAt:      start.AddDate(0, 0, 7),
	}
	activities := []domain.GoalActivity{
		{Date: start, Activity: "Olahraga"},
		{Date: start.AddDate(0, 0, 1), Activity: "Push day"},
	}

	msg := formatGoalStatus(goal, activities, start.AddDate(0, 0, 2))

	if strings.Contains(msg, "|") {
		t.Errorf("goal status must not use markdown table pipes, got:\n%s", msg)
	}
	for _, want := range []string{"```", "[x]", "[ ]", "Progress: ▓▓░░░░░ 2/3", "Goal aktif: 3x Olahraga"} {
		if !strings.Contains(msg, want) {
			t.Errorf("expected goal status to contain %q, got:\n%s", want, msg)
		}
	}

	inBlock := false
	for _, line := range strings.Split(msg, "\n") {
		if line == "```" {
			inBlock = !inBlock
			continue
		}
		if inBlock && displayWidth(line) > maxMonospaceColumns {
			t.Errorf("goal table line %q is %d cells wide, limit is %d", line, displayWidth(line), maxMonospaceColumns)
		}
	}
}

func TestFormatGoalStatusFallsBackWhenActivityIsWide(t *testing.T) {
	start := time.Date(2026, 11, 23, 15, 0, 0, 0, goalLocation)
	goal := &domain.WeeklyGoal{
		TargetDays: 2,
		Activity:   "Olahraga ringan",
		StartAt:    start,
		EndAt:      start.AddDate(0, 0, 7),
	}
	activities := []domain.GoalActivity{
		{Date: start, Activity: "Olahraga ringan banget"},
	}

	msg := formatGoalStatus(goal, activities, start.AddDate(0, 0, 1))

	if strings.Contains(msg, "```") {
		t.Errorf("a wide activity must not produce a broken block, got:\n%s", msg)
	}
	if !strings.Contains(msg, "[x]") {
		t.Errorf("fallback rows must still show completion, got:\n%s", msg)
	}
}
