import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useUserPreferences } from '../context/UserPreferencesContext';
import { useAudioPlayer } from '../context/AudioPlayerContext';
import { formatAudioTime } from '../utils/audioFormatters';
import { LiveEqualizer, LivePulseDot } from './LiveIndicators';
import {
  IconChevronUp,
  IconClose,
  IconHeadphones,
  IconPause,
  IconPlay,
  IconSkipForward,
  Radio,
} from './Icons';
import { FONTS, RADII, SPACING } from '../theme/tokens';

export const MiniPlayer = ({ currentRouteName, onOpenFullPlayer }) => {
  const { colors, isDark } = useUserPreferences();
  const {
    currentTrack,
    isPlaying,
    isLoading,
    currentTime,
    duration,
    isMiniPlayerVisible,
    togglePlayPause,
    playNext,
    closeMiniPlayer,
  } = useAudioPlayer();

  if (!currentTrack || !isMiniPlayerVisible) {
    return null;
  }

  if (currentRouteName === 'AudioPlayer') {
    return null;
  }

  const isLiveStream = Boolean(currentTrack.isLive);

  if (
    isLiveStream &&
    (currentRouteName === 'HomeTab' || currentRouteName === 'AudioLibrary')
  ) {
    return null;
  }

  const activeDuration =
    duration > 0 ? duration : currentTrack.duration_seconds || 0;
  const progressPct = isLiveStream
    ? 100
    : activeDuration > 0
      ? Math.min(100, Math.max(0, (currentTime / activeDuration) * 100))
      : 0;

  const miniGold = isDark
    ? colors.accentGold || '#D6B364'
    : colors.accentGold || '#D4AB60';
  const containerBg = isDark ? colors.surface : colors.miniPlayerBg;
  const topBorderColor = isDark
    ? 'rgba(214, 179, 100, 0.30)'
    : 'rgba(212, 171, 96, 0.38)';
  const iconFgOnGold = isDark ? '#06162E' : '#142C24';

  return (
    <View
      style={[
        styles.wrapper,
        {
          backgroundColor: containerBg,
          borderTopColor: topBorderColor,
        },
      ]}
    >
      {/* Subtle Top Gold Hairline */}
      <View
        style={[
          styles.progressBg,
          {
            backgroundColor: isDark
              ? 'rgba(214, 179, 100, 0.14)'
              : 'rgba(255, 255, 255, 0.12)',
          },
        ]}
      >
        <View
          style={[
            styles.progressFill,
            {
              backgroundColor: miniGold,
              width: `${progressPct}%`,
            },
          ]}
        />
      </View>

      <View style={styles.row}>
        <Pressable
          onPress={() => {
            if (!isLiveStream) {
              onOpenFullPlayer?.(currentTrack.slug);
            }
          }}
          style={styles.leftCol}
        >
          {!isLiveStream && <IconChevronUp size={16} color={miniGold} />}
          <View
            style={[
              styles.badgeBox,
              {
                backgroundColor: isDark
                  ? 'rgba(214, 179, 100, 0.13)'
                  : 'rgba(212, 171, 96, 0.16)',
                borderColor: isDark
                  ? 'rgba(214, 179, 100, 0.40)'
                  : 'rgba(212, 171, 96, 0.45)',
              },
            ]}
          >
            {isLiveStream ? (
              isPlaying ? (
                <LiveEqualizer active color={miniGold} size={15} />
              ) : (
                <Radio size={16} color={miniGold} />
              )
            ) : (
              <IconHeadphones size={16} color={miniGold} />
            )}
          </View>

          <View style={styles.titlesCol}>
            <View style={styles.titleRow}>
              <Text
                numberOfLines={1}
                style={[
                  styles.titlePrimary,
                  isLiveStream ? styles.titleEditorial : styles.titleGurmukhi,
                  { color: isDark ? colors.heading || colors.text : '#F6F2E8' },
                ]}
              >
                {isLiveStream
                  ? currentTrack.english_name || currentTrack.title
                  : currentTrack.punjabi_name || currentTrack.gurmukhi_title}
              </Text>

              {isLiveStream && (
                <View style={styles.liveTag}>
                  <LivePulseDot active={isPlaying} color="#FFFFFF" size={4} />
                  <Text style={styles.liveTagText}>LIVE</Text>
                </View>
              )}
            </View>

            <Text
              numberOfLines={1}
              style={[
                styles.titleSecondary,
                { color: isDark ? colors.textSecondary : '#C4D3CB' },
              ]}
            >
              {isLiveStream
                ? isLoading
                  ? 'Connecting to Sri Amritsar...'
                  : 'Gurbani Kirtan · Sri Amritsar'
                : `${currentTrack.english_name || currentTrack.title} • ${formatAudioTime(currentTime)}`}
            </Text>
          </View>
        </Pressable>

        <View style={styles.controlsCol}>
          <Pressable
            onPress={togglePlayPause}
            hitSlop={6}
            accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
            style={({ pressed }) => [
              styles.playBtn,
              {
                backgroundColor: miniGold,
                borderColor: isDark
                  ? '#E8CC84'
                  : 'rgba(255, 255, 255, 0.25)',
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            {isLiveStream && isLoading ? (
              <ActivityIndicator size="small" color={iconFgOnGold} />
            ) : isPlaying ? (
              <IconPause size={14} color={iconFgOnGold} />
            ) : (
              <IconPlay size={14} color={iconFgOnGold} />
            )}
          </Pressable>

          {!isLiveStream && (
            <Pressable
              onPress={playNext}
              hitSlop={6}
              accessibilityLabel="Next track"
              style={styles.iconBtn}
            >
              <IconSkipForward
                size={16}
                color={isDark ? colors.text : '#EAE4D7'}
              />
            </Pressable>
          )}

          <Pressable
            onPress={closeMiniPlayer}
            hitSlop={6}
            accessibilityLabel="Dismiss mini player"
            style={({ pressed }) => [
              styles.closeCircleBtn,
              {
                backgroundColor: isDark
                  ? 'rgba(255, 255, 255, 0.06)'
                  : 'rgba(255, 255, 255, 0.10)',
                borderColor: isDark
                  ? 'rgba(214, 179, 100, 0.22)'
                  : 'rgba(212, 171, 96, 0.28)',
                opacity: pressed ? 0.78 : 1,
              },
            ]}
          >
            <IconClose
              size={14}
              color={isDark ? colors.textSecondary : '#D8E3DC'}
            />
          </Pressable>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    borderTopWidth: 1,
    overflow: 'hidden',
  },
  progressBg: {
    height: 2,
    width: '100%',
  },
  progressFill: {
    height: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    gap: SPACING.sm,
  },
  leftCol: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  badgeBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titlesCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  titlePrimary: {
    flexShrink: 1,
  },
  titleEditorial: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 14.5,
  },
  titleGurmukhi: {
    fontFamily: FONTS.gurbaniMedium,
    fontSize: 14,
  },
  titleSecondary: {
    fontFamily: FONTS.uiRegular,
    fontSize: 11.5,
  },
  liveTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#E85D3F',
    borderRadius: RADII.xs,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  liveTagText: {
    fontFamily: FONTS.uiBold,
    fontSize: 9,
    lineHeight: 11,
    letterSpacing: 0.7,
    color: '#FFFFFF',
  },
  controlsCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  playBtn: {
    width: 34,
    height: 34,
    borderRadius: RADII.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtn: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeCircleBtn: {
    width: 30,
    height: 30,
    borderRadius: RADII.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default MiniPlayer;
