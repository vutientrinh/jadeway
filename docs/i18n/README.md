# i18n — English + Vietnamese (web + app)

Owner: Lead. Task: `team/tasks/TASK-031-i18n.md`. Terms: [`glossary.md`](glossary.md).
Decisions (user, 2026-11-26): English default + Vietnamese; money one format `1.250.000 ₫`; UI text only (API /
mock content stays English); workers write the Vietnamese, the user reviews it.

## Libraries
| Platform | Packages |
| --- | --- |
| Web `frontend/` | `i18next`, `react-i18next`, dev: `eslint-plugin-i18next` |
| App `apps/` | `i18next`, `react-i18next`, `expo-localization`, dev: `eslint-plugin-i18next` |

## Files
```
src/i18n/
  index.ts                 init, resources, fallbackLng 'en', supportedLngs ['en','vi']
  i18next.d.ts             CustomTypeOptions.resources = typeof en  → wrong key fails tsc
  locales/en/<ns>.json     source of truth
  locales/vi/<ns>.json     same keys
src/lib/format.ts          formatDate, formatDateTime, formatRelative, formatNumber
```
JSON is imported (bundled), not fetched. One namespace per feature; `common` (buttons, nav, generic states) and
`errors` (API error codes) are shared and owned by the setup dev (web fe-dev, app mobile-dev).

## Keys
- `screen.element` inside the feature namespace, camelCase, named by **meaning**:
  `t('orders:detail.cancelButton')`, `t('wallet:send.amountLabel')`.
- Reuse `common:` for generic words (`common:actions.save`, `common:actions.cancel`, `common:states.loading`).
- Plurals: `"itemCount_one": "{{count}} item"`, `"itemCount_other": "{{count}} items"` → `t('cart:itemCount', { count })`.
  Vietnamese has one form, but still provide `_other` (i18next uses it).
- Values by interpolation only: `"greeting": "Hi, {{name}}"`. Never build a sentence from pieces with `+`.
- Text with markup: `<Trans i18nKey="…" components={{ b: <strong /> }} />`.
- Don't translate: the brand name (`brand.name`), currency mark `₫`, codes / references, user data.

## Language choice
1. saved choice (web `localStorage` key `jadeway-lang`; app storage helper key `jadeway-lang`)
2. browser / device language: starts with `vi` → `vi`, otherwise `en`
3. `en`

Switching is instant (`i18n.changeLanguage`). Web sets `document.documentElement.lang`. The switch shows
`English` and `Tiếng Việt` (each in its own language).

## Formatting
| What | en | vi |
| --- | --- | --- |
| Locale tag | `en-US` | `vi-VN` |
| Date | `Nov 26, 2026` | `26 thg 11, 2026` |
| Date + time | `Nov 26, 2026, 10:32 PM` | `22:32, 26 thg 11, 2026` |
| Relative | `5 minutes ago` | `5 phút trước` |
| Number | `1,250` | `1.250` |
| **Money (both)** | `1.250.000 ₫` | `1.250.000 ₫` |

Use the helpers in `src/lib/format.ts`; never call `toLocaleString()` without a locale. `MoneyText` / `Money` do not change.

## API errors
`errors.json` keyed by error code (`errors:PAYMENT_DECLINED`, `errors:INSUFFICIENT_BALANCE`, …) plus
`errors:generic` and `errors:network`. Show `t('errors:' + code, { defaultValue: t('errors:generic') })`.
The server `detail` text is a last resort, never the first choice.

## Checks
- ESLint `i18next/no-literal-string` on `src/**` (and `app/**` in the app): JSX text and the attributes `title`,
  `placeholder`, `aria-label`, `alt`, `label`. Tests, mocks and `locales/` are excluded. `warn` during migration,
  `error` at the end.
- Jest `i18n-keys.test`: for each namespace, `en` and `vi` have the same key set and no empty strings.
- Tests render with the provider in `en`, so existing English assertions keep working.

## Writing Vietnamese
- Use the glossary term; if a concept is missing, add it to your report under `GLOSSARY ADDITIONS`, the Lead merges it.
- Address the user as **bạn**; polite, short, plain. No slang, no English loanwords when a common Vietnamese word exists.
- Buttons: verb first, sentence case (`Thêm vào giỏ`, `Thanh toán`). No full stop on buttons, labels or titles.
- Vietnamese is often 20–40 % longer: check every screen at 375 px; labels wrap, they never get `…` on buttons.
- Keep diacritics correct (Unicode NFC). Don't write without accents.
