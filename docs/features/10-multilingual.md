# Feature 10 — Multilingual (English, Kannada, Telugu)
**Owner:** Sharan

## Decisions
- Switcher in the top header: **EN | ಕನ್ನಡ | తెలుగు**; choice saved in AsyncStorage and remembered.
- Default: English.
- Translate all UI text (menus, buttons, labels, messages, errors). User content (names, event titles, admin posts) stays as written.
- Fonts: Noto Sans, Noto Sans Kannada, Noto Sans Telugu (via `@expo-google-fonts/*` + `expo-font`).
- Translation files `locales/en.json`, `kn.json`, `te.json` generated once by AI during the build; a teammate who reads the language checks key words.
- Chatbot replies in the selected language (see Feature 8).

## Implementation
- i18next + react-i18next set up in `lib/i18n.ts`; saved language loaded from AsyncStorage at startup.
- Keys grouped by page: `nav.*`, `home.*`, `leaderboard.*`, `feed.*`, `events.*`, `teams.*`, `admin.*`, `auth.*`, `common.*`.
- Never hardcode visible strings in components.

## Acceptance criteria
- [ ] Switching language changes every menu and button instantly.
- [ ] Choice persists after reload.
- [ ] Kannada and Telugu text renders cleanly on mobile.
