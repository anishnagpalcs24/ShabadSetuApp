
import React, { useState } from 'react';

import {
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';
import BlurOverlay from 'react-native-blur-overlay';

import { useUserPreferences } from '../context/UserPreferencesContext';
import { useAudioPlayer } from '../context/AudioPlayerContext';

import {
  IconArrowRight,
  IconBook,
  IconBookOpen,
  IconHeadphones,
  IconHeart,
  IconInfo,
  IconMoon,
  IconSun,
} from '../components/Icons';

import {
  FONTS,
  RADII,
  SPACING,
  TRANSLITERATION_FONT_OPTIONS,
} from '../theme/tokens';


// ======================================================
// OPTIONS
// ======================================================

const FONT_SIZE_OPTIONS = [
  { value: 'small', label: 'Small (default)' },
  { value: 'medium', label: 'Medium' },
  { value: 'large', label: 'Large' },
  { value: 'xlarge', label: 'Extra Large' },
];

const THEME_OPTIONS = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'Default (System)' },
];

const TOGGLE_OPTIONS = [
  { value: 'on', label: 'On' },
  { value: 'off', label: 'Off' },
];

const TRANSLITERATION_OPTIONS = [
  { value: 'off', label: 'Off' },
  { value: 'english', label: 'English (Roman)' },
  { value: 'hindi', label: 'Hindi (Devanagari)' },
  { value: 'both', label: 'Both' },
];

const TRANSLATION_OPTIONS = [
  { value: 'none', label: 'None' },
  { value: 'english', label: 'English Translation' },
  { value: 'punjabi', label: 'Punjabi Teeka' },
  { value: 'both', label: 'Both' },
];

const PLAYBACK_OPTIONS = [
  { value: '0.75', label: '0.75x' },
  { value: '1', label: '1x (Normal)' },
  { value: '1.25', label: '1.25x' },
  { value: '1.5', label: '1.5x' },
  { value: '2', label: '2x' },
];

const TRANSLITERATION_SIZE_OPTIONS =
  TRANSLITERATION_FONT_OPTIONS.map(option => ({
    value: option.id,
    label: option.label,
  }));


// ======================================================
// SETTINGS SECTION
// ======================================================

const SettingsSection = ({ title, colors, isDark, children }) => (
  <View style={styles.section}>
    <Text
      style={[
        styles.sectionTitle,
        {
          color: isDark ? colors.textSecondary : colors.primary,
          letterSpacing: isDark ? 0 : 0.4,
        },
      ]}
    >
      {title}
    </Text>

    <View
      style={[
        styles.sectionCard,
        !isDark && styles.lightCardElevation,
        {
          backgroundColor: colors.tabBarBackground,
          borderColor: colors.border,
        },
      ]}
    >
      {children}
    </View>
  </View>
);


// ======================================================
// SETTING ROW
// ======================================================

const SettingRow = ({
  icon: Icon,
  title,
  value,
  colors,
  isDark,
  onPress,
  last = false,
}) => (
  <Pressable
    accessibilityRole="button"
    onPress={onPress}
    style={({ pressed }) => [
      styles.settingRow,
      !last && {
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: isDark ? colors.border : colors.borderSubtle,
      },
      !isDark && pressed && { backgroundColor: colors.surfaceHover },
      isDark && { opacity: pressed ? 0.75 : 1 },
    ]}
  >
    <View
      style={[
        styles.rowIcon,
        !isDark && {
          backgroundColor: colors.iconBgSoft,
          borderRadius: 10,
        },
      ]}
    >
      {Icon ? (
        <Icon
          size={isDark ? 22 : 19}
          color={isDark ? colors.textSecondary : colors.primary}
        />
      ) : null}
    </View>

    <Text
      style={[
        styles.rowTitle,
        { color: colors.text },
      ]}
      numberOfLines={1}
    >
      {title}
    </Text>

    {!!value && (
      <Text
        style={[
          styles.rowValue,
          { color: isDark ? colors.textSecondary : colors.accent },
          !isDark && styles.lightRowValue,
        ]}
        numberOfLines={1}
      >
        {value}
      </Text>
    )}

    <IconArrowRight
      size={19}
      color={isDark ? colors.textSecondary : colors.muted}
    />
  </Pressable>
);


// ======================================================
// BOTTOM SELECTION SHEET WITH BLUR
// ======================================================

const SelectionSheet = ({
  visible,
  title,
  options,
  selectedValue,
  colors,
  isDark,
  onSelect,
  onClose,
}) => (
  <Modal
    visible={visible}
    transparent
    animationType="slide"
    statusBarTranslucent
    onRequestClose={onClose}
  >
    <View style={styles.modalRoot}>
      {/* ============================================ */}
      {/* BLURRED BACKGROUND (Real frosted glass scrim) */}
      {/* ============================================ */}
      <BlurOverlay
        visible={visible}
        blurMode="snapshot"
        blurStyle={isDark ? 'dark' : 'light'}
        blurRadius={16}
        downsampling={2}
        fadeDuration={150}
        onPress={onClose}
        backdropAccessibilityLabel="Close selection sheet"
        customStyles={{
          backgroundColor: isDark
            ? 'rgba(3, 14, 31, 0.56)'
            : 'rgba(18, 36, 29, 0.24)',
        }}
      />

      {/* ============================================ */}
      {/* BOTTOM PANEL */}
      {/* ============================================ */}

      <View
        style={[
          styles.bottomSheet,
          !isDark && styles.lightSheetShadow,
          {
            backgroundColor: isDark ? colors.tabBarBackground : colors.surfaceElevated,
            borderColor: isDark ? colors.border_3 : colors.border_3,
          },
        ]}
      >
        {/* Handle */}

        <View
          style={[
            styles.sheetHandle,
            { backgroundColor: isDark ? '#A8BBD7' : '#CEC5B6' },
          ]}
        />

        {/* Title */}

        <View
          style={[
            styles.sheetHeader,
            { borderBottomColor: isDark ? colors.border : colors.borderSubtle },
          ]}
        >
          <Text
            style={[
              styles.sheetTitle,
              { color: colors.heading },
            ]}
          >
            {title}
          </Text>
        </View>

        {/* Options */}

        <ScrollView
          style={styles.sheetOptions}
          bounces={false}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {options.map((option, index) => {
            const selected =
              selectedValue === option.value;

            return (
              <Pressable
                key={option.value}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => onSelect(option.value)}
                style={({ pressed }) => [
                  styles.optionRow,
                  !isDark && selected && {
                    backgroundColor: colors.iconBgSoft,
                  },
                  !selected && pressed && {
                    backgroundColor: colors.surfaceHover,
                  },
                  index !== options.length - 1 && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: isDark ? colors.border : colors.borderSubtle,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.optionText,
                    {
                      color: !isDark && selected ? colors.primary : colors.text,
                    },
                    selected && styles.selectedOptionText,
                  ]}
                >
                  {option.label}
                </Text>

                {selected && (
                  <Text
                    style={[
                      styles.checkmark,
                      { color: isDark ? colors.text : colors.primary },
                    ]}
                  >
                    ✓
                  </Text>
                )}
              </Pressable>
            );
          })}
        </ScrollView>

      </View>
    </View>
  </Modal>
);


// ======================================================
// SETTINGS SCREEN
// ======================================================

export const SettingsScreen = ({ navigation }) => {
  const {
    colors: themeColors,
    themePreference,
    resolvedTheme,
    setTheme,

    fontSize,
    setFontSize,

    showGurbani,
    setShowGurbani,

    larivaar,
    setLarivaar,

    englishTranslation,
    setEnglishTranslation,

    punjabiTeeka,
    setPunjabiTeeka,

    punjlish,
    setPunjlish,
    punjlishFontSizeId,
    setPunjlishFontSize,

    hindiTransliteration,
    setHindiTransliteration,
    hindiTransliterationFontSizeId,
    setHindiTransliterationFontSize,
  } = useUserPreferences();

  const { setPlaybackRate } = useAudioPlayer();

  const isDark = resolvedTheme === 'dark';

  // ----------------------------------------------------
  // THEME COLOURS
  // ----------------------------------------------------

  const colors = isDark
    ? {
        ...themeColors,
        background: '#051329',
        surface: '#0A2849',
        surfaceHover: '#103453',
        border: '#1B3A5C',
        borderSubtle: '#1B3A5C',

        primary: '#438FE8',
        heading: '#F1F5FA',
        text: '#F1F5FA',
        textSecondary: '#A8BBD7',
        muted: '#849BB9',

        modalBackdrop: 'rgba(1, 8, 20, 0.70)',
      }
    : {
        ...themeColors,
        background: '#F5F1E7',
        surface: '#FFFFFF',
        surfaceHover: '#F5EFE3',
        border: '#E5DDD0',
        borderSubtle: '#EFE8DC',
        border_3: '#DFD6C5',
        primary: '#1E4639',
        heading: '#142C24',
        text: '#1A2D25',
        textSecondary: '#516359',
        muted: '#7B8A82',
        accent: '#9E7330',
        iconBgSoft: 'rgba(30, 70, 57, 0.08)',
        modalBackdrop: 'rgba(16, 36, 29, 0.44)',
      };

  // ----------------------------------------------------
  // BOTTOM SHEET STATE
  // ----------------------------------------------------

  const [activeSheet, setActiveSheet] = useState(null);

  const openSheet = key => setActiveSheet(key);

  const closeSheet = () => setActiveSheet(null);

  // ----------------------------------------------------
  // CURRENT TRANSLATION VALUES
  // ----------------------------------------------------

  const transliterationValue =
    punjlish && hindiTransliteration
      ? 'both'
      : punjlish
        ? 'english'
        : hindiTransliteration
          ? 'hindi'
          : 'off';

  const translationValue =
    englishTranslation && punjabiTeeka
      ? 'both'
      : englishTranslation
        ? 'english'
        : punjabiTeeka
          ? 'punjabi'
          : 'none';

  // ----------------------------------------------------
  // DISPLAY LABELS
  // ----------------------------------------------------

  const getLabel = (options, value, fallback = 'Default') =>
    options.find(option => option.value === value)?.label || fallback;

  const settingValues = {
    fontSize: getLabel(
      FONT_SIZE_OPTIONS,
      fontSize,
      'Small (default)',
    ),

    theme: getLabel(
      THEME_OPTIONS,
      themePreference,
    ),

    original: showGurbani ? 'On' : 'Off',

    larivaar: larivaar ? 'On' : 'Off',

    transliteration: getLabel(
      TRANSLITERATION_OPTIONS,
      transliterationValue,
      'Off',
    ),

    translations: getLabel(
      TRANSLATION_OPTIONS,
      translationValue,
      'None',
    ),

    englishSize: getLabel(
      TRANSLITERATION_SIZE_OPTIONS,
      punjlishFontSizeId,
    ),

    hindiSize: getLabel(
      TRANSLITERATION_SIZE_OPTIONS,
      hindiTransliterationFontSizeId,
    ),

    playback: `${Number(themeColors.audioPlaybackSpeed || 1)}x`,
  };

  // ----------------------------------------------------
  // BOTTOM SHEET CONFIGURATION
  // ----------------------------------------------------

  const sheetConfig = {
    fontSize: {
      title: 'Font Size',
      options: FONT_SIZE_OPTIONS,
      selectedValue: fontSize,
    },

    theme: {
      title: 'Theme',
      options: THEME_OPTIONS,
      selectedValue: themePreference,
    },

    original: {
      title: 'Original Gurbani',
      options: TOGGLE_OPTIONS,
      selectedValue: showGurbani ? 'on' : 'off',
    },

    larivaar: {
      title: 'Larivaar',
      options: TOGGLE_OPTIONS,
      selectedValue: larivaar ? 'on' : 'off',
    },

    transliteration: {
      title: 'Transliteration',
      options: TRANSLITERATION_OPTIONS,
      selectedValue: transliterationValue,
    },

    translations: {
      title: 'Translations',
      options: TRANSLATION_OPTIONS,
      selectedValue: translationValue,
    },

    englishSize: {
      title: 'English Transliteration Size',
      options: TRANSLITERATION_SIZE_OPTIONS,
      selectedValue: punjlishFontSizeId,
    },

    hindiSize: {
      title: 'Hindi Transliteration Size',
      options: TRANSLITERATION_SIZE_OPTIONS,
      selectedValue: hindiTransliterationFontSizeId,
    },

    playback: {
      title: 'Playback Speed',
      options: PLAYBACK_OPTIONS,
      selectedValue: String(1),
    },
  };

  // ----------------------------------------------------
  // APPLY SELECTED OPTION
  // ----------------------------------------------------

  const applySelection = value => {
    switch (activeSheet) {
      case 'fontSize':
        setFontSize(value);
        break;

      case 'theme':
        setTheme(value);
        break;

      case 'original':
        setShowGurbani(value === 'on');
        break;

      case 'larivaar':
        setLarivaar(value === 'on');
        break;

      case 'transliteration':
        setPunjlish(
          value === 'english' || value === 'both',
        );

        setHindiTransliteration(
          value === 'hindi' || value === 'both',
        );
        break;

      case 'translations':
        setEnglishTranslation(
          value === 'english' || value === 'both',
        );

        setPunjabiTeeka(
          value === 'punjabi' || value === 'both',
        );
        break;

      case 'englishSize':
        setPunjlishFontSize(value);
        break;

      case 'hindiSize':
        setHindiTransliterationFontSize(value);
        break;

      case 'playback':
        setPlaybackRate(Number(value));
        break;

      default:
        break;
    }

    closeSheet();
  };

  const currentSheet = activeSheet
    ? sheetConfig[activeSheet]
    : null;

  // ----------------------------------------------------
  // UI
  // ----------------------------------------------------

  return (
    <SafeAreaView
      edges={['bottom']}
      style={[
        styles.safe,
        { backgroundColor: colors.background },
      ]}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >

        {/* ============================================ */}
        {/* DISPLAY OPTIONS */}
        {/* ============================================ */}

        <SettingsSection
          title="Display Options"
          colors={colors}
          isDark={isDark}
        >
          <SettingRow
            icon={IconBook}
            title="Font Size"
            value={settingValues.fontSize}
            colors={colors}
            isDark={isDark}
            onPress={() => openSheet('fontSize')}
          />

          <SettingRow
            icon={IconBookOpen}
            title="Original Gurbani"
            value={settingValues.original}
            colors={colors}
            isDark={isDark}
            onPress={() => openSheet('original')}
          />

          <SettingRow
            icon={IconBook}
            title="Larivaar"
            value={settingValues.larivaar}
            colors={colors}
            isDark={isDark}
            onPress={() => openSheet('larivaar')}
          />

          <SettingRow
            icon={IconInfo}
            title="Transliteration"
            value={settingValues.transliteration}
            colors={colors}
            isDark={isDark}
            onPress={() => openSheet('transliteration')}
          />

          <SettingRow
            icon={IconBookOpen}
            title="Translations"
            value={settingValues.translations}
            colors={colors}
            isDark={isDark}
            onPress={() => openSheet('translations')}
          />

          <SettingRow
            icon={isDark ? IconMoon : IconSun}
            title="Theme"
            value={settingValues.theme}
            colors={colors}
            isDark={isDark}
            onPress={() => openSheet('theme')}
            last
          />
        </SettingsSection>

        {/* ============================================ */}
        {/* TRANSLITERATION FONT */}
        {/* ============================================ */}

        <SettingsSection
          title="Transliteration Font"
          colors={colors}
          isDark={isDark}
        >
          <SettingRow
            icon={IconBook}
            title="English (Roman)"
            value={settingValues.englishSize}
            colors={colors}
            isDark={isDark}
            onPress={() => openSheet('englishSize')}
          />

          <SettingRow
            icon={IconBook}
            title="Hindi (Devanagari)"
            value={settingValues.hindiSize}
            colors={colors}
            isDark={isDark}
            onPress={() => openSheet('hindiSize')}
            last
          />
        </SettingsSection>

        {/* ============================================ */}
        {/* AUDIO PLAYER */}
        {/* ============================================ */}

        <SettingsSection
          title="Audio Player"
          colors={colors}
          isDark={isDark}
        >
          <SettingRow
            icon={IconHeadphones}
            title="Playback Speed"
            value={settingValues.playback}
            colors={colors}
            isDark={isDark}
            onPress={() => openSheet('playback')}
            last
          />
        </SettingsSection>

        {/* ============================================ */}
        {/* SUPPORT */}
        {/* ============================================ */}

        <SettingsSection
          title="Support"
          colors={colors}
          isDark={isDark}
        >
          <SettingRow
            icon={IconHeart}
            title="Seva"
            value="Support ShabadSetu"
            colors={colors}
            isDark={isDark}
            onPress={() => navigation.navigate('Seva')}
          />
          <SettingRow
            icon={IconInfo}
            title="Privacy Policy"
            value="shabadsetu.vercel.app/privacy"
            colors={colors}
            isDark={isDark}
            onPress={() => {
              Linking.openURL('https://shabadsetu.vercel.app/privacy').catch(() => {});
            }}
          />
          <SettingRow
            icon={IconBookOpen}
            title="Terms & Refund Policy"
            value="shabadsetu.vercel.app/terms"
            colors={colors}
            isDark={isDark}
            onPress={() => {
              Linking.openURL('https://shabadsetu.vercel.app/terms').catch(() => {});
            }}
            last
          />
        </SettingsSection>

      </ScrollView>

      {/* ============================================ */}
      {/* BLURRED SELECTION PANEL */}
      {/* ============================================ */}

      <SelectionSheet
        visible={Boolean(currentSheet)}
        title={currentSheet?.title || ''}
        options={currentSheet?.options || []}
        selectedValue={currentSheet?.selectedValue}
        colors={colors}
        isDark={isDark}
        onSelect={applySelection}
        onClose={closeSheet}
      />

    </SafeAreaView>
  );
};


// ======================================================
// STYLES
// ======================================================

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },

  scrollContent: {
    paddingHorizontal: SPACING.base,
    paddingTop: SPACING.lg,
    paddingBottom: 110,
    gap: SPACING.xl,
  },

  // SECTION

  section: {
    gap: SPACING.sm,
  },

  sectionTitle: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 14,
    marginLeft: 5,
    marginBottom: 5,
  },

  sectionCard: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    overflow: 'hidden',
  },

  lightCardElevation: {
    elevation: 2,
    shadowColor: '#162D24',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },

  // SETTING ROW

  settingRow: {
    minHeight: 72,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },

  rowIcon: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },

  rowTitle: {
    flex: 1,
    fontFamily: FONTS.uiMedium,
    fontSize: 14,
  },

  rowValue: {
    maxWidth: '38%',
    fontFamily: FONTS.uiRegular,
    fontSize: 12,
    marginRight: 2,
  },

  lightRowValue: {
    fontFamily: FONTS.uiMedium,
  },

  // MODAL

  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },

  bottomSheet: {
    zIndex: 1000,
    elevation: 24,
    maxHeight: '78%',
    width: '100%',
    paddingTop: SPACING.sm,
    paddingBottom: 28,
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    borderTopWidth: 1,
    overflow: 'hidden',
  },

  lightSheetShadow: {
    elevation: 18,
    shadowColor: '#0E241C',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
  },

  sheetHandle: {
    width: 42,
    height: 5,
    borderRadius: RADII.full,
    opacity: 0.9,
    alignSelf: 'center',
    marginBottom: SPACING.lg,
  },

  sheetHeader: {
    minHeight: 55,
    justifyContent: 'center',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: SPACING.xs,
  },

  sheetTitle: {
    fontFamily: FONTS.uiMedium,
    fontSize: 17,
  },

  sheetOptions: {
    flexGrow: 0,
  },

  optionRow: {
    minHeight: 60,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  optionText: {
    fontFamily: FONTS.uiRegular,
    fontSize: 15,
  },

  selectedOptionText: {
    fontFamily: FONTS.uiSemiBold,
  },

  checkmark: {
    fontSize: 25,
    fontFamily: FONTS.uiMedium,
  },
});

export default SettingsScreen;
