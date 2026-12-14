import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useUserPreferences } from '../context/UserPreferencesContext';
import { useAudioPlayer } from '../context/AudioPlayerContext';
import { formatAudioTime } from '../utils/audioFormatters';
import {
  IconChevronUp,
  IconClose,
  IconHeadphones,
  IconPause,
  IconPlay,
  IconSkipForward,
} from './Icons';
import { FONTS, RADII, SPACING } from '../theme/tokens';

export const MiniPlayer = ({ currentRouteName, onOpenFullPlayer }) => {
  const { colors, isDark } = useUserPreferences();
  const {
    currentTrack,
    isPlaying,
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

  const activeDuration =
    duration > 0 ? duration : currentTrack.duration_seconds || 0;
  const progressPct =
    activeDuration > 0
      ? Math.min(100, Math.max(0, (currentTime / activeDuration) * 100))
      : 0;

  return (
    <View
      style={[
        styles.wrapper,
        {
          backgroundColor: colors.miniPlayerBg,
          borderColor: isDark
            ? colors.border
            : 'rgba(196, 154, 85, 0.35)',
        },
      ]}
    >
      {/* Top Progress Strip */}
      <View
        style={[
          styles.progressBg,
          {
            backgroundColor: isDark
              ? colors.border
              : 'rgba(255,255,255,0.1)',
          },
        ]}
      >
        <View
          style={[
            styles.progressFill,
            { backgroundColor: colors.accent, width: `${progressPct}%` },
          ]}
        />
      </View>

      <View style={styles.row}>
        <Pressable
          onPress={() => onOpenFullPlayer?.(currentTrack.slug)}
          style={styles.leftCol}
        >
          <IconChevronUp size={16} color={colors.accent} />
          <View
            style={[
              styles.badgeCircle,
              {
                backgroundColor: isDark
                  ? colors.accentSoft
                  : 'rgba(196, 154, 85, 0.14)',
                borderColor: isDark
                  ? colors.accent
                  : 'rgba(196, 154, 85, 0.45)',
              },
            ]}
          >
            <IconHeadphones size={15} color={colors.accent} />
          </View>
          <View style={styles.titlesCol}>
            <Text
              numberOfLines={1}
              style={[
                styles.titleGurmukhi,
                { color: isDark ? colors.text : '#F3EFE4' },
              ]}
            >
              {currentTrack.punjabi_name || currentTrack.gurmukhi_title}
            </Text>
            <Text
              numberOfLines={1}
              style={[
                styles.titleEnglish,
                { color: isDark ? colors.textSecondary : '#A9BBB1' },
              ]}
            >
              {currentTrack.english_name || currentTrack.title} •{' '}
              {formatAudioTime(currentTime)}
            </Text>
          </View>
        </Pressable>

        <View style={styles.controlsCol}>
          <Pressable
            onPress={togglePlayPause}
            hitSlop={6}
            accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
            style={[styles.playBtn, { backgroundColor: colors.accent }]}
          >
            {isPlaying ? (
              <IconPause
                size={14}
                color={isDark ? colors.onPrimary : '#0E201B'}
              />
            ) : (
              <IconPlay
                size={14}
                color={isDark ? colors.onPrimary : '#0E201B'}
              />
            )}
          </Pressable>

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

          <Pressable
            onPress={closeMiniPlayer}
            hitSlop={6}
            accessibilityLabel="Dismiss mini player"
            style={styles.iconBtn}
          >
            <IconClose
              size={15}
              color={isDark ? colors.textSecondary : '#A9BBB1'}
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
    height: 3,
    width: '100%',
  },
  progressFill: {
    height: 3,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    gap: SPACING.sm,
  },
  leftCol: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  badgeCircle: {
    width: 32,
    height: 32,
    borderRadius: RADII.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titlesCol: {
    flex: 1,
  },
  titleGurmukhi: {
    fontFamily: FONTS.gurbaniMedium,
    fontSize: 14,
  },
  titleEnglish: {
    fontFamily: FONTS.uiRegular,
    fontSize: 11,
  },
  controlsCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  playBtn: {
    width: 32,
    height: 32,
    borderRadius: RADII.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtn: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default MiniPlayer;
