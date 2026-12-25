import React from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { useAudioPlayerOptional } from '../context/AudioPlayerContext';
import { LiveEqualizer, LivePulseDot } from './LiveIndicators';
import { IconPause, IconPlay, Radio } from './Icons';
import { FONTS, RADII, SPACING } from '../theme/tokens';

const sanctuaryThumb = require('../assets/images/hero-sanctuary.jpg');

export const LiveKirtanCard = ({ colors }) => {
  const audio = useAudioPlayerOptional();

  const status = audio?.liveKirtanStatus || 'idle';
  const error = audio?.liveKirtanError || null;

  const isPlaying = status === 'playing';
  const isBuffering = status === 'buffering';
  const isActive = isPlaying || isBuffering;

  const isLightSurface = colors?.surface === '#FFFFFF';
  const themeGold = isLightSurface
    ? colors?.accent || '#9E7330'
    : colors?.accentGold || '#D6B364';
  const subtleGoldBorder = isLightSurface
    ? 'rgba(158, 115, 48, 0.28)'
    : 'rgba(214, 179, 100, 0.30)';
  const activeBorder = isLightSurface ? colors.primary : themeGold;

  const handleTogglePlayback = () => {
    audio?.toggleLiveKirtan?.();
  };

  const footerText = isBuffering
    ? 'Connecting to Sri Amritsar...'
    : isPlaying
      ? 'Playing Live · Sri Harmandir Sahib'
      : 'Official SGPC broadcast · Courtesy: SGPC, Sri Amritsar';

  const accessibilityLabel = isBuffering
    ? 'Connecting to Sri Harmandir Sahib live Kirtan'
    : isPlaying
      ? 'Pause Sri Harmandir Sahib live Kirtan'
      : 'Play Sri Harmandir Sahib live Kirtan';

  return (
    <Pressable
      onPress={handleTogglePlayback}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ busy: isBuffering }}
      style={({ pressed }) => [
        styles.card,
        isLightSurface && styles.lightCardShadow,
        {
          backgroundColor: colors.surface,
          borderColor:
            isActive || pressed ? activeBorder : subtleGoldBorder,
          opacity: pressed ? 0.94 : 1,
        },
      ]}
    >
      {/* Seamless diagonal sheen across full card surface (no hard seam) */}
      <Svg
        pointerEvents="none"
        width="100%"
        height="100%"
        style={StyleSheet.absoluteFill}
      >
        <Defs>
          <LinearGradient
            id="liveKirtanCardSheen"
            x1="0%"
            y1="0%"
            x2="100%"
            y2="100%"
          >
            <Stop
              offset="0%"
              stopColor={isLightSurface ? '#D9BE87' : themeGold}
              stopOpacity={isLightSurface ? 0.11 : 0.08}
            />
            <Stop
              offset="62%"
              stopColor={colors.surface}
              stopOpacity={0}
            />
          </LinearGradient>
        </Defs>
        <Rect
          width="100%"
          height="100%"
          fill="url(#liveKirtanCardSheen)"
        />
      </Svg>

      {/* Main Content Row */}
      <View style={styles.topRow}>
        <View
          style={[
            styles.thumbWrap,
            {
              borderColor: isActive
                ? activeBorder
                : isLightSurface
                  ? 'rgba(158, 115, 48, 0.32)'
                  : 'rgba(214, 179, 100, 0.38)',
              backgroundColor: colors.surface_2 || colors.surfaceHover,
            },
          ]}
        >
          <Image
            source={sanctuaryThumb}
            style={styles.thumbnail}
            resizeMode="cover"
            accessibilityLabel="Sri Harmandir Sahib"
          />
        </View>

        <View style={styles.details}>
          <View
            accessibilityLabel="Live broadcast"
            style={styles.liveBadge}
          >
            {isPlaying ? (
              <LivePulseDot active color="#FFFFFF" size={5} />
            ) : (
              <Radio size={12} color="#FFFFFF" />
            )}
            <Text style={styles.liveBadgeText}>LIVE</Text>
          </View>

          <Text
            numberOfLines={1}
            style={[styles.title, { color: colors.heading || colors.text }]}
          >
            Sri Harmandir Sahib
          </Text>

          <Text
            numberOfLines={1}
            style={[styles.subtitle, { color: colors.textSecondary }]}
          >
            Gurbani Kirtan · Sri Amritsar
          </Text>
        </View>

        <View
          style={[
            styles.playActionBtn,
            {
              backgroundColor: isPlaying
                ? isLightSurface
                  ? colors.primary
                  : themeGold
                : isLightSurface
                  ? colors.primary
                  : 'rgba(214, 179, 100, 0.15)',
              borderColor: isActive
                ? isLightSurface
                  ? colors.accent || '#9E7330'
                  : '#E8CC84'
                : isLightSurface
                  ? 'rgba(158, 115, 48, 0.52)'
                  : 'rgba(214, 179, 100, 0.52)',
            },
          ]}
        >
          {isBuffering ? (
            <ActivityIndicator
              size="small"
              color={isLightSurface ? '#F2D68B' : themeGold}
            />
          ) : isPlaying ? (
            <IconPause
              size={15}
              color={isLightSurface ? '#F2D68B' : '#06162E'}
            />
          ) : (
            <IconPlay
              size={15}
              color={isLightSurface ? '#F2D68B' : themeGold}
            />
          )}
        </View>
      </View>

      {/* Footer Info & Live Motion Indicator */}
      <View
        style={[
          styles.footerRow,
          {
            borderTopColor: isLightSurface
              ? 'rgba(158, 115, 48, 0.18)'
              : colors.borderSubtle || colors.border,
          },
        ]}
      >
        <View style={styles.footerStatusWrap}>
          {isPlaying ? (
            <LiveEqualizer
              active
              color={isLightSurface ? colors.primary : themeGold}
              size={13}
            />
          ) : null}
          <Text
            numberOfLines={1}
            style={[
              styles.note,
              {
                color: isPlaying
                  ? isLightSurface
                    ? colors.primary
                    : themeGold
                  : colors.muted,
              },
            ]}
          >
            {footerText}
          </Text>
        </View>
      </View>

      {Boolean(error) && (
        <Text
          accessibilityRole="alert"
          style={[styles.error, { color: colors.error }]}
        >
          {error}
        </Text>
      )}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    width: '100%',
    overflow: 'hidden',
    borderWidth: 1,
    borderRadius: RADII.xl,
    padding: SPACING.base,
    gap: SPACING.md,
  },

  lightCardShadow: {
    elevation: 2,
    shadowColor: '#162D24',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },

  topRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },

  thumbWrap: {
    width: 84,
    height: 84,
    borderRadius: RADII.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },

  thumbnail: {
    width: '100%',
    height: '100%',
  },

  details: {
    flex: 1,
    minWidth: 0,
    gap: 5,
  },

  liveBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#E85D3F',
    borderRadius: RADII.sm,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginBottom: 2,
  },

  liveBadgeText: {
    fontFamily: FONTS.uiBold,
    fontSize: 10,
    lineHeight: 12,
    letterSpacing: 1.0,
    color: '#FFFFFF',
  },

  title: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 18,
    lineHeight: 23,
  },

  subtitle: {
    fontFamily: FONTS.uiRegular,
    fontSize: 12.5,
  },

  playActionBtn: {
    width: 40,
    height: 40,
    borderRadius: RADII.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  footerRow: {
    paddingTop: SPACING.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },

  footerStatusWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  note: {
    flex: 1,
    fontFamily: FONTS.uiRegular,
    fontSize: 11.5,
  },

  error: {
    fontFamily: FONTS.uiMedium,
    fontSize: 12,
    lineHeight: 17,
  },
});

export default LiveKirtanCard;
