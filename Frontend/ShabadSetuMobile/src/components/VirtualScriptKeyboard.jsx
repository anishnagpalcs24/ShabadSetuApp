import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useUserPreferences } from '../context/UserPreferencesContext';
import { IconClose } from './Icons';
import { FONTS, RADII, SPACING } from '../theme/tokens';

/**
 * Shared virtual keyboard container reused across Gurmukhi (Punjabi)
 * and Devanagari (Hindi) first-letter script keyboards.
 */
export const VirtualScriptKeyboard = ({
  title,
  subtitle,
  sections,
  closeLabel,
  keyFontFamily = FONTS.gurbaniMedium,
  onKeyPress,
  onBackspace,
  onClear,
  onClose,
}) => {
  const { colors, isDark } = useUserPreferences();
  const darkGold = colors.accentGold || '#D6B364';
  const darkKeyBg = '#122D52';
  const darkKeyBorder = '#254976';

  const renderKey = (char, keyStyle) => (
    <Pressable
      key={char}
      accessibilityRole="button"
      accessibilityLabel={`Type ${char}`}
      onPress={() => onKeyPress(char)}
      style={({ pressed }) => [
        styles.keyButton,
        keyStyle,
        {
          backgroundColor: pressed
            ? isDark
              ? darkGold
              : colors.primary
            : isDark
            ? darkKeyBg
            : colors.surfaceHover,
          borderColor: pressed
            ? isDark
              ? darkGold
              : colors.primary
            : isDark
            ? darkKeyBorder
            : colors.border,
          transform: [{ scale: pressed ? 0.95 : 1 }],
        },
      ]}
    >
      {({ pressed }) => (
        <Text
          style={[
            styles.keyText,
            {
              fontFamily: keyFontFamily,
              color: pressed
                ? isDark
                  ? colors.heroStart || '#06162E'
                  : colors.onPrimary
                : colors.scripture || colors.text,
            },
          ]}
        >
          {char}
        </Text>
      )}
    </Pressable>
  );

  const renderRowGroup = (rows, keyPrefix = 'row') =>
    rows.map((row, rowIndex) => (
      <View key={`${keyPrefix}-${rowIndex}`} style={styles.gridRow}>
        {row.map((char) => renderKey(char, styles.keyFlex))}
      </View>
    ));

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: isDark ? '#081C38' : colors.surface,
          borderColor: isDark ? 'rgba(214, 179, 100, 0.30)' : colors.border,
        },
      ]}
    >
      <View style={styles.headerRow}>
        <View style={styles.headerTitleGroup}>
          <Text style={[styles.title, { color: colors.heading }]}>{title}</Text>
          {Boolean(subtitle) && (
            <Text
              style={[
                styles.subtitle,
                { color: isDark ? darkGold : colors.textSecondary },
              ]}
            >
              {subtitle}
            </Text>
          )}
        </View>

        <Pressable
          onPress={onClose}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={closeLabel}
          style={({ pressed }) => [
            styles.closeBtn,
            {
              backgroundColor: pressed
                ? isDark
                  ? 'rgba(214, 179, 100, 0.16)'
                  : colors.accentSoft
                : isDark
                ? '#132E54'
                : colors.surfaceHover,
              borderColor: isDark
                ? 'rgba(214, 179, 100, 0.28)'
                : colors.border,
            },
          ]}
        >
          <IconClose
            size={16}
            color={isDark ? darkGold : colors.textSecondary}
          />
        </Pressable>
      </View>

      <ScrollView
        style={styles.gridScrollArea}
        contentContainerStyle={styles.sectionList}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
      >
        {sections.map((sec) => (
          <View key={sec.key} style={styles.section}>
            {renderRowGroup(sec.rows, sec.key)}
          </View>
        ))}
      </ScrollView>

      <View
        style={[
          styles.bottomBar,
          {
            borderTopColor: isDark
              ? 'rgba(214, 179, 100, 0.18)'
              : colors.borderSubtle || colors.border,
          },
        ]}
      >
        <View style={styles.utilityRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Space"
            onPress={() => onKeyPress(' ')}
            style={({ pressed }) => [
              styles.spaceButton,
              {
                backgroundColor: pressed
                  ? isDark
                    ? 'rgba(214, 179, 100, 0.16)'
                    : colors.accentSoft
                  : isDark
                  ? '#14325B'
                  : colors.surfaceHover,
                borderColor: isDark ? darkKeyBorder : colors.border,
              },
            ]}
          >
            <Text style={[styles.utilityText, { color: colors.text }]}>
              Space
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Backspace"
            onPress={onBackspace}
            style={({ pressed }) => [
              styles.utilityButton,
              {
                backgroundColor: pressed
                  ? isDark
                    ? 'rgba(214, 179, 100, 0.16)'
                    : colors.accentSoft
                  : isDark
                  ? '#14325B'
                  : colors.surfaceHover,
                borderColor: isDark ? darkKeyBorder : colors.border,
              },
            ]}
          >
            <Text style={[styles.utilityText, { color: colors.text }]}>⌫</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear text"
            onPress={onClear}
            style={({ pressed }) => [
              styles.utilityButton,
              {
                backgroundColor: pressed
                  ? colors.errorSoft || 'rgba(240, 113, 113, 0.18)'
                  : isDark
                  ? 'rgba(240, 113, 113, 0.10)'
                  : colors.surfaceHover,
                borderColor: isDark
                  ? 'rgba(240, 113, 113, 0.28)'
                  : colors.border,
              },
            ]}
          >
            <Text
              style={[
                styles.utilityText,
                { color: isDark ? '#F38B8B' : colors.error },
              ]}
            >
              Clear
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderTopWidth: 1,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: SPACING.base,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.sm,
    gap: SPACING.xs,
    overflow: 'hidden',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  headerTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontFamily: FONTS.gurbaniBold,
    fontSize: 15,
    lineHeight: 24,
    includeFontPadding: true,
  },
  subtitle: {
    fontFamily: FONTS.uiRegular,
    fontSize: 11,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: RADII.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridScrollArea: {
    maxHeight: 245,
  },
  sectionList: {
    gap: 6,
    paddingBottom: 2,
  },
  section: {
    gap: 5,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 5,
  },
  keyButton: {
    height: 37,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyFlex: {
    flex: 1,
  },
  keyText: {
    fontSize: 18,
    textAlign: 'center',
  },
  bottomBar: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: SPACING.xs,
  },
  utilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  utilityButton: {
    flex: 1,
    minHeight: 38,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spaceButton: {
    flex: 1.8,
    minHeight: 38,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  utilityText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12,
    textAlign: 'center',
  },
});

export default VirtualScriptKeyboard;

