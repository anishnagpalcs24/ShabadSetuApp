
import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useUserPreferences } from '../context/UserPreferencesContext';
import { IconClose, IconSettings, IconSun, IconMoon } from './Icons';
import {
  FONTS,
  GURBANI_FONT_SIZES,
  SPACING,
} from '../theme/tokens';

const FONT_OPTIONS = [
  { id: 'small', label: 'S' },
  { id: 'medium', label: 'M' },
  { id: 'large', label: 'L' },
  { id: 'xlarge', label: 'XL' },
];

const SectionTitle = ({ title, subtitle, colors }) => (
  <View style={styles.sectionHeading}>
    <Text style={[styles.sectionTitle, { color: colors.heading }]}>
      {title}
    </Text>
    {!!subtitle && (
      <Text style={[styles.sectionSubtitle, { color: colors.muted }]}>
        {subtitle}
      </Text>
    )}
  </View>
);

const getSwitchProps = (value, colors, isDark) => ({
  value: Boolean(value),
  trackColor: isDark
    ? { false: '#183358', true: '#8F7133' }
    : { false: colors.border, true: colors.primary },
  thumbColor: isDark
    ? value
      ? '#F5DE9E'
      : '#94A8C4'
    : value
      ? '#FFFFFF'
      : '#CBD5E1',
  ios_backgroundColor: isDark ? '#183358' : colors.border,
});

const SettingRow = ({
  label,
  description,
  value,
  onChange,
  colors,
  isDark,
  last,
}) => (
  <View
    style={[
      styles.settingRow,
      !last && {
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: isDark
          ? 'rgba(214, 179, 100, 0.14)'
          : colors.borderSubtle,
      },
    ]}
  >
    <View style={styles.settingText}>
      <Text style={[styles.settingLabel, { color: colors.text }]}>
        {label}
      </Text>
      {!!description && (
        <Text style={[styles.settingDescription, { color: colors.muted }]}>
          {description}
        </Text>
      )}
    </View>

    <Switch
      {...getSwitchProps(value, colors, isDark)}
      onValueChange={onChange}
    />
  </View>
);

const SettingsCard = ({ children, colors, isDark }) => (
  <View
    style={[
      styles.card,
      !isDark && styles.lightCardShadow,
      {
        backgroundColor: colors.surface,
        borderColor: isDark ? 'rgba(214, 179, 100, 0.24)' : colors.border,
      },
    ]}
  >
    {children}
  </View>
);

export const ReaderSettingsSheet = ({
  visible,
  onClose,
  displayOverrides = null,
  onOverrideChange = null,
}) => {
  const insets = useSafeAreaInsets();

  const {
    colors,
    isDark,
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
    hindiTransliteration,
    setHindiTransliteration,
  } = useUserPreferences();

  const activeShowGurbani = displayOverrides
    ? Boolean(displayOverrides.showGurbani)
    : showGurbani;
  const activeEnglishTranslation = displayOverrides
    ? Boolean(displayOverrides.englishTranslation)
    : englishTranslation;
  const activePunjabiTeeka = displayOverrides
    ? Boolean(displayOverrides.punjabiTeeka)
    : punjabiTeeka;
  const activePunjlish = displayOverrides
    ? Boolean(displayOverrides.punjlish)
    : punjlish;
  const activeHindiTransliteration = displayOverrides
    ? Boolean(displayOverrides.hindiTransliteration)
    : hindiTransliteration;

  const makeToggle = (key, fallbackSetter) => val => {
    if (displayOverrides && onOverrideChange) {
      onOverrideChange(key, val);
    } else {
      fallbackSetter(val);
    }
  };

  const previewSize =
    GURBANI_FONT_SIZES[fontSize] || GURBANI_FONT_SIZES.medium;

  const darkGold = colors.accentGold || '#D6B364';
  const themeAccent = isDark ? darkGold : colors.primary;
  const accentSoftBg = isDark
    ? 'rgba(214, 179, 100, 0.14)'
    : colors.surface_2;
  const accentSoftBorder = isDark
    ? 'rgba(214, 179, 100, 0.36)'
    : colors.border;
  const subtleDivider = isDark
    ? 'rgba(214, 179, 100, 0.14)'
    : colors.borderSubtle;

  const scriptureOptions = [
    {
      label: 'Original Gurbani',
      description: 'Display the original Gurmukhi scripture.',
      value: activeShowGurbani,
      onChange: makeToggle('showGurbani', setShowGurbani),
    },
    {
      label: 'English Translation',
      description: 'Display the English translation where available.',
      value: activeEnglishTranslation,
      onChange: makeToggle('englishTranslation', setEnglishTranslation),
    },
    {
      label: 'Punjabi Teeka',
      description: 'Display Punjabi commentary and explanations where available.',
      value: activePunjabiTeeka,
      onChange: makeToggle('punjabiTeeka', setPunjabiTeeka),
    },
    {
      label: 'Larivaar Script',
      description: 'Display Gurbani in continuous text without word spacing.',
      value: larivaar,
      onChange: setLarivaar,
    },
  ];

  const transliterationOptions = [
    {
      label: 'English Transliteration',
      description: 'Display Roman-script pronunciation.',
      value: activePunjlish,
      onChange: makeToggle('punjlish', setPunjlish),
    },
    {
      label: 'Hindi Transliteration',
      description: 'Display Devanagari-script pronunciation.',
      value: activeHindiTransliteration,
      onChange: makeToggle('hindiTransliteration', setHindiTransliteration),
    },
  ];

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.backdrop,
          { backgroundColor: colors.modalBackdrop },
        ]}
      >
        <Pressable
          style={styles.backdropTouch}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close reader settings"
        />

        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.background,
              borderColor: isDark
                ? 'rgba(214, 179, 100, 0.28)'
                : colors.border,
              paddingBottom: Math.max(insets.bottom, SPACING.md),
            },
          ]}
        >
          <View
            style={[
              styles.handle,
              {
                backgroundColor: isDark
                  ? 'rgba(214, 179, 100, 0.38)'
                  : colors.border,
              },
            ]}
          />

          {/* Header */}
          <View
            style={[
              styles.header,
              { borderBottomColor: subtleDivider },
            ]}
          >
            <View style={styles.headerLeft}>
              <View
                style={[
                  styles.headerIcon,
                  {
                    backgroundColor: accentSoftBg,
                    borderWidth: 1,
                    borderColor: accentSoftBorder,
                  },
                ]}
              >
                <IconSettings
                  size={19}
                  color={themeAccent}
                />
              </View>

              <View style={styles.headerText}>
                <Text style={[styles.title, { color: colors.heading }]}>
                  Reader Settings
                </Text>
                <Text style={[styles.subtitle, { color: colors.muted }]}>
                  Customize your reading experience
                </Text>
              </View>
            </View>

            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close settings"
              style={[
                styles.closeButton,
                {
                  backgroundColor: isDark
                    ? colors.surface_2
                    : colors.surface_2,
                  borderWidth: 1,
                  borderColor: isDark
                    ? 'rgba(214, 179, 100, 0.24)'
                    : colors.border,
                },
              ]}
              hitSlop={8}
            >
              <IconClose
                size={18}
                color={isDark ? colors.text : colors.primary}
              />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.body}
          >
            {/* Appearance */}
            <SettingsCard colors={colors} isDark={isDark}>
              <SectionTitle
                title="Appearance"
                subtitle="Customize your scripture reading preferences."
                colors={colors}
              />

              <Text style={[styles.fieldLabel, { color: colors.text }]}>
                Gurbani Font Size
              </Text>

              <View style={styles.fontSizeRow}>
                {FONT_OPTIONS.map(option => {
                  const selected = fontSize === option.id;

                  return (
                    <Pressable
                      key={option.id}
                      onPress={() => setFontSize(option.id)}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      style={[
                        styles.fontButton,
                        {
                          backgroundColor: selected
                            ? themeAccent
                            : isDark
                              ? '#081C38'
                              : colors.surface_2,
                          borderColor: selected
                            ? isDark
                              ? '#E8CC84'
                              : colors.primary
                            : isDark
                              ? 'rgba(214, 179, 100, 0.22)'
                              : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.fontButtonText,
                          selected && styles.fontButtonTextSelected,
                          {
                            color: selected
                              ? isDark
                                ? '#06162E'
                                : '#FFFFFF'
                              : colors.textSecondary,
                          },
                        ]}
                      >
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {/* Preview */}
              <View
                style={[
                  styles.preview,
                  {
                    backgroundColor: isDark ? '#081C38' : colors.surface_2,
                    borderColor: isDark
                      ? 'rgba(214, 179, 100, 0.22)'
                      : colors.border,
                  },
                ]}
              >
                <View style={styles.previewHeader}>
                  <Text
                    style={[
                      styles.previewCaption,
                      { color: colors.muted },
                    ]}
                  >
                    PREVIEW
                  </Text>
                  <View
                    style={[
                      styles.previewSizeBadge,
                      {
                        backgroundColor: accentSoftBg,
                        borderColor: accentSoftBorder,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.previewSize,
                        { color: themeAccent },
                      ]}
                    >
                      {fontSize.toUpperCase()}
                    </Text>
                  </View>
                </View>

                <Text
                  style={[
                    styles.previewVerse,
                    {
                      color: colors.scripture,
                      fontSize: previewSize,
                      lineHeight: Math.round(previewSize * 1.65),
                    },
                  ]}
                >
                  {larivaar
                    ? 'ੴਸਤਿਨਾਮੁਕਰਤਾਪੁਰਖੁਨਿਰਭਉਨਿਰਵੈਰੁ'
                    : 'ੴ ਸਤਿ ਨਾਮੁ ਕਰਤਾ ਪੁਰਖੁ ਨਿਰਭਉ ਨਿਰਵੈਰੁ'}
                </Text>
              </View>

              {/* Theme */}
              <View
                style={[
                  styles.themeRow,
                  { borderTopColor: subtleDivider },
                ]}
              >
                <View
                  style={[
                    styles.themeIcon,
                    {
                      backgroundColor: accentSoftBg,
                      borderWidth: 1,
                      borderColor: accentSoftBorder,
                    },
                  ]}
                >
                  {isDark ? (
                    <IconMoon size={18} color={darkGold} />
                  ) : (
                    <IconSun size={18} color={colors.primary} />
                  )}
                </View>

                <View style={styles.themeText}>
                  <Text
                    style={[
                      styles.settingLabel,
                      { color: colors.text },
                    ]}
                  >
                    Dark Theme
                  </Text>
                  <Text
                    style={[
                      styles.settingDescription,
                      { color: colors.muted },
                    ]}
                  >
                    {isDark ? 'Dark mode enabled' : 'Light mode enabled'}
                  </Text>
                </View>

                <Switch
                  key={isDark ? 'dark' : 'light'}
                  {...getSwitchProps(isDark, colors, isDark)}
                  onValueChange={nextValue =>
                    setTheme(nextValue ? 'dark' : 'light')
                  }
                />
              </View>
            </SettingsCard>

            {/* Scripture Display */}
            <SettingsCard colors={colors} isDark={isDark}>
              <SectionTitle
                title="Scripture Display"
                subtitle="Select the scripture content and translations to display."
                colors={colors}
              />

              {scriptureOptions.map((item, index) => (
                <SettingRow
                  key={item.label}
                  {...item}
                  colors={colors}
                  isDark={isDark}
                  last={index === scriptureOptions.length - 1}
                />
              ))}
            </SettingsCard>

            {/* Transliteration */}
            <SettingsCard colors={colors} isDark={isDark}>
              <SectionTitle
                title="Transliteration"
                subtitle="Choose pronunciation guides to accompany the original text."
                colors={colors}
              />

              {transliterationOptions.map((item, index) => (
                <SettingRow
                  key={item.label}
                  {...item}
                  colors={colors}
                  isDark={isDark}
                  last={index === transliterationOptions.length - 1}
                />
              ))}
            </SettingsCard>
          </ScrollView>

          {/* Footer */}
          <View
            style={[
              styles.footer,
              {
                borderTopColor: subtleDivider,
                backgroundColor: colors.background,
              },
            ]}
          >
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.doneButton,
                !isDark && styles.lightDoneShadow,
                {
                  backgroundColor: themeAccent,
                  borderWidth: isDark ? 1 : 0,
                  borderColor: isDark ? '#E8CC84' : 'transparent',
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Text
                style={[
                  styles.doneText,
                  { color: isDark ? '#06162E' : '#FFFFFF' },
                ]}
              >
                Done
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },

  backdropTouch: {
    flex: 1,
  },

  sheet: {
    maxHeight: '90%',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderWidth: 1,
    overflow: 'hidden',
  },

  handle: {
    width: 38,
    height: 4,
    borderRadius: 10,
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 5,
  },

  header: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },

  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },

  headerIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },

  headerText: {
    flex: 1,
    gap: 3,
  },

  title: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 17,
  },

  subtitle: {
    fontFamily: FONTS.uiRegular,
    fontSize: 11,
  },

  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },

  body: {
    padding: SPACING.md,
    paddingBottom: SPACING.lg,
    gap: 12,
  },

  card: {
    borderWidth: 1,
    borderRadius: 17,
    padding: SPACING.md,
    gap: 15,
  },

  lightCardShadow: {
    elevation: 2,
    shadowColor: '#162D24',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },

  sectionHeading: {
    gap: 4,
    marginBottom: 2,
  },

  sectionTitle: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 16,
  },

  sectionSubtitle: {
    fontFamily: FONTS.uiRegular,
    fontSize: 11,
    lineHeight: 16,
  },

  fieldLabel: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12,
  },

  fontSizeRow: {
    flexDirection: 'row',
    gap: 9,
  },

  fontButton: {
    flex: 1,
    height: 39,
    borderWidth: 1,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },

  fontButtonText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12,
  },

  fontButtonTextSelected: {
    fontFamily: FONTS.uiBold,
  },

  preview: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 13,
    gap: 12,
    alignItems: 'center',
  },

  previewHeader: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  previewCaption: {
    fontFamily: FONTS.uiBold,
    fontSize: 9,
    letterSpacing: 1,
  },

  previewSizeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },

  previewSize: {
    fontFamily: FONTS.uiBold,
    fontSize: 9,
    letterSpacing: 0.7,
  },

  previewVerse: {
    fontFamily: FONTS.gurbaniRegular,
    textAlign: 'center',
  },

  themeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingTop: 13,
    borderTopWidth: StyleSheet.hairlineWidth,
  },

  themeIcon: {
    width: 37,
    height: 37,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },

  themeText: {
    flex: 1,
    gap: 3,
  },

  settingRow: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 10,
  },

  settingText: {
    flex: 1,
    gap: 4,
  },

  settingLabel: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12,
  },

  settingDescription: {
    fontFamily: FONTS.uiRegular,
    fontSize: 10,
    lineHeight: 15,
  },

  infoNote: {
    padding: 12,
    borderRadius: 10,
  },

  infoText: {
    fontFamily: FONTS.uiRegular,
    fontSize: 10,
    lineHeight: 16,
  },

  transliterationSizes: {
    gap: 15,
    marginTop: 3,
  },

  footer: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },

  doneButton: {
    height: 47,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },

  lightDoneShadow: {
    elevation: 3,
    shadowColor: '#1E4639',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
  },

  doneText: {
    fontFamily: FONTS.uiBold,
    fontSize: 14,
  },
});

export default ReaderSettingsSheet;
