# ShabadSetu — Website to Mobile Feature Mapping

> **Purpose:** Maps every ShabadSetu website feature and shared subsystem to its native Android React Native (`0.88.2`, JavaScript-only, non-Expo) equivalent, referencing exact existing source files, data dependencies, offline/online boundaries, reusable logic, and native replacements.

> **Workspace status:** The mapping below contains historical/planned website-to-mobile references. The current workspace has the mobile app under `Frontend/ShabadSetuMobile`, but no Vite website source and no Node/Express backend source in the sibling `Frontend`/`Backend` project folders. Do not treat those referenced web/backend paths as verified files here; see [the current workspace audit report](WORKSPACE-AUDIT-REPORT.md).

---

## 1. Website Home → Mobile Home

- **Existing Implementation:** Deep pine emerald Hero stage with Harmandir Sahib backdrop and quick Ang/text search; a compact online-only Daily Hukamnama card that opens the full Hukamnama screen; and compact Daily Nitnem/My Library cards. Audio Paath, Gurbani Reader, and Sundar Gutka remain dedicated bottom tabs.
- **Relevant Source Files:**
  - `Frontend/src/Features/Home/Pages/HomePage.jsx`
  - `Frontend/src/Features/Home/Styles/home.scss`
  - `Frontend/src/Assets/hero-sanctuary.jpg`, `Frontend/public/logo.png`
- **Required Mobile Functionality:**
  - Scrollable Home screen preserving hero identity (`ੴ ਸਤਿਗੁਰ ਪ੍ਰਸਾਦਿ ॥`, headline, Harmandir Sahib ambient backdrop), quick search input (numeric `1–1430` jumps straight to Reader Ang; text routes to Search), compact Daily Hukamnama entry card that opens the online-only detail screen (with loading/error/retry states), and compact Daily Nitnem/My Library cards.
  - Header bar with ShabadSetu logo lockup, quick theme toggle (Sun/Moon), and Settings shortcut.
- **Data Dependencies:** Local bundled assets (`hero-sanctuary.jpg`, `logo.png`); GurbaniNow online Hukamnama endpoint (`/v2/hukamnama/today`).
- **Offline / Online Requirement:** Hukamnama requires internet; it is not cached or replaced with bundled sample content.
- **Reusable Business Logic:** `handleHeroSearch` integer-Ang (`1..1430`) vs English (`type=3`) vs Gurmukhi (`type=0`) routing logic; `featureCards` metadata.
- **Required Native Replacements:** Replace `<Link>` / `useNavigate` with React Navigation `navigation.navigate()`; replace `div`/CSS grid/gradient with `ScrollView`, `ImageBackground` + `LinearGradient` (or layered `View` veil), and `Pressable` cards.

---

## 2. Website Gurbani Reader → Mobile Gurbani Reader

- **Existing Implementation:** Ang-by-Ang reader for 5 Granth sources (`G`, `D`, `B`, `N`, `A`), sticky scroll-hiding toolbar, source selector, Ang numeric input + Prev/Next buttons, `A-/A/A+/A++` font buttons, Larivaar toggle, conditional `Listen` button (for Japji Sahib, Rehras Sahib, Kirtan Sohila, Sukhmani Sahib Angs), settings drawer, search verse highlight pill (`✦ ਖੋਜਿਆ ਤੁਕ • Selected Verse ✕`), and double-tap `VerseLibraryModal`.
- **Relevant Source Files:**
  - `Frontend/src/Features/Gurbani/Pages/ReaderPage.jsx`
  - `Frontend/src/Features/Gurbani/context/ReaderContext.jsx`
  - `Frontend/src/Features/Gurbani/Component/ReaderSettingsDrawer.jsx`
  - `Frontend/src/Features/Gurbani/services/gurbani.api.js`
  - `Frontend/src/Shared/Utils/gurbani.js`, `sources.js`
  - `Frontend/src/Shared/Hooks/useDoubleTap.js`, `useScrollDirection.js`
  - `Backend/src/services/gurbani.service.js`, `igranth.service.js`
- **Required Mobile Functionality:**
  - Local offline Ang reader across all 5 Granths (`GRANTH_SOURCES`), supporting Ang jump modal/input, Prev/Next Ang buttons (or horizontal swipe/buttons), Larivaar/Pad Chhed toggle, font-size quick selector, inline `Listen` pill (streams online audio when connected, graceful offline notice if offline), search-matched verse highlight & `FlatList.scrollToIndex`, Settings bottom sheet, and double-tap/long-press Verse Action Sheet.
- **Data Dependencies:** Pre-downloaded & validated local JSON/SQLite scripture store organized by `source` (`G`, `D`, `B`, `N`, `A`) and `pageNumber` (`1..maxPage`).
- **Offline / Online Requirement:** **Offline-first** for reading & library actions; **Online optional** only when tapping `Listen` audio.
- **Reusable Business Logic:** `ReaderContext` state (`source`, `page`, `maxPage`, `nextPage`, `prevPage`), `normalizeVerse()`, `GRANTH_SOURCES`, `currentAngAudioBani` Ang-to-Bani mapping, Larivaar formatter (`text.replace(/\s+/g, '')` or `larivaar.unicode`).
- **Required Native Replacements:** Replace `<select>` with bottom-sheet Source Picker; replace `sessionStorage` + `apiClient` in `gurbani.api.js` with local SQLite/JSON reader; replace `window.scroll` & `scrollIntoView` with `FlatList` + `onScroll` animated header; replace `ReaderSettingsDrawer` with native `Modal`/BottomSheet.

---

## 3. Website Gurbani Search → Mobile Search

- **Existing Implementation:** Debounced (`400ms`) search across 8 `SEARCH_TYPES` (`0–7`), scripture dropdown (`G, D, B, N, A`), `Filter Ang` input, `resultsLimit = 25` with Prev/Next pagination, custom 4-tab `PunjabiKeyboard` (35 Akhar, 14 Matras, 6 Pair Bindi, All), and tap-to-open verse highlighted in Reader.
- **Relevant Source Files:**
  - `Frontend/src/Features/Search/Pages/SearchPage.jsx`
  - `Frontend/src/Features/Search/hooks/useSearch.js`
  - `Frontend/src/Features/Search/Component/PunjabiKeyboard.jsx`
  - `Frontend/src/Features/Search/services/search.api.js`
  - `Backend/src/services/search.service.js`, `igranth.service.js`
- **Required Mobile Functionality:**
  - Local offline search engine implementing all 8 modes (`0`: First Letter Start, `1`: First Letter Anywhere, `2`: Full Gurmukhi Word/Line, `3`: English Translation, `4`: All Gurmukhi Words, `5`: All English Words, `6`: Any Gurmukhi Words, `7`: Any English Words) supporting both Gurmukhi and ASCII/Roman first letters (`s g` / `ਸ ਗ`), Scripture filter, Ang filter, paginated `FlatList` results (`25` per page), and custom bottom-docked `PunjabiKeyboard` for Gurmukhi modes.
- **Data Dependencies:** Local SQLite FTS5 / indexed JSON scripture corpus (Gurmukhi unicode, `firstletters.unicode` + ASCII mapping, English translation, transliteration, `pageno`, `source`, `id`, `lineno`).
- **Offline / Online Requirement:** **100% Offline.**
- **Reusable Business Logic:** `SEARCH_TYPES`, `useDebounce`, `PunjabiKeyboard` key arrays (`coreRows`, `pairBindi`, `matras`), `useSearch` state/pagination logic (`skip`, `resultsLimit`, `clearFilters`).
- **Required Native Replacements:** Replace `search.api.js` network calls + `AbortController` with async local SQLite query engine; replace `<input readOnly inputMode="none">` with React Native `<TextInput showSoftInputOnFocus={false} />` when Gurmukhi mode is active; replace `<div>` result cards with `FlatList` + `Pressable`.

---

## 4. Website Daily Nitnem → Mobile Nitnem

- **Existing Implementation:** `/nitnem` lists 7 core daily Banis with time-of-day badges (`Morning (Amritvela)`, `Morning / Evening`, `Morning / Completion`, `Evening (Sunset)`, `Bedtime (Night)`) + Sundar Gutka banner; `/nitnem/bani/:id` renders the Bani with sticky controls, `BaniAudioOption`, font sizes, Larivaar, Settings drawer, and double-tap `VerseLibraryModal`.
- **Relevant Source Files:**
  - `Frontend/src/Features/Nitnem/Pages/NitnemPage.jsx`
  - `Frontend/src/Features/Nitnem/Pages/BaniReaderPage.jsx`
  - `Frontend/src/Features/Nitnem/hooks/useNitnem.js`
  - `Frontend/src/Features/Nitnem/services/nitnem.api.js`
  - `Backend/src/data/nitnem/bani_1.json` – `bani_17.json`
- **Required Mobile Functionality:**
  - 2-column Nitnem Bani card grid + Sundar Gutka entry banner, opening a fast offline Bani Reader (`FlatList` virtualized verses) with font sizes, Larivaar, Settings sheet, double-tap Library actions, and online `Listen` button where audio exists.
- **Data Dependencies:** Bundled `bani_1.json` through `bani_7.json` (plus `8–17` shared with Sundar Gutka).
- **Offline / Online Requirement:** **100% Offline** for reading/bookmarking; **Online optional** for `Listen` audio.
- **Reusable Business Logic:** `coreNitnem` metadata list, `normalizeVerse()`, `detectAshtpadis()`.
- **Required Native Replacements:** Replace `nitnemApi.getBaniById` network/`sessionStorage` calls with local bundled JSON/SQLite loader; replace `Link` and sticky web bar with Stack navigation + native header/controls.

---

## 5. Website Sundar Gutka → Mobile Sundar Gutka

- **Existing Implementation:** `/sundargutka` (defaults to Bani #8 Sukhmani Sahib) and `/sundargutka/bani/:id` provide a 17-Bani directory (`SUNDAR_GUTKA_BANIS`) with text search and 5 category filters (`All`, `Nitnem`, `Stotras`, `Savaiye`, `Other`), dark emerald Bani header card, Sukhmani Sahib 24-Ashtpadi selector + Prev/Next navigation, `ToggleSwitch` for Larivaar, `Listen Paath` button, Settings drawer, and double-tap `VerseLibraryModal`.
- **Relevant Source Files:**
  - `Frontend/src/Features/SundarGutka/Pages/SundarGutkaPage.jsx`
  - `Frontend/src/Features/SundarGutka/Styles/sundargutka.scss`
  - `Backend/src/data/nitnem/bani_1.json` – `bani_17.json`
- **Required Mobile Functionality:**
  - Mobile-first flow: either a Sundar Gutka Directory screen (search + 5 category chips + 17 Bani list) pushing into the Bani Reader, OR a drawer/bottom-sheet `All Banis` switcher inside the reader matching the `☰ All Banis` mobile experience, plus the dark-emerald Ashtpadi header card with dropdown/modal picker and Prev/Next Ashtpadi buttons.
- **Data Dependencies:** All 17 bundled Nitnem/Sundar Gutka JSON files (`bani_1.json` – `bani_17.json`).
- **Offline / Online Requirement:** **100% Offline** for reading; **Online optional** for `Listen Paath` audio.
- **Reusable Business Logic:** `SUNDAR_GUTKA_BANIS`, `CATEGORIES`, category/search filter logic (including `Savaiye`/`Sawaiye` alias), unified `detectAshtpadis()` helper (deduplicated from `BaniReaderPage` & `SundarGutkaPage`).
- **Required Native Replacements:** Replace CSS slide-over sidebar (`sundar-gutka-sidebar`) with a React Navigation screen or native Drawer/BottomSheet; replace custom HTML `ToggleSwitch` with RN `Switch` or custom `Animated` toggle; replace `<select>` Ashtpadi picker with native modal/bottom-sheet list.

---

## 6. Website Audio Paath → Native Mobile Audio Paath

- **Existing Implementation:** `/audio` (`AudioLibraryPage`) shows searchable, category-filtered audio cards (`All Banis`, `Nitnem`, `Bani`, `Other`) with durations and inline play buttons; `/audio/:baniSlug` (`AudioPlayerPage`) provides full controls (seek, play/pause, repeat-1, prev/next, mute, volume, speed `0.75x–2x`); `MiniPlayer` persists across routes; `BaniAudioOption` integrates into readers.
- **Relevant Source Files:**
  - `Frontend/src/Features/AudioPaath/Pages/AudioLibraryPage.jsx`
  - `Frontend/src/Features/AudioPaath/Pages/AudioPlayerPage.jsx`
  - `Frontend/src/Features/AudioPaath/Component/MiniPlayer.jsx`
  - `Frontend/src/Features/AudioPaath/Component/BaniAudioOption.jsx`
  - `Frontend/src/Features/AudioPaath/context/AudioPlayerContext.jsx`
  - `Frontend/src/Features/AudioPaath/hooks/useAudioCatalog.js`
  - `Frontend/src/Features/AudioPaath/services/audio.api.js`
  - `Frontend/src/Features/AudioPaath/config/audioCatalogFallback.js`
  - `Frontend/src/Features/AudioPaath/utils/findBaniAudio.js`, `audioFormatters.js`
  - `Backend/src/config/audio-catalog.js`, `src/routes/audio.routes.js`, `src/repositories/audio.repository.js`
- **Required Mobile Functionality:**
  - Fetch live catalogue from `GET /api/v1/audio` (with `AUDIO_CATALOG_FALLBACK` resilience + offline status banner when no internet).
  - Native Android streaming playback (`react-native-track-player`) preserving exact ImageKit URLs (including `anand-sahib` without `.mp3` extension), supporting background playback, lock-screen & Android media notification controls (Play/Pause/Next/Prev/Seek), audio focus handling, playback speed (`0.75x–2x`), repeat-1, and network/playback error states.
  - Persistent native `MiniPlayer` docked above bottom tabs + full-screen `AudioPlayer` modal/screen.
- **Data Dependencies:** Backend `GET /api/v1/audio` (PostgreSQL `audio_banis`) + ImageKit MP3 streams + `AUDIO_CATALOG_FALLBACK`.
- **Offline / Online Requirement:** **Online required** for audio streaming (do not bundle MP3s in APK); show clear offline state if disconnected.
- **Reusable Business Logic:** `AUDIO_CATALOG_FALLBACK`, `findBaniAudio()`, `formatAudioTime()`, category mapping (`Nitnem`, `Bani`, `Other`).
- **Required Native Replacements:** Replace HTML5 `new Audio()` in `AudioPlayerContext` with `react-native-track-player` playback service + Android `FOREGROUND_SERVICE` / media notification config; replace `<input type="range">` with `@react-native-community/slider`; remove web-only volume slider or map to track volume if desired (Android hardware buttons handle system volume).

---

## 7. Website My Library → Local Mobile Library

- **Existing Implementation:** 4 tabs (`Saved Bookmarks`, `Collections`, `Reflection Notes`, `Reading History`) stored in `localStorage`. `VerseLibraryModal` (double-tap on any verse) creates/toggles bookmarks, adds to existing or new collections, and saves reflection notes. Note: `Reading History` only reads/clears `shabadsetu_guest_history` and is never written in guest mode.
- **Relevant Source Files:**
  - `Frontend/src/Features/Library/Pages/LibraryPage.jsx`
  - `Frontend/src/Features/Library/hooks/useLibrary.js`
  - `Frontend/src/Shared/Components/VerseLibraryModal.jsx`
- **Required Mobile Functionality:**
  - Local device persistence (`AsyncStorage` or SQLite) for Bookmarks, Collections (create, expand/view items, remove item, delete collection), and Reflection Notes (create, view, delete), plus `Read →` deep navigation back to the exact Ang/highlight or Nitnem/Sundar Gutka Bani.
  - Native `VerseActionSheet` (bottom sheet) triggered by double-tap (or optional tap/long-press fallback for accessibility) on any verse in Gurbani, Nitnem, or Sundar Gutka readers.
  - Decide explicitly in Phase 6 whether to wire local Reading History logging on Ang visits or mirror the web's empty state.
- **Data Dependencies:** Local storage keys (`shabadsetu_guest_bookmarks`, `shabadsetu_guest_collections`, `shabadsetu_guest_notes`, `shabadsetu_guest_history`).
- **Offline / Online Requirement:** **100% Offline.**
- **Reusable Business Logic:** Data schemas for bookmark, collection, collection item, and note records; duplicate-check key (`lineId` + `route`).
- **Required Native Replacements:** Replace `localStorage` with `AsyncStorage` (or SQLite tables); replace fixed web modal with `@gorhom/bottom-sheet` or RN `Modal`; replace `useDoubleTap` web touch events with `Pressable` / `TapGestureHandler`.

---

## 8. Website Progress → Mobile Progress

- **Historical Website Implementation:** The referenced web `ProgressPage.jsx` was a **"Coming Soon"** placeholder; its source is not present for verification in the current workspace.
- **Current Mobile Implementation:** `ProgressScreen.jsx` summarizes local Ang/Bani reading history, today’s Amritvela journey and routine check-ins, and practice activity for the last seven days. It does not claim to track scripture completion from reader position.
- **Relevant Source Files:**
  - `Frontend/src/Features/Progress/Pages/ProgressPage.jsx`
  - `Frontend/src/Features/Progress/hooks/useProgress.js` *(unused)*
- **Data Dependencies:** Local AsyncStorage reading history and spiritual completion records.
- **Offline / Online Requirement:** **100% Offline.**
- **Required Native Replacements:** React Navigation deep links back to a recorded Ang or Bani.

---

## 9. Website Settings → Mobile Settings

- **Existing Implementation:** Theme toggle (`light` / `dark`), 4-step Gurmukhi font size (`small`, `medium`, `large`, `xlarge`), Live Typography Preview, and 5 scripture display toggles (`larivaar`, `englishTranslation`, `punjabiTeeka`, `punjlish`, `hindiTransliteration`) persisted in `shabadsetu_guest_prefs`. Quick settings also appear in `ReaderSettingsDrawer`.
- **Relevant Source Files:**
  - `Frontend/src/Features/Settings/Pages/SettingsPage.jsx`
  - `Frontend/src/Features/Settings/context/UserPreferencesContext.jsx`
  - `Frontend/src/Features/Settings/hooks/useUserPreferences.js`
  - `Frontend/src/Features/Gurbani/Component/ReaderSettingsDrawer.jsx`
- **Required Mobile Functionality:**
  - Dedicated Settings screen + shared Reader Settings bottom sheet, both synced to `UserPreferencesContext` (`AsyncStorage`). Light mode remains `#F6F3EA`; Dark/Amritvela uses the APK-matched forest palette (`#09120F` / `#0D1512` / `#E5E9E2` / `#A9BBB1` / `#C4A259`).
- **Data Dependencies:** `AsyncStorage` key `shabadsetu_guest_prefs`.
- **Offline / Online Requirement:** **100% Offline.**
- **Reusable Business Logic:** `DEFAULT_PREFS`, font-size scale mapping, preference state keys and update methods.
- **Required Native Replacements:** Replace `document.documentElement.setAttribute('data-theme')` and CSS variables with React Context theme provider + `StatusBar` / Android navigation bar styling; replace HTML checkboxes with RN `Switch`.

---

## 10. Website Shared Shell, Theme & Icons → Mobile Navigation & Design System

- **Existing Implementation:** `MainLayout` and web source references below are historical and not available in the current workspace. The mobile app uses a five-tab bottom bar; the `Gurbani` tab opens the Ang-by-Ang Reader.
- **Relevant Source Files:**
  - `Frontend/src/Layouts/MainLayout.jsx`, `Frontend/src/app.routes.jsx`
  - `Frontend/src/Shared/Context/AppProviders.jsx`
  - `Frontend/src/Shared/Components/*`
  - `Frontend/src/styles/abstracts/_variables.scss`, `base/_typography.scss`
- **Required Mobile Functionality:**
  - Native Bottom Tab + Native Stack navigation with Android hardware back button support.
  - Bundled `.ttf` fonts (`NotoSansGurmukhi`, `PlusJakartaSans`, `Lora`) in Android assets.
  - Centralized light/dark theme tokens (`#F6F3EA` / `#FFFFFF` / `#24483D` / `#C49A55` and `#09120F` / `#0D1512` / `#E5E9E2` / `#A9BBB1` / `#C4A259`).
  - Shared `LoadingState`, `EmptyState`, `ErrorState`, and `ErrorBoundary` components.
- **Data Dependencies:** Bundled font files and theme preference.
- **Offline / Online Requirement:** **100% Offline.**
- **Reusable Business Logic:** Exact color/spacing/radius/font tokens, state-component copy and behavior.
- **Required Native Replacements:** React Navigation (`@react-navigation/native`, `@react-navigation/bottom-tabs`, `@react-navigation/native-stack`), `react-native-safe-area-context`, `react-native-svg` (or `lucide-react-native`), and Android-linked `.ttf` fonts.
