package usecase

import (
	"strings"
	"unicode/utf8"
)

// WhatsApp has no table markup: pipes render as literal characters. An aligned
// block is the only way to show columns, and WhatsApp wraps such a block instead
// of scrolling it. A row wider than this limit breaks the alignment on a small
// phone at the largest font, so callers must fall back to one record per line.
const maxMonospaceColumns = 28

// runeWidth reports how many monospace cells a rune takes. Emoji, CJK, and
// Hangul glyphs are double width.
func runeWidth(r rune) int {
	switch {
	case r == '\u200d' || r == '\ufe0f': // zero-width joiner, variation selector
		return 0
	case r >= 0x1100:
		return 2
	}
	return 1
}

func displayWidth(s string) int {
	width := 0
	for _, r := range s {
		width += runeWidth(r)
	}
	return width
}

// isASCII reports whether s has only single-cell characters. Emoji sequences and
// CJK glyphs cannot be padded reliably, so they must not enter an aligned block.
func isASCII(s string) bool {
	for i := 0; i < len(s); i++ {
		if s[i] >= utf8.RuneSelf {
			return false
		}
	}
	return true
}

func padColumns(s string, width int, alignRight bool) string {
	padding := width - displayWidth(s)
	if padding < 0 {
		padding = 0
	}
	if alignRight {
		return strings.Repeat(" ", padding) + s
	}
	return s + strings.Repeat(" ", padding)
}

// renderAlignedTable renders rows as a monospace code block with one padded
// column per header. ok is false when the widest row does not fit
// maxMonospaceColumns, and the caller must render a plain line per record.
func renderAlignedTable(headers []string, rows [][]string, alignRight []bool) (table string, ok bool) {
	if len(headers) == 0 {
		return "", false
	}

	widths := make([]int, len(headers))
	for i, header := range headers {
		if !isASCII(header) {
			return "", false
		}
		widths[i] = displayWidth(header)
	}
	for _, row := range rows {
		for i := 0; i < len(headers) && i < len(row); i++ {
			if !isASCII(row[i]) {
				return "", false
			}
			if w := displayWidth(row[i]); w > widths[i] {
				widths[i] = w
			}
		}
	}

	total := 2 * (len(headers) - 1)
	for _, width := range widths {
		total += width
	}
	if total > maxMonospaceColumns {
		return "", false
	}

	lines := make([]string, 0, len(rows)+1)
	lines = append(lines, joinTableRow(headers, widths, alignRight))
	for _, row := range rows {
		cells := make([]string, len(headers))
		copy(cells, row)
		lines = append(lines, joinTableRow(cells, widths, alignRight))
	}

	return "```\n" + strings.Join(lines, "\n") + "\n```", true
}

func joinTableRow(cells []string, widths []int, alignRight []bool) string {
	parts := make([]string, len(cells))
	for i, cell := range cells {
		right := i < len(alignRight) && alignRight[i]
		parts[i] = padColumns(cell, widths[i], right)
	}
	return strings.TrimRight(strings.Join(parts, "  "), " ")
}
