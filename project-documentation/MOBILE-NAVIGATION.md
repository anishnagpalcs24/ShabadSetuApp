# ShabadSetu Mobile — Navigation Architecture

**App Root:** `Frontend/ShabadSetuMobile/` (`com.shabadsetumobile`, React Native `0.88.2`, JavaScript/JSX)  
**Primary Router File:** [`src/navigation/AppNavigator.jsx`](../Frontend/ShabadSetuMobile/src/navigation/AppNavigator.jsx)

---

## 1. Five-Tab Bottom Navigation (`MainTabNavigator`)

The primary navigation bar uses `@react-navigation/bottom-tabs` (`backBehavior="history"`) with exactly **five** dedicated tabs and a docked [`MiniPlayer`](../Frontend/ShabadSetuMobile/src/components/MiniPlayer.jsx) rendered directly above `BottomTabBar`:

| Order | Route Name | Label | Icon Component | Target Screen / Nested Stack |
|---|---|---|---|---|
| 1 | `HomeTab` | `Home` | `IconHome` | `HomeScreen` |
| 2 | `ReaderTab` | `Gurbani` | `IconBookOpen` | `ReaderScreen` (Ang-by-Ang Reader) |
| 3 | `SearchTab` | `Search` | `IconSearch` | `SearchScreen` |
| 4 | `SundarGutkaTab` | `Sundar Gutka` | `IconLayers` | `SundarGutkaNavigator` (`SundarGutka` → `BaniReader`, `initialParams: { fromSundarGutka: true }`) |
| 5 | `AudioTab` | `Audio` | `IconHeadphones` | `AudioNavigator` (`AudioLibrary` → `AudioPlayer`) |

Daily Nitnem is available from the Home screen as a compact card and opens the root `Nitnem` stack (`Nitnem` → `BaniReader`).

### Responsive & Theme Styling Details
- **Labels:** `numberOfLines={1}`, `adjustsFontSizeToFit`, `minimumFontScale={0.75}`, `allowFontScaling={false}` so `"Sundar Gutka"` fits cleanly on a single line without wrapping or crowding on smaller phones.
- **Active Tab Affordance:** `TabIconWrapper` renders an emerald/gold translucent pill behind the active icon (`rgba(36, 72, 61, 0.10)` in Light mode and `colors.accentSoft` in Dark mode) paired with bold tab label typography and theme-aware tint (`colors.primary` light / `colors.accent` dark).
- **Safe Area & Height:** Bottom bar height adjusts dynamically with `60 + insets.bottom` and bottom padding `Math.max(8, insets.bottom)`.

---

## 2. Home Menu & Stack Destinations (`RootStack`)

Utility and secondary destinations are kept out of the five-tab bottom bar. The Home header menu provides Library, Settings, and spiritual routine; Home dashboard tiles open Progress, Simran Counter, Hukamnama, and collection screens.

| Menu Label | Subtitle / Status | Icon | Stack Route Name | Screen Component |
|---|---|---|---|---|
| **My Library** | Bookmarks, collections & notes | `IconBookmark` | `Library` | `LibraryScreen` |
| **Settings** | Theme, font & translations | `IconSettings` | `Settings` | `SettingsScreen` |
| **Daily spiritual routine** | Local reminders and check-ins | `IconClock` | `SpiritualRoutine` | `SpiritualRoutineScreen` |

Home dashboard cards also open `Hukamnama`, `Progress`, `SimranCounter`, `Nitnem`, `SundarGutkaTab`, and `AudioTab`. The Library tab links can select Bookmarks or Notes directly. `ReportBug` and `About` remain available from Settings.

### Dismissal & Back Behavior
- **Backdrop Tap:** Tapping outside the Home menu closes the modal immediately.
- **Android Hardware Back Button:**
  - `HomeScreen` menu modal implements `onRequestClose`; backdrop taps close it.
  - `SearchScreen` registers a `useFocusEffect` `BackHandler` listener: closes `showSourceModal` first, then `showKeyboard` (`PunjabiKeyboard`), before allowing `backBehavior="history"` navigation back.
  - `MainTabNavigator` uses `backBehavior="history"` and nested stacks (`NitnemStack`, `SundarGutkaStack`, `AudioStack`, `RootStack`) pop cleanly via standard Android Back navigation.
  - All reader/picker `<Modal>` sheets implement `onRequestClose`.
