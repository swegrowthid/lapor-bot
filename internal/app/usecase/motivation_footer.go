package usecase

import "strings"

// AppendMotivation adds one motivational line to a bot response body. Callers
// use it on the success path only: rejection, error, list, and help replies
// stay quote-free. The quote always becomes the last paragraph, after any
// website footer. The 48-character line standard covers the structured body,
// not this closing line; WhatsApp wraps the quote on narrow screens.
//
// The quote comes from the shared pool, so /lapor, the scheduled group
// notifications, and #motivasi rotate the same wording.
func AppendMotivation(body string) string {
	return appendMotivationWithQuote(body, RandomQuote())
}

// appendMotivationWithQuote is the deterministic core of AppendMotivation. The
// quote is passed in so the empty-pool and trimming rules stay testable.
func appendMotivationWithQuote(body, quote string) string {
	quote = strings.TrimSpace(quote)
	if quote == "" {
		return body
	}
	body = strings.TrimRight(body, "\n")
	if body == "" {
		return quote
	}
	return body + "\n\n" + quote
}
