import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUserPreferences } from '../context/UserPreferencesContext';
import { useAudioPlayer } from '../context/AudioPlayerContext';
import audioApi from '../services/audioApi';
import { getOnlineErrorMessage } from '../utils/onlineError';
import AUDIO_CATALOG_FALLBACK from '../config/audioCatalogFallback';
import { formatAudioTime } from '../utils/audioFormatters';
import { ErrorState, LoadingState } from '../components/StateViews';
import {
  IconArrowLeft,
  IconBookOpen,
  IconHeadphones,
  IconPause,
  IconPlay,
  IconRepeat,
  IconShuffle,
  IconSkipBack,
  IconSkipForward,
  IconVolume,
  IconVolumeMute,
} from '../components/Icons';
import { FONTS, RADII, SPACING } from '../theme/tokens';

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 2];

export const AudioPlayerScreen = ({ navigation, route }) => {
  const { colors, isDark } = useUserPreferences();
  const slug = route?.params?.slug || 'japji-sahib';

  const {
    currentTrack,
    isPlaying,
    isLoading,
    currentTime,
    duration,
    isMuted,
    playbackRate,
    isRepeating,
    isShuffled,
    error: playbackError,
    playTrack,
    pause,
    resume,
    seek,
    seekBy,
    toggleMute,
    setPlaybackRate,
    toggleRepeat,
    toggleShuffle,
    playNext,
    playPrevious,
  } = useAudioPlayer();

  const [baniData, setBaniData] = useState(
    () => AUDIO_CATALOG_FALLBACK.find((b) => b.slug === slug) || null
  );
  const [fetching, setFetching] = useState(false);
  const [fetchError, setFetchError] = useState(null);
  const [barWidth, setBarWidth] = useState(0);

  useEffect(() => {
    let mounted = true;
    setFetching(true);
    setFetchError(null);

    audioApi
      .getBySlug(slug)
      .then((res) => {
        if (!mounted) return;
        const remote = res?.data?.bani || res?.bani;
        if (remote) {
          const fb = AUDIO_CATALOG_FALLBACK.find((b) => b.slug === slug);
          setBaniData(fb ? { ...fb, ...remote } : remote);
        }
      })
      .catch((error) => {
        if (!mounted) return;
        const fb = AUDIO_CATALOG_FALLBACK.find((b) => b.slug === slug);
        setFetchError(getOnlineErrorMessage(error));
        if (fb) {
          setBaniData(fb);
        }
      })
      .finally(() => {
        if (mounted) setFetching(false);
      });

    return () => {
      mounted = false;
    };
  }, [slug]);

  useEffect(() => {
    if (currentTrack?.slug && currentTrack.slug !== slug) {
      navigation.setParams({ slug: currentTrack.slug });
    }
  }, [currentTrack?.slug, slug, navigation]);

  const isCurrentLoaded = currentTrack?.slug === slug;
  const isCurrentPlaying = isCurrentLoaded && isPlaying;

  const activeDuration =
    isCurrentLoaded && duration > 0
      ? duration
      : baniData?.duration_seconds || 0;
  const activeTime = isCurrentLoaded ? currentTime : 0;
  const progressRatio =
    activeDuration > 0
      ? Math.max(0, Math.min(1, activeTime / activeDuration))
      : 0;

  const handleMainPlayToggle = () => {
    if (!baniData || !baniData.is_available) return;
    if (isCurrentLoaded) {
      if (isPlaying) {
        pause();
      } else {
        resume();
      }
    } else {
      playTrack(baniData);
    }
  };

  const handleScrubPress = (evt) => {
    if (!barWidth || !activeDuration) return;
    const x = evt?.nativeEvent?.locationX || 0;
    const ratio = Math.max(0, Math.min(1, x / barWidth));
    if (!isCurrentLoaded && baniData) {
      playTrack(baniData);
    }
    seek(ratio * activeDuration);
  };

  if (fetching && !baniData) {
    return (
      <SafeAreaView
        edges={['top']}
        style={[styles.safe, { backgroundColor: colors.background }]}
      >
        <LoadingState message="Preparing sanctuary audio player..." />
      </SafeAreaView>
    );
  }

  if (fetchError && !baniData) {
    return (
      <SafeAreaView
        edges={['top']}
        style={[styles.safe, { backgroundColor: colors.background }]}
      >
        <View style={styles.errorWrap}>
          <ErrorState
            message={fetchError}
            onRetry={() => navigation.navigate('AudioLibrary')}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Back Nav */}
        <Pressable
          onPress={() => navigation.goBack()}
          style={[styles.backBtn, { borderColor: colors.border }]}
        >
          <IconArrowLeft size={16} color={colors.textSecondary} />
          <Text style={[styles.backBtnText, { color: colors.textSecondary }]}>
            Audio Paath Library
          </Text>
        </Pressable>

        {/* Main Sanctuary Player Card */}
        <View
          style={[
            styles.playerCard,
            !isDark && styles.lightCardShadow,
            {
              backgroundColor: isDark ? colors.tab : colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          {/* Emblem */}
          <View
            style={[
              styles.emblemCircle,
              {
                backgroundColor: isDark ? colors.tabBarBackground : colors.primaryLight,
                borderColor: isDark ? '#16335b' : colors.border,
              },
            ]}
          >
            <IconHeadphones size={40} color={colors.accent} />
          </View>

          <View style={[styles.catBadge, { backgroundColor: colors.accentSoft }]}>
            <Text style={[styles.catBadgeText, { color: colors.accent }]}>
              {baniData?.category || 'ਗੁਰਬਾਣੀ ਆਡੀਓ ਪਾਠ'}
            </Text>
          </View>

          <Text style={[styles.gurmukhiTitle, { color: colors.primary }]}>
            {baniData?.punjabi_name || baniData?.gurmukhi_title}
          </Text>
          <Text style={[styles.englishTitle, { color: colors.text }]}>
            {baniData?.english_name || baniData?.title}
          </Text>
          {Boolean(baniData?.author) && (
            <Text style={[styles.authorText, { color: colors.accent }]}>
              {baniData.author}
            </Text>
          )}
          {Boolean(baniData?.description) && (
            <Text style={[styles.descText, { color: colors.textSecondary }]}>
              {baniData.description}
            </Text>
          )}

          {/* Stream Error Banner */}
          {Boolean(playbackError) && (
            <View
              style={[
                styles.errorBanner,
                { backgroundColor: colors.errorSoft, borderColor: colors.error },
              ]}
            >
              <Text style={[styles.errorBannerText, { color: colors.error }]}>
                {playbackError}
              </Text>
            </View>
          )}

          {Boolean(fetchError && baniData) && (
            <View
              style={[
                styles.errorBanner,
                { backgroundColor: colors.errorSoft, borderColor: colors.error },
              ]}
            >
              <Text style={[styles.errorBannerText, { color: colors.error }]}>
                {fetchError}
              </Text>
            </View>
          )}

          {/* Seek Scrubber Bar */}
          <View style={styles.progressSection}>
            <Pressable
              onPress={handleScrubPress}
              onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}
              style={styles.scrubberHitArea}
            >
              <View
                style={[styles.scrubberTrack, { backgroundColor: colors.border }]}
              >
                <View
                  style={[
                    styles.scrubberFill,
                    {
                      backgroundColor: colors.accent,
                      width: `${Math.round(progressRatio * 100)}%`,
                    },
                  ]}
                />
                <View
                  style={[
                    styles.scrubberThumb,
                    {
                      backgroundColor: colors.primary,
                      borderColor: colors.accent,
                      left: `${Math.round(progressRatio * 100)}%`,
                    },
                  ]}
                />
              </View>
            </Pressable>

            <View style={styles.timeRow}>
              <Text style={[styles.timeText, { color: colors.textSecondary }]}>
                {formatAudioTime(activeTime)}
              </Text>
              <Text style={[styles.timeText, { color: colors.textSecondary }]}>
                {isCurrentLoaded && isLoading
                  ? 'Buffering...'
                  : formatAudioTime(activeDuration)}
              </Text>
            </View>
          </View>

          {/* Primary Controls */}
          <View style={styles.controlsRow}>
            <Pressable
              onPress={toggleShuffle}
              hitSlop={8}
              accessibilityLabel={isShuffled ? 'Shuffle on' : 'Shuffle off'}
              accessibilityState={{ selected: isShuffled }}
              style={[
                styles.controlIconBtn,
                isShuffled && {
                  backgroundColor: colors.accentSoft,
                  borderRadius: RADII.full,
                },
              ]}
            >
              <IconShuffle
                size={19}
                color={isShuffled ? colors.accent : colors.muted}
              />
            </Pressable>

            <Pressable
              onPress={playPrevious}
              hitSlop={8}
              accessibilityLabel="Previous Track"
              style={styles.controlIconBtn}
            >
              <IconSkipBack size={22} color={colors.text} />
            </Pressable>

            <Pressable
              onPress={handleMainPlayToggle}
              accessibilityLabel={isCurrentPlaying ? 'Pause' : 'Play'}
              style={[styles.mainPlayBtn, { backgroundColor: colors.primary }]}
            >
              {isCurrentLoaded && isLoading ? (
                <ActivityIndicator size="small" color={colors.onPrimary} />
              ) : isCurrentPlaying ? (
                <IconPause size={24} color={colors.onPrimary} />
              ) : (
                <IconPlay size={24} color={colors.onPrimary} />
              )}
            </Pressable>

            <Pressable
              onPress={playNext}
              hitSlop={8}
              accessibilityLabel="Next Track"
              style={styles.controlIconBtn}
            >
              <IconSkipForward size={22} color={colors.text} />
            </Pressable>

            <Pressable
              onPress={toggleRepeat}
              hitSlop={8}
              accessibilityLabel={isRepeating ? 'Repeat on' : 'Repeat off'}
              accessibilityState={{ selected: isRepeating }}
              style={[
                styles.controlIconBtn,
                isRepeating && {
                  backgroundColor: colors.accentSoft,
                  borderRadius: RADII.full,
                },
              ]}
            >
              <IconRepeat
                size={19}
                color={isRepeating ? colors.accent : colors.muted}
              />
              {isRepeating && (
                <Text style={[styles.repeatOne, { color: colors.accent }]}>
                  1
                </Text>
              )}
            </Pressable>
          </View>

          <View style={styles.secondaryAudioRow}>
            <Pressable
              onPress={toggleMute}
              hitSlop={8}
              accessibilityLabel={isMuted ? 'Unmute' : 'Mute'}
              style={[
                styles.mutePill,
                {
                  backgroundColor: colors.tabBarBackground,
                  borderColor: isMuted ? colors.error : isDark ? '#16335b' : colors.border,
                },
              ]}
            >
              {isMuted ? (
                <IconVolumeMute size={16} color={colors.error} />
              ) : (
                <IconVolume size={16} color={colors.text} />
              )}
              <Text
                style={[
                  styles.mutePillText,
                  { color: isMuted ? colors.error : colors.text },
                ]}
              >
                {isMuted ? 'Muted' : 'Sound On'}
              </Text>
            </Pressable>
          </View>

          {/* -15s / +15s Quick Seek */}
          {isCurrentLoaded && (
            <View style={styles.skipRow}>
              <Pressable
                onPress={() => seekBy(-15)}
                style={[
                  styles.skipPill,
                  {
                    backgroundColor: colors.tabBarBackground,
                    borderColor: isDark ? '#16335b' : colors.border,
                  },
                ]}
              >
                <Text style={[styles.skipPillText, { color: colors.text }]}>
                  -15s
                </Text>
              </Pressable>
              <Pressable
                onPress={() => seekBy(15)}
                style={[
                  styles.skipPill,
                  {
                    backgroundColor: colors.tabBarBackground,
                    borderColor: isDark ? '#16335b' : colors.border,
                  },
                ]}
              >
                <Text style={[styles.skipPillText, { color: colors.text }]}>
                  +15s
                </Text>
              </Pressable>
            </View>
          )}

          {/* Speed Pills */}
          <View style={styles.speedBlock}>
            <Text style={[styles.speedLabel, { color: colors.muted }]}>
              PLAYBACK SPEED
            </Text>
            <View style={styles.speedRow}>
              {SPEED_OPTIONS.map((sp) => {
                const selected = Math.abs(playbackRate - sp) < 0.01;
                return (
                  <Pressable
                    key={sp}
                    onPress={() => setPlaybackRate(sp)}
                    style={[
                      styles.speedPill,
                      {
                        backgroundColor: selected
                          ? colors.primary
                          : colors.tabBarBackground,
                        borderColor: selected
                          ? colors.primary
                          : isDark
                            ? '#16335b'
                            : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.speedPillText,
                        { color: selected ? colors.onPrimary : colors.text },
                      ]}
                    >
                      {sp}x
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Quick link to Read Bani Text */}
          {Boolean(baniData?.baniId) && (
            <Pressable
              onPress={() =>
                navigation.navigate('Nitnem', {
                  screen: 'BaniReader',
                  params: { baniId: baniData.baniId },
                })
              }
              style={[
                styles.readBaniBtn,
                {
                  backgroundColor: colors.tabBarBackground,
                  borderColor: isDark ? '#16335b' : colors.border,
                },
              ]}
            >
              <IconBookOpen size={16} color={colors.accent} />
              <Text style={[styles.readBaniText, { color: colors.primary }]}>
                Read {baniData.english_name} Text Offline
              </Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  errorWrap: {
    padding: SPACING.base,
  },
  scrollContent: {
    padding: SPACING.base,
    paddingBottom: 60,
    gap: SPACING.base,
  },
  backBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: SPACING.md,
    paddingVertical: 7,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  backBtnText: {
    fontFamily: FONTS.uiMedium,
    fontSize: 13,
  },
  playerCard: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: SPACING.xl,
    alignItems: 'center',
    gap: SPACING.sm,
  },
  lightCardShadow: {
    elevation: 2,
    shadowColor: '#162D24',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  emblemCircle: {
    width: 88,
    height: 88,
    borderRadius: RADII.full,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.xs,
  },
  catBadge: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 4,
    borderRadius: RADII.full,
  },
  catBadgeText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12,
  },
  gurmukhiTitle: {
    fontFamily: FONTS.gurbaniBold,
    fontSize: 28,
    lineHeight: 40,
    textAlign: 'center',
  },
  englishTitle: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 20,
    textAlign: 'center',
  },
  authorText: {
    fontFamily: FONTS.uiMedium,
    fontSize: 13,
  },
  descText: {
    fontFamily: FONTS.uiRegular,
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: SPACING.xs,
  },
  errorBanner: {
    width: '100%',
    borderWidth: 1,
    borderRadius: RADII.sm,
    padding: SPACING.md,
    marginTop: SPACING.sm,
  },
  errorBannerText: {
    fontFamily: FONTS.uiMedium,
    fontSize: 12.5,
    textAlign: 'center',
  },
  progressSection: {
    width: '100%',
    marginTop: SPACING.base,
  },
  scrubberHitArea: {
    paddingVertical: 12,
    justifyContent: 'center',
  },
  scrubberTrack: {
    height: 6,
    borderRadius: RADII.full,
    position: 'relative',
    justifyContent: 'center',
  },
  scrubberFill: {
    height: 6,
    borderRadius: RADII.full,
  },
  scrubberThumb: {
    position: 'absolute',
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    marginLeft: -7,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  timeText: {
    fontFamily: FONTS.uiMedium,
    fontSize: 12,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.md,
    marginTop: SPACING.md,
    marginBottom: SPACING.xs,
  },
  secondaryAudioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.sm,
  },
  mutePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: SPACING.md,
    paddingVertical: 5,
    borderRadius: RADII.full,
    borderWidth: 1,
  },
  mutePillText: {
    fontFamily: FONTS.uiMedium,
    fontSize: 12,
  },
  controlIconBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  repeatOne: {
    position: 'absolute',
    bottom: 3,
    fontFamily: FONTS.uiBold,
    fontSize: 9,
  },
  mainPlayBtn: {
    width: 66,
    height: 66,
    borderRadius: RADII.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipRow: {
    flexDirection: 'row',
    gap: SPACING.md,
    marginBottom: SPACING.sm,
  },
  skipPill: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
    borderRadius: RADII.full,
    borderWidth: 1,
  },
  skipPillText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12,
  },
  speedBlock: {
    width: '100%',
    alignItems: 'center',
    gap: SPACING.sm,
    marginTop: SPACING.sm,
  },
  speedLabel: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 11,
    letterSpacing: 0.6,
  },
  speedRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  speedPill: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  speedPillText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12,
  },
  readBaniBtn: {
    marginTop: SPACING.base,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: SPACING.base,
    paddingVertical: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  readBaniText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 13,
  },
});

export default AudioPlayerScreen;
