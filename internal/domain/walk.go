package domain

import (
	"math"
	"strconv"
	"strings"
	"unicode"
)

const (
	// MinWalkSteps is the smallest plausible step count for a walk report.
	// Values below this (e.g. "jalan 30 menit") are treated as ordinary
	// activity text, not as a steps report.
	MinWalkSteps = 100
	// MaxWalkStepsPerReport rejects typos and absurd inputs; even a 100-mile
	// ultra is roughly 200k steps.
	MaxWalkStepsPerReport = 250000
	// WalkStepsPerKm converts a distance report ("jalan 2,5 km") into steps,
	// based on an average adult stride of roughly 0.77 m.
	WalkStepsPerKm = 1300
)

// walkDistanceUnits are the unit words that turn the preceding number into a
// distance in kilometres instead of a step count.
var walkDistanceUnits = []string{"km", "kilometer"}

// walkKeywords are matched with the same boundary-aware matcher used for
// activity attributes so "jalan pagi" matches but "jalan123" does not.
var walkKeywords = []string{"jalan kaki", "jalan", "walk", "walking", "langkah", "steps"}

// walkNumberSuffixes expand compact Indonesian step notation ("8rb", "8ribu",
// "8k") to the full count. Longest suffix first so "8ribu" strips "ribu".
var walkNumberSuffixes = []struct {
	suffix     string
	multiplier int
}{
	{"ribu", 1000},
	{"rb", 1000},
	{"k", 1000},
}

// HasWalkKeyword reports whether text contains any walk trigger keyword
// (jalan kaki, jalan, walk, walking, langkah, steps) using the same
// boundary-aware matcher as activity attributes. Exported so callers can
// distinguish "not a walk report" from "walk intent but missing/invalid steps".
func HasWalkKeyword(text string) bool {
	normalized := normalizeActivityText(text)
	return containsAnyActivityKeyword(normalized, walkKeywords)
}

// WalkReport is a parsed walk report. Steps is the credited step count:
// the explicit step count when present, otherwise the distance converted
// with WalkStepsPerKm. DistanceKm keeps the user-reported distance so a
// combined report ("jalan kaki 8000 langkah 6,2 km") can show both; it is
// never added on top of explicit steps (that would double count the walk).
type WalkReport struct {
	Steps         int
	DistanceKm    float64
	HasDistance   bool
	ExplicitSteps bool
}

// WalkCandidateSteps returns the largest numeric step candidate found in the
// raw text (thousand separators and rb/ribu/k suffixes expanded, km distances
// converted to steps), regardless of keyword presence or range. 0 means no
// number found. Used to tailor the validation message when HasWalkKeyword is
// true but ParseWalkReport fails.
func WalkCandidateSteps(text string) int {
	steps, _, distanceSteps := walkCandidates(text)
	if steps >= MinWalkSteps || distanceSteps == 0 {
		return steps
	}
	return distanceSteps
}

// ParseWalkReportDetail is ParseWalkReport plus the reported distance.
// A report may carry explicit steps, a distance, or both
// ("jalan kaki 8000 langkah 6,2 km"): explicit steps win the credit and
// the distance is kept for display. Distance alone converts to steps.
func ParseWalkReportDetail(text string) (WalkReport, bool) {
	if !HasWalkKeyword(text) {
		return WalkReport{}, false
	}
	steps, distanceKm, distanceSteps := walkCandidates(text)
	report := WalkReport{DistanceKm: distanceKm, HasDistance: distanceKm > 0}
	if steps >= MinWalkSteps {
		report.Steps = steps
		report.ExplicitSteps = true
	} else if distanceSteps > 0 {
		report.Steps = distanceSteps
	}
	if report.Steps < MinWalkSteps || report.Steps > MaxWalkStepsPerReport {
		return WalkReport{}, false
	}
	// An absurd distance paired with valid explicit steps is dropped for
	// display instead of being shown/stored ("8000 langkah 250 km").
	if report.ExplicitSteps && distanceSteps > MaxWalkStepsPerReport {
		report.DistanceKm = 0
		report.HasDistance = false
	}
	return report, true
}

// ParseWalkReport extracts a step count from a walk activity text such as
// "/lapor jalan kaki 12.500 https://strava.com/activities/123" or
// "/lapor jalan kaki 2,5 km".
//
// Detection rules:
//   - text must contain a walking keyword (matched on the normalized text,
//     same matcher as activity attributes);
//   - every whitespace token of the RAW text is scanned for a number;
//     thousand separators ("." ",") and rb/ribu/k suffixes are expanded;
//   - the LARGEST candidate wins so digits inside pasted Strava links can
//     never beat the real step count (real counts dwarf URL digits);
//   - a number followed by "km"/"kilometer" is a distance (decimal "2,5" or
//     "2.5"); a valid explicit step count wins the credit over the distance
//     and the two are never summed — use ParseWalkReportDetail to also get
//     the reported distance;
//   - result must fall within [MinWalkSteps, MaxWalkStepsPerReport].
//
// Returns steps=0, ok=false when the text is not a steps report; callers
// then fall through to the regular /lapor flow unchanged.
func ParseWalkReport(text string) (int, bool) {
	report, ok := ParseWalkReportDetail(text)
	return report.Steps, ok
}

// walkCandidates scans the raw text once and returns the largest step
// candidate and the largest km distance converted to steps. Number scanning
// runs on the raw (lowercased) text: normalize collapses "12.500" into
// "12 500" which would corrupt the count. A space is inserted at digit->letter
// boundaries so "12500langkah" and "2,5km" still parse. Numbers consumed as a
// distance are excluded from the step candidates.
func walkCandidates(text string) (steps int, distanceKm float64, distanceSteps int) {
	tokens := strings.Fields(splitDigitLetterBoundaries(strings.ToLower(text)))
	for i := 0; i < len(tokens); i++ {
		if i+1 < len(tokens) && isWalkDistanceUnit(tokens[i+1]) {
			if km, ok := parseDistanceToken(tokens[i]); ok {
				if km > distanceKm {
					distanceKm = km
				}
				if converted := int(math.Round(km * WalkStepsPerKm)); converted > distanceSteps {
					distanceSteps = converted
				}
				i++
				continue
			}
		}
		if value, ok := parseStepToken(tokens[i]); ok && value > steps {
			steps = value
		}
	}
	return steps, distanceKm, distanceSteps
}

// isWalkDistanceUnit reports whether token is a km unit word, tolerating
// trailing punctuation ("km," "km.").
func isWalkDistanceUnit(token string) bool {
	token = strings.TrimRight(token, ".,!?:;")
	for _, unit := range walkDistanceUnits {
		if token == unit {
			return true
		}
	}
	return false
}

// parseDistanceToken parses a km value where "," or "." is the decimal mark:
// "2,5" and "2.5" both become 2.5.
func parseDistanceToken(token string) (float64, bool) {
	value, err := strconv.ParseFloat(strings.ReplaceAll(token, ",", "."), 64)
	if err != nil || value <= 0 || math.IsInf(value, 0) || math.IsNaN(value) {
		return 0, false
	}
	return value, true
}

// splitDigitLetterBoundaries inserts a space wherever a digit is followed by
// a letter, EXCEPT when the letters form a known step suffix ("8rb", "8k",
// "8ribu") so compact notation stays one token. Glued unit words like
// "12500langkah" and "2,5km" still split into number + word.
func splitDigitLetterBoundaries(s string) string {
	var b strings.Builder
	b.Grow(len(s) + 4)
	for i := 0; i < len(s); i++ {
		r := rune(s[i])
		if i > 0 && unicode.IsDigit(rune(s[i-1])) && unicode.IsLetter(r) {
			if hasStepSuffix(s[i:]) && !strings.HasPrefix(s[i:], "km") {
				// keep glued: "10k", "8rb", "8ribu" (but split "2,5km")
			} else {
				b.WriteByte(' ')
			}
		}
		b.WriteRune(r)
	}
	return b.String()
}

// hasStepSuffix reports whether s starts with a known compact step suffix.
func hasStepSuffix(s string) bool {
	for _, suf := range walkNumberSuffixes {
		if strings.HasPrefix(s, suf.suffix) {
			return true
		}
	}
	return false
}

// parseStepToken parses one token into a step count. Supported shapes:
// "8000", "12.500", "12,500", "8rb", "8ribu", "8k", "12500langkah"
// (trailing punctuation glued to digits is tolerated).
func parseStepToken(token string) (int, bool) {
	for _, suf := range walkNumberSuffixes {
		if strings.HasSuffix(token, suf.suffix) && len(token) > len(suf.suffix) {
			head := strings.TrimSuffix(token, suf.suffix)
			value, err := strconv.Atoi(stripStepSeparators(head))
			if err != nil || value <= 0 {
				continue
			}
			return value * suf.multiplier, true
		}
	}

	cleaned := strings.TrimFunc(stripStepSeparators(token), func(r rune) bool {
		return r == '!' || r == '?' || r == ':' || r == ','
	})
	if cleaned == "" {
		return 0, false
	}
	value, err := strconv.Atoi(cleaned)
	if err != nil || value <= 0 {
		return 0, false
	}
	return value, true
}

// stripStepSeparators removes '.' and ',' thousand separators:
// "12.500" and "12,500" both become "12500".
func stripStepSeparators(token string) string {
	token = strings.ReplaceAll(token, ".", "")
	return strings.ReplaceAll(token, ",", "")
}

// FormatKmID renders a distance in kilometres with an Indonesian decimal
// comma, e.g. 6.5 -> "6,5" and 6 -> "6".
func FormatKmID(km float64) string {
	return strings.ReplaceAll(strconv.FormatFloat(km, 'f', -1, 64), ".", ",")
}

// FormatStepsID renders a step count with Indonesian dot separators,
// e.g. 12500 -> "12.500".
func FormatStepsID(steps int) string {
	s := strconv.Itoa(steps)
	if len(s) <= 3 {
		return s
	}
	var b strings.Builder
	pre := len(s) % 3
	if pre > 0 {
		b.WriteString(s[:pre])
	}
	for i := pre; i < len(s); i += 3 {
		if b.Len() > 0 {
			b.WriteByte('.')
		}
		b.WriteString(s[i : i+3])
	}
	return b.String()
}
