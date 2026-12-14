# ShabadSetu Mobile — Search Functionality & Parity Report

**Primary Files:**
- [`src/screens/SearchScreen.jsx`](../Frontend/ShabadSetuMobile/src/screens/SearchScreen.jsx)
- [`src/components/PunjabiKeyboard.jsx`](../Frontend/ShabadSetuMobile/src/components/PunjabiKeyboard.jsx)
- [`src/services/scriptureDb.js`](../Frontend/ShabadSetuMobile/src/services/scriptureDb.js)
- [`src/utils/quickSearch.js`](../Frontend/ShabadSetuMobile/src/utils/quickSearch.js)
- [`src/utils/sources.js`](../Frontend/ShabadSetuMobile/src/utils/sources.js)

---

## 1. Eight Search Modes (`SEARCH_TYPES`)

All eight search modes match the ShabadSetu web semantics against local offline SQLite (`shabadsetu_gurbani.sqlite`, `136,351` verses indexed):

| ID | Search Mode | Input Script | SQLite Column / Strategy |
|---|---|---|---|
| `0` | First Letter (Start) *(Default)* | Gurmukhi or Romanized | `first_letters LIKE '{clean}%'` / `first_letters_roman LIKE '{clean}%'` |
| `1` | First Letter (Anywhere) | Gurmukhi or Romanized | `first_letters LIKE '%{clean}%'` / `first_letters_roman LIKE '%{clean}%'` |
| `2` | Full Gurmukhi Word/Line | Gurmukhi | `gurmukhi LIKE '%{trimmed}%'` |
| `3` | English Translation | English | `LOWER(english) LIKE '%{trimmed}%'` |
| `4` | All Gurmukhi Words | Gurmukhi | `AND`-joined `gurmukhi LIKE '%{word}%'` per whitespace token |
| `5` | All English Words | English | `AND`-joined `LOWER(english) LIKE '%{word}%'` per whitespace token |
| `6` | Any Gurmukhi Words | Gurmukhi | `OR`-joined `gurmukhi LIKE '%{word}%'` per whitespace token |
| `7` | Any English Words | English | `OR`-joined `LOWER(english) LIKE '%{word}%'` per whitespace token |

---

## 2. Keyboard State Machine (Gurmukhi vs English)

- `isEnglishSearch = [3, 5, 7].includes(searchType)`
- **Gurmukhi Modes (`0, 1, 2, 4, 6`):**
  - `showSoftInputOnFocus` is `false` when `!isEnglishSearch`, preventing native IME popups from fighting the custom keyboard.
  - Tapping inside the search `TextInput` (`onPressIn`) when `!isEnglishSearch && !showKeyboard` dismisses any active native keyboard and opens `PunjabiKeyboard`.
  - Tapping the Search icon or Keyboard icon toggles `PunjabiKeyboard` (`showKeyboard`) and blurs the input / dismisses Android's soft keyboard.
  - Switching from an English mode back into a Gurmukhi mode calls `Keyboard.dismiss()` and `inputRef.current?.blur()`.
- **English Modes (`3, 5, 7`):**
  - Switching into an English mode automatically closes `PunjabiKeyboard` (`setShowKeyboard(false)`) and focuses `inputRef` (`80ms` delay) so the standard English keyboard opens smoothly.
  - Manually toggling `PunjabiKeyboard` open while in an English mode suppresses the soft keyboard until closed, after which focus restores to `inputRef`.
- **Android Back:** Pressing Back while `PunjabiKeyboard` is open closes the keyboard without exiting `SearchScreen`.

### On-Screen Punjabi Keyboard (`PunjabiKeyboard.jsx`)
- Retains exact website character sets and 4 tabs without clearing query text on tab change:
  - `ਮੁੱਖ ਅੱਖਰ (35)` — 35 core Gurmukhi consonants/vowels (`CORE_ROWS`, 7×5 grid)
  - `ਮਾਤਰਾਵਾਂ` — 14 laga-matras & sacred symbols (`MATRAS`: `ਾ ਿ ੀ ੁ ੂ ੇ ੈ ੋ ੌ ੰ ੱ ਼ ੴ ॥`)
  - `ਪੈਰ ਬਿੰਦੀ` — 6 pair bindi letters (`PAIR_BINDI`: `ਸ਼ ਖ਼ ਗ਼ ਜ਼ ਫ਼ ਲ਼`)
  - `ਸਭ (All)` — complete view of all characters
- Bottom bar includes quick Letters/Matras toggle, `Space`, Backspace (`⌫ ਮਿਟਾਓ`), and Clear (`ਸਾਫ਼`).

---

## 3. Home Quick Search Routing (`resolveQuickSearchAction`)

Home's quick search matches `HomePage.jsx` semantics:
1. **Empty query:** Navigates to `SearchTab` (`q: '', type: 0`).
2. **Numeric `1..1430`:** Calls `navigateToAng('G', angNum)` and navigates directly to `ReaderTab` on that Ang of Sri Guru Granth Sahib Ji.
3. **Latin characters (`/[a-zA-Z]/`):** Navigates to `SearchTab` with `type: 3` (English Translation).
4. **Non-Latin / Gurmukhi or out-of-range numbers:** Navigates to `SearchTab` with `type: 0` (First Letter Start), passing a `fromHomeNonce` so repeated identical searches re-sync cleanly.

---

## 4. Debounce, Source Availability & Pagination

- **Debounce & Stale Request Guard:** `400ms` debounce matching website `useSearch.js`, plus a `searchRequestIdRef` counter and `cancelled` cleanup flag so slow queries never overwrite newer results.
- **Scripture Filtering:** Queries `getAvailableOfflineSources()` on mount. Bundled offline sources (`G`, `D`, `B`, `N`) display live line counts; **`A` (Amrit Keertan Gutka)** displays `"Not included in offline database"` and is non-selectable (`disabled={!isAvailable}`).
- **Ang Filter & Reset Filters:** Filters results to a specific `page` (`Ang`) and `Reset Filters` resets `searchType` (`0`), `source` (`'G'`), `ang` (`''`), and `skip` (`0`) while preserving `query`.
- **Pagination & Highlight Handoff:** Fetches `25` results per page (`RESULTS_LIMIT = 25`) with `Previous Page` / `Next Page` controls (`scrollToOffset(0)` on page change). Tapping any result navigates to `ReaderTab` at the target `source`/`ang`, scrolls to the verse, and highlights it with `ਖੋਜਿਆ ਤੁਕ • Selected Verse`.
