package usecase

import (
	"strings"
	"testing"
)

func TestDisplayWidthCountsWideGlyphs(t *testing.T) {
	cases := map[string]int{
		"Umar":  4,
		"Kai 🏃": 6,
		"日本":    4,
		"🏃":     2,
	}
	for input, want := range cases {
		if got := displayWidth(input); got != want {
			t.Errorf("displayWidth(%q) = %d, want %d", input, got, want)
		}
	}
}

func TestRenderAlignedTablePadsColumns(t *testing.T) {
	table, ok := renderAlignedTable(
		[]string{"#", "Hunter", "Poin"},
		[][]string{{"1", "Umar", "3557"}, {"2", "Michael", "120"}},
		[]bool{true, false, true},
	)
	if !ok {
		t.Fatal("expected the table to fit the safe width")
	}

	want := "```\n" +
		"#  Hunter   Poin\n" +
		"1  Umar     3557\n" +
		"2  Michael   120\n" +
		"```"
	if table != want {
		t.Fatalf("table mismatch\nwant:\n%s\ngot:\n%s", want, table)
	}
	for _, line := range strings.Split(strings.Trim(table, "`\n"), "\n") {
		if displayWidth(line) > maxMonospaceColumns {
			t.Errorf("line %q is %d cells wide, limit is %d", line, displayWidth(line), maxMonospaceColumns)
		}
	}
}

func TestRenderAlignedTableRejectsOverflow(t *testing.T) {
	_, ok := renderAlignedTable(
		[]string{"#", "Hunter"},
		[][]string{{"1", strings.Repeat("x", 40)}},
		[]bool{true, false},
	)
	if ok {
		t.Error("expected the table to be rejected when a cell exceeds the safe width")
	}
}

func TestRenderAlignedTableRejectsWideGlyphs(t *testing.T) {
	_, ok := renderAlignedTable(
		[]string{"#", "Hunter"},
		[][]string{{"1", "Budi 🏃"}},
		[]bool{true, false},
	)
	if ok {
		t.Error("expected the table to be rejected when a cell has a wide glyph")
	}
}
