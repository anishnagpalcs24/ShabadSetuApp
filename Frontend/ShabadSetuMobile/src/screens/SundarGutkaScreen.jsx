
import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';

import { useUserPreferences } from '../context/UserPreferencesContext';
import { BUNDLED_BANIS_META } from '../data/nitnem';
import {
  IconLayers,
  IconSearch,
  IconChevronRight,
} from '../components/Icons';
import { FONTS, RADII, SPACING } from '../theme/tokens';

const CATEGORIES = ['All', 'Nitnem', 'Stotras', 'Savaiye', 'Other'];

export const SundarGutkaScreen = ({ navigation }) => {
  const { colors, isDark } = useUserPreferences();
  const insets = useSafeAreaInsets();

  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');

  const filteredBanis = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return BUNDLED_BANIS_META.filter((bani) => {
      const matchesCategory =
        activeCategory === 'All' ||
        (bani.categories && bani.categories.includes(activeCategory));

      if (!matchesCategory) return false;
      if (!q) return true;

      return (
        String(bani.english || '').toLowerCase().includes(q) ||
        String(bani.name || '').toLowerCase().includes(q) ||
        String(bani.author || '').toLowerCase().includes(q)
      );
    });
  }, [searchQuery, activeCategory]);

  const openBani = (bani) => {
    navigation.navigate('BaniReader', {
      baniId: bani.id,
      fromSundarGutka: true,
    });
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[
        styles.safe,
        { backgroundColor: colors.background },
      ]}
    >
      {/* Header and Bani List */}
      <FlatList
        data={filteredBanis}
        keyExtractor={(item) => String(item.id)}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.listContent,
          Platform.OS === 'ios' && {
            paddingBottom: Math.max(insets.bottom, 10) + 92,
          },
        ]}
        ListHeaderComponent={
          <View>
            {/* Page Heading */}
            <View
              style={[
                styles.header,
                { borderBottomColor: colors.borderSubtle },
              ]}
            >
              <Text
                style={[
                  styles.invocation,
                  { color: isDark ? colors.textSecondary : colors.primary },
                ]}
              >
                ੴ ਸਤਿਗੁਰ ਪ੍ਰਸਾਦਿ ॥
              </Text>

              <View style={styles.titleRow}>
                <IconLayers
                  size={22}
                  color={isDark ? colors.accent : colors.primary}
                />

                <Text
                  style={[
                    styles.title,
                    { color: colors.heading },
                  ]}
                >
                  ਸੁੰਦਰ ਗੁਟਕਾ
                </Text>

                <IconLayers
                  size={22}
                  color={isDark ? colors.accent : colors.primary}
                />
              </View>

              <Text
                style={[
                  styles.subtitle,
                  { color: isDark ? colors.textSecondary : '#2D5245' },
                ]}
              >
                Sundar Gutka Sahib
              </Text>
            </View>

            {/* Category Tabs */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={[
                styles.tabsRow,
                { borderBottomColor: colors.borderSubtle },
              ]}
            >
              {CATEGORIES.map((category) => {
                const active = activeCategory === category;

                return (
                  <Pressable
                    key={category}
                    onPress={() => setActiveCategory(category)}
                    style={styles.tab}
                  >
                    <Text
                      style={[
                        styles.tabText,
                        {
                          color: active
                            ? isDark
                              ? colors.accent
                              : colors.primary
                            : colors.textSecondary,
                        },
                      ]}
                    >
                      {category === 'All' ? 'All Banis' : category}
                    </Text>

                    {active && (
                      <View
                        style={[
                          styles.activeIndicator,
                          {
                            backgroundColor: isDark
                              ? colors.accent
                              : colors.primary,
                          },
                        ]}
                      />
                    )}
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* Search */}
            <View
              style={[
                styles.searchWrap,
                !isDark && styles.lightSearchShadow,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <IconSearch size={18} color={colors.muted} />

              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search Bani..."
                placeholderTextColor={colors.muted}
                style={[
                  styles.searchInput,
                  { color: colors.text },
                ]}
                returnKeyType="search"
                clearButtonMode="while-editing"
              />
            </View>

            {/* Result Count */}
            <View
              style={[
                styles.resultMeta,
                { borderTopColor: colors.borderSubtle },
              ]}
            >
              <Text
                style={[
                  styles.resultCount,
                  { color: isDark ? colors.textSecondary : colors.primary },
                ]}
              >
                {filteredBanis.length}{' '}
                {filteredBanis.length === 1 ? 'Bani' : 'Banis'}
              </Text>

              <Text
                style={[
                  styles.resultHint,
                  { color: isDark ? colors.muted : '#3D5E51' },
                ]}
              >
                Select a Bani to read
              </Text>
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Read ${item.english}`}
            onPress={() => openBani(item)}
            style={({ pressed }) => [
              styles.baniRow,
              {
                borderBottomColor: colors.borderSubtle,
                backgroundColor: pressed
                  ? colors.surfaceHover
                  : 'transparent',
              },
            ]}
          >
            <View style={styles.baniDetails}>
              <Text
                numberOfLines={2}
                style={[
                  styles.baniGurmukhi,
                  { color: colors.scripture },
                ]}
              >
                {item.name}
              </Text>

              <Text
                numberOfLines={1}
                style={[
                  styles.baniEnglish,
                  { color: isDark ? colors.textSecondary : '#385C4E' },
                ]}
              >
                {item.english}
              </Text>
            </View>

            <IconChevronRight
              size={19}
              color={isDark ? colors.muted : colors.primary}
            />
          </Pressable>
        )}
        ListEmptyComponent={
          <View
            style={[
              styles.emptyState,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <IconSearch size={25} color={colors.muted} />

            <Text
              style={[
                styles.emptyTitle,
                { color: colors.heading },
              ]}
            >
              No Banis found
            </Text>

            <Text
              style={[
                styles.emptyMessage,
                { color: colors.textSecondary },
              ]}
            >
              Try a different search or category.
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },

  lightSearchShadow: {
    elevation: 2,
    shadowColor: '#162D24',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
  },

  listContent: {
    paddingHorizontal: SPACING.base,
    paddingBottom: SPACING.xxxl,
  },

  // Header
  header: {
    alignItems: 'center',
    paddingTop: SPACING.xl,
    paddingBottom: SPACING.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },

  invocation: {
    fontFamily: FONTS.gurbaniBold,
    fontSize: 14,
    marginBottom: 15,
  },

  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },

  title: {
    fontFamily: FONTS.gurbaniBold,
    fontSize: 27,
    textAlign: 'center',
  },

  subtitle: {
    fontFamily: FONTS.uiRegular,
    fontSize: 12,
    marginTop: 7,
  },

  // Category Tabs
  tabsRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },

  tab: {
    minWidth: 95,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 13,
    paddingVertical: 15,
    position: 'relative',
  },

  tabText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12,
  },

  activeIndicator: {
    position: 'absolute',
    bottom: -1,
    left: 0,
    right: 0,
    height: 2,
  },

  // Search
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 13,
    height: 44,
    marginTop: SPACING.md,
  },

  searchInput: {
    flex: 1,
    fontFamily: FONTS.uiRegular,
    fontSize: 13,
    paddingVertical: 0,
  },

  // Results
  resultMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: SPACING.md,
    paddingTop: SPACING.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },

  resultCount: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12,
  },

  resultHint: {
    fontFamily: FONTS.uiRegular,
    fontSize: 11,
  },

  // Bani List
  baniRow: {
    minHeight: 78,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 9,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderRadius: RADII.xs,
  },

  baniDetails: {
    flex: 1,
    marginRight: 12,
    gap: 4,
  },

  baniGurmukhi: {
    fontFamily: FONTS.gurbaniSemiBold,
    fontSize: 19,
    lineHeight: 30,
    includeFontPadding: true,
  },

  baniEnglish: {
    fontFamily: FONTS.uiRegular,
    fontSize: 11,
  },

  // Empty State
  emptyState: {
    borderWidth: 1,
    borderRadius: RADII.lg,
    padding: SPACING.xl,
    alignItems: 'center',
    marginTop: SPACING.md,
    gap: 8,
  },

  emptyTitle: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 17,
  },

  emptyMessage: {
    fontFamily: FONTS.uiRegular,
    fontSize: 13,
    textAlign: 'center',
  },
});

export default SundarGutkaScreen;
