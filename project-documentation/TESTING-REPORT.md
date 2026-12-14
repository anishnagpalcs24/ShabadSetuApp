# ShabadSetu Mobile — Verification & Testing Report

**Device / Emulator Verified:** `emulator-5554` (`Medium_Phone_API_37.0(AVD)` / `sdk_gphone64_x86_64`, Android API 37)  
**Metro Bundler:** Port `8081` (`10.0.2.2` / `localhost:8081` via `adb reverse tcp:8081 tcp:8081`)

---

## 1. Automated Static & Unit Checks

| Check | Command | Latest Result | Scope Covered |
|---|---|---|---|
| **ESLint** | `npm run lint` | **Passed (0 errors, 29 warnings)** | All JS/JSX files under `Frontend/ShabadSetuMobile` |
| **Jest Suite** | `npm test` | **Passed: 3/3 suites, 15/15 tests** | `__tests__/App.test.jsx` (5-tab render and Home card visibility), `__tests__/shabadSetuUtils.test.jsx` (search keyboard mode gating, online offline-error mapping, Hukamnama normalization/screen, audio formatters, and scripture helpers), `__tests__/nitnemData.test.jsx` |
| **Android Build** | `.\gradlew.bat :app:compileDebugKotlin :app:installDebug -PreactNativeArchitectures=x86_64 --rerun-tasks -x test -x lint` | **BUILD SUCCESSFUL (192/192 tasks)** | Clean x86_64 debug compilation, autolinked native modules (`op-sqlite`, `react-native-svg`, `react-native-screens`, `react-native-audio-pro`, `async-storage`, `safe-area-context`), and APK install |

---

## 2. Live Android Emulator Verification Matrix

| # | Flow Tested on `emulator-5554` | Outcome | Observed Evidence |
|---|---|---|---|
| 1 | **Five Bottom Navigation Tabs** | **PASS** | All 5 tabs (`Home`, `Reader`, `Search`, `Sundar Gutka`, `Audio`) render cleanly; Daily Nitnem is accessed from its Home card |
| 2 | **3-Dot Overflow Menu & 6 Destinations** | **PASS** | Menu includes `Hukamnama`, `My Library`, `Sehaj Paath Tracker` (`Coming Soon`), `Settings`, `Report a Bug`, and `About ShabadSetu`; Android Back dismisses the menu before leaving Home |
| 3 | **Home Quick Search Routing** | **PASS** | Numeric `563` opened `Reader` directly at **Ang 563** of Sri Guru Granth Sahib Ji; inline `PunjabiKeyboard` toggles from Home quick search input |
| 4 | **Search Keyboard State & Back Handling** | **PASS** | Tapping search input in Gurmukhi mode opens `PunjabiKeyboard` without raising the native soft keyboard; Back key closes `PunjabiKeyboard`; switching to `English Translation` closes `PunjabiKeyboard` and accepts Roman input |
| 5 | **Offline SQLite Gurmukhi Search & Reader Highlight** | **PASS** | Typing `ਕਕਤਗਗ` in `First Letter (Start)` returned `Found 1 matching verses` (`ਕਰਿ ਕਿਰਪਾ ਤੇਰੇ ਗੁਣ ਗਾਵਾ ॥`, `ਅੰਗ 563`); tapping the result opened `Reader` on Ang 563 and highlighted the line with `ਖੋਜਿਆ ਤੁਕ • Selected Verse` |
| 6 | **English Search, Pagination & Reset Filters** | **PASS** | Searching `peace` in `English Translation` returned `Found 1967 matching verses` with transliteration; Page 1 spanned Angs 2–29 (`1–25 of 1967`), `Next Page` loaded Page 2 starting at Ang 30; `Reset Filters` reset filters while preserving `peace` |
| 7 | **Scripture Source Availability Modal** | **PASS** | `G` (`60,555`), `D` (`67,758`), `B` (`7,232`), and `N` (`806`) list live offline line counts; `Amrit Keertan Gutka` (`A`) renders dimmed with `"Not included in offline database"` and is non-selectable |
| 8 | **Settings & Theme Persistence / Audio Speed Sync** | **PASS** | Switched Light/Dark theme cleanly; `Settings` displays all 5 sections; selecting `1.25x` in `Settings` synced live into `AudioPlayerScreen` (`1.25x` active chip); `ReportBugScreen` & `AboutScreen` reflect live SQLite stats |
| 9 | **Runtime Logcat Stability** | **PASS** | `adb logcat -d -s ReactNativeJS:E` reported zero JS runtime exceptions across navigation and search sessions |

---

## 3. Remaining / Future Work Beyond Current Refinement Scope

- **Amrit Keertan Gutka (`A`) Dataset:** Not bundled in `shabadsetu_gurbani.sqlite`; intentionally disabled cleanly in offline Search until an offline dataset is supplied or online fallback is desired.
- **Sehaj Paath Tracker:** Still marked `Coming Soon` per requirement not to implement fake tracking data.
- **Production Release Signing & Play Store Prep:** Release keystore generation, multi-ABI `.aab` release bundling (`arm64-v8a`, `armeabi-v7a`), and physical ARM device audio/background playback smoke testing remain for the release phase.
