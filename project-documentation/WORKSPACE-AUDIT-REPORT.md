# ShabadSetu Workspace Audit & Enhancement Report

## Scope and verified workspace

The mobile app is present at `Frontend/ShabadSetuMobile` and uses React Native CLI, JavaScript/JSX, React Native 0.88.2, React Navigation, OP-SQLite, AsyncStorage, and Notifee. The sibling `Backend` and `ShabadSetu-Mobile` directories are empty; no Vite website source is present. Older website/backend documentation is historical and was not treated as source evidence.

The requested navigation mapping is unchanged: five tabs — Home, Gurbani (the Ang-by-Ang Reader), Search, Sundar Gutka, and Audio.

## Data and service audit

| Feature | Data path | Internet required? | Notes |
|---|---|---:|---|
| Ang Reader | Bundled `android/app/src/main/assets/custom/shabadsetu_gurbani.sqlite`, queried by `src/services/scriptureDb.js` | No | `getOfflineAngVerses(source, page)` reads the local `verses` table. |
| Gurbani Search | Same local SQLite database | No | All search modes, including the Raag index, run locally. Gurmukhi search modes use the in-app Punjabi keyboard. |
| Nitnem and Sundar Gutka | Bundled Bani JSON loaded through `src/data/nitnem` | No | The app registry covers 17 Banis. |
| Hukamnama | GurbaniNow v2 endpoints in `src/services/hukamnamaApi.js` | Yes | The mobile client calls the third-party service directly; it is not backed by local Hukamnama scripture data. |
| Audio catalogue | `https://shabadsetu-backend.vercel.app/api/v1/audio` through `src/services/audioApi.js` | Yes for refresh | A bundled catalogue fallback exists, but playback streams from ImageKit and requires a connection. Backend source is unavailable here. |
| Live Kirtan | SGPC official broadcast page | Yes | Opens the official web broadcast; it is not an in-app offline stream. |
| Bookmarks, collections, notes, reading history, Bani resume positions | AsyncStorage via `src/services/libraryStorage.js` | No | Stored on the device. Reading history retains up to 30 entries; Bani positions store the last visible verse and Ashtpadi. |
| Routines, skips, and check-ins | AsyncStorage plus Notifee local notifications via `src/services/spiritualRoutine.js` | No after setup | Notification permission is requested when saving an enabled schedule. |
| Simran counter | AsyncStorage | No | Per-local-day count with 11, 27, 54, and 108 repetition goals. No Simran audio track is present in the bundled audio catalogue. |
| Website SEO and network interceptors | Website source not present | N/A | No website files or Axios interceptors could be audited or changed. |
| Online Punjabi speech recognition | Existing Express source not present | N/A | No cloud speech endpoint, consent flow, recording transport, or recognition UI is claimed as implemented. |

### Bundled SQLite inventory

The bundled database is 102,612,992 bytes and contains one table, `verses`, with 136,351 rows:

| Source | Rows | Maximum Ang |
|---|---:|---:|
| G — Sri Guru Granth Sahib Ji | 60,555 | 1,430 |
| D — Sri Dasam Granth Sahib Ji | 67,758 | 1,428 |
| B — Vaaran Bhai Gurdas Ji | 7,232 | 40 |
| N — Bhai Nand Lal Ji | 806 | 65 |
| A — Amrit Keertan Gutka | Not present | Not present |

The `raag` column contains 31 distinct Sri Guru Granth Sahib Ji Raag names used by the local Raag browser. Source `A` is not available in this database; the mobile Search source selector reports unavailable sources based on live SQLite counts.

## Implemented mobile changes

- Restored the APK-style Home hero with its forest-green gradient, Harmandir Sahib image, Gurbani quick search, Reader/Audio/Nitnem actions, and six navigation cards. Retained the newer journey, Hukamnama, progress, routine, and library tools below it.
- Matched the APK's forest-green Dark/Amritvela palette: background `#09120F`, card `#0D1512`, primary text `#E5E9E2`, secondary text `#A9BBB1`, and antique-gold accent `#C4A259`. Light Theme remains unchanged.
- Applied the supplied Khanda-over-book logo to dark-mode app branding and Android launcher PNGs; light-mode header branding remains the existing asset.
- Added a local Simran counter, an actual reading/practice progress view, weekly practice summary, direct Home links for Notes and Bookmarks, and local skip actions. Added configurable wake-up and bedtime reminders while retaining time, weekday, enable/disable, and completion controls.
- Added local resume positions for Bani reading by saving the last visible verse and selected Ashtpadi.
- Added independent original Gurmukhi visibility and restored independent Roman/Hindi transliteration font-size controls in Reader settings. Reader rows and Hukamnama now respect the visibility settings.
- Added an offline Raag browser using the database’s indexed Raag names.
- Updated the mobile shared online-error mapper to show exactly `No internet connection.` for detected connectivity failures, a separate timeout message, and the original HTTP error for server responses.
- Kept exactly five bottom tabs; no cloud speech UI or microphone permission was added without the backend needed to make it work securely.

## API keys, permissions, and limitations

- No new package dependencies or API keys were added.
- Android already declares `INTERNET`; no microphone permission is declared. This build does not record or upload audio.
- Local reminders use Notifee and require notification permission on devices that enforce it.
- Cloud speech remains blocked until the existing Express backend source and deployment interface are supplied. Google credentials must be configured server-side, never in the mobile app. The chosen Punjabi model/method compatibility, consent UX, ephemeral audio handling, recognition matching, and physical-device behavior still require implementation and verification.
- Sunrise timing is not displayed because there is no configured location or sunrise service; the Home hero shows the device’s local time and the user’s configured Amritvela reminder instead.
- Website SEO, website network-error handling, and website implementation were not changed because the source is absent. Google Play ASO recommendations should be based on verified features only; do not claim online Punjabi recognition until it has been tested.
- The project has passed unit tests and Android build validation. For this APK-matching update, the installed APK was inspected on an emulator and the updated JS bundle was served by Metro; no physical-device test was performed. Speech recognition has not been tested on-device.
- The supplied release APK contains Hermes bytecode without a source map. The Home/theme styling was matched from its bundled strings and color literals; this is not a byte-for-byte recovery of the original source project.

## SEO and Google Play ASO recommendations

- For the website, add unique titles/descriptions, canonical URLs, an XML sitemap, `robots.txt`, Open Graph metadata, and appropriate `WebSite`/`Organization` structured data. Ensure primary content is indexable and monitor Core Web Vitals after the Vite source is available.
- For Google Play, consider a concise title such as **“ShabadSetu: Gurbani & Nitnem”** and accurately emphasize offline scripture reading/search, Nitnem, local routines, and streaming audio. Use genuine screenshots of Home, Reader settings, Gurmukhi Search, Nitnem, and routines. Privacy/Data Safety disclosures should match actual online Hukamnama/audio requests and local storage; do not disclose or advertise speech processing until it exists and is verified.
