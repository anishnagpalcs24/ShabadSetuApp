# ShabadSetu — Existing Website & Backend Analysis

> **Scope & Purpose:** Comprehensive technical, functional, and visual analysis of the existing ShabadSetu web application (`Frontend/`) and backend (`Backend/`), serving as the primary blueprint for building the offline-first, JavaScript-only React Native (`0.88.2`, non-Expo) Android application (`ShabadSetuMobile`).  
> **Security Note:** No secrets, API keys, database credentials, or `.env` values are included in this document.
>
> **Current workspace limitation:** The website and backend source directories described below are not present in the current workspace. This document is historical project documentation and its code paths, deployment details, and implementation claims could not be revalidated during the current audit. The verified local/mobile findings are recorded in [WORKSPACE-AUDIT-REPORT.md](WORKSPACE-AUDIT-REPORT.md).

---

## 1. Product Overview

**ShabadSetu (ਸ਼ਬਦ ਸੇਤੁ)** is a digital Gurbani sanctuary built around spiritual simplicity, respectful scripture presentation, Gurmukhi legibility, distraction-free reading, and guest-first accessibility (no login required).

Core capabilities observed in the existing platform:
- **Gurbani Reader:** Ang-by-Ang reading across 5 Sikh scripture sources (`Sri Guru Granth Sahib Ji`, `Sri Dasam Granth Sahib Ji`, `Vaaran Bhai Gurdas Ji`, `Bhai Nand Lal Ji`, `Amrit Keertan Gutka`), with Larivaar/Pad Chhed toggle, 4 Gurmukhi font sizes, and optional Punjlish, Hindi/Devanagari transliteration, English translation, and Punjabi Teeka.
- **Gurbani Search:** 8 search modes (first-letter start/anywhere, full Gurmukhi word/line, English translation, all/any Gurmukhi or English words) with scripture source and Ang filters, plus a custom on-screen Gurmukhi virtual keyboard (`PunjabiKeyboard`).
- **Daily Nitnem & Sundar Gutka:** Curated 7 essential daily Nitnem Banis and 17 complete Sundar Gutka Banis, including Sukhmani Sahib 24-Ashtpadi segmentation.
- **Audio Paath:** Streaming audio library and persistent mini/full player backed by PostgreSQL + ImageKit MP3s, with inline "Listen" buttons inside Gurbani/Nitnem/Sundar Gutka readers.
- **My Library:** Local device storage (`localStorage`) for double-tapped verse Bookmarks, custom Collections, and Reflection Notes (plus a Reading History tab).
- **Theming & Settings:** Daylight Warm Ivory (`#F6F3EA`) and Nighttime Sanctuary (`#0D1512`) themes, live typography preview, and reader display preferences.

---

## 2. Website Technology Stack

### Frontend (`Frontend/`)
| Layer | Technology / Library | Notes |
|---|---|---|
| Framework | React `^19.3.1` (`JSX`, no TypeScript) | Functional components + Context + custom hooks |
| Build Tool | Vite `^8.3.6`, `@vitejs/plugin-react` `^6.1.2` | Code-split lazy routes + idle chunk pre-warming |
| Routing | `react-router-dom` `^7.18.5` | `createBrowserRouter`, `ScrollRestoration`, `Outlet` |
| Styling | `sass` `^1.108.2` (SCSS) | CSS custom properties (`:root` / `[data-theme='dark']`) + inline styles |
| HTTP Client | `axios` `^1.21.1` | Interceptors for JWT refresh & error normalization |
| Linting | `oxlint` `^1.90.0` | Configured in `.oxlintrc.json` |
| Hosting | Vercel (`vercel.json`, live at `shabadsetu.vercel.app`) | Static SPA deployment |

### Backend (`Backend/`)
| Layer | Technology / Library | Notes |
|---|---|---|
| Runtime & Server | Node.js (ESM), Express `^5.3.0` | `server.js` + `api/index.js` (Vercel serverless entry) |
| Database | PostgreSQL (`pg` `^8.23.1`, `node-pg-migrate` `^9.0.0`) | 14 UUID-keyed tables + `audio_banis` (SERIAL PK) |
| Security & Ops | `helmet`, `cors`, `cookie-parser`, `express-rate-limit` | Rate limiters & CORS reflection |
| Auth & Email | `jsonwebtoken`, `bcryptjs`, `googleapis` | Implemented on backend; **unused** by current guest frontend |
| Upstream Scripture API | `iGranth` (`IGRANTH_BASE_URL`) + `GurbaniNow v2` fallback | Proxied through `igranth.service.js` with 15-min in-memory cache |
| Audio Storage | ImageKit CDN (`https://ik.imagekit.io/anish03/shabadsetu-audio/...`) | Metadata stored in `audio_banis` + `audio-catalog.js` fallback |

---

## 3. Complete Feature Inventory

| Feature | Route(s) | Status | Storage / Data Source |
|---|---|---|---|
| **Home** | `/` | Implemented | Static config + hero search redirect |
| **Gurbani Reader** | `/reader` | Implemented | Backend `/gurbani/ang/:page/g/:source` + `sessionStorage` cache |
| **Gurbani Search** | `/search` | Implemented | Backend `/search/:query` (writer/raag params unused in UI) |
| **Daily Nitnem** | `/nitnem`, `/nitnem/bani/:id` | Implemented | Backend `/nitnem/bani/:id` (17 local JSONs on backend) |
| **Sundar Gutka** | `/sundargutka`, `/sundargutka/bani/:id`, `/nitnem/sundergutka/:id` | Implemented | Static 17-Bani list + `/nitnem/bani/:id` |
| **Audio Paath** | `/audio`, `/audio/:baniSlug` | Implemented | Backend `/audio` + `audioCatalogFallback.js` + ImageKit |
| **My Library** | `/library` | Partially Complete | `localStorage` (Bookmarks/Collections/Notes work; History never written in guest mode) |
| **Sehaj Paath Progress** | `/progress` | **Placeholder ("Coming Soon")** | `useProgress.js` exists but is unused |
| **Settings** | `/settings` | Implemented | `localStorage` (`shabadsetu_guest_prefs`) |
| **Auth / Cloud Sync** | *(none mounted)* | **Backend only / Dormant** | `Auth/` & `library.api.js` exist in repo but are not wired into `AppProviders` or routes |

---

## 4. Page-by-Page Functionality

### A. Home (`HomePage.jsx`)
- **Header (`Navbar.jsx`):** Sticky top bar (`72px`) with ShabadSetu logo (`/logo.png`), `ShabadSetu` / `ਸ਼ਬਦ ਸੇਤੁ` brand lockup, `Digital Gurbani Library` tagline (hidden below `992px`), 7 desktop nav links (`Home`, `Gurbani ▾`, `Search`, `Nitnem`, `Sundar Gutka`, `Audio Paath`, `My Library`), theme toggle button (`IconSun` / `IconMoon`), and mobile hamburger drawer (`< 820px`). Note: `/settings` and `/progress` are **not** in the navbar; they are in the footer.
- **Hero Stage:** Deep pine emerald gradient with alpha-masked Harmandir Sahib photo (`hero-sanctuary.jpg`), eyebrow (`ੴ ਸਤਿਗੁਰ ਪ੍ਰਸਾਦਿ ॥ · Digital Gurbani Sanctuary`), two-line Lora headline (`A Complete Digital Home for Sri Guru Granth Sahib Ji`), description, **Quick Search bar**, and 3 CTAs (`Open Gurbani Reader` primary gold button, `Audio Paath`, `Daily Nitnem` glass outline buttons).
- **Quick Search Logic:**
  - Empty submit → navigates to `/search`.
  - Pure integer `1–1430` → navigates directly to `/reader?ang=<num>`.
  - Text containing `[a-zA-Z]` → `/search?q=<query>&type=3` (English Translation).
  - Otherwise (Gurmukhi) → `/search?q=<query>&type=0` (First Letter Start).
- **Feature Cards Grid:** 6 cards (`Gurbani`, `Nitnem`, `Sundar Gutka`, `Audio Paath`, `Search`, `My Library`) arranged 6-col (`> 1120px`), 3-col (`≤ 1120px`), 2-col (`≤ 640px`), followed by a gold Khanda (`☬`) divider and `Footer`.

### B. Gurbani Reader (`ReaderPage.jsx`, `ReaderContext.jsx`, `ReaderSettingsDrawer.jsx`)
- **Sticky Scroll-Responsive Toolbar (`useScrollDirection`):** Hides on downward scroll (`> 6px`), reappears on upward scroll (`> 4px`) or near top (`≤ 50px`).
  - **Row 1:** Scripture source `<select>` (`GRANTH_SOURCES`), Previous Ang `<` button, editable numeric Ang input (`Ang [page] of [maxPage]`), Next Ang `>` button.
  - **Row 2:** Font size segmented pill (`A-` small, `A` medium, `A+` large, `A++` xlarge), Larivaar toggle (`ਲੜੀਵਾਰ On/Off`), conditional `BaniAudioOption` (`Listen`), Settings gear button (`ReaderSettingsDrawer`).
- **Context-Aware Audio Pill (`currentAngAudioBani`):** When `source === 'G'`, maps Ang `1–8` → Japji Sahib, `8–12` → Rehras Sahib (note: Ang 8 matches `1–8` first), `12–13` → Kirtan Sohila, `262–296` → Sukhmani Sahib.
- **Verse Rendering (`normalizeVerse`):** Centered continuous stream (`max-width: 780px`), no card borders.
  - `larivaar === true` strips whitespace via `text.replace(/\s+/g, '')`.
  - Conditionally renders beneath Gurmukhi line (in order): **Punjlish** (italic Roman transliteration), **Hindi Transliteration** (Devanagari), **English Translation**, **Punjabi Teeka**.
- **Search Highlighting:** Reads `?highlight=<lineId>&lineno=<lineno>`. Finds the single matching line, wraps it in a gold-tinted box (`borderLeft: 4px solid`), shows dismissible `✦ ਖੋਜਿਆ ਤੁਕ • Selected Verse ✕` pill, and auto-scrolls into view.
- **Double-Tap Interaction (`useDoubleTap` + `VerseLibraryModal`):** Double-tapping/double-clicking any verse (within `350ms`, movement `≤ 12px`) opens `VerseLibraryModal` with **Save to Bookmarks**, **Add to Collection** (existing or create new), and **Write Reflection Note**.
- **Caching & Prefetching (`gurbani.api.js`):** Checks in-memory `Map` (max 200 entries) → `sessionStorage` (`shabadsetu_ang_<source>_<page>`) → API fetch, and prefetches `page + 1` and `page - 1` during `requestIdleCallback`.

### C. Gurbani Search (`SearchPage.jsx`, `useSearch.js`, `PunjabiKeyboard.jsx`)
- **Input & Keyboard Behavior:** Debounced (`400ms`) live search with `AbortController` cancellation.
  - For English modes (`type` 3, 5, 7): normal OS keyboard (`inputMode="search"`).
  - For Gurmukhi modes (`type` 0, 1, 2, 4, 6): `<input>` sets `readOnly` and `inputMode="none"` and tapping opens the custom `PunjabiKeyboard` (preventing system soft keyboard overlap on mobile web).
- **Punjabi Virtual Keyboard (`PunjabiKeyboard.jsx`):** 4 tabs:
  - `ਮੁੱਖ ਅੱਖਰ (35)` — 7×5 grid of core Gurmukhi letters (`ੳ` to `ੜ`)
  - `ਮਾਤਰਾਵਾਂ (Matras)` — 14 symbols (`ਾ ਿ ੀ ੁ ੂ ੇ ੈ ੋ ੌ ੰ ੱ ਼ ੴ ॥`)
  - `ਪੈਰ ਬਿੰਦੀ` — 6 characters (`ਸ਼ ਖ਼ ਗ਼ ਜ਼ ਫ਼ ਲ਼`)
  - `ਸਭ (All)` — all three combined
  - Bottom bar: quick Letters/Matras switch, Space (`ਖਾਲੀ ਥਾਂ`), Backspace (`⌫ ਮਿਟਾਓ`), Clear (`ਸਾਫ਼ ਕਰੋ`).
- **8 Search Modes (`SEARCH_TYPES`):** `0` First Letter (Start), `1` First Letter (Anywhere), `2` Full Gurmukhi Word/Line, `3` English Translation, `4` All Gurmukhi Words, `5` All English Words, `6` Any Gurmukhi Words, `7` Any English Words.
- **Filters & Pagination:** `Scripture` dropdown (`G, D, B, N, A`), `Filter Ang` numeric input, `Reset Filters` button, `resultsLimit = 25` per page with `Previous Page` / `Next Page` (`skip` offset).
- **Result Cards:** Shows Gurmukhi line (`1.35rem`), optional Roman transliteration for English modes (`3, 5, 7`), `ਅੰਗ <pageNumber>` badge, and `→` arrow. Tapping navigates to `/reader?ang=...&source=...&highlight=...&lineno=...`.

### D. Daily Nitnem (`NitnemPage.jsx`, `BaniReaderPage.jsx`)
- **Listing (`/nitnem`):** Displays 7 essential daily Banis in a responsive grid (2-col on mobile `≤ 640px`):
  1. `ਜਪੁਜੀ ਸਾਹਿਬ` / Japji Sahib — Morning (Amritvela)
  2. `ਜਾਪੁ ਸਾਹਿਬ` / Jaap Sahib — Morning (Amritvela)
  3. `ਤ੍ਵ ਪ੍ਰਸਾਦਿ ਸਵੱਯੇ` / Tav Prasad Savaiye — Morning (Amritvela)
  4. `ਚੌਪਈ ਸਾਹਿਬ` / Chaupai Sahib (Benti) — Morning / Evening
  5. `ਅਨੰਦੁ ਸਾਹਿਬ` / Anand Sahib (40 Pauris) — Morning / Completion
  6. `ਰਹਰਾਸਿ ਸਾਹਿਬ` / Rehras Sahib — Evening (Sunset)
  7. `ਕੀਰਤਨ ਸੋਹਿਲਾ` / Kirtan Sohila — Bedtime (Night)
  Plus a bottom banner linking to `/sundargutka` (17 compositions) and background prefetch of Banis 1–8.
- **Reader (`/nitnem/bani/:id`):** Sticky toolbar (`← All Banis` or `← Sundar Gutka`, title, Ashtpadi dropdown if segmented, `BaniAudioOption`, `A-/A/A+/A++`, `ਲੜੀਵਾਰ On/Off`, Settings gear). Supports `detectAshtpadis` (segments Sukhmani Sahib into 24 Ashtpadis via `?ashtpadi=N`) and double-tap `VerseLibraryModal`.

### E. Sundar Gutka (`SundarGutkaPage.jsx`)
- **Master-Detail Split Workspace:** Left sticky sidebar (`320px` on desktop; slide-over drawer via `☰ All Banis` below `960px`) + right reader workspace. Defaults to Bani #8 (`Sukhmani Sahib`) at `/sundargutka`.
- **Sidebar Filtering:** Client-side search by English name, Gurmukhi name, or author; 5 category pills (`All`, `Nitnem`, `Stotras`, `Savaiye`, `Other`).
- **17 Banis (`SUNDAR_GUTKA_BANIS`):** IDs 1–17 (7 Nitnem + Sukhmani Sahib, Asa Ki Vaar, Shabad Hazare, Basant Ki Vaar, Salok Mahalla 9, Dukh Bhanjani Sahib, Aarti, Ardaas, Barah Maha, Sidh Gosht).
- **Reader Differences vs `BaniReaderPage`:** Uses an iOS/mobile-style `ToggleSwitch` for `ਲੜੀਵਾਰ`, renders a dark-emerald header card (`.sundar-gutka-header-card`) with embedded `ASHTPADI` dropdown + `<` / `>` buttons, a gold Khanda (`☬`) divider, and bottom Previous/Next Ashtpadi pagination.

### F. Audio Paath (`AudioLibraryPage.jsx`, `AudioPlayerPage.jsx`, `MiniPlayer.jsx`, `AudioPlayerContext.jsx`)
- **Catalogue (`/audio`):** Search by English/Punjabi/description + filter pills (`All Banis`, `Nitnem`, `Bani`, `Other`). Cards display Gurmukhi title, English title, 2-line clamped description, duration (`MM:SS`), and a circular play/pause button.
- **Full Player (`/audio/:baniSlug`):** Lotus medallion, category badge, Gurmukhi/English titles, author, description, seekable range slider, current/total time, Repeat-1 toggle, Previous, Play/Pause (`64px` circle), Next, Mute/Volume slider, and Speed selector (`0.75x`, `1x`, `1.25x`, `1.5x`, `2x`).
- **Persistent `MiniPlayer`:** Sticky bottom bar (`#152B23` with gold border) visible on all routes except `/audio/:currentTrack.slug`. Includes expand button, headphone badge, titles, local-only heart icon, Previous/Play-Pause/Next, seek bar, desktop-only shuffle/repeat/volume/speed/queue buttons, and cross dismiss button.
- **Web Audio Limitations:** Uses a single HTML5 `new Audio()` instance in `AudioPlayerContext`. Lacks MediaSession lock-screen metadata/controls, stops or gets throttled when mobile browsers background/suspend tabs, has no audio-focus handling for incoming calls, and has no offline audio caching.

### G. My Library (`LibraryPage.jsx`, `useLibrary.js`)
- **4 Tabs:** `Saved Bookmarks`, `Collections`, `Reflection Notes`, `Reading History`.
- **Bookmarks:** Lists saved verses with Bani/Ang badge, Gurmukhi text, `Read →` jump button, and delete button.
- **Collections:** Grid of user-created collections with `+ New Collection` modal, expandable verse items list, item removal, and collection deletion.
- **Reflection Notes:** Cards showing Bani/Ang/Shabad badge, quoted Gurmukhi verse preview, multi-line reflection text, creation date, `Read →` button, and delete button.
- **Reading History:** UI lists `{ page_number, source, read_at }` and `Clear History` button, **but no guest-mode code ever appends entries to `shabadsetu_guest_history`**.

### H. Progress (`ProgressPage.jsx`)
- Renders a polished **"Coming Soon" (`ਜਲਦ ਆ ਰਿਹਾ ਹੈ • Coming Soon`)** card for "Sehaj Paath Tracker" with 4 planned highlights and CTAs to `/reader` and `/nitnem`.

### I. Settings (`SettingsPage.jsx`, `UserPreferencesContext.jsx`)
- **Appearance & Theme:** Light (`Daylight Warm Ivory`) / Dark (`Nighttime Sanctuary`) toggle + `A- / Default / Large / Extra Large` selector + **Live Typography Preview** (`ੴ ਸਤਿ ਨਾਮੁ...` toggling spaces in Larivaar mode).
- **Scripture & Translations (5 checkboxes):** Larivaar Mode, English Translations (Sant Singh Khalsa), Punjabi Teeka (Professor Sahib Singh), Punjlish (English Transliteration), Hindi Transliteration (हिंदी / देवनागरी).

---

## 5. User Navigation Flows

```
Home (/)
 ├── Hero Search (number 1..1430) ──▶ Reader (/reader?ang=N)
 ├── Hero Search (text)           ──▶ Search (/search?q=...&type=0|3)
 ├── Gurbani Card / Nav           ──▶ Reader (/reader) ──(double-tap verse)──▶ VerseLibraryModal ──▶ My Library (/library)
 ├── Search Card / Nav            ──▶ Search (/search) ──(tap result)──────▶ Reader (?ang&source&highlight&lineno)
 ├── Nitnem Card / Nav            ──▶ Nitnem (/nitnem) ──▶ BaniReader (/nitnem/bani/:id)
 ├── Sundar Gutka Card / Nav      ──▶ SundarGutka (/sundargutka or /sundargutka/bani/:id)
 ├── Audio Paath Card / Nav       ──▶ AudioLibrary (/audio) ──▶ AudioPlayer (/audio/:slug)
 ├── MiniPlayer (on any non-player route) ──▶ AudioPlayer (/audio/:currentTrack.slug)
 ├── My Library Card / Nav        ──▶ Library (/library) ──(Read button)──▶ Saved Route / Reader
 └── Footer Links                 ──▶ Settings (/settings), Sehaj Paath (/progress)
```

---

## 6. Existing API Integration Details

- **Client Configuration (`Frontend/src/Services/api/client.js`):**
  - Base URL: `VITE_API_BASE_URL` or `https://shabadsetu-backend.vercel.app/api/v1` (prod) / `http://localhost:3000/api/v1` (dev).
  - Timeout: `15000ms`, `withCredentials: true`, JSON envelope `{ success, message, data }`.
- **Public Endpoints Used by Frontend:**
  - `GET /api/v1/gurbani/ang/:page/g/:source` — Fetch Ang verses (`page` 1–5000, `source` e.g. `G`).
  - `GET /api/v1/gurbani/shabad/:id` & `GET /api/v1/gurbani/line/:id` — Fetch Shabad/line (defined in `endpoints.js` & `gurbani.api.js`, not directly invoked by current pages).
  - `GET /api/v1/search/:query?type=&source=&ang=&results=&skip=` — Search verses (`type` `0..7`, `results` `1..100`, default `50` on backend / `25` in `useSearch.js`).
  - `GET /api/v1/nitnem/sundergutka`, `GET /api/v1/nitnem/bani`, `GET /api/v1/nitnem/bani/:id` — Nitnem & Sundar Gutka metadata and verses.
  - `GET /api/v1/audio` (optional `?available=true`) & `GET /api/v1/audio/:baniSlug` — Audio catalogue and single Bani audio record.
- **Backend Upstream & Fallback Behavior:**
  - Primary scripture provider: `IgranthService` (`https://api.igranth.net`, API key attached server-side).
  - Emergency HTTP `429` fallback (`gurbani.service.js`, `search.service.js`): automatically falls back to `https://api.gurbaninow.com/v2/...` with `sourceMap` (`G→1, D→2, B→3, N→4, A→5, U→6`) and normalizes `translation.english.default` → `source_1`.
  - Nitnem service (`nitnem.service.js`): checks RAM `Map` → local `Backend/src/data/nitnem/bani_<id>.json` (17 files) → `iGranth` → minimal `FALLBACK_VERSES`.
  - Audio repository (`audio.repository.js`): queries PostgreSQL `audio_banis`, falls back to `INITIAL_AUDIO_CATALOG` (`src/config/audio-catalog.js`) if DB unavailable/empty.
- **Discrepancies Found in Backend Docs vs Code:**
  - `Backend/docs/API.md` lists `/dictionary/*` (Mahan Kosh) and `/converter/*` (GurbaniAkhar), which are **not implemented** in `Backend/src/routes/index.js`.
  - `Backend/docs/API.md` omits `/audio` and `/audio/:baniSlug`, which **are implemented** and actively used.

---

## 7. Data Structures & Content Sources

### A. Scripture Sources (`GRANTH_SOURCES`)
| Code | Name | Total Pages/Angs |
|---|---|---|
| `G` | Sri Guru Granth Sahib Ji | 1430 |
| `D` | Sri Dasam Granth Sahib Ji | 1428 |
| `B` | Vaaran Bhai Gurdas Ji | 40 |
| `N` | Bhai Nand Lal Ji | 100 |
| `A` | Amrit Keertan Gutka | 1050 |

*(Backend `igranth.service.js` also maps `6: "U"` in `sourceMap`, which is not exposed in frontend `GRANTH_SOURCES`.)*

### B. Normalized Verse Object (`Frontend/src/Shared/Utils/gurbani.js`)
```json
{
  "id": "0NVY",
  "shabadId": "DMP",
  "verse": "ੴ ਸਤਿ ਨਾਮੁ ...",
  "translation": "One Universal Creator God...",
  "transliteration": "ik oankaar sat naam...",
  "hindiTransliteration": "ੴ सति नामु...",
  "teeka": "ਅਕਾਲ ਪੁਰਖ ਇੱਕ ਹੈ...",
  "writer": "...",
  "raag": "...",
  "pageNumber": "1",
  "source": "G",
  "raw": { }
}
```

### C. Bundled Nitnem JSON Files (`Backend/src/data/nitnem/bani_1.json` – `bani_17.json`)
- Total size: ~9.8 MB across 17 files (largest: `bani_8.json` Sukhmani Sahib ~3.2 MB with 2,027 records; `bani_9.json` Asa Ki Vaar ~1.37 MB; `bani_2.json` Jaap Sahib ~1.05 MB).
- Structure: `{ baniinfo: { id, name, gurmukhiUni, english }, bani: [{ line: { id, type, shabadid, gurmukhi: { akhar, unicode }, larivaar: { akhar, unicode }, translation: { english: { default }, punjabi: { default: { akhar, unicode } }, spanish }, transliteration: { english: { text, larivaar }, devanagari: { text, larivaar } }, pageno, lineno, firstletters: { akhar, unicode } } }] }`.
- Note: `larivaar.unicode` already contains zero-width space (`\u200b`) boundaries, whereas the frontend currently strips spaces with `.replace(/\s+/g, '')`.
- **Important Offline Data Gap:** Full Ang data for Sri Guru Granth Sahib Ji (`1430` Angs) and the other 4 Granths (`D`, `B`, `N`, `A`) is **not** stored in PostgreSQL or the repository — it is fetched dynamically from iGranth/GurbaniNow.

### D. Audio Catalogue (`INITIAL_AUDIO_CATALOG` / `AUDIO_CATALOG_FALLBACK`)
9 tracks (`is_available: true`), hosted on ImageKit (`https://ik.imagekit.io/anish03/shabadsetu-audio/...`):
1. `japji-sahib` (`1650s`, `27:30`) — `japji-sahib.mp3`
2. `jaap-sahib` (`2235s`, `37:15`) — `jaap-sahib.mp3`
3. `tav-prasad-savaiye` (`433s`, `07:13`) — `tav-prasad-savaiye.mp3?updatedAt=1794759772992`
4. `chaupai-sahib` (`516s`, `08:36`) — `chaupai-sahib.mp3`
5. `anand-sahib` (`780s`, `13:00`) — `anand-sahib` *(note: no `.mp3` extension in URL)*
6. `rehras-sahib` (`1080s`, `18:00`) — `rehras-sahib.mp3?updatedAt=1794760491692`
7. `kirtan-sohila` (`454s`, `07:34`) — `kirtan-sohila.mp3`
8. `sukhmani-sahib` (`5000s`, `83:20`) — `sukhmani-sahib.mp3`
9. `mool-mantar` (`1140s`, `19:00`) — `mool-mantra.mp3` *(note spelling `mantra` in filename vs `mantar` in slug)*

---

## 8. Existing Theme & Design System (`_variables.scss`)

| Token | Light Theme (`:root`) | Dark Theme (`[data-theme='dark']`) | Usage |
|---|---|---|---|
| `--color-background` | `#F6F3EA` | `#0D1512` | App canvas (Warm Ivory / Deep Pine Charcoal) |
| `--color-surface` | `#FFFFFF` | `#13201B` | Cards, panels, navbar, drawers |
| `--color-surface-hover` | `#FAF8F2` | `#1A2B24` | Subtle recessed boxes, active cards |
| `--color-primary` | `#24483D` | `#C4A259` | Forest Emerald (light) / Antique Gold (dark) |
| `--color-on-primary` | `#FFFFFF` | `#101A16` | Text/icons on primary buttons |
| `--color-scripture` | `#1E3A30` | `#E6E1D3` | Gurmukhi verse text |
| `--color-teeka` | `#4B6350` | `#9CB4A6` | Punjabi Teeka text |
| `--color-selected-bg` | `#EEF5F1` | `#1B2E26` | Selected Bani card fill |
| `--color-accent` | `#C49A55` | `#C4A259` | Antique Gold accents, icons, borders |
| `--color-accent-soft` | `rgba(196, 154, 85, 0.12)` | `rgba(196, 162, 89, 0.14)` | Gold badge/pill backgrounds |
| `--color-border` | `#E7E0D2` | `#253A31` | Card & input borders |
| `--color-border-subtle` | `#EDE7DC` | `#1A2B24` | Internal dividers |
| `--color-text` | `#343A32` | `#E5E9E2` | Primary body copy |
| `--color-text-secondary` | `#586358` | `#A9BBB1` | Descriptions, labels |
| `--color-muted` | `#829486` | `#7C9186` | Metadata, disabled/secondary hints |
| `--color-success` | `#2F6F4F` | `#4AA87C` | Success feedback |
| `--color-error` | `#9B3933` | `#D46A64` | Delete icons, error states |

- **Fixed Component Surfaces:**
  - Hero Stage (Light): gradient `#0B1B16` → `#0E221C` → `#183B30`; (Dark): `#09120F` → `#0E1B16` → `#12241D`.
  - Sundar Gutka Dark Header Card (Light): `#1B3B32` with `#FFFFFF` / `#E2D5BA` text and `#C49A55` icon; (Dark): `var(--color-surface)` + `var(--color-border)`.
  - Sticky MiniPlayer: `#152B23`, `#EAEAE2` text, `#d4a359` gold accents.
- **Spacing Scale:** `4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80` px (`--space-1` through `--space-20`).
- **Corner Radii:** `xs: 4px`, `sm: 6px`, `md: 8px` (buttons/inputs), `lg: 14px` (cards), `xl: 16px` (modals/panels), `full: 9999px` (pills/badges).
- **Icons (`Icons.jsx`):** Custom inline outline SVGs (`strokeWidth="1.75"`, `strokeLinecap="round"`, `strokeLinejoin="round"`), except `IconPlay` and `IconPause` which use solid `fill="currentColor"`.

---

## 9. Typography & Font Information

Loaded via Google Fonts in `Frontend/index.html`:
- **UI (`--font-ui`):** `Plus Jakarta Sans` (`400, 500, 600, 700`) — buttons, labels, metadata, Roman transliteration.
- **Gurbani (`--font-gurbani`):** `Noto Sans Gurmukhi` (`400, 500, 600, 700`), fallback `Mukta Mahee` (`400, 500, 600, 700`) — Gurmukhi script (`line-height: 1.85` inline in readers, `2.1` in `_typography.scss`, `font-weight: 500`, `letter-spacing: 0.025em` / `0.04em` in Larivaar).
- **Editorial (`--font-editorial`):** `Lora` (`400, 500, 600, 400 italic`), fallback `Cinzel` (`500, 600, 700`) — page headings, ShabadSetu brand title, English translations.

**Dynamic Gurbani Font Sizes (`UserPreferencesContext.jsx`):**
| Key | Button Label | Root CSS Value | Effective Mobile CSS (`≤ 640px`, `× 0.82` in `_common.scss`) |
|---|---|---|---|
| `small` | `A-` | `1.35rem` (`21.6px`) | `~17.7px` |
| `medium` | `A` | `1.75rem` (`28px`) | `~23.0px` |
| `large` | `A+` | `2.15rem` (`34.4px`) | `~28.2px` |
| `xlarge` | `A++` | `2.6rem` (`41.6px`) | `~34.1px` |

---

## 10. Screenshot-by-Screenshot Visual Analysis (14 Screenshots)

All 14 screenshots capture the live site (`shabadsetu.vercel.app`) on mobile viewport in **light mode**:

1. **`media_1796656919488_52d408b0.jpg` — Home (Feature Grid):**
   - Shows sticky white header (`ShabadSetu` / `ਸ਼ਬਦ ਸੇਤੁ`, moon + hamburger icons), bottom edge of dark emerald hero with 2 outline buttons, and 2×3 grid of white `14px`/`12px`-radius cards on `#F6F3EA` background.
   - **Code vs Screenshot Note:** `My Library` card shows a gold border highlight (active/tap state from navigation). `home.scss` defines `.home-feature-card-arrow`, which is not rendered in `HomePage.jsx` or the screenshot.
2. **`media_1796656931046_f9608285.jpg` — Gurbani Reader (Ang 1 Top):**
   - Two-row sticky toolbar (`Sri Guru Granth Sahib Ji` dropdown, `< 1 of 1430 >`, `A- A A+ A++`, `ਲੜੀਵਾਰ Off`, `Listen` pill, gear button), gold badge, `ਅੰਗ 1 • Ang 1`, `ਪੰਨਾ 1 / 1430`, centered Gurmukhi text.
   - **Code vs Screenshot Conflict:** `DEFAULT_PREFS` in `UserPreferencesContext.jsx` sets `englishTranslation: true` and `punjabiTeeka: true`, yet Screenshots 2, 3, 6, 8, 9, and 13 show **only Gurmukhi lines** (user session had translations/teeka toggled off, or deployed defaults differed).
3. **`media_1796656944459_0b2d4e9.jpg` — Gurbani Reader (Ang 1 Bottom & Footer):**
   - Shows bottom pagination (`← Previous Ang (1)` disabled, `Ang 1 of 1430`, `Next Ang (2) →`) and top of white footer (`ShabadSetu`, `ੴ ਸਤਿਗੁਰ ਪ੍ਰਸਾਦਿ ॥` pill, `Scriptures & Reader`).
4. **`media_1796656953785_6c7e4e2d.jpg` — Duplicate of Screenshot 3:**
   - Identical render of Ang 1 bottom pagination and footer.
5. **`media_1796656957361_595e624f.jpg` — Gurbani Search (Active Query):**
   - White card panel with search input (`ਕਕਤਗਗ`), keyboard icon + `×` clear icon, 8 wrapped search mode pills (`First Letter (Start)` active in `#24483D`), `Scripture:` dropdown, `Filter Ang:` input, `Found 1 matching verses` / `Mode: First Letter (Start)`, and single result card (`ਕਰਿ ਕਿਰਪਾ ਤੇਰੇ ਗੁਣ ਗਾਵਾ ॥`, `ਅੰਗ 563`, gold `→`).
6. **`media_1796656960595_831dd0e0.jpg` — Gurbani Reader (Highlighted Search Result on Ang 563):**
   - Matched verse wrapped in warm gold-tinted rounded card with `4px` left gold border and right-aligned pill `✦ ਖੋਜਿਆ ਤੁਕ • Selected Verse ×`, matching `ReaderPage.jsx` lines 381–445.
7. **`media_1796656963522_3d9feca8.jpg` — Gurbani Search (Empty State):**
   - Shows placeholder `e.g. ਸ ਗ (Starts with these le...` and centered `Ready to Search Gurbani` card with gold magnifying glass icon.
8. **`media_1796656967344_e4609e3e.jpg` — Nitnem Reader (Japji Sahib Top):**
   - Two-row sticky toolbar (`← All Banis`, `ਜਪੁਜੀ ਸਾਹਿਬ`, `Listen`, `A- A A+ A++`, `ਲੜੀਵਾਰ Off`, gear), `ਨਿਤਨੇਮ ਬਾਣੀ` badge, `ਜਪੁਜੀ ਸਾਹਿਬ` / `Japji Sahib`, centered Mool Mantar & opening Salok.
9. **`media_1796656970943_127798a7.jpg` — Nitnem Reader (Japji Sahib Scrolled):**
   - Confirms sticky toolbar persists while verses scroll underneath (`ਸਾਚਾ ਸਾਹਿਬੁ...` through `॥੪॥`).
10. **`media_1796656975718_603e4339.jpg` — Daily Nitnem Listing:**
    - `Daily Nitnem Prayers` heading, `Essential Daily Nitnem` subheading with gold layers icon, 2-column grid of Bani cards with open-book icon, Gurmukhi/English names, and time pill badges (`Jaap Sahib` shows active/hover gold border).
11. **`media_1796656979250_a0bc131e.jpg` — Sundar Gutka (Left Drawer Open):**
    - `300px` slide-over drawer with `×` close button, gold layers icon + `Sundar Gutka`, pill search (`Search Bani...`), scrollable category pills (`All`, `Nitnem`, `Stotras`, `Savaiye`, ...), and Bani list rows with gold book icon and `>`. Reader behind drawer shows `ToggleSwitch` and dark green banner.
12. **`media_1796656982915_adb57ec1.jpg` — Audio Paath Listing:**
    - Subtitle `Listen to Gurbani with peace and focus.`, search input, 4 category buttons (`All Banis` active), and full-width cards with gold-tinted borders, Gurmukhi/English titles, 2-line truncated description, duration (`27:30`, `37:15`), vertical divider, gold headphone icon, and `40px` `#1B3B32` circular Play button.
13. **`media_1796656986620_1cf560d8.jpg` — Sundar Gutka (Sukhmani Sahib Reader):**
    - `☰ All Banis` button, `← Sundar Gutka > ਸੁਖਮਨੀ ਸਾਹਿਬ` breadcrumb, font-size pill + `ਲੜੀਵਾਰ` toggle switch, `Listen Paath` pill + gear, dark emerald banner (`#1B3B32`) with gold book icon, `ਸੁਖਮਨੀ ਸਾਹਿਬ`, `ASHTPADI` selector (`1. ਅਸਟਪਦੀ 1 (90 verses)`) and `< >` buttons, centered gold `☬` divider, and verses.
14. **`media_1796656990041_13f1ba8a.jpg` — My Library:**
    - `My Library` heading, 4 wrapped tab buttons (`Saved Bookmarks (1)` active in `#24483D`, `Collections (1)`, `Reflection Notes (0)`, `Reading History (0)`), single bookmark card (`ਜਪੁਜੀ ਸਾਹਿਬ` pill, Gurmukhi text, `Read →` button, red trash icon), and footer below.

**Views Not Covered by Screenshots:** Home Hero (full view), Dark Theme, Navbar mobile drawer, `ReaderSettingsDrawer`, `VerseLibraryModal`, `PunjabiKeyboard` expanded, `AudioPlayerPage`, `MiniPlayer`, `Library` Collections/Notes/History tabs, `ProgressPage`, and `SettingsPage` (all analyzed from source code above).

---

## 11. Existing Local Storage Behavior

| Storage | Key | Consumer(s) | Stored Structure |
|---|---|---|---|
| `localStorage` | `shabadsetu_guest_prefs` | `UserPreferencesContext.jsx` | `{ theme, fontSize, larivaar, englishTranslation, punjabiTeeka, punjlish, hindiTransliteration }` |
| `localStorage` | `shabadsetu_guest_bookmarks` | `VerseLibraryModal.jsx`, `useLibrary.js` | Array of `{ id, type, source, pageNumber, baniId, baniTitle, route, lineId, shabadId, title, translation, createdAt }` |
| `localStorage` | `shabadsetu_guest_collections` | `VerseLibraryModal.jsx`, `useLibrary.js` | Array of `{ id, title, description, items: [...], items_count, itemCount, createdAt }` |
| `localStorage` | `shabadsetu_guest_notes` | `VerseLibraryModal.jsx`, `useLibrary.js` | Array of `{ id, content, source, pageNumber, baniId, baniTitle, route, shabadId, shabad_id, lineId, verseText, createdAt, created_at }` |
| `localStorage` | `shabadsetu_guest_history` | `useLibrary.js` *(read/clear only)* | Array of `{ id, page_number, source, read_at }` *(never written in guest mode)* |
| `localStorage` | `shabadsetu_guest_progress` | `useProgress.js` *(unused)* | `{ source, current_page, total_pages, completed_cycles, last_read_at }` |
| `sessionStorage` | `shabadsetu_ang_<source>_<page>`, `shabadsetu_shabad_<id>`, `shabadsetu_bani_<id>`, etc. | `gurbani.api.js`, `nitnem.api.js` | Raw API response JSON envelopes |

---

## 12. Audio Architecture

1. **Backend Catalogue:** `GET /api/v1/audio` queries PostgreSQL `audio_banis` (falling back to `INITIAL_AUDIO_CATALOG`) and returns `{ total, available_count, banis }`.
2. **Frontend Catalogue Hook (`useAudioCatalog.js`):** Initializes synchronously from `AUDIO_CATALOG_FALLBACK` (9 ImageKit tracks) for 0ms render, then stale-while-revalidate fetches `/audio`.
3. **Player Context (`AudioPlayerContext.jsx`):** Holds a single HTML5 `Audio()` element with `preload="metadata"`, playlist cycling (`playNext` / `playPrevious`), loop (`isRepeating`), playback rate (`0.75x–2x`), mute/volume, seek, and error mapping (`MEDIA_ERR_SRC_NOT_SUPPORTED`, `MEDIA_ERR_NETWORK`).
4. **Contextual Reader Integration (`BaniAudioOption.jsx` + `findBaniAudio.js`):** Matches Bani ID/slug/name against available tracks and renders an inline `Listen` / `Pause Audio` pill only when `is_available && audio_url`.
5. **Android Native Gap:** Web `HTMLAudioElement` cannot run reliably in the background when the Android screen locks or app minimizes, has no lock-screen / notification media controls, and cannot handle OS audio focus interruptions. Mobile must replace `AudioPlayerContext` with a native service (e.g., `react-native-track-player`).

---

## 13. Implemented vs. Incomplete Functionality

| Area | Implemented | Incomplete / Placeholder / Bug |
|---|---|---|
| **Progress (`/progress`)** | "Coming Soon" placeholder UI | Sehaj Paath tracker not implemented; `useProgress.js` unused |
| **Reading History (`/library`)** | Tab UI + `Clear History` button | Guest mode never records page visits to `shabadsetu_guest_history` |
| **MiniPlayer Favorites & Shuffle** | Icons rendered in `MiniPlayer.jsx` | Favorite heart is ephemeral `useState(false)` (not persisted); Shuffle button has no `onClick` handler |
| **Search Filters** | `type (0..7)`, `source`, `ang`, pagination | Backend supports `writer` and `raag` + source `U`, none of which exist in frontend UI |
| **Auth & Cloud Sync** | Full backend + `Auth/` & `library.api.js` files | Not mounted in `AppProviders.jsx` or `app.routes.jsx`; app runs purely guest-only |
| **Mahan Kosh & Converter** | Documented in `Backend/docs/API.md` | Routes do not exist in `Backend/src/routes/index.js` |
| **Code Duplication** | `detectAshtpadis` in `BaniReaderPage` & `SundarGutkaPage` | Identical logic duplicated in two files; `isAnandSahib` in `BaniReaderPage` is unused |

---

## 14. Reusable Business Logic

The following pure JS modules/algorithms can be ported cleanly into `ShabadSetuMobile` (plain JavaScript, no DOM dependencies):
- `Frontend/src/Shared/Utils/gurbani.js` — `normalizeVerse()` multi-provider field unwrapper.
- `Frontend/src/Shared/Utils/sources.js` — `GRANTH_SOURCES`, `SEARCH_TYPES`, `READING_MODES`.
- `Frontend/src/Features/Nitnem/Pages/BaniReaderPage.jsx` (`detectAshtpadis`) — Sukhmani Sahib 24-Ashtpadi segmentation.
- `Frontend/src/Features/SundarGutka/Pages/SundarGutkaPage.jsx` (`SUNDAR_GUTKA_BANIS`, `CATEGORIES`) — 17 Bani metadata & category filtering.
- `Frontend/src/Features/AudioPaath/config/audioCatalogFallback.js`, `utils/findBaniAudio.js`, `utils/audioFormatters.js` — Audio catalogue fallback, Bani-to-audio matcher, and `MM:SS` formatter.
- `Frontend/src/Features/Search/Component/PunjabiKeyboard.jsx` — Character arrays (`coreRows`, `pairBindi`, `matras`) for native Gurmukhi keyboard component.
- `Frontend/src/Features/Gurbani/Pages/ReaderPage.jsx` (`currentAngAudioBani` Ang-to-Bani range mapping) and `HomePage.jsx` (`handleHeroSearch` integer-Ang vs text-query routing).

---

## 15. Web-Specific Code That Must Be Replaced

| Web Mechanism | Where Used | Native Android Replacement |
|---|---|---|
| SCSS stylesheets & CSS variables (`--color-*`) | `src/styles/**`, `*/Styles/*.scss` | JS ThemeContext + `StyleSheet.create` token palettes (`lightTheme`, `darkTheme`) |
| `document.documentElement.setAttribute('data-theme')` & CSS vars | `UserPreferencesContext.jsx` | React Context theme object consumed by screens/components |
| `react-router-dom` (`<Link>`, `useSearchParams`, `Outlet`) | `app.routes.jsx`, all pages | `@react-navigation/native` (Bottom Tabs + Native Stack) |
| `localStorage` & `sessionStorage` | `UserPreferencesContext`, `useLibrary`, `VerseLibraryModal`, API caches | `@react-native-async-storage/async-storage` (or MMKV) + SQLite for scripture |
| `HTMLAudioElement` (`new Audio()`) | `AudioPlayerContext.jsx` | `react-native-track-player` (background service + Android media notification) |
| Inline `<svg>` icon components | `Icons.jsx` | `react-native-svg` or `lucide-react-native` |
| `<select>`, `<input type="range">`, `readOnly` + `inputMode="none"` | Readers, `AudioPlayerPage`, `SearchPage` | Native bottom-sheet pickers (`@gorhom/bottom-sheet` or `Modal`), `@react-native-community/slider`, `showSoftInputOnFocus={false}` on `TextInput` |
| `window.scrollTo`, `scrollIntoView`, `requestIdleCallback` | `MainLayout`, `ReaderPage`, `BaniReaderPage` | `FlatList.scrollToIndex` / `scrollToOffset` + `InteractionManager` |
| `useDoubleTap` (`onTouchStart` / `onDoubleClick`) | `ReaderPage`, `BaniReaderPage`, `SundarGutkaPage` | `Pressable` double-tap timer or `react-native-gesture-handler` `TapGestureHandler` (`numberOfTaps={2}`) |

---

## 16. Mobile Conversion Recommendations

1. **Navigation Architecture:** Use a 5-tab Bottom Tab Navigator (**Home**, **Reader**, **Search**, **Gutka/Nitnem**, **Audio**) with top header/drawer or **Library** & **Settings** accessible from Home cards, top-right header icons, or a dedicated **Library** tab (with Audio MiniPlayer docked cleanly right above the tab bar).
2. **Offline-First Scripture Engine:**
   - Bundle the 17 verified Nitnem JSONs (`~9.8 MB`) directly inside the app (or pre-populate an Android SQLite database asset).
   - For the 5 Granths (`G`: 1430 Angs, `D`: 1428, `B`: 40, `N`: 100, `A`: 1050), build a one-time **dev-time downloader & validator** script (subject to API licensing/permissions verification) that writes normalized/compressed JSON or pre-built SQLite FTS5 DB assets for offline Ang reading and offline 8-mode Gurbani search.
3. **Reader Ergonomics:** Replace sticky HTML toolbars with a collapsible top bar + bottom sheet for **Reader Settings** (`ReaderSettingsDrawer` → Modal/BottomSheet), native **Verse Action Sheet** (`VerseLibraryModal`), and `FlatList` with `initialNumToRender` / `windowSize` tuning for long Banis like Sukhmani Sahib (`2,027` lines) or Asa Ki Vaar (`734` lines).
4. **Native Gurmukhi Keyboard:** Use `<TextInput showSoftInputOnFocus={false} />` when Gurmukhi search modes (`0, 1, 2, 4, 6`) are active so tapping the search bar opens the custom `PunjabiKeyboard` cleanly without Android IME flashing.

---

## 17. Potential Technical Risks

1. **Offline Data Licensing & APK Size:**
   - Bundling all 5 Granths (~2,900+ Angs of Gurmukhi + Larivaar + multiple translations/teekas/transliterations) as raw JSON can reach **40–80+ MB**. Stripping redundant fields / unused `raw` payloads or packaging a compressed SQLite database (or Android App Bundle asset pack) and **verifying iGranth / GurbaniNow redistribution & bulk-download permissions** before scraping is essential.
2. **Offline Search Parity (8 Modes + Roman/Punjabi First-Letter):**
   - Modes `0` and `1` on the website accept **both** Gurmukhi (`ਕਕਤਗਗ`) and ASCII/Roman first letters (`s g`). Local search indexing must include both `firstletters.unicode` and ASCII phonetic mapping (`akhar`/Roman) alongside SQLite FTS5 or precomputed normalized tokens.
3. **ImageKit Audio URL Edge Cases:**
   - `anand-sahib` has URL `https://ik.imagekit.io/anish03/shabadsetu-audio/anand-sahib` (no `.mp3` extension). Android ExoPlayer (`react-native-track-player`) may need explicit `contentType: 'audio/mpeg'` or track `type` hint if extension-based MIME sniffing fails.
4. **Gurmukhi Font Rendering & Line Clipping on Android:**
   - Gurmukhi upper/lower vowel signs (Laga-Matras like `ਿ`, `ੀ`, `ੁ`, `ੂ`, `ੰ`, `ੱ`) frequently clip vertically in Android `Text` if `lineHeight` or `includeFontPadding` is too tight. Bundle `NotoSansGurmukhi` `.ttf` weights in `android/app/src/main/assets/fonts/` and test `includeFontPadding: true` with generous `lineHeight` (`1.85×–2.0×`).
5. **RN `0.88.2` New Architecture Compatibility & Template Cleanup:**
   - `ShabadSetuMobile` is on React Native `0.88.2` + React `19.3.0`. Third-party native modules (`react-native-track-player`, `react-native-sqlite-storage` / `op-sqlite`, `react-native-svg`) must be verified for RN `0.88` New Architecture / autolinking compatibility, and default template TypeScript files (`tsconfig.json`, `App.test.tsx`, `typescript` devDependency) should be removed per the no-TypeScript rule.

---

## 18. Recommended Implementation Order

1. **Phase 0 — Project Hygiene & Design System:** Remove TypeScript template artifacts, bundle `NotoSansGurmukhi`, `PlusJakartaSans`, and `Lora` fonts, implement `ThemeContext` + `UserPreferencesContext` (`AsyncStorage`) with exact light/dark tokens.
2. **Phase 1 — Offline Data Preparation (Dev Pipeline):** Verify API terms, run one-time scripture fetch + integrity audit (reusing `audit-gurbani-integrity.js` patterns), bundle the 17 Nitnem JSONs + offline Granth SQLite/JSON store.
3. **Phase 2 — Navigation Shell & Home:** Set up React Navigation (Bottom Tabs + Native Stacks), Android hardware back handling, and Home screen (Hero + Quick Search + 6 Feature Cards).
4. **Phase 3 — Core Offline Readers:** Build shared `VerseList` / `VerseRow` + `ReaderSettingsSheet` + `VerseActionSheet`, then implement **Gurbani Reader** (5 sources, Ang jump, search highlight), **Daily Nitnem**, and **Sundar Gutka** (17 Banis + Ashtpadi navigation).
5. **Phase 4 — Offline Search & Gurmukhi Keyboard:** Build local 8-mode search engine (`firstletters`, full word, English, source/Ang filters) + native `PunjabiKeyboard` (`showSoftInputOnFocus={false}`).
6. **Phase 5 — Native Audio Paath:** Integrate `react-native-track-player` for background playback + Android lock-screen/notification controls, Audio Library, Full Player, persistent `MiniPlayer`, and reader `Listen` pill.
7. **Phase 6 — My Library, Settings & Polish:** Complete `AsyncStorage`/SQLite-backed Bookmarks, Collections, Reflection Notes, optional local Reading History, Settings screen with live typography preview, and Coming Soon Progress view; run end-to-end offline/online Android QA.
