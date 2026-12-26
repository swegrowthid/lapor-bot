package domain

import "testing"

func TestGetNextSeasonRank_UsesSeasonThresholds(t *testing.T) {
	next, remaining := GetNextSeasonRank(915)
	if next == nil {
		t.Fatal("expected next season rank")
	}
	if next.Name != "Legend" || remaining != 335 {
		t.Fatalf("next rank = %s, remaining = %d; want Legend, 335", next.Name, remaining)
	}
}

func TestAllJobClasses_Icons(t *testing.T) {
	want := map[string]string{
		"fighter":     "⚔️",
		"tank":        "🛡️",
		"assassin":    "🗡️",
		"mage":        "🧙",
		"ranger":      "🏹",
		"healer":      "🩺",
		"necromancer": "💀",
	}
	if len(AllJobClasses) != len(want) {
		t.Fatalf("job class count = %d, want %d", len(AllJobClasses), len(want))
	}
	for _, job := range AllJobClasses {
		if got, ok := want[job.ID]; !ok || job.Icon != got {
			t.Fatalf("job %q icon = %q, want %q", job.ID, job.Icon, got)
		}
	}
}
