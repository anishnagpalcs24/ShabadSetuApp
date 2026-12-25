import React, { useCallback, useEffect, useState } from 'react';
import {
  BackHandler,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { showInterstitialAd } from '../ads/InterstitialAdManager';
import {
  extractYouTubeVideoId,
  getYouTubeThumbnailUrl,
} from './LiveStreamPlayerScreen';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';

import { useUserPreferences } from '../context/UserPreferencesContext';
import { useNotifications } from '../context/NotificationContext';
import { LiveKirtanCard } from '../components/LiveKirtanCard';
import AdBanner from '../ads/AdBanner';
import { fetchTodayHukamnama } from '../services/hukamnamaApi';
import {
  getBookmarks,
  getNotes,
  getReadingHistory,
} from '../services/libraryStorage';
import {
  getSehajPaathStats,
  loadSehajPaathState,
} from '../services/sehajPaathStorage';
import {
  IconArrowRight,
  IconBarChart,
  IconBell,
  IconBookOpen,
  IconBookmark,
  IconCalendar,
  IconChevronRight,
  IconEkOankar,
  IconHeart,
  IconMenu,
  IconMoon,
  IconNote,
  IconPlay,
  IconSearch,
  IconSettings,
  IconSun,
} from '../components/Icons';
import { FONTS, RADII, SPACING } from '../theme/tokens';

const sanctuaryImage = require('../assets/images/hero-sanctuary.jpg');
const pothiSahibImage = require('../assets/images/pothi-sahib-card.jpg');
const gfxGurbani = require('../assets/images/gfx-gurbani.jpg');
const gfxNitnem = require('../assets/images/gfx-nitnem.jpg');
const gfxGutka = require('../assets/images/gfx-gutka.jpg');
const gfxAudio = require('../assets/images/gfx-audio.jpg');

const GraphicMedallion = ({ source, size, radius, isDark }) => (
  <View
    style={[
      styles.medallionBezel,
      {
        width: size,
        height: size,
        borderRadius: radius,
        backgroundColor: isDark
          ? 'rgba(214, 179, 100, 0.14)'
          : '#FBF7EE',
        borderColor: isDark
          ? 'rgba(214, 179, 100, 0.48)'
          : 'rgba(158, 115, 48, 0.38)',
      },
    ]}
  >
    <View
      style={[
        styles.medallionInnerClip,
        {
          borderRadius: Math.max(8, radius - 3),
          borderColor: isDark
            ? 'rgba(158, 115, 48, 0.22)'
            : 'rgba(158, 115, 48, 0.26)',
        },
      ]}
    >
      <Image
        source={source}
        resizeMode="cover"
        style={styles.graphicThumbFill}
        accessibilityIgnoresInvertColors
      />
    </View>
  </View>
);

const EXPLORE_CARD_WIDTH = 164;
const PROGRESS_RING_SIZE = 46;
const PROGRESS_RING_STROKE = 3.5;
const PROGRESS_RING_RADIUS = (PROGRESS_RING_SIZE - PROGRESS_RING_STROKE) / 2;
const PROGRESS_RING_CIRCUMFERENCE = 2 * Math.PI * PROGRESS_RING_RADIUS;

const SectionLabel = ({
  title,
  colors,
  isDark,
  rightLabel,
  onRightPress,
  rightLabelColor,
}) => (
  <View style={styles.sectionHeaderRow}>
    <View style={styles.sectionTitleGroup}>
      <Text
        style={[
          styles.sectionLabel,
          { color: isDark ? colors.textSecondary : '#3A4F45' },
        ]}
      >
        {title}
      </Text>
      <View
        style={[
          styles.sectionAccentBar,
          {
            backgroundColor: isDark
              ? colors.accentGold || '#D6B364'
              : colors.accent || '#9E7330',
          },
        ]}
      />
    </View>
    {Boolean(rightLabel) && (
      <Pressable
        accessibilityRole="button"
        onPress={onRightPress}
        hitSlop={8}
        style={styles.sectionHeaderAction}
      >
        <Text
          style={[
            styles.sectionActionText,
            {
              color:
                rightLabelColor ||
                (isDark ? colors.accentGold || '#D6B364' : colors.accent),
            },
          ]}
        >
          {rightLabel}
        </Text>
        <IconArrowRight
          size={13}
          color={
            rightLabelColor ||
            (isDark ? colors.accentGold || '#D6B364' : colors.accent)
          }
        />
      </Pressable>
    )}
  </View>
);

export const HomeScreen = ({ navigation }) => {
  const { colors, isDark, toggleTheme } = useUserPreferences();
  const insets = useSafeAreaInsets();

  const [menuVisible, setMenuVisible] = useState(false);
  const [lastReading, setLastReading] = useState(null);
  const [libraryCounts, setLibraryCounts] = useState({
    bookmarks: 0,
    notes: 0,
  });
  const [dashboardError, setDashboardError] = useState('');
  const [quickSearch, setQuickSearch] = useState('');
  const [hukamnamaPreview, setHukamnamaPreview] = useState(null);
  const [sehajStats, setSehajStats] = useState(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      Promise.all([
        getReadingHistory(),
        getBookmarks(),
        getNotes(),
        loadSehajPaathState(),
      ])
        .then(([history, bookmarks, notes, paathState]) => {
          if (!active) return;

          setLastReading(Array.isArray(history) ? history[0] || null : null);
          setLibraryCounts({
            bookmarks: Array.isArray(bookmarks) ? bookmarks.length : 0,
            notes: Array.isArray(notes) ? notes.length : 0,
          });
          setSehajStats(getSehajPaathStats(paathState));
          setDashboardError('');
        })
        .catch(() => {
          if (active) {
            setDashboardError('Some saved Home data could not be loaded.');
          }
        });

      return () => {
        active = false;
      };
    }, []),
  );

  useEffect(() => {
    let active = true;
    fetchTodayHukamnama()
      .then(data => {
        if (active && data) {
          setHukamnamaPreview(data);
        }
      })
      .catch(() => {
        // Silent fallback on Home: full online error & retry UI live inside HukamnamaScreen
      });
    return () => {
      active = false;
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (menuVisible) {
          setMenuVisible(false);
          return true;
        }
        return false;
      });
      return () => sub.remove();
    }, [menuVisible]),
  );

  const navigateToBani = useCallback(
    baniId => {
      navigation.navigate('Nitnem', {
        screen: 'BaniReader',
        params: { baniId },
      });
    },
    [navigation],
  );

  const openReading = () => {
    if (lastReading?.pageNumber) {
      navigation.navigate('ReaderTab', {
        source: lastReading.source || 'G',
        ang: Number(lastReading.pageNumber),
      });
    } else if (lastReading?.baniId) {
      navigateToBani(Number(lastReading.baniId));
    } else {
      navigation.navigate('ReaderTab', {
        source: 'G',
        ang: 1,
      });
    }
  };

  const submitQuickSearch = () => {
    const query = quickSearch.trim();

    if (!query) {
      navigation.navigate('SearchTab');
      return;
    }

    const ang = Number(query);
    if (/^\d+$/.test(query) && ang >= 1 && ang <= 1430) {
      navigation.navigate('ReaderTab', {
        source: 'G',
        ang,
      });
      return;
    }

    navigation.navigate('SearchTab', {
      q: query,
      fromHomeNonce: Date.now(),
    });
  };

  const exploreItems = [
    {
      id: 'gurbani',
      graphic: gfxGurbani,
      title: 'Gurbani',
      subtitle: 'Read Sri Guru Granth Sahib Ji',
      onPress: () =>
        navigation.navigate('ReaderTab', {
          source: 'G',
          ang: 1,
        }),
    },

    {
      id: 'nitnem',
      graphic: gfxNitnem,
      title: 'Nitnem',
      subtitle: 'Daily prayers for disciplined life',
      onPress: () =>
        navigation.navigate('Nitnem', {
          screen: 'Nitnem',
        }),
    },

    {
      id: 'gutka',
      graphic: gfxGutka,
      title: 'Sundar Gutka',
      subtitle: 'Essential bani collection in one place',
      onPress: () => navigation.navigate('SundarGutkaTab'),
    },
    {
      id: 'audio',
      graphic: gfxAudio,
      title: 'Audio Paath',
      subtitle: 'Listen to selected banis with focus',
      onPress: () => showInterstitialAd(() => navigation.navigate('AudioTab')),
    },
  ];

  const discoverItems = [
    {
      id: 'simran',
      icon: IconEkOankar,
      title: 'Waheguru Simran',
      subtitle: 'Open your daily reflection counter',
      onPress: () => navigation.navigate('SimranCounter'),
    },
    {
      id: 'progress',
      icon: IconBarChart,
      title: 'My Progress',
      subtitle:
        sehajStats && sehajStats.completedCount > 0
          ? `${sehajStats.completedCount.toLocaleString()} / 1,430 Angs · ${sehajStats.percentage}%`
          : 'Start or track 1,430 Angs',
      onPress: () =>
        showInterstitialAd(() => navigation.navigate('Progress')),
    },
    {
      id: 'library',
      icon: IconBookmark,
      title: 'My Library',
      subtitle: `${libraryCounts.bookmarks} bookmarks · ${libraryCounts.notes} notes`,
      onPress: () => showInterstitialAd(() => navigation.navigate('Library')),
    },
  ];

  const menuRoutes = [
    { label: 'Notifications', icon: IconBell, route: 'Notifications' },
    { label: 'Daily Hukamnama', icon: IconBookOpen, route: 'Hukamnama' },
    { label: 'Seva', icon: IconHeart, route: 'Seva' },
    { label: 'My Library', icon: IconBookmark, route: 'Library' },
    { label: 'Sehaj Paath Tracker', icon: IconCalendar, route: 'Progress' },
    { label: 'Settings', icon: IconSettings, route: 'Settings' },
    { label: 'Feedback & Support', icon: IconNote, route: 'Feedback' },
  ];

  const {
    unreadCount,
    runtimeConfig,
    publishedContent,
    activeLiveStreams,
  } = useNotifications();
  const activeMaintenance = runtimeConfig?.maintenance_banner;
  const topAnnouncement = Array.isArray(publishedContent)
    ? publishedContent[0]
    : null;
  const featuredLiveStream = Array.isArray(activeLiveStreams)
    ? activeLiveStreams.find(s => s.status === 'live' && s.is_featured !== false) ||
      activeLiveStreams.find(s => s.status === 'live') ||
      activeLiveStreams[0] ||
      null
    : null;

  const lightElevation = !isDark ? styles.lightElevation : null;
  const darkGold = colors.accentGold || '#D6B364';
  const themeAccentGold = isDark ? darkGold : colors.accent || '#9E7330';
  const cardGoldBorder = isDark
    ? 'rgba(214, 179, 100, 0.28)'
    : 'rgba(158, 115, 48, 0.26)';

  const rawSehajPct = Math.min(
    100,
    Math.max(0, Number(sehajStats?.percentage || 0)),
  );
  const sehajDisplayPct =
    rawSehajPct > 0 && rawSehajPct < 1
      ? `${Number(rawSehajPct.toFixed(1))}%`
      : `${Math.round(rawSehajPct)}%`;
  const ringArcPct = rawSehajPct > 0 ? Math.max(3, rawSehajPct) : 0;
  const progressRingOffset =
    PROGRESS_RING_CIRCUMFERENCE * (1 - ringArcPct / 100);

  const rawLastAngPct = lastReading?.pageNumber
    ? Math.min(
        100,
        Math.max(0, (Number(lastReading.pageNumber) / 1430) * 100),
      )
    : 0;
  const paathProgressBarPct =
    sehajStats?.completedCount > 0
      ? ringArcPct
      : rawLastAngPct > 0
      ? Math.max(3, rawLastAngPct)
      : 0;
  const paathDisplayPct =
    sehajStats?.completedCount > 0
      ? sehajDisplayPct
      : rawLastAngPct > 0 && rawLastAngPct < 1
      ? `${Number(rawLastAngPct.toFixed(1))}%`
      : `${Math.round(rawLastAngPct)}%`;

  return (
    <SafeAreaView
      edges={[]}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={[styles.flexOne, { backgroundColor: colors.background }]}
        contentContainerStyle={[
          styles.content,
          Platform.OS === 'ios' && {
            paddingBottom: Math.max(insets.bottom, 10) + 92,
          },
        ]}
      >
        {/* ============================================ */}
        {/* 1. TOP HERO — Edge-to-Edge Golden Temple */}
        {/* ============================================ */}
        <View style={[styles.hero, { backgroundColor: colors.background }]}>
          <Image
            source={sanctuaryImage}
            resizeMode="cover"
            style={styles.heroImage}
            accessibilityLabel="Sri Harmandir Sahib"
          />

          <Svg
            pointerEvents="none"
            width="100%"
            height={78}
            style={styles.heroBottomFade}
          >
            <Defs>
              <LinearGradient
                id="homeHeroFadeBottom"
                x1="0%"
                y1="0%"
                x2="0%"
                y2="100%"
              >
                <Stop
                  offset="0%"
                  stopColor={colors.background}
                  stopOpacity={0}
                />
                <Stop
                  offset="100%"
                  stopColor={colors.background}
                  stopOpacity={1}
                />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#homeHeroFadeBottom)" />
          </Svg>

          {/* Subtle top vignette for status bar & menu contrast */}
          <Svg
            pointerEvents="none"
            width="100%"
            height={88}
            style={styles.heroTopFade}
          >
            <Defs>
              <LinearGradient
                id="homeHeroFadeTop"
                x1="0%"
                y1="0%"
                x2="0%"
                y2="100%"
              >
                <Stop
                  offset="0%"
                  stopColor={colors.heroStart}
                  stopOpacity={0.5}
                />
                <Stop
                  offset="100%"
                  stopColor={colors.heroStart}
                  stopOpacity={0}
                />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#homeHeroFadeTop)" />
          </Svg>

          {/* Notification Bell Icon Immediately Left of Menu Icon */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              unreadCount > 0
                ? `Notifications, ${unreadCount} unread`
                : 'Notifications'
            }
            onPress={() => navigation.navigate('Notifications')}
            style={({ pressed }) => [
              styles.heroBellButton,
              lightElevation,
              {
                top: Math.max(insets.top, SPACING.sm) + 6,
                backgroundColor: isDark
                  ? 'rgba(10, 33, 66, 0.84)'
                  : 'rgba(255, 254, 250, 0.94)',
                borderColor: isDark
                  ? 'rgba(214, 179, 100, 0.42)'
                  : 'rgba(158, 115, 48, 0.32)',
                opacity: pressed ? 0.82 : 1,
              },
            ]}
          >
            <IconBell
              size={19}
              color={isDark ? colors.text : colors.primary}
            />
            {unreadCount > 0 ? (
              <View
                style={[
                  styles.bellBadge,
                  {
                    backgroundColor: themeAccentGold,
                    borderColor: isDark ? '#0A2142' : '#FFFFFF',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.bellBadgeText,
                    { color: isDark ? '#06162E' : '#FFFFFF' },
                  ]}
                >
                  {unreadCount > 9 ? '9+' : String(unreadCount)}
                </Text>
              </View>
            ) : null}
          </Pressable>

          {/* Single Three-Line Menu Icon Top-Right */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open menu"
            onPress={() => setMenuVisible(true)}
            style={({ pressed }) => [
              styles.heroMenuButton,
              lightElevation,
              {
                top: Math.max(insets.top, SPACING.sm) + 6,
                backgroundColor: isDark
                  ? 'rgba(10, 33, 66, 0.84)'
                  : 'rgba(255, 254, 250, 0.94)',
                borderColor: isDark
                  ? 'rgba(214, 179, 100, 0.42)'
                  : 'rgba(158, 115, 48, 0.32)',
                opacity: pressed ? 0.82 : 1,
              },
            ]}
          >
            <IconMenu
              size={20}
              color={isDark ? colors.text : colors.primary}
            />
          </Pressable>
        </View>

        <View style={styles.sectionsStack}>
          {activeMaintenance?.enabled && activeMaintenance?.message ? (
            <View
              style={[
                styles.adminNoticeCard,
                {
                  backgroundColor: isDark
                    ? colors.surface_2 || colors.surface
                    : colors.surfaceWarm || '#FBF8F0',
                  borderColor: colors.accentGold || colors.accent,
                },
              ]}
            >
              {activeMaintenance.title ? (
                <Text
                  style={[
                    styles.adminNoticeTitle,
                    { color: colors.heading || colors.text },
                  ]}
                >
                  {activeMaintenance.title}
                </Text>
              ) : null}
              <Text
                style={[
                  styles.adminNoticeBody,
                  { color: colors.textSecondary },
                ]}
              >
                {activeMaintenance.message}
              </Text>
            </View>
          ) : topAnnouncement ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                if (topAnnouncement.action_route) {
                  navigation.navigate(topAnnouncement.action_route);
                } else {
                  navigation.navigate('Notifications');
                }
              }}
              style={({ pressed }) => [
                styles.adminNoticeCard,
                {
                  backgroundColor: isDark
                    ? colors.surface_2 || colors.surface
                    : colors.surfaceWarm || '#FBF8F0',
                  borderColor: colors.borderSubtle || colors.border,
                  opacity: pressed ? 0.86 : 1,
                },
              ]}
            >
              <Text
                style={[
                  styles.adminNoticeTitle,
                  { color: colors.heading || colors.text },
                ]}
              >
                {topAnnouncement.title}
              </Text>
              {topAnnouncement.body ? (
                <Text
                  numberOfLines={2}
                  style={[
                    styles.adminNoticeBody,
                    { color: colors.textSecondary },
                  ]}
                >
                  {topAnnouncement.body}
                </Text>
              ) : null}
            </Pressable>
          ) : null}
          {/* ============================================ */}
          {/* 2. LIVE KIRTAN (Surface: #0A2142 / #FFFFFF) */}
          {/* ============================================ */}
          <View style={styles.sectionBlock}>
            <SectionLabel title="LIVE KIRTAN" colors={colors} isDark={isDark} />
            <LiveKirtanCard colors={colors} />
          </View>

          {featuredLiveStream ? (
            <View style={styles.sectionBlock}>
              <SectionLabel
                title={
                  featuredLiveStream.status === 'live'
                    ? 'SPECIAL LIVE STREAM'
                    : 'UPCOMING LIVE STREAM'
                }
                colors={colors}
                isDark={isDark}
              />
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  navigation.navigate('LiveStreamPlayer', {
                    stream: featuredLiveStream,
                  });
                }}
                style={({ pressed }) => [
                  styles.ytStreamCard,
                  lightElevation,
                  {
                    backgroundColor: colors.surface,
                    borderColor:
                      featuredLiveStream.status === 'live'
                        ? '#E85D3F'
                        : cardGoldBorder,
                    opacity: pressed ? 0.88 : 1,
                  },
                ]}
              >
                {(() => {
                  const thumbUri =
                    featuredLiveStream.thumbnail_url ||
                    getYouTubeThumbnailUrl(
                      featuredLiveStream.youtube_video_id ||
                        extractYouTubeVideoId(featuredLiveStream.youtube_url),
                    );
                  return thumbUri ? (
                    <Image
                      source={{ uri: thumbUri }}
                      resizeMode="cover"
                      style={styles.ytStreamThumb}
                    />
                  ) : null;
                })()}
                <View style={styles.ytStreamBody}>
                  <View style={styles.ytStreamBadgeRow}>
                    <View
                      style={[
                        styles.ytStreamBadge,
                        {
                          backgroundColor:
                            featuredLiveStream.status === 'live'
                              ? '#E85D3F'
                              : isDark
                              ? 'rgba(214, 179, 100, 0.2)'
                              : 'rgba(158, 115, 48, 0.14)',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.ytStreamBadgeText,
                          {
                            color:
                              featuredLiveStream.status === 'live'
                                ? '#FFFFFF'
                                : themeAccentGold,
                          },
                        ]}
                      >
                        {featuredLiveStream.status === 'live'
                          ? 'LIVE NOW'
                          : 'SCHEDULED'}
                      </Text>
                    </View>
                  </View>
                  <Text
                    numberOfLines={2}
                    style={[
                      styles.ytStreamTitle,
                      { color: colors.heading || colors.text },
                    ]}
                  >
                    {featuredLiveStream.title}
                  </Text>
                  {featuredLiveStream.description ? (
                    <Text
                      numberOfLines={2}
                      style={[
                        styles.ytStreamDesc,
                        { color: colors.textSecondary },
                      ]}
                    >
                      {featuredLiveStream.description}
                    </Text>
                  ) : null}
                  <Text
                    style={[styles.ytStreamCta, { color: themeAccentGold }]}
                  >
                    {featuredLiveStream.status === 'live'
                      ? 'Watch Live in App →'
                      : 'View Stream in App →'}
                  </Text>
                </View>
              </Pressable>
            </View>
          ) : null}

          {/* ============================================ */}
          {/* 3. FIND GURBANI (Luxury Pill Surface) */}
          {/* ============================================ */}
          <View style={styles.sectionBlock}>
            <SectionLabel
              title="FIND GURBANI"
              colors={colors}
              isDark={isDark}
              rightLabel="Advanced"
              rightLabelColor={themeAccentGold}
              onRightPress={() => navigation.navigate('SearchTab')}
            />
            <View
              style={[
                styles.searchFieldWrap,
                lightElevation,
                {
                  backgroundColor: isDark
                    ? colors.surface
                    : colors.searchInputBackground,
                  borderColor: cardGoldBorder,
                },
              ]}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Search Gurbani"
                onPress={submitQuickSearch}
                hitSlop={8}
                style={styles.searchLeadingBtn}
              >
                <IconSearch size={19} color={themeAccentGold} />
              </Pressable>

              <TextInput
                value={quickSearch}
                onChangeText={setQuickSearch}
                onSubmitEditing={submitQuickSearch}
                returnKeyType="search"
                placeholder="Search Gurbani, Ang (1–1430) or Shabad"
                placeholderTextColor={colors.muted}
                style={[styles.searchTextInput, { color: colors.text }]}
              />

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Go to search"
                onPress={submitQuickSearch}
                style={({ pressed }) => [
                  styles.searchSubmitBtn,
                  {
                    backgroundColor: isDark ? darkGold : colors.primary,
                    borderWidth: isDark ? 0 : 1,
                    borderColor: isDark
                      ? 'transparent'
                      : 'rgba(158, 115, 48, 0.45)',
                    opacity: pressed ? 0.82 : 1,
                  },
                ]}
              >
                <IconArrowRight
                  size={16}
                  color={isDark ? colors.heroStart || '#06162E' : '#F2D68B'}
                />
              </Pressable>
            </View>
          </View>

          {/* ============================================ */}
          {/* 5. DAILY HUKAMNAMA (Image Card + Seamless Gradient) */}
          {/* ============================================ */}
          <View style={styles.sectionBlock}>
            <SectionLabel title="DAILY HUKAMNAMA" colors={colors} isDark={isDark} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open Today's Hukamnama"
              onPress={() =>
                showInterstitialAd(() =>
                  navigation.navigate(
                    'Hukamnama',
                    hukamnamaPreview
                      ? { prefetchedHukamnama: hukamnamaPreview }
                      : undefined,
                  ),
                )
              }
              style={({ pressed }) => [
                styles.hukamCard,
                lightElevation,
                {
                  borderColor: pressed
                    ? themeAccentGold
                    : isDark
                    ? 'rgba(214, 179, 100, 0.36)'
                    : 'rgba(158, 115, 48, 0.38)',
                  opacity: pressed ? 0.92 : 1,
                },
              ]}
            >
              <View style={styles.hukamCardInner}>
                <Image
                  source={sanctuaryImage}
                  resizeMode="cover"
                  style={styles.hukamBgImage}
                />

                <Svg
                  pointerEvents="none"
                  width="100%"
                  height="100%"
                  style={StyleSheet.absoluteFill}
                >
                  <Defs>
                    <LinearGradient
                      id="hukamSmoothVignette"
                      x1="0%"
                      y1="0%"
                      x2="0%"
                      y2="100%"
                    >
                      <Stop
                        offset="0%"
                        stopColor={isDark ? colors.heroStart : '#112E24'}
                        stopOpacity={0.72}
                      />
                      <Stop
                        offset="55%"
                        stopColor={isDark ? colors.heroStart : '#112E24'}
                        stopOpacity={0.82}
                      />
                      <Stop
                        offset="100%"
                        stopColor={isDark ? '#041022' : '#0A2018'}
                        stopOpacity={0.94}
                      />
                    </LinearGradient>
                  </Defs>
                  <Rect
                    width="100%"
                    height="100%"
                    fill="url(#hukamSmoothVignette)"
                  />
                </Svg>

                <View style={styles.hukamForeground}>
                  {/* Top Pill Row */}
                  <View style={styles.hukamTopRow}>
                    <View
                      style={[
                        styles.hukamBadge,
                        {
                          backgroundColor:
                            colors.accentGoldSoft || colors.accentSoft,
                          borderColor: colors.accentGold || colors.accent,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.hukamBadgeText,
                          { color: colors.accentGold || colors.accent },
                        ]}
                      >
                        TODAY&apos;S HUKAMNAMA
                      </Text>
                    </View>

                    {Boolean(hukamnamaPreview?.ang) && (
                      <View style={styles.hukamAngPill}>
                        <Text style={styles.hukamAngText}>
                          Ang {hukamnamaPreview.ang}
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Center Reading / Intro */}
                  <View style={styles.hukamBody}>
                    {hukamnamaPreview?.previewVerse?.verse ? (
                      <>
                        <Text numberOfLines={2} style={styles.hukamGurmukhi}>
                          {hukamnamaPreview.previewVerse.verse}
                        </Text>
                        <Text numberOfLines={1} style={styles.hukamMetaLine}>
                          {[
                            hukamnamaPreview.date?.gregorianLabel,
                            hukamnamaPreview.raag,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </Text>
                      </>
                    ) : (
                      <>
                        <Text style={styles.hukamHeading}>
                          Today&apos;s Hukamnama
                        </Text>
                        <Text style={styles.hukamSubtext}>
                          Sri Guru Granth Sahib Ji · Read today&apos;s sacred
                          Mukhwak from Sri Harmandir Sahib
                        </Text>
                      </>
                    )}
                  </View>

                  {/* Footer Action */}
                  <View style={styles.hukamFooter}>
                    <Text style={styles.hukamFooterLocation}>
                      Sri Harmandir Sahib · Amritsar
                    </Text>
                    <View style={styles.hukamReadAction}>
                      <Text
                        style={[
                          styles.hukamReadText,
                          { color: colors.accentGold || colors.accent },
                        ]}
                      >
                        Read Hukamnama
                      </Text>
                      <IconArrowRight
                        size={15}
                        color={colors.accentGold || colors.accent}
                      />
                    </View>
                  </View>
                </View>
              </View>
            </Pressable>
          </View>

          {/* ============================================ */}
          {/* 4. EXPLORE (Uniform Carousel: #0A2142) */}
          {/* ============================================ */}
          <View style={styles.sectionBlock}>
            <SectionLabel title="EXPLORE" colors={colors} isDark={isDark} />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              decelerationRate="fast"
              snapToInterval={EXPLORE_CARD_WIDTH + SPACING.md}
              snapToAlignment="start"
              contentContainerStyle={styles.carouselTrack}
            >
              {exploreItems.map(item => {
                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    onPress={item.onPress}
                    style={({ pressed }) => [
                      styles.exploreCard,
                      lightElevation,
                      {
                        backgroundColor: colors.surface,
                        borderColor: pressed
                          ? themeAccentGold
                          : cardGoldBorder,
                        opacity: pressed ? 0.88 : 1,
                      },
                    ]}
                  >
                    <Svg
                      pointerEvents="none"
                      width="100%"
                      height="100%"
                      style={StyleSheet.absoluteFill}
                    >
                      <Defs>
                        <LinearGradient
                          id={`exploreSheen-${item.id}`}
                          x1="0%"
                          y1="0%"
                          x2="100%"
                          y2="100%"
                        >
                          <Stop
                            offset="0%"
                            stopColor={isDark ? themeAccentGold : '#D9BE87'}
                            stopOpacity={isDark ? 0.11 : 0.16}
                          />
                          <Stop
                            offset="60%"
                            stopColor={colors.surface}
                            stopOpacity={0}
                          />
                        </LinearGradient>
                      </Defs>
                      <Rect
                        width="100%"
                        height="100%"
                        fill={`url(#exploreSheen-${item.id})`}
                      />
                    </Svg>

                    <View style={styles.exploreCardHeaderRow}>
                      <GraphicMedallion
                        source={item.graphic}
                        size={54}
                        radius={16}
                        isDark={isDark}
                      />
                      <IconChevronRight size={15} color={themeAccentGold} />
                    </View>

                    <View style={styles.exploreTextGroup}>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.exploreTitle,
                          { color: colors.heading || colors.text },
                        ]}
                      >
                        {item.title}
                      </Text>
                      <Text
                        numberOfLines={2}
                        style={[
                          styles.exploreSubtitle,
                          { color: colors.textSecondary },
                        ]}
                      >
                        {item.subtitle}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          {/* ============================================ */}
          {/* 6. CONTINUE YOUR PAATH (Golden Sanctuary Card in Light & Dark) */}
          {/* ============================================ */}
          <View style={styles.sectionBlock}>
            <SectionLabel
              title="CONTINUE YOUR PAATH"
              colors={colors}
              isDark={isDark}
            />
            <Pressable
              accessibilityRole="button"
              onPress={openReading}
              style={({ pressed }) => [
                styles.resumeFeatureCard,
                !isDark && styles.resumeFeatureCardLight,
                lightElevation,
                {
                  backgroundColor: colors.surface,
                  borderColor: pressed
                    ? themeAccentGold
                    : isDark
                    ? 'rgba(214, 179, 100, 0.48)'
                    : 'rgba(158, 115, 48, 0.34)',
                  opacity: pressed ? 0.9 : 1,
                },
              ]}
            >
              <Svg
                pointerEvents="none"
                width="100%"
                height="100%"
                style={StyleSheet.absoluteFill}
              >
                <Defs>
                  <LinearGradient
                    id="resumeGoldSweep"
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="100%"
                  >
                    <Stop
                      offset="0%"
                      stopColor={isDark ? themeAccentGold : '#DFC58E'}
                      stopOpacity={isDark ? 0.14 : 0.14}
                    />
                    <Stop
                      offset="45%"
                      stopColor={colors.surface}
                      stopOpacity={0}
                    />
                    <Stop
                      offset="100%"
                      stopColor={themeAccentGold}
                      stopOpacity={isDark ? 0.09 : 0.08}
                    />
                  </LinearGradient>
                </Defs>
                <Rect
                  width="100%"
                  height="100%"
                  fill="url(#resumeGoldSweep)"
                />
              </Svg>

              <View
                style={[
                  styles.resumeThumbWrap,
                  {
                    borderWidth: isDark ? StyleSheet.hairlineWidth : 1,
                    borderColor: isDark
                      ? 'rgba(214, 179, 100, 0.34)'
                      : 'rgba(158, 115, 48, 0.42)',
                  },
                ]}
              >
                <Image
                  source={pothiSahibImage}
                  resizeMode="cover"
                  style={styles.resumeThumb}
                  accessibilityLabel="Sri Guru Granth Sahib Ji"
                />
                {isDark ? (
                  <Svg
                    pointerEvents="none"
                    width="100%"
                    height="100%"
                    style={StyleSheet.absoluteFill}
                  >
                    <Defs>
                      <LinearGradient
                        id="pothiFadeRight"
                        x1="62%"
                        y1="0%"
                        x2="100%"
                        y2="0%"
                      >
                        <Stop
                          offset="0%"
                          stopColor={colors.surface}
                          stopOpacity={0}
                        />
                        <Stop
                          offset="100%"
                          stopColor={colors.surface}
                          stopOpacity={0.92}
                        />
                      </LinearGradient>
                    </Defs>
                    <Rect
                      width="100%"
                      height="100%"
                      fill="url(#pothiFadeRight)"
                    />
                  </Svg>
                ) : null}
              </View>

              <View style={styles.resumeFeatureContent}>
                <View style={styles.resumeTitleBlock}>
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.86}
                    style={[
                      styles.resumeFeatureTitle,
                      { color: colors.heading || colors.text },
                    ]}
                  >
                    {lastReading
                      ? 'Continue where you left off'
                      : 'Begin Sri Guru Granth Sahib Ji'}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.resumeSubtitle,
                      { color: colors.textSecondary },
                    ]}
                  >
                    {lastReading
                      ? lastReading.title ||
                        lastReading.baniTitle ||
                        'Saved reading'
                      : 'Ang 1 · Open Gurbani Reader'}
                  </Text>
                </View>

                <View style={styles.resumeProgressRow}>
                    <View
                      style={[
                        styles.resumeProgressTrack,
                        {
                          backgroundColor: isDark
                            ? 'rgba(255, 255, 255, 0.14)'
                            : 'rgba(30, 70, 57, 0.10)',
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.resumeProgressFill,
                          {
                            width: `${paathProgressBarPct}%`,
                            backgroundColor: isDark
                              ? themeAccentGold
                              : colors.primary,
                          },
                        ]}
                      />
                    </View>
                  <Text
                    style={[
                      styles.resumeProgressPctText,
                      {
                        color: isDark ? colors.textSecondary : colors.primary,
                      },
                    ]}
                  >
                    {paathDisplayPct}
                  </Text>
                </View>
              </View>

              <View
                style={[
                  styles.resumePlayBtn,
                  {
                    backgroundColor: isDark ? darkGold : colors.primary,
                    borderWidth: isDark ? 0 : 1,
                    borderColor: isDark
                      ? 'transparent'
                      : 'rgba(158, 115, 48, 0.48)',
                  },
                ]}
              >
                <IconPlay
                  size={16}
                  color={
                    isDark
                      ? colors.heroStart || '#06162E'
                      : '#F2D68B'
                  }
                />
              </View>
            </Pressable>
          </View>

          {/* ============================================ */}
          {/* 7. DISCOVER (Gold-accented Dark Navy & Warm Ivory Cards) */}
          {/* ============================================ */}
          <View style={styles.sectionBlock}>
            <SectionLabel title="DISCOVER" colors={colors} isDark={isDark} />
            <View style={styles.discoverList}>
              {discoverItems.map(item => {
                const ItemIcon = item.icon;
                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    onPress={item.onPress}
                    style={({ pressed }) => [
                      styles.discoverRowCard,
                      styles.discoverFeatureCard,
                      lightElevation,
                      {
                        backgroundColor: colors.surface,
                        borderColor: pressed
                          ? themeAccentGold
                          : cardGoldBorder,
                        opacity: pressed ? 0.88 : 1,
                      },
                    ]}
                  >
                    {item.id === 'simran' ? (
                      <View
                        pointerEvents="none"
                        style={styles.discoverBgArtWrap}
                      >
                        <Image
                          source={sanctuaryImage}
                          resizeMode="cover"
                          style={[
                            styles.discoverSanctuaryBg,
                            { opacity: isDark ? 0.45 : 0.34 },
                          ]}
                        />
                        <Svg
                          width="100%"
                          height="100%"
                          style={StyleSheet.absoluteFill}
                        >
                          <Defs>
                            <LinearGradient
                              id="simranArtFade"
                              x1="0%"
                              y1="0%"
                              x2="100%"
                              y2="0%"
                            >
                              <Stop
                                offset="0%"
                                stopColor={colors.surface}
                                stopOpacity={1}
                              />
                              <Stop
                                offset="58%"
                                stopColor={colors.surface}
                                stopOpacity={isDark ? 0.72 : 0.82}
                              />
                              <Stop
                                offset="100%"
                                stopColor={colors.surface}
                                stopOpacity={isDark ? 0.38 : 0.34}
                              />
                            </LinearGradient>
                          </Defs>
                          <Rect
                            width="100%"
                            height="100%"
                            fill="url(#simranArtFade)"
                          />
                        </Svg>
                      </View>
                    ) : item.id === 'library' ? (
                      <Svg
                        pointerEvents="none"
                        width={175}
                        height="100%"
                        style={styles.discoverBgArtWrap}
                      >
                        <Defs>
                          <LinearGradient
                            id="libraryWaveGrad"
                            x1="0%"
                            y1="50%"
                            x2="100%"
                            y2="100%"
                          >
                            <Stop
                              offset="0%"
                              stopColor={themeAccentGold}
                              stopOpacity={0}
                            />
                            <Stop
                              offset="100%"
                              stopColor={themeAccentGold}
                              stopOpacity={isDark ? 0.14 : 0.16}
                            />
                          </LinearGradient>
                        </Defs>
                        <Path
                          d="M0,76 C55,70 110,48 175,8 L175,76 Z"
                          fill="url(#libraryWaveGrad)"
                        />
                        {!isDark ? (
                          <Path
                            d="M42,76 C92,66 135,44 175,24 L175,76 Z"
                            fill="rgba(30, 70, 57, 0.05)"
                          />
                        ) : null}
                      </Svg>
                    ) : null}

                    <View
                      style={[
                        styles.discoverIconBox,
                        {
                          backgroundColor: isDark
                            ? 'rgba(255, 255, 255, 0.04)'
                            : '#183D30',
                          borderColor: isDark
                            ? 'rgba(214, 179, 100, 0.28)'
                            : 'rgba(158, 115, 48, 0.50)',
                        },
                      ]}
                    >
                      <ItemIcon
                        size={19}
                        color={isDark ? darkGold : '#EDD085'}
                      />
                    </View>

                    <View style={styles.flexOne}>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.discoverTitle,
                          { color: colors.heading || colors.text },
                        ]}
                      >
                        {item.title}
                      </Text>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.discoverSubtitle,
                          { color: colors.textSecondary },
                        ]}
                      >
                        {item.subtitle}
                      </Text>
                    </View>

                    {item.id === 'progress' ? (
                      <View style={styles.progressRingBox}>
                        <Svg
                          width={PROGRESS_RING_SIZE}
                          height={PROGRESS_RING_SIZE}
                        >
                          <Circle
                            cx={PROGRESS_RING_SIZE / 2}
                            cy={PROGRESS_RING_SIZE / 2}
                            r={PROGRESS_RING_RADIUS}
                            stroke={
                              isDark
                                ? 'rgba(255, 255, 255, 0.14)'
                                : 'rgba(158, 115, 48, 0.18)'
                            }
                            strokeWidth={PROGRESS_RING_STROKE}
                            fill={
                              isDark ? 'none' : 'rgba(158, 115, 48, 0.05)'
                            }
                          />
                          <Circle
                            cx={PROGRESS_RING_SIZE / 2}
                            cy={PROGRESS_RING_SIZE / 2}
                            r={PROGRESS_RING_RADIUS}
                            stroke={isDark ? themeAccentGold : colors.primary}
                            strokeWidth={PROGRESS_RING_STROKE}
                            strokeDasharray={`${PROGRESS_RING_CIRCUMFERENCE} ${PROGRESS_RING_CIRCUMFERENCE}`}
                            strokeDashoffset={progressRingOffset}
                            strokeLinecap="round"
                            fill="none"
                            rotation="-90"
                            origin={`${PROGRESS_RING_SIZE / 2}, ${PROGRESS_RING_SIZE / 2}`}
                          />
                        </Svg>
                        <Text
                          style={[
                            styles.progressRingLabel,
                            {
                              color: isDark
                                ? colors.heading || colors.text
                                : colors.primary,
                              fontSize:
                                sehajDisplayPct.length >= 4 ? 9.5 : 10.5,
                            },
                          ]}
                        >
                          {sehajDisplayPct}
                        </Text>
                      </View>
                    ) : null}

                    <IconChevronRight
                      size={17}
                      color={themeAccentGold}
                    />
                  </Pressable>
                );
              })}
            </View>
          </View>
          {/* ============================================ */}
          {/* 8. MORE SPIRITUAL TOOLS */}
          {/* ============================================ */}
          <View style={styles.sectionBlock}>
            <SectionLabel
              title="MORE SPIRITUAL TOOLS"
              colors={colors}
              isDark={isDark}
            />

            <View style={styles.toolsRow}>
              {[
                {
                  id: 'sehaj',
                  label: 'Sehaj Paath',
                  icon: IconBookOpen,
                  onPress: () => showInterstitialAd(() => navigation.navigate('Progress')),
                },
                {
                  id: 'bookmarks',
                  label: 'Bookmarks',
                  icon: IconBookmark,
                  onPress: () =>
                    showInterstitialAd(() =>
                      navigation.navigate('Library', {
                        initialTab: 'bookmarks',
                      })
                    ),
                },
                {
                  id: 'notes',
                  label: 'Notes',
                  icon: IconNote,
                  onPress: () =>
                    showInterstitialAd(() =>
                      navigation.navigate('Library', {
                        initialTab: 'notes',
                      })
                    ),
                },
              ].map(tool => {
                const ToolIcon = tool.icon;
                return (
                  <Pressable
                    key={tool.id}
                    accessibilityRole="button"
                    onPress={tool.onPress}
                    style={({ pressed }) => [
                      styles.toolTile,
                      styles.toolFeatureTile,
                      lightElevation,
                      {
                        backgroundColor: colors.surface,
                        borderColor: pressed
                          ? themeAccentGold
                          : cardGoldBorder,
                        opacity: pressed ? 0.88 : 1,
                      },
                    ]}
                  >
                    {isDark ? (
                      <ToolIcon size={22} color={darkGold} />
                    ) : (
                      <>
                        <Svg
                          pointerEvents="none"
                          width="100%"
                          height="100%"
                          style={StyleSheet.absoluteFill}
                        >
                          <Defs>
                            <LinearGradient
                              id={`toolSheen-${tool.id}`}
                              x1="0%"
                              y1="0%"
                              x2="100%"
                              y2="100%"
                            >
                              <Stop
                                offset="0%"
                                stopColor="#D9BE87"
                                stopOpacity={0.14}
                              />
                              <Stop
                                offset="65%"
                                stopColor={colors.surface}
                                stopOpacity={0}
                              />
                            </LinearGradient>
                          </Defs>
                          <Rect
                            width="100%"
                            height="100%"
                            fill={`url(#toolSheen-${tool.id})`}
                          />
                        </Svg>
                        <View
                          style={[
                            styles.toolIconCircle,
                            {
                              backgroundColor: '#EDF4F0',
                              borderColor: 'rgba(30, 70, 57, 0.18)',
                            },
                          ]}
                        >
                          <ToolIcon size={18} color={colors.primary} />
                        </View>
                      </>
                    )}

                    <Text
                      numberOfLines={1}
                      style={[
                        styles.toolTitle,
                        !isDark && styles.toolTitleLight,
                        { color: colors.heading || colors.text },
                      ]}
                    >
                      {tool.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {Boolean(dashboardError) && (
            <Text
              accessibilityRole="alert"
              style={[styles.errorText, { color: colors.error }]}
            >
              {dashboardError}
            </Text>
          )}
        </View>
      </ScrollView>

      <AdBanner
        pinned
        style={[
          styles.pinnedAdWrap,
          !isDark && styles.pinnedAdWrapLight,
          { backgroundColor: colors.background },
          Platform.OS === 'ios' && {
            marginBottom: Math.max(insets.bottom, 10) + 74,
          },
        ]}
      />

      {/* ============================================ */}
      {/* OVERFLOW MENU MODAL */}
      {/* ============================================ */}
      <Modal
        visible={menuVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuVisible(false)}
      >
        <Pressable
          style={[
            styles.menuBackdrop,
            {
              backgroundColor: colors.menuBackdrop,
              paddingTop: Math.max(insets.top, SPACING.sm) + 52,
            },
          ]}
          onPress={() => setMenuVisible(false)}
        >
          <Pressable
            onPress={() => {}}
            style={[
              styles.menuCard,
              {
                backgroundColor: colors.backgroundColor || colors.surface,
                borderColor: colors.border_2 || colors.border,
              },
            ]}
          >
            {/* Theme Switcher inside Menu since Hero shows Menu icon only */}
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                toggleTheme();
                setMenuVisible(false);
              }}
              style={[
                styles.menuItem,
                styles.menuItemBorder,
                { borderBottomColor: colors.borderSubtle || colors.border },
              ]}
            >
              {isDark ? (
                <IconSun size={18} color={colors.accentGold || colors.accent} />
              ) : (
                <IconMoon
                  size={18}
                  color={colors.accentGold || colors.accent}
                />
              )}
              <Text style={[styles.menuItemText, { color: colors.text }]}>
                {isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              </Text>
            </Pressable>

            {menuRoutes.map((item, idx) => {
              const ItemIcon = item.icon;
              const isLast = idx === menuRoutes.length - 1;
              return (
                <Pressable
                  key={item.route}
                  accessibilityRole="button"
                  onPress={() => {
                    setMenuVisible(false);
                    navigation.navigate(item.route);
                  }}
                  style={({ pressed }) => [
                    styles.menuItem,
                    !isLast && styles.menuItemBorder,
                    !isLast && {
                      borderBottomColor: colors.borderSubtle || colors.border,
                    },
                    pressed && {
                      backgroundColor: colors.surfaceHover,
                    },
                  ]}
                >
                  <ItemIcon
                    size={18}
                    color={isDark ? colors.accent : colors.primary}
                  />
                  <Text style={[styles.menuItemText, { color: colors.text }]}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },

  lightElevation: {
    elevation: 3,
    shadowColor: '#1E3A2F',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
  },

  flexOne: {
    flex: 1,
  },

  content: {
    paddingBottom: 24,
  },

  pinnedAdWrap: {
    width: '100%',
  },

  pinnedAdWrapLight: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(158, 115, 48, 0.22)',
  },

  sectionsStack: {
    paddingHorizontal: SPACING.base,
    gap: SPACING.lg,
  },

  sectionBlock: {
    gap: SPACING.sm,
  },

  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },

  sectionTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 1,
  },

  sectionAccentBar: {
    width: 24,
    height: 2,
    borderRadius: RADII.full,
    opacity: 0.85,
  },

  sectionLabel: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 11.5,
    letterSpacing: 1.6,
    textTransform: 'uppercase',
  },

  sectionHeaderAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },

  sectionActionText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12,
  },

  // 1. Hero
  hero: {
    position: 'relative',
    width: '100%',
    height: 248,
    overflow: 'hidden',
    marginBottom: SPACING.sm,
  },

  heroImage: {
    width: '100%',
    height: '100%',
  },

  heroTopFade: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },

  heroBottomFade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },

  heroBellButton: {
    position: 'absolute',
    right: SPACING.base + 52,
    width: 42,
    height: 42,
    borderRadius: RADII.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 4,
  },

  bellBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },

  bellBadgeText: {
    fontFamily: FONTS.uiBold || FONTS.uiSemiBold,
    fontSize: 10,
    color: '#0A2142',
    lineHeight: 12,
  },

  heroMenuButton: {
    position: 'absolute',
    right: SPACING.base,
    width: 42,
    height: 42,
    borderRadius: RADII.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 4,
  },

  adminNoticeCard: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    paddingHorizontal: SPACING.base,
    paddingVertical: SPACING.md,
    gap: 4,
  },

  adminNoticeTitle: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 13.5,
  },

  adminNoticeBody: {
    fontFamily: FONTS.uiRegular,
    fontSize: 12.5,
    lineHeight: 18,
  },

  // 3. Find Gurbani Search
  searchFieldWrap: {
    minHeight: 54,
    paddingLeft: SPACING.md,
    paddingRight: SPACING.sm,
    borderWidth: 1,
    borderRadius: RADII.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },

  searchLeadingBtn: {
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },

  searchTextInput: {
    flex: 1,
    fontFamily: FONTS.uiRegular,
    fontSize: 14,
    paddingVertical: 10,
  },

  searchSubmitBtn: {
    width: 34,
    height: 34,
    borderRadius: RADII.full,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // 4. Explore Carousel
  carouselTrack: {
    paddingRight: SPACING.base,
    gap: SPACING.md,
  },

  exploreCard: {
    width: EXPLORE_CARD_WIDTH,
    minHeight: 148,
    borderWidth: 1,
    borderRadius: RADII.lg,
    padding: SPACING.base,
    justifyContent: 'space-between',
    gap: SPACING.md,
  },

  medallionBezel: {
    borderWidth: 1,
    padding: 2.5,
    overflow: 'hidden',
  },

  medallionInnerClip: {
    width: '100%',
    height: '100%',
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },

  exploreCardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },

  graphicThumbFill: {
    width: '100%',
    height: '100%',
  },

  exploreTextGroup: {
    gap: 4,
  },

  exploreTitle: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 15,
  },

  exploreSubtitle: {
    fontFamily: FONTS.uiRegular,
    fontSize: 12,
    lineHeight: 17,
  },

  // 5. Daily Hukamnama Photo Card
  hukamCard: {
    borderWidth: 1,
    borderRadius: RADII.xl,
    overflow: 'hidden',
  },

  hukamCardInner: {
    position: 'relative',
    minHeight: 196,
    overflow: 'hidden',
  },

  hukamBgImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: 320,
  },

  hukamPrimaryScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: 320,
    opacity: 0.78,
  },

  hukamBottomScrim: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    width: '100%',
    height: 54,
    opacity: 0.2,
  },

  hukamForeground: {
    position: 'relative',
    zIndex: 2,
    minHeight: 196,
    padding: SPACING.base,
    justifyContent: 'space-between',
    gap: SPACING.md,
  },

  hukamTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },

  hukamBadge: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 5,
    borderRadius: RADII.full,
    borderWidth: StyleSheet.hairlineWidth,
  },

  hukamBadgeText: {
    fontFamily: FONTS.uiBold,
    fontSize: 10.5,
    letterSpacing: 1,
  },

  hukamAngPill: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderRadius: RADII.full,
    borderWidth: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },

  hukamAngText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 11,
    color: '#F8FAFC',
  },

  hukamBody: {
    gap: 6,
    paddingVertical: 2,
  },

  hukamHeading: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 22,
    color: '#F8FAFC',
  },

  hukamSubtext: {
    fontFamily: FONTS.uiRegular,
    fontSize: 13,
    lineHeight: 19,
    color: 'rgba(248, 250, 252, 0.82)',
  },

  hukamGurmukhi: {
    fontFamily: FONTS.gurbaniMedium,
    fontSize: 18.5,
    lineHeight: 30,
    color: '#F8FAFC',
  },

  hukamMetaLine: {
    fontFamily: FONTS.uiRegular,
    fontSize: 12,
    color: 'rgba(248, 250, 252, 0.75)',
  },

  hukamFooter: {
    paddingTop: SPACING.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(248, 250, 252, 0.16)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },

  hukamFooterLocation: {
    fontFamily: FONTS.uiRegular,
    fontSize: 12,
    color: 'rgba(248, 250, 252, 0.72)',
  },

  hukamReadAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },

  hukamReadText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 13,
  },

  // 6. Continue Your Paath
  resumeFeatureCard: {
    minHeight: 86,
    paddingVertical: SPACING.sm,
    paddingRight: SPACING.md,
    paddingLeft: SPACING.xs,
    borderWidth: 1,
    borderRadius: RADII.xl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    overflow: 'hidden',
  },

  resumeFeatureCardLight: {
    paddingLeft: SPACING.sm,
    gap: SPACING.md,
  },

  resumeThumbWrap: {
    width: 78,
    height: 66,
    borderRadius: RADII.md,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },

  resumeThumb: {
    width: '100%',
    height: '100%',
  },

  resumeFeatureContent: {
    flex: 1,
    gap: 8,
  },

  resumeTitleBlock: {
    gap: 1,
  },

  resumeFeatureTitle: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 14.5,
  },

  resumeProgressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },

  resumeProgressTrack: {
    flex: 1,
    height: 5,
    borderRadius: RADII.full,
    overflow: 'hidden',
  },

  resumeProgressFill: {
    height: '100%',
    borderRadius: RADII.full,
  },

  resumeProgressPctText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 11,
    minWidth: 32,
    textAlign: 'right',
  },

  resumePlayBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },

  resumeSubtitle: {
    fontFamily: FONTS.uiRegular,
    fontSize: 12.5,
    marginTop: 3,
  },

  // 7. Discover
  discoverList: {
    gap: SPACING.sm,
  },

  discoverRowCard: {
    minHeight: 68,
    paddingHorizontal: SPACING.base,
    paddingVertical: SPACING.md,
    borderWidth: 1,
    borderRadius: RADII.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },

  discoverFeatureCard: {
    borderRadius: RADII.xl,
    overflow: 'hidden',
  },

  discoverBgArtWrap: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: 150,
    overflow: 'hidden',
  },

  discoverSanctuaryBg: {
    width: '100%',
    height: '100%',
  },

  progressRingBox: {
    width: PROGRESS_RING_SIZE,
    height: PROGRESS_RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },

  progressRingLabel: {
    position: 'absolute',
    fontFamily: FONTS.uiSemiBold,
    fontSize: 10.5,
  },

  discoverIconBox: {
    width: 40,
    height: 40,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  discoverTitle: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 14,
  },

  discoverSubtitle: {
    fontFamily: FONTS.uiRegular,
    fontSize: 12,
    marginTop: 2,
  },

  // 8. More Spiritual Tools
  toolsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },

  toolTile: {
    flex: 1,
    minHeight: 86,
    borderWidth: 1,
    borderRadius: RADII.xl,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.sm,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },

  toolIconCircle: {
    width: 38,
    height: 38,
    borderRadius: RADII.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  toolFeatureTile: {
    overflow: 'hidden',
  },

  toolTitle: {
    fontFamily: FONTS.uiMedium,
    fontSize: 12,
    textAlign: 'center',
  },

  toolTitleLight: {
    fontFamily: FONTS.uiSemiBold,
  },

  // Error
  errorText: {
    fontFamily: FONTS.uiMedium,
    fontSize: 12,
    lineHeight: 18,
  },

  // Admin Featured YouTube Live Stream Card
  ytStreamCard: {
    borderWidth: 1,
    borderRadius: RADII.lg,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.md,
    gap: SPACING.md,
  },
  ytStreamThumb: {
    width: 88,
    height: 66,
    borderRadius: RADII.md,
  },
  ytStreamBody: {
    flex: 1,
    gap: 4,
  },
  ytStreamBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ytStreamBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADII.sm,
  },
  ytStreamBadgeText: {
    fontFamily: FONTS.uiBold,
    fontSize: 10,
    letterSpacing: 0.6,
  },
  ytStreamTitle: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 14,
  },
  ytStreamDesc: {
    fontFamily: FONTS.uiRegular,
    fontSize: 12,
    lineHeight: 16,
  },
  ytStreamCta: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12,
    marginTop: 2,
  },

  // Menu
  menuBackdrop: {
    flex: 1,
    alignItems: 'flex-end',
    paddingHorizontal: SPACING.base,
  },

  menuCard: {
    width: 244,
    paddingVertical: SPACING.xs,
    borderWidth: 1,
    borderRadius: RADII.lg,
    elevation: 6,
  },

  menuItem: {
    minHeight: 46,
    paddingHorizontal: SPACING.base,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },

  menuItemBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },

  menuItemText: {
    fontFamily: FONTS.uiMedium,
    fontSize: 13.5,
  },
});

export default HomeScreen;
