/**
 * ShabadSetu Design System Tokens
 * Professional light theme + preserved dark theme.
 */

// ======================================================
// LIGHT THEME
// ======================================================


export const LIGHT_COLORS = {
  // ==========================================
  // PRIMARY BRAND — FOREST GREEN
  // ==========================================
  primary: '#1E4639',           // Deep Forest Green (strong contrast for white text & icons)
  heading: '#142C24',
  primaryHover: '#16352B',
  primaryLight: '#E5EFEA',      // Soft Sage tint for subtle containers
  onPrimary: '#FFFFFF',

  // ==========================================
  // GURBANI TYPOGRAPHY
  // ==========================================
  scripture: '#192E25',         // Deep Charcoal-Green for effortless scripture reading
  teeka: '#4E6157',             // Balanced Slate-Green for translations
  selectedBg: '#E4EFEA',        // Soft Sage highlight for active verses

  // ==========================================
  // ACCENT & GOLD HIGHLIGHTS
  // ==========================================
  accent: '#9E7330',            // Burnished Antique Bronze-Gold (high-contrast on ivory & white)
  accentHover: '#845E23',
  accentSoft: 'rgba(158, 115, 48, 0.12)',
  accentBorder: 'rgba(158, 115, 48, 0.28)',

  accentGold: '#D4AB60',        // Warm luminous gold for rich dark showcase surfaces
  accentGoldSoft: 'rgba(212, 171, 96, 0.16)',

  // ==========================================
  // MAIN BACKGROUNDS & ALTERNATING SURFACES
  // ==========================================
  background: '#F6F2E8',        // Warm Alabaster Ivory canvas
  surface: '#FFFFFF',           // Crisp Pure Paper Surface (Level 1 — main cards & containers)
  surface_2: '#EFE9DB',         // Warm Parchment Surface (Level 2 — alternating rows & nested cards)
  surfaceLight: '#E5DDD0',      // Deeper Sand Surface (Level 3 — active pills, hover, & tags)
  surfaceElevated: '#FFFEFA',   // Elevated modals & popovers
  surfaceHover: '#F0EAE0',
  surfaceActive: '#E4EFEA',

  // ==========================================
  // ICON CONTAINERS (Matching #FFFFFF icons)
  // ==========================================
  iconBg: '#1E4639',            // Forest Green badge so #FFFFFF icons pop cleanly
  iconBgElevated: '#2A5948',    // Medium Sage-Green badge for active/elevated white icons
  iconBgPrimary: '#9E7330',     // Antique Bronze-Gold badge for featured white icons
  iconBgSoft: 'rgba(30, 70, 57, 0.08)', // Soft emerald tint for light icon badges
  iconBorder: '#16352B',        // Subtle dark rim for crisp badge definition

  // ==========================================
  // BORDERS
  // ==========================================
  border: '#E4DDD0',            // Border for White (#FFFFFF) cards
  border_2: '#D4C9B6',          // Stronger border visible on Parchment (#EFE9DB) surfaces
  border_3: '#DFD6C5',          // Warm hairline border for sheets & elevated surfaces
  borderSubtle: '#EFE9DE',

  // ==========================================
  // TYPOGRAPHY COLOURS
  // ==========================================
  text: '#1C2E26',
  textSecondary: '#4E6157',
  muted: '#7B8A82',
  onDarkSubtext: 'rgba(246, 242, 232, 0.88)',

  // ==========================================
  // STATUS COLOURS
  // ==========================================
  success: '#26734B',
  warning: '#C08224',           // Warm Amber warning token
  error: '#B94A42',
  errorSoft: 'rgba(185, 74, 66, 0.10)',

  // ==========================================
  // HERO SECTION — DEEP FOREST GREEN
  // ==========================================
  heroStart: '#0E241C',
  heroMid: '#183B2E',
  heroEnd: '#1E4639',

  // ==========================================
  // HEADER AND PLAYER
  // ==========================================
  headerCardBg: '#1E4639',
  miniPlayerBg: '#183B2E',      // Rich Forest Green so player controls stand out
  liveBannerBg: '#FFFFFF',

  // ==========================================
  // FEATURE CARDS (Alternating Crisp White & Warm Parchment)
  // ==========================================
  cardGurbaniBg: '#FFFFFF',     // Level 1 Surface (Crisp White)
  cardNitnemBg: '#EFE9DB',      // Level 2 Surface (Warm Parchment)
  cardGutkaBg: '#FFFFFF',       // Level 1 Surface (Crisp White)
  cardAudioBg: '#EFE9DB',       // Level 2 Surface (Warm Parchment)

  // Soft tinted card variants
  cardNitnemLight: '#F3EEE3',
  cardGutkaLight: '#E5EFEA',
  cardAudioLight: '#F0EAE5',

  // Feature card typography & icons
  cardText: '#192E25',
  cardSubtext: '#4E6157',
  cardIcon: '#FFFFFF',          // Pure white icons inside iconBg (#1E4639) badges

  // ==========================================
  // LISTS (Alternating row support)
  // ==========================================
  listItemBackground: '#FFFFFF',
  listItemBackgroundAlt: '#EFE9DB', // Alternating warm parchment rows
  listItemBorder: '#E4DDD0',

  // ==========================================
  // SEARCH & INPUTS
  // ==========================================
  searchInputBackground: '#FFFFFF',
  searchInputBorder: '#D4C9B6',

  // ==========================================
  // BOTTOM NAVIGATION
  // ==========================================
  tabBarBackground: '#FFFFFF',
  tabActive: '#1E4639',
  tabInactive: '#7B8A82',

  // ==========================================
  // OVERLAYS
  // ==========================================
  modalBackdrop: 'rgba(16, 36, 29, 0.44)',
  dialogBackdrop: 'rgba(16, 36, 29, 0.42)',
  menuBackdrop: 'rgba(16, 36, 29, 0.24)',
};


// ======================================================
// DARK THEME
// Existing dark-mode colours preserved.
// ======================================================

export const DARK_COLORS = {
  // Primary brand — Refined Amritvela Blue
  primary: '#568DE8',
  heading: '#F8FAFC',
  primaryHover: '#477FD8',
  primaryLight: '#193B68',
  onPrimary: '#FFFFFF',

  // Gurbani typography
  scripture: '#F8FAFC',
  teeka: '#C4D2E5',
  selectedBg: '#1B3F70',

  // Accent colours — Consistent Blue
  accent: '#568DE8',
  accentHover: '#477FD8',
  accentSoft: 'rgba(86, 141, 232, 0.13)',
  accentBorder: 'rgba(86, 141, 232, 0.28)',

  // Gold highlights — Spiritual identity
  accentGold: '#D6B364',
  accentGoldSoft: 'rgba(214, 179, 100, 0.12)',

  // Main backgrounds & surfaces
  background: '#06162E',
  surface: '#0B2343',
  surface_2: '#102B50',
  surfaceLight: '#16365F',
  surfaceElevated: '#122D52',
  surfaceHover: '#17375F',
  surfaceActive: '#1B3F70',

  // Icon containers
  iconBg: '#17365F',
  iconBgElevated: '#1D416F',
  iconBgPrimary: '#24518A',
  iconBgSoft: 'rgba(86, 141, 232, 0.12)',
  iconBorder: '#294C78',

  // Borders
  border: '#1D3B60',
  border_2: '#294C78',
  border_3:'#16335B',
  borderSubtle: '#142E4E',

  // Typography
  text: '#F8FAFC',
  textSecondary: '#B9C9DD',
  muted: '#8299B7',
  onDarkSubtext: '#C4D2E5',

  // Status colours
  success: '#34C69A',
  warning: '#E6B85C',
  error: '#F07171',
  errorSoft: 'rgba(240, 113, 113, 0.12)',

  // Hero section
  heroStart: '#06162E',
  heroMid: '#0B2343',
  heroEnd: '#06162E',

  // Header and player
  headerCardBg: '#0B2343',
  miniPlayerBg: '#14345D',
  liveBannerBg: '#102B50',

  // Feature cards
  cardGurbaniBg: '#0B2343',
  cardNitnemBg: '#102B50',
  cardGutkaBg: '#0D2749',
  cardAudioBg: '#102B50',

  // Feature card variants
  cardNitnemLight: '#17365F',
  cardGutkaLight: '#102B50',
  cardAudioLight: '#193B68',

  // Feature card typography & icons
  cardText: '#F8FAFC',
  cardSubtext: '#B9C9DD',
  cardIcon: '#FFFFFF',

  // Lists
  listItemBackground: '#0B2343',
  listItemBackgroundAlt: '#102B50',
  listItemBorder: '#1D3B60',

  // Search & Inputs
  searchInputBackground: '#102B50',
  searchInputBorder: '#294C78',

  // Bottom navigation
  tabBarBackground: '#0A2142',
  tabActive: '#568DE8',
  tabInactive: '#8299B7',

  // Overlays
  modalBackdrop: 'rgba(3, 14, 31, 0.82)',
  dialogBackdrop: 'rgba(3, 14, 31, 0.86)',
  menuBackdrop: 'rgba(3, 14, 31, 0.80)',
};

// ======================================================
// AMRITVELA THEME
// ======================================================

export const AMRITVELA_COLORS = {
  ...DARK_COLORS,
};


// ======================================================
// TYPOGRAPHY
// ======================================================

export const FONTS = {
  // UI fonts
  uiRegular: 'PlusJakartaSans-Regular',
  uiMedium: 'PlusJakartaSans-Medium',
  uiSemiBold: 'PlusJakartaSans-SemiBold',
  uiBold: 'PlusJakartaSans-Bold',

  // Gurbani fonts
  gurbaniRegular: 'NotoSansGurmukhi-Regular',
  gurbaniMedium: 'NotoSansGurmukhi-Medium',
  gurbaniSemiBold: 'NotoSansGurmukhi-SemiBold',
  gurbaniBold: 'NotoSansGurmukhi-Bold',

  // Editorial fonts
  editorialRegular: 'Lora-Regular',
  editorialSemiBold: 'Lora-SemiBold',
  editorialItalic: 'Lora-Italic',
};


// ======================================================
// SPACING
// ======================================================

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  xxxl: 40,
};


// ======================================================
// BORDER RADII
// ======================================================

export const RADII = {
  xs: 4,
  sm: 6,
  md: 8,
  lg: 14,
  xl: 16,
  full: 9999,
};


// ======================================================
// GURBANI FONT SIZES
// ======================================================

export const GURBANI_FONT_SIZES = {
  small: 18,
  medium: 23,
  large: 28,
  xlarge: 34,
};


// ======================================================
// TRANSLITERATION FONT OPTIONS
// ======================================================

export const TRANSLITERATION_FONT_OPTIONS = [
  { id: 'aMinus', label: 'A−', size: 10 },
  { id: 'a', label: 'A', size: 12 },
  { id: 'aPlus', label: 'A+', size: 14 },
  { id: 'aDoublePlus', label: 'A++', size: 16 },
  { id: 'aTriplePlus', label: 'A+++', size: 18 },
];


export const TRANSLITERATION_FONT_SIZES =
  TRANSLITERATION_FONT_OPTIONS.reduce(
    (sizes, option) => ({
      ...sizes,
      [option.id]: option.size,
    }),
    {},
  );


// ======================================================
// DEFAULT EXPORT
// ======================================================

export default {
  LIGHT_COLORS,
  DARK_COLORS,
  AMRITVELA_COLORS,
  FONTS,
  SPACING,
  RADII,
  GURBANI_FONT_SIZES,
  TRANSLITERATION_FONT_OPTIONS,
  TRANSLITERATION_FONT_SIZES,
};