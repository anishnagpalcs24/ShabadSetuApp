
import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useUserPreferences } from '../context/UserPreferencesContext';
import { IconClose, IconSearch } from './Icons';
import { FONTS, RADII, SPACING } from '../theme/tokens';

export const CORE_ROWS = [
  ['ੳ', 'ਅ', 'ੲ', 'ਸ', 'ਹ'],
  ['ਕ', 'ਖ', 'ਗ', 'ਘ', 'ਙ'],
  ['ਚ', 'ਛ', 'ਜ', 'ਝ', 'ਞ'],
  ['ਟ', 'ਠ', 'ਡ', 'ਢ', 'ਣ'],
  ['ਤ', 'ਥ', 'ਦ', 'ਧ', 'ਨ'],
  ['ਪ', 'ਫ', 'ਬ', 'ਭ', 'ਮ'],
  ['ਯ', 'ਰ', 'ਲ', 'ਵ', 'ੜ'],
];

export const PAIR_BINDI = ['ਸ਼', 'ਖ਼', 'ਗ਼', 'ਜ਼', 'ਫ਼', 'ਲ਼'];

export const MATRAS = [
  'ਾ', 'ਿ', 'ੀ', 'ੁ', 'ੂ', 'ੇ', 'ੈ',
  'ੋ', 'ੌ', 'ੰ', 'ੱ', '਼', 'ੴ', '॥',
];

const TABS = [
  { id: 'letters', label: 'ਅੱਖਰ', subtitle: 'ਮੁੱਖ ਅੱਖਰ · 35' },
  { id: 'matras', label: 'ਮਾਤਰਾਵਾਂ', subtitle: 'ਲਗਾਂ ਮਾਤਰਾਵਾਂ' },
  { id: 'bindi', label: 'ਪੈਰ ਬਿੰਦੀ', subtitle: 'ਪੈਰ ਬਿੰਦੀ ਅੱਖਰ' },
  { id: 'all', label: 'ਸਭ', subtitle: 'ਸਾਰੇ ਅੱਖਰ' },
];

export const PunjabiKeyboard = ({
  onKeyPress,
  onBackspace,
  onClear,
  onSearch,
  onClose,
}) => {
  const { colors } = useUserPreferences();
  const [activeTab, setActiveTab] = useState('letters');

  const activeTabInfo =
    TABS.find((tab) => tab.id === activeTab) || TABS[0];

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
            ? colors.primary
            : colors.surfaceHover,
          borderColor: pressed
            ? colors.primary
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
              color: pressed
                ? colors.onPrimary
                : colors.scripture || colors.text,
            },
          ]}
        >
          {char}
        </Text>
      )}
    </Pressable>
  );

  const renderSectionLabel = (label) => (
    <Text style={[styles.sectionLabel, { color: colors.muted }]}>
      {label}
    </Text>
  );

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
        },
      ]}
    >
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.headerTitleGroup}>
          <Text style={[styles.title, { color: colors.heading }]}>
            ਗੁਰਮੁਖੀ ਕੀਬੋਰਡ
          </Text>

          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {activeTabInfo.subtitle}
          </Text>
        </View>

        <Pressable
          onPress={onClose}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Close Punjabi Keyboard"
          style={({ pressed }) => [
            styles.closeBtn,
            {
              backgroundColor: pressed
                ? colors.accentSoft
                : colors.surfaceHover,
              borderColor: colors.border,
            },
          ]}
        >
          <IconClose size={17} color={colors.textSecondary} />
        </Pressable>
      </View>

      {/* Tabs */}
      <View
        style={[
          styles.tabsContainer,
          { backgroundColor: colors.background },
        ]}
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsRow}
        >
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;

            return (
              <Pressable
                key={tab.id}
                onPress={() => setActiveTab(tab.id)}
                style={[
                  styles.tabBtn,
                  {
                    backgroundColor: isActive
                      ? colors.primary
                      : 'transparent',
                    borderColor: isActive
                      ? colors.primary
                      : 'transparent',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.tabText,
                    {
                      color: isActive
                        ? colors.onPrimary
                        : colors.textSecondary,
                    },
                  ]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Core 35 Akhar */}
      {(activeTab === 'letters' || activeTab === 'all') && (
        <View style={styles.section}>
          {activeTab === 'all' && renderSectionLabel('ਮੁੱਖ ਅੱਖਰ')}

          {CORE_ROWS.map((row, rowIdx) => (
            <View key={rowIdx} style={styles.gridRow}>
              {row.map((char) => renderKey(char, styles.keyFlex))}
            </View>
          ))}
        </View>
      )}

      {/* Pair Bindi */}
      {(activeTab === 'bindi' || activeTab === 'all') && (
        <View style={styles.section}>
          {renderSectionLabel('ਪੈਰ ਬਿੰਦੀ ਅੱਖਰ')}

          <View style={styles.gridRow}>
            {PAIR_BINDI.map((char) =>
              renderKey(char, styles.keyFlex),
            )}
          </View>
        </View>
      )}

      {/* Matras */}
      {(activeTab === 'matras' || activeTab === 'all') && (
        <View style={styles.section}>
          {renderSectionLabel('ਲਗਾਂ ਮਾਤਰਾਵਾਂ')}

          <View style={styles.gridRow}>
            {MATRAS.slice(0, 7).map((char) =>
              renderKey(char, styles.keyFlex),
            )}
          </View>

          <View style={styles.gridRow}>
            {MATRAS.slice(7, 14).map((char) =>
              renderKey(char, styles.keyFlex),
            )}
          </View>
        </View>
      )}

      {/* Bottom Actions */}
      <View
        style={[
          styles.bottomBar,
          { borderTopColor: colors.border },
        ]}
      >
        <View style={styles.utilityRow}>
          {/* Space */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Insert Space"
            onPress={() => onKeyPress(' ')}
            style={({ pressed }) => [
              styles.spaceButton,
              {
                backgroundColor: pressed
                  ? colors.accentSoft
                  : colors.surfaceHover,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.utilityText, { color: colors.text }]}>
              Space
            </Text>
          </Pressable>

          {/* Backspace */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Backspace"
            onPress={onBackspace}
            style={({ pressed }) => [
              styles.utilityButton,
              {
                backgroundColor: pressed
                  ? colors.accentSoft
                  : colors.surfaceHover,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.utilityText, { color: colors.text }]}>
              ⌫
            </Text>
          </Pressable>

          {/* Clear */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear text"
            onPress={onClear}
            style={({ pressed }) => [
              styles.utilityButton,
              {
                backgroundColor: pressed
                  ? colors.accentSoft
                  : colors.surfaceHover,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.utilityText, { color: colors.error }]}>
              Clear
            </Text>
          </Pressable>
        </View>

        {/* Search */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Search Gurbani"
          onPress={onSearch}
          style={({ pressed }) => [
            styles.searchButton,
            {
              backgroundColor: pressed
                ? colors.accent
                : colors.primary,
            },
          ]}
        >
          <IconSearch size={17} color={colors.onPrimary} />

          <Text
            style={[
              styles.searchButtonText,
              { color: colors.onPrimary },
            ]}
          >
            Search Gurbani
          </Text>
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderRadius: 20,
    padding: SPACING.md,
    marginTop: SPACING.xs,
    gap: SPACING.md,
    overflow: 'hidden',
  },

  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  headerTitleGroup: {
    gap: 3,
  },

  title: {
    fontFamily: FONTS.gurbaniBold,
    fontSize: 17,
  },

  subtitle: {
    fontFamily: FONTS.uiRegular,
    fontSize: 11,
  },

  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: RADII.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  tabsContainer: {
    borderRadius: RADII.md,
    padding: 4,
  },

  tabsRow: {
    gap: 5,
  },

  tabBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: RADII.md,
    borderWidth: 1,
  },

  tabText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12,
  },

  section: {
    gap: 6,
  },

  sectionLabel: {
    fontFamily: FONTS.gurbaniMedium,
    fontSize: 12,
    marginBottom: 2,
  },

  gridRow: {
    flexDirection: 'row',
    gap: 6,
  },

  keyButton: {
    height: 43,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 1,
  },

  keyFlex: {
    flex: 1,
  },

  keyText: {
    fontFamily: FONTS.gurbaniMedium,
    fontSize: 21,
    textAlign: 'center',
  },

  bottomBar: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: SPACING.md,
    gap: SPACING.sm,
  },

  utilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  utilityButton: {
    flex: 1,
    minHeight: 42,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  spaceButton: {
    flex: 2,
    minHeight: 42,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  utilityText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12,
    textAlign: 'center',
  },

  searchButton: {
    height: 45,
    width: '100%',
    borderRadius: RADII.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },

  searchButtonText: {
    fontFamily: FONTS.uiBold,
    fontSize: 13,
  },
});

export default PunjabiKeyboard;
