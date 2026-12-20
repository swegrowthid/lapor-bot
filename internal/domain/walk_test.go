package domain

import "testing"

func TestParseWalkReport(t *testing.T) {
	tests := []struct {
		name      string
		text      string
		wantSteps int
		wantOK    bool
	}{
		{name: "plain steps", text: "jalan kaki 8000", wantSteps: 8000, wantOK: true},
		{name: "dot separator", text: "/lapor jalan kaki 12.500", wantSteps: 12500, wantOK: true},
		{name: "comma separator", text: "jalan kaki 12,500 langkah", wantSteps: 12500, wantOK: true},
		{name: "k suffix", text: "walk 10k", wantSteps: 10000, wantOK: true},
		{name: "rb suffix", text: "jalan 8rb", wantSteps: 8000, wantOK: true},
		{name: "ribu suffix", text: "jalan pagi 8ribu langkah", wantSteps: 8000, wantOK: true},
		{name: "with strava link", text: "jalan kaki 12.500 https://www.strava.com/activities/123456789", wantSteps: 12500, wantOK: true},
		{name: "link before number", text: "https://strava.com/activities/98765 jalan sore 7500", wantSteps: 7500, wantOK: true},
		{name: "english walking", text: "Walking 6500 steps", wantSteps: 6500, wantOK: true},
		{name: "langkah keyword only", text: "langkah hari ini 4200", wantSteps: 4200, wantOK: true},
		{name: "no number falls back", text: "jalan pagi santai", wantSteps: 0, wantOK: false},
		// "30" is below MinWalkSteps: falls through to the regular /lapor flow.
		{name: "minutes not steps", text: "jalan 30 menit", wantSteps: 0, wantOK: false},
		{name: "below threshold ignored", text: "jalan kaki 99", wantSteps: 0, wantOK: false},
		{name: "absurd input rejected", text: "jalan kaki 999999999", wantSteps: 0, wantOK: false},
		{name: "no walk keyword", text: "lari 10 km", wantSteps: 0, wantOK: false},
		{name: "glued suffix token", text: "jalan kaki 12.500langkah", wantSteps: 12500, wantOK: true},
		{name: "km decimal comma", text: "/lapor jalan kaki 2,5 km", wantSteps: 3250, wantOK: true},
		{name: "km decimal dot", text: "jalan pagi 2.5 km", wantSteps: 3250, wantOK: true},
		{name: "km glued", text: "jalan 2,5km", wantSteps: 3250, wantOK: true},
		{name: "km integer", text: "walk 5 km", wantSteps: 6500, wantOK: true},
		{name: "kilometer word", text: "jalan kaki 3 kilometer", wantSteps: 3900, wantOK: true},
		{name: "km with strava link", text: "jalan 4,2 km https://www.strava.com/activities/123456789", wantSteps: 5460, wantOK: true},
		{name: "explicit steps beat km", text: "jalan 2,5 km 3.400 langkah", wantSteps: 3400, wantOK: true},
		{name: "km number not read as steps", text: "jalan 250 km", wantSteps: 0, wantOK: false},
		{name: "km too short", text: "jalan 0,05 km", wantSteps: 0, wantOK: false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			steps, ok := ParseWalkReport(tt.text)
			if ok != tt.wantOK {
				t.Fatalf("ParseWalkReport(%q) ok=%v, want %v", tt.text, ok, tt.wantOK)
			}
			if steps != tt.wantSteps {
				t.Fatalf("ParseWalkReport(%q) steps=%d, want %d", tt.text, steps, tt.wantSteps)
			}
		})
	}
}

func TestParseWalkReportDetailStepsAndDistance(t *testing.T) {
	tests := []struct {
		name         string
		text         string
		wantSteps    int
		wantKm       float64
		wantExplicit bool
		wantOK       bool
	}{
		{name: "steps and distance together", text: "jalan kaki 8000 langkah 6,2 km", wantSteps: 8000, wantKm: 6.2, wantExplicit: true, wantOK: true},
		{name: "distance before steps", text: "jalan 2,5 km 3.400 langkah", wantSteps: 3400, wantKm: 2.5, wantExplicit: true, wantOK: true},
		{name: "distance only converts", text: "jalan kaki 2,5 km", wantSteps: 3250, wantKm: 2.5, wantExplicit: false, wantOK: true},
		{name: "steps only no distance", text: "jalan kaki 8000", wantSteps: 8000, wantKm: 0, wantExplicit: true, wantOK: true},
		{name: "absurd distance rejected", text: "jalan kaki 250 km", wantSteps: 0, wantKm: 0, wantExplicit: false, wantOK: false},
		{name: "absurd distance dropped beside valid steps", text: "jalan kaki 8000 langkah 250 km", wantSteps: 8000, wantKm: 0, wantExplicit: true, wantOK: true},
		{name: "no walk keyword", text: "lari 10 km", wantSteps: 0, wantKm: 0, wantExplicit: false, wantOK: false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, ok := ParseWalkReportDetail(tt.text)
			if ok != tt.wantOK {
				t.Fatalf("ParseWalkReportDetail(%q) ok=%v, want %v", tt.text, ok, tt.wantOK)
			}
			if !ok {
				return
			}
			if got.Steps != tt.wantSteps || got.DistanceKm != tt.wantKm || got.ExplicitSteps != tt.wantExplicit {
				t.Fatalf("ParseWalkReportDetail(%q) = %+v, want steps=%d km=%v explicit=%v", tt.text, got, tt.wantSteps, tt.wantKm, tt.wantExplicit)
			}
			if got.HasDistance != (tt.wantKm > 0) {
				t.Fatalf("HasDistance = %v, want %v", got.HasDistance, tt.wantKm > 0)
			}
		})
	}
}

func TestFormatKmID(t *testing.T) {
	tests := []struct {
		km   float64
		want string
	}{
		{km: 6, want: "6"},
		{km: 6.5, want: "6,5"},
		{km: 6.25, want: "6,25"},
		{km: 0.5, want: "0,5"},
	}
	for _, tt := range tests {
		if got := FormatKmID(tt.km); got != tt.want {
			t.Errorf("FormatKmID(%v) = %q, want %q", tt.km, got, tt.want)
		}
	}
}

func TestWalkCandidateStepsDistance(t *testing.T) {
	if got := WalkCandidateSteps("jalan 250 km"); got != 325000 {
		t.Fatalf("WalkCandidateSteps = %d, want 325000", got)
	}
	if got := WalkCandidateSteps("jalan 0,05 km"); got != 65 {
		t.Fatalf("WalkCandidateSteps = %d, want 65", got)
	}
}

func TestFormatStepsID(t *testing.T) {
	tests := []struct {
		steps int
		want  string
	}{
		{steps: 0, want: "0"},
		{steps: 42, want: "42"},
		{steps: 999, want: "999"},
		{steps: 1000, want: "1.000"},
		{steps: 12500, want: "12.500"},
		{steps: 1234567, want: "1.234.567"},
	}
	for _, tt := range tests {
		if got := FormatStepsID(tt.steps); got != tt.want {
			t.Errorf("FormatStepsID(%d) = %q, want %q", tt.steps, got, tt.want)
		}
	}
}
