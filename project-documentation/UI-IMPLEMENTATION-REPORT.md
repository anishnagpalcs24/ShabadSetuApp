# ShabadSetu Mobile — UI & Screen Implementation Report

## 1. Visual Identity Preservation

All screens use the centralized [`src/theme/tokens.js`](../Frontend/ShabadSetuMobile/src/theme/tokens.js) palette (`LIGHT_COLORS`, `DARK_COLORS`) and typography tokens (`FONTS`, `SPACING`, `RADII`, `GURBANI_FONT_SIZES`):
- **Palette:** Deep forest emerald (`#24483D` / `#3C7A67`), warm ivory parchment (`#F6F3EC`), pure card cream (`#FCFBF7`), nighttime sanctuary dark surfaces (`#0D1512`, `#14211C`), and antique gold accents (`#9C7838`, `#C4A259`).
- **Themes:** Supports **Light**, **Dark**, and **System** (`Appearance` preference resolved via `useColorScheme()` in [`UserPreferencesContext.jsx`](../Frontend/ShabadSetuMobile/src/context/UserPreferencesContext.jsx)).

---

## 2. Screen Refinement Summary

### Home Screen ([`src/screens/HomeScreen.jsx`](../Frontend/ShabadSetuMobile/src/screens/HomeScreen.jsx))
- **Header:** App logo + `"ShabadSetu / ਸ਼ਬਦ ਸੇਤੁ"` branding, quick Light/Dark theme toggle button, and three-dot vertical overflow menu (`IconMoreVertical`).
- **Hero & Quick Search:** Uses local Harmandir Sahib hero artwork (`hero-sanctuary.jpg`), `"ੴ ਸਤਿਗੁਰ ਪ੍ਰਸਾਦਿ ॥ · Digital Gurbani Sanctuary"` eyebrow, headline, and inline search with `PunjabiKeyboard` toggle.
- **Daily Hukamnama:** A compact, My Library-style entry card shows only the feature name and source. Tapping opens the full Hukamnama screen, where online loading, error/retry states, original Gurmukhi, Ang, date, and available translations are displayed.
- **Daily Nitnem:** A compact Home card opens the Nitnem stack; Nitnem is no longer a bottom tab.
- **My Library:** A compact Home card opens saved verses, collections, and notes. Audio remains available from its bottom tab.
- **Layout:** Home omits the Audio Paath and Continue Reading sections shown in the requested screenshot, ending with the Khanda divider after the Library/Nitnem cards.

### Daily Hukamnama API
- The local `Backend/` workspace contains no route or service implementation for Hukamnama. The app fetches online from GurbaniNow: `GET https://api.gurbaninow.com/v2/hukamnama/today`.
- The verified response contains `date`, `hukamnamainfo` (including `pageno`), and a `hukamnama` verse array. The mobile service normalizes these fields and does not include bundled or fallback Hukamnama text.
- Hukamnama and Audio Paath online failures show a no-internet message when the request fails because the device has no network connection.

### Settings Screen ([`src/screens/SettingsScreen.jsx`](../Frontend/ShabadSetuMobile/src/screens/SettingsScreen.jsx))
Organized into five clean sections:
1. **Appearance:** 3-way segmented control (`Light` / `Dark` / `System`) showing the live resolved OS theme when `System` is active.
2. **Gurbani Typography:** Font size selector (`Small`, `Default`, `Large`, `Extra Large`) with live Gurmukhi preview reflecting both scale and Larivaar state.
3. **Scripture Display:** Persistent switches for `Larivaar Mode`, `English Translations (Sant Singh Khalsa)`, `Punjabi Teeka (Professor Sahib Singh)`, `Punjlish`, and `Hindi Transliteration`.
4. **Audio:** Persistent `Default Playback Speed` selector (`0.75x`, `1x`, `1.25x`, `1.5x`, `2x`) synchronized live with [`AudioPlayerContext.jsx`](../Frontend/ShabadSetuMobile/src/context/AudioPlayerContext.jsx) and persisted via `UserPreferencesContext`.
5. **About & Support:** App Version (`Version 1.0 (Build 0.0.1)`), navigation row to `About`, and navigation row to `ReportBug`.

### Additional Screens Added / Maintained
- **Report a Bug ([`src/screens/ReportBugScreen.jsx`](../Frontend/ShabadSetuMobile/src/screens/ReportBugScreen.jsx)):** Interactive issue area selector (6 categories), summary/steps inputs, optional device & live offline SQLite diagnostics toggle, native `Share` & `mailto:` actions, and local AsyncStorage history (`shabadsetu_bug_reports`).
- **About ShabadSetu ([`src/screens/AboutScreen.jsx`](../Frontend/ShabadSetuMobile/src/screens/AboutScreen.jsx)):** Brand mission card, live SQLite verse/page counts via `getAvailableOfflineSources()`, ImageKit audio streaming disclosure, and quick link to `ReportBug`.
- **Sehaj Paath Tracker ([`src/screens/ProgressScreen.jsx`](../Frontend/ShabadSetuMobile/src/screens/ProgressScreen.jsx)):** Explicitly preserves `"Coming Soon"` status with direct navigation buttons to `ReaderTab` and the Nitnem stack rather than fabricated progress data.
