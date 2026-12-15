/**
 * ShabadSetu Admin Portal Design Tokens
 * Derived directly from Mobile LIGHT_COLORS & DARK_COLORS (`src/theme/tokens.js`)
 * tailored to a clean, minimalist, light-first SaaS administration surface.
 */

export const ADMIN_TOKENS = {
  colors: {
    // Warm-ivory & clean white surfaces
    bgApp: "#F6F2E8",
    bgWarmWhite: "#FBF9F4",
    bgSurface: "#FFFFFF",
    bgMuted: "#EFEAD9",

    // Brand colors from ShabadSetu tokens.js
    forestGreen: "#1E4639",
    forestGreenHover: "#16352B",
    forestGreenSoft: "#EAF2EE",
    antiqueGold: "#9E7330",
    antiqueGoldBright: "#C49A55",
    antiqueGoldSoft: "#FAF3E4",
    navy: "#0B2343",
    navySoft: "#15345E",
    cobaltAccent: "#568DE8",
    cobaltSoft: "#ECF2FD",

    // Text hierarchy
    textPrimary: "#1C1F1D",
    textSecondary: "#4B5752",
    textMuted: "#6F7B75",

    // Borders & elevation
    border: "#E2DBD0",
    borderStrong: "#CEC5B7",

    // Semantic statuses
    success: "#1F6E4A",
    successBg: "#E8F5EE",
    warning: "#9E6A12",
    warningBg: "#FDF4E3",
    danger: "#A63232",
    dangerBg: "#FCECEC",
    info: "#1D5BA3",
    infoBg: "#EAF2FC",
  },
  fonts: {
    ui: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    heading: "'Lora', Georgia, serif",
    gurmukhi: "'Noto Sans Gurmukhi', sans-serif",
  },
};

export default ADMIN_TOKENS;
