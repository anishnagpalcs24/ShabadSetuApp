import React, { useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useUserPreferences } from '../context/UserPreferencesContext';
import {
  formatGurmukhiLine,
  getStandaloneTransliterationDisplay,
} from '../utils/gurbani';
import { FONTS, RADII, SPACING } from '../theme/tokens';

/**
 * Renders a single Gurbani verse line with optional transliterations, translations,
 * search match highlighting, and double-tap / long-press library action trigger.
 */
export const VerseRow = ({
  verse,
  isSearchMatch = false,
  onlyScriptLanguage = null,
  onDismissHighlight,
  onDoubleTap,
}) => {
  const {
    colors,
    gurbaniFontSize,
    showGurbani,
    punjlishFontSize,
    hindiTransliterationFontSize,
    larivaar,
    punjlish,
    hindiTransliteration,
    englishTranslation,
    punjabiTeeka,
  } = useUserPreferences();

  const lastTapRef = useRef(0);

  const handlePress = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 350) {
      lastTapRef.current = 0;
      if (onDoubleTap) {
        onDoubleTap(verse);
      }
    } else {
      lastTapRef.current = now;
    }
  };

  const effectiveShowGurbani = onlyScriptLanguage
    ? onlyScriptLanguage === 'punjabi'
    : showGurbani;
  const effectivePunjlish = onlyScriptLanguage
    ? onlyScriptLanguage === 'english'
    : punjlish;
  const effectiveHindi = onlyScriptLanguage
    ? onlyScriptLanguage === 'hindi'
    : hindiTransliteration;
  const effectiveEnglishTranslation = onlyScriptLanguage
    ? false
    : englishTranslation;
  const effectivePunjabiTeeka = onlyScriptLanguage ? false : punjabiTeeka;

  const gurmukhiText = formatGurmukhiLine(verse, larivaar);
  const {
    englishColor,
    englishFontSize,
    hindiColor,
    hindiFontSize,
    englishAlone,
    hindiAlone,
  } = getStandaloneTransliterationDisplay({
    showGurbani: effectiveShowGurbani,
    punjlish: effectivePunjlish,
    hindiTransliteration: effectiveHindi,
    gurbaniFontSize,
    punjlishFontSize,
    hindiTransliterationFontSize,
    colors,
  });

  const highlightBadgeText =
    onlyScriptLanguage === 'hindi'
      ? '✦ चयनित पंक्ति'
      : onlyScriptLanguage === 'english'
      ? '✦ Selected Verse'
      : onlyScriptLanguage === 'punjabi'
      ? '✦ ਖੋਜਿਆ ਤੁਕ'
      : '✦ ਖੋਜਿਆ ਤੁਕ • Selected Verse';

  return (
    <Pressable
      onPress={handlePress}
      onLongPress={() => onDoubleTap && onDoubleTap(verse)}
      style={[
        styles.row,
        isSearchMatch && {
          backgroundColor: colors.accentSoft,
          borderLeftWidth: 4,
          borderLeftColor: colors.accent,
          borderRadius: RADII.lg,
          paddingHorizontal: SPACING.base,
          paddingVertical: SPACING.md,
          marginVertical: SPACING.xs,
        },
      ]}
    >
      {isSearchMatch && (
        <View style={styles.highlightRow}>
          <View
            style={[
              styles.highlightPill,
              {
                backgroundColor: colors.surface,
                borderColor: colors.accent,
              },
            ]}
          >
            <Text style={[styles.highlightPillText, { color: colors.accent }]}>
              {highlightBadgeText}
            </Text>
            {Boolean(onDismissHighlight) && (
              <Pressable
                onPress={onDismissHighlight}
                hitSlop={8}
                accessibilityLabel="Dismiss highlight"
              >
                <Text style={[styles.dismissText, { color: colors.muted }]}>
                  ✕
                </Text>
              </Pressable>
            )}
          </View>
        </View>
      )}

      {effectiveShowGurbani && (
        <Text
          style={[
            styles.gurmukhi,
            {
              fontSize: gurbaniFontSize,
              lineHeight: Math.round(gurbaniFontSize * 1.85),
              color: colors.scripture,
              letterSpacing: larivaar ? 0.5 : 0.2,
            },
          ]}
        >
          {gurmukhiText}
        </Text>
      )}

      {Boolean(effectivePunjlish) && Boolean(verse.transliteration) && (
        <Text
          style={[
            styles.transliteration,
            {
              color: englishColor,
              fontSize: englishFontSize,
              lineHeight: Math.round(
                englishFontSize * (englishAlone ? 1.55 : 1.5),
              ),
            },
          ]}
        >
          {verse.transliteration}
        </Text>
      )}

      {Boolean(effectiveHindi) && Boolean(verse.hindiTransliteration) && (
        <Text
          style={[
            styles.hindiTranslit,
            {
              color: hindiColor,
              fontSize: hindiFontSize,
              lineHeight: Math.round(
                hindiFontSize * (hindiAlone ? 1.65 : 1.55),
              ),
            },
          ]}
        >
          {verse.hindiTransliteration}
        </Text>
      )}

      {Boolean(effectiveEnglishTranslation) && Boolean(verse.translation) && (
        <Text style={[styles.translation, { color: colors.text }]}>
          {verse.translation}
        </Text>
      )}

      {Boolean(effectivePunjabiTeeka) && Boolean(verse.teeka) && (
        <Text style={[styles.teeka, { color: colors.teeka }]}>
          {verse.teeka}
        </Text>
      )}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  row: {
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.xs,
    alignItems: 'center',
  },
  highlightRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: SPACING.sm,
  },
  highlightPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: RADII.full,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  highlightPillText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 11,
  },
  dismissText: {
    fontFamily: FONTS.uiBold,
    fontSize: 12,
    paddingHorizontal: 2,
  },
  gurmukhi: {
    fontFamily: FONTS.gurbaniMedium,
    textAlign: 'center',
    includeFontPadding: true,
  },
  transliteration: {
    fontFamily: FONTS.editorialItalic,
    textAlign: 'center',
    marginTop: 4,
  },
  hindiTranslit: {
    fontFamily: FONTS.uiRegular,
    textAlign: 'center',
    marginTop: 4,
  },
  translation: {
    fontFamily: FONTS.editorialRegular,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 5,
  },
  teeka: {
    fontFamily: FONTS.gurbaniRegular,
    fontSize: 14,
    lineHeight: 24,
    textAlign: 'center',
    marginTop: 5,
    includeFontPadding: true,
  },
});

export default VerseRow;
