
import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useUserPreferences } from '../context/UserPreferencesContext';
import { useAudioPlayer } from '../context/AudioPlayerContext';
import { formatAudioTime } from '../utils/audioFormatters';
import { EmptyState } from '../components/StateViews';
import { LiveKirtanCard } from '../components/LiveKirtanCard';

import {
  IconClose,
  IconHeadphones,
  IconPause,
  IconPlay,
  IconSearch,
} from '../components/Icons';

import { FONTS, RADII, SPACING } from '../theme/tokens';

const CATEGORIES = ['All Banis', 'Nitnem', 'Bani', 'Other'];

const NITNEM_SLUGS = [
  'japji-sahib',
  'jaap-sahib',
  'tav-prasad-savaiye',
  'chaupai-sahib',
  'anand-sahib',
  'rehras-sahib',
  'kirtan-sohila',
];

const BANI_SLUGS = [
  'sukhmani-sahib',
  'mool-mantar',
  'asa-ki-vaar',
];

export const AudioLibraryScreen = () => {
  const { colors, isDark } = useUserPreferences();

  const {
    playlist,
    catalogError,
    currentTrack,
    isPlaying,
    playTrack,
    togglePlayPause,
  } = useAudioPlayer();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All Banis');

  const darkGold = colors.accentGold || '#D6B364';
  const themeAccent = isDark ? darkGold : colors.accent;
  const primaryAccent = isDark ? darkGold : colors.primary;
  const primaryFg = isDark ? colors.heroStart || '#06162E' : colors.onPrimary;
  const subtleGoldBg = isDark ? 'rgba(214, 179, 100, 0.14)' : colors.accentSoft;
  const subtleGoldBorder = isDark
    ? 'rgba(214, 179, 100, 0.34)'
    : 'transparent';
  const cardBorder = isDark ? 'rgba(214, 179, 100, 0.26)' : colors.border;

  const categorizedBanis = useMemo(
    () =>
      (playlist || []).map((bani) => ({
        ...bani,
        categoryType: NITNEM_SLUGS.includes(bani.slug)
          ? 'Nitnem'
          : BANI_SLUGS.includes(bani.slug)
            ? 'Bani'
            : 'Other',
      })),
    [playlist],
  );

  const filteredBanis = useMemo(() => {
    let result = categorizedBanis;

    if (selectedCategory !== 'All Banis') {
      result = result.filter(
        (bani) => bani.categoryType === selectedCategory,
      );
    }

    if (searchQuery.trim()) {
      const query = searchQuery.trim().toLowerCase();

      result = result.filter((bani) =>
        [
          bani.english_name,
          bani.punjabi_name,
          bani.title,
          bani.gurmukhi_title,
          bani.description,
        ].some((value) =>
          String(value || '').toLowerCase().includes(query),
        ),
      );
    }

    return result;
  }, [categorizedBanis, selectedCategory, searchQuery]);

  const handlePlayToggle = (bani) => {
    if (!bani?.is_available) return;

    if (currentTrack?.slug === bani.slug) {
      togglePlayPause();
    } else {
      playTrack(bani);
    }
  };

  const renderHeader = () => (
    <View style={styles.headerContainer}>
      {/* Heading */}
      <View style={styles.headingSection}>
        <View
          style={[
            styles.eyebrow,
            {
              backgroundColor: subtleGoldBg,
              borderColor: subtleGoldBorder,
              borderWidth: isDark ? 1 : 0,
            },
          ]}
        >
          <IconHeadphones size={15} color={themeAccent} />
          <Text style={[styles.eyebrowText, { color: themeAccent }]}>
            ਆਡੀਓ ਪਾਠ · AUDIO PAATH
          </Text>
        </View>

        <Text style={[styles.pageTitle, { color: colors.heading }]}>
          Audio Paath
        </Text>

        <Text
          style={[
            styles.pageSubtitle,
            { color: colors.textSecondary },
          ]}
        >
          Listen to Gurbani with peace, devotion and focus.
        </Text>
      </View>

      {/* Live Kirtan */}
      <View style={styles.section}>
        <View style={styles.sectionHeadingRow}>
          <Text style={[styles.sectionTitle, { color: colors.heading }]}>
            Live Kirtan
          </Text>
          <Text style={[styles.caption, { color: colors.muted }]}>
            Official Broadcast
          </Text>
        </View>

        <LiveKirtanCard colors={colors} />
      </View>

      {/* Now Playing */}
      {currentTrack && (
        <Pressable
          onPress={togglePlayPause}
          style={[
            styles.nowPlaying,
            !isDark && styles.lightCardShadow,
            {
              backgroundColor: colors.surface,
              borderColor: themeAccent,
            },
          ]}
        >
          <View
            style={[
              styles.nowPlayingIcon,
              { backgroundColor: primaryAccent },
            ]}
          >
            {isPlaying ? (
              <IconPause size={19} color={primaryFg} />
            ) : (
              <IconPlay size={19} color={primaryFg} />
            )}
          </View>

          <View style={styles.nowPlayingDetails}>
            <Text style={[styles.activeLabel, { color: themeAccent }]}>
              {isPlaying ? 'NOW PLAYING' : 'PAUSED'}
            </Text>
            <Text
              style={[styles.nowPlayingName, { color: colors.heading }]}
              numberOfLines={1}
            >
              {currentTrack.punjabi_name ||
                currentTrack.gurmukhi_title ||
                currentTrack.english_name ||
                currentTrack.title}
            </Text>
            <Text
              style={[styles.caption, { color: colors.textSecondary }]}
              numberOfLines={1}
            >
              {currentTrack.english_name || currentTrack.title}
            </Text>
          </View>

          <IconHeadphones size={20} color={themeAccent} />
        </Pressable>
      )}

      {/* Library */}
      <View style={styles.section}>
        <View style={styles.sectionHeadingRow}>
          <View>
            <Text style={[styles.sectionTitle, { color: colors.heading }]}>
              Explore Audio Paath
            </Text>
            <Text style={[styles.caption, { color: colors.muted }]}>
              Discover your favourite Banis
            </Text>
          </View>

          <View
            style={[
              styles.countBadge,
              {
                backgroundColor: subtleGoldBg,
                borderColor: subtleGoldBorder,
                borderWidth: isDark ? 1 : 0,
              },
            ]}
          >
            <Text style={[styles.countText, { color: themeAccent }]}>
              {filteredBanis.length}
            </Text>
          </View>
        </View>

        {/* Search */}
        <View
          style={[
            styles.searchBar,
            !isDark && styles.lightCardShadow,
            {
              backgroundColor: isDark ? '#081C38' : colors.surface,
              borderColor: cardBorder,
            },
          ]}
        >
          <IconSearch size={18} color={isDark ? darkGold : colors.muted} />

          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search Bani or Gurbani..."
            placeholderTextColor={colors.muted}
            style={[styles.searchInput, { color: colors.text }]}
            returnKeyType="search"
          />

          {Boolean(searchQuery) && (
            <Pressable
              onPress={() => setSearchQuery('')}
              hitSlop={8}
            >
              <IconClose size={17} color={colors.muted} />
            </Pressable>
          )}
        </View>

        {/* Categories */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoriesRow}
        >
          {CATEGORIES.map((category) => {
            const active = selectedCategory === category;

            return (
              <Pressable
                key={category}
                onPress={() => setSelectedCategory(category)}
                style={[
                  styles.categoryButton,
                  {
                    backgroundColor: active
                      ? isDark
                        ? 'rgba(214, 179, 100, 0.16)'
                        : colors.primary
                      : colors.surface,
                    borderColor: active
                      ? isDark
                        ? 'rgba(214, 179, 100, 0.56)'
                        : colors.primary
                      : cardBorder,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.categoryText,
                    {
                      color: active
                        ? isDark
                          ? darkGold
                          : colors.onPrimary
                        : colors.textSecondary,
                    },
                  ]}
                >
                  {category}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Available Recordings */}
      <View
        style={[
          styles.recordingsHeading,
          {
            borderBottomColor: isDark
              ? 'rgba(214, 179, 100, 0.18)'
              : colors.borderSubtle,
          },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: colors.heading }]}>
          Available Recordings
        </Text>
        <Text style={[styles.caption, { color: colors.muted }]}>
          {filteredBanis.length} recordings
        </Text>
      </View>

      {Boolean(catalogError) && (
        <Text style={[styles.errorText, { color: colors.error }]}>
          {catalogError}
        </Text>
      )}
    </View>
  );

  const renderItem = ({ item }) => {
    const isActive = currentTrack?.slug === item.slug;
    const isTrackPlaying = isActive && isPlaying;
    const unavailable = !item.is_available;

    return (
      <Pressable
        testID={`audio-track-${item.slug}`}
        accessibilityRole="button"
        accessibilityLabel={`${isTrackPlaying ? 'Pause' : 'Play'} ${item.english_name || item.title}`}
        accessibilityState={{ disabled: unavailable }}
        disabled={unavailable}
        onPress={() => handlePlayToggle(item)}
        style={({ pressed }) => [
          styles.trackCard,
          !isDark && styles.lightCardShadow,
          {
            backgroundColor: isActive
              ? colors.surfaceHover
              : pressed
                ? colors.surfaceHover
                : colors.surface,
            borderColor: isActive
              ? themeAccent
              : cardBorder,
            opacity: unavailable ? 0.55 : 1,
          },
        ]}
      >
        {/* Play Control */}
        <View
          style={[
            styles.playButton,
            {
              backgroundColor: isActive
                ? primaryAccent
                : isDark
                  ? 'rgba(214, 179, 100, 0.14)'
                  : colors.primary,
              borderColor: isDark
                ? 'rgba(214, 179, 100, 0.52)'
                : 'transparent',
              borderWidth: isDark ? 1 : 0,
            },
          ]}
        >
          {isTrackPlaying ? (
            <IconPause
              size={19}
              color={isActive ? primaryFg : isDark ? darkGold : colors.onPrimary}
            />
          ) : (
            <IconPlay
              size={19}
              color={isActive ? primaryFg : isDark ? darkGold : colors.onPrimary}
            />
          )}
        </View>

        {/* Track Information */}
        <View style={styles.trackDetails}>
          <View style={styles.trackMetadata}>
            <Text style={[styles.trackCategory, { color: themeAccent }]}>
              {item.category || item.categoryType}
            </Text>

            {isActive && (
              <Text style={[styles.activeLabel, { color: themeAccent }]}>
                {isTrackPlaying ? 'PLAYING' : 'PAUSED'}
              </Text>
            )}
          </View>

          <Text
            style={[styles.punjabiTitle, { color: colors.scripture }]}
            numberOfLines={2}
          >
            {item.punjabi_name || item.gurmukhi_title || item.english_name}
          </Text>

          <Text
            style={[styles.englishTitle, { color: colors.text }]}
            numberOfLines={1}
          >
            {item.english_name || item.title}
          </Text>

          {Boolean(item.author) && (
            <Text
              style={[
                styles.authorText,
                { color: isDark ? colors.textSecondary : colors.accent },
              ]}
            >
              {item.author}
            </Text>
          )}

          {Boolean(item.description) && (
            <Text
              style={[styles.description, { color: colors.textSecondary }]}
              numberOfLines={2}
            >
              {item.description}
            </Text>
          )}
        </View>

        {/* Duration */}
        <View
          style={[
            styles.durationPill,
            {
              backgroundColor: isDark ? '#081C38' : colors.surface_2,
              borderColor: isDark
                ? 'rgba(214, 179, 100, 0.24)'
                : colors.border,
            },
          ]}
        >
          <Text style={[styles.duration, { color: colors.textSecondary }]}>
            {formatAudioTime(item.duration_seconds)}
          </Text>
        </View>
      </Pressable>
    );
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <FlatList
        data={filteredBanis}
        keyExtractor={(item) => String(item.slug || item.id)}
        renderItem={renderItem}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={
          <EmptyState
            icon={IconHeadphones}
            title="No audio recordings found"
            message="Try clearing your search or choosing All Banis."
            actionLabel="Show All Banis"
            onAction={() => {
              setSearchQuery('');
              setSelectedCategory('All Banis');
            }}
          />
        }
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },

  lightCardShadow: {
    elevation: 2,
    shadowColor: '#162D24',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },

  listContent: {
    padding: SPACING.base,
    paddingBottom: 130,
  },

  headerContainer: {
    gap: SPACING.xl,
    marginBottom: SPACING.lg,
  },

  headingSection: {
    alignItems: 'center',
    gap: SPACING.sm,
    paddingVertical: SPACING.md,
  },

  eyebrow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: RADII.full,
  },

  eyebrowText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 10,
    letterSpacing: 0.7,
  },

  pageTitle: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 29,
    textAlign: 'center',
  },

  pageSubtitle: {
    fontFamily: FONTS.uiRegular,
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 310,
  },

  section: {
    gap: SPACING.sm,
  },

  sectionHeadingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  sectionTitle: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 18,
  },

  caption: {
    fontFamily: FONTS.uiRegular,
    fontSize: 11,
  },

  nowPlaying: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.md,
    borderWidth: 1,
    borderRadius: RADII.lg,
    gap: SPACING.md,
  },

  nowPlayingIcon: {
    width: 45,
    height: 45,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },

  nowPlayingDetails: {
    flex: 1,
    gap: 3,
  },

  nowPlayingName: {
    fontFamily: FONTS.gurbaniSemiBold,
    fontSize: 16,
  },

  activeLabel: {
    fontFamily: FONTS.uiBold,
    fontSize: 9,
    letterSpacing: 0.6,
  },

  countBadge: {
    minWidth: 30,
    height: 30,
    borderRadius: RADII.full,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
  },

  countText: {
    fontFamily: FONTS.uiBold,
    fontSize: 12,
  },

  searchBar: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    gap: SPACING.sm,
    borderWidth: 1,
    borderRadius: RADII.md,
  },

  searchInput: {
    flex: 1,
    fontFamily: FONTS.uiRegular,
    fontSize: 13,
    paddingVertical: 0,
  },

  categoriesRow: {
    gap: SPACING.sm,
    paddingVertical: 3,
  },

  categoryButton: {
    borderWidth: 1,
    borderRadius: RADII.full,
    paddingHorizontal: SPACING.md,
    paddingVertical: 8,
  },

  categoryText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12,
  },

  recordingsHeading: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: SPACING.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: SPACING.sm,
  },

  errorText: {
    fontFamily: FONTS.uiRegular,
    fontSize: 12,
    lineHeight: 18,
  },

  trackCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    borderWidth: 1,
    borderRadius: RADII.xl,
    gap: SPACING.md,
  },

  playButton: {
    width: 43,
    height: 43,
    borderRadius: RADII.full,
    alignItems: 'center',
    justifyContent: 'center',
  },

  trackDetails: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },

  trackMetadata: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },

  trackCategory: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 10,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },

  punjabiTitle: {
    fontFamily: FONTS.gurbaniSemiBold,
    fontSize: 19,
    lineHeight: 29,
  },

  englishTitle: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 13,
  },

  authorText: {
    fontFamily: FONTS.uiMedium,
    fontSize: 11,
  },

  description: {
    fontFamily: FONTS.uiRegular,
    fontSize: 11,
    lineHeight: 16,
  },

  durationPill: {
    borderWidth: 1,
    borderRadius: RADII.full,
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignSelf: 'flex-start',
    marginTop: 2,
  },

  duration: {
    fontFamily: FONTS.uiMedium,
    fontSize: 10.5,
  },
});

export default AudioLibraryScreen;
