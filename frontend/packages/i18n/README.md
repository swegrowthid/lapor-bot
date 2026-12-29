# @lapor-bot/i18n

Two languages: Indonesian (`id`, default) and English (`en`).

## Use it in a component

```tsx
import { useLanguage, useTranslation } from "@lapor-bot/i18n";

const { t } = useTranslation();
const { locale } = useLanguage(); // "id-ID" or "en-US"
```

Outside a React hook, call `intlLocaleFor(i18n.language)`.

Keys are type-checked. A wrong or missing key fails the build.

## Add a string

1. Add the key to `src/locales/en/<namespace>.ts`.
2. Add the same key to `src/locales/id/<namespace>.ts`.
   The Indonesian file is typed as `TranslationShape<Translation["<namespace>"]>`,
   so TypeScript reports every key you forget.
3. Call `t("<namespace>.<key>")`. Use `{{name}}` placeholders for values.
   For counted text, add `<key>_one` and `<key>_other` and pass `{ count }`.

## Rules

- Counted text uses i18next plural keys: `key_one` and `key_other`, called with `t("ns.key", { count })`.
  Indonesian has one plural form, so both keys hold the same text.
- A `t()` key is a string literal or a typed literal union (`as const`). Never pass a plain `string`.
- Brand names, WhatsApp commands such as `/lapor`, and backend data stay as they are.
- Format numbers and dates with `useLanguage().locale`.
  Use `formatNumber`, `formatDecimal`, `formatSteps`, and `formatDistance` from `@lapor-bot/shared`.
- Text that goes to the WhatsApp bot stays Indonesian, because the bot parses Indonesian keywords.

## Language choice

`detectLanguage()` resolves the saved choice from `localStorage` (`lapor-bot-language`),
then the browser preference, then `id`. `useLanguage().setLanguage()` saves the choice
and updates `<html lang>`.
