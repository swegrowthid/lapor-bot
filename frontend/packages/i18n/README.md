# @lapor-bot/i18n

Two languages: Indonesian (`id`, default) and English (`en`).

## Use it in a component

```tsx
import { useTranslation, intlLocaleFor } from "@lapor-bot/i18n";

const { t, i18n } = useTranslation();
const locale = intlLocaleFor(i18n.language); // "id-ID" or "en-US"
```

Keys are type-checked. A wrong or missing key fails the build.

## Add a string

1. Add the key to `src/locales/en/<namespace>.ts`.
2. Add the same key to `src/locales/id/<namespace>.ts`.
   The Indonesian file is typed as `TranslationShape<Translation["<namespace>"]>`,
   so TypeScript reports every key you forget.
3. Call `t("<namespace>.<key>")`. Use `{{name}}` placeholders for values.

## Rules

- No plural suffixes (`_one`, `_other`). Use `{{count}}` and a neutral wording.
- Keep `t()` keys as string literals. Never pass a variable key.
- Brand names, WhatsApp commands such as `/lapor`, and backend data stay as they are.
- Format numbers and dates with `intlLocaleFor(i18n.language)`.
  Use `formatSteps(value, locale)` and `formatDistance(km, locale)` from `@lapor-bot/shared`.

## Language choice

`detectLanguage()` resolves the saved choice from `localStorage` (`lapor-bot-language`),
then the browser preference, then `id`. `useLanguage().setLanguage()` saves the choice
and updates `<html lang>`.
