import React, { useState } from 'react';
import {
  Image,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { IconArrowRight, IconPlay } from './Icons';
import { FONTS, RADII, SPACING } from '../theme/tokens';

export const OFFICIAL_SGPC_LIVE_URL =
  'https://sgpc.net/live-kirtan-sri-harmandir-sahib/';

const sanctuaryThumb = require('../assets/images/hero-sanctuary.jpg');

export const LiveKirtanCard = ({ colors }) => {
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState(null);

  const isLightSurface = colors?.surface === '#FFFFFF';

  const openOfficialBroadcast = async () => {
    if (opening) return;

    setOpening(true);
    setError(null);

    try {
      await Linking.openURL(OFFICIAL_SGPC_LIVE_URL);
    } catch {
      setError("Unable to open SGPC's live broadcast. Please try again.");
    } finally {
      setOpening(false);
    }
  };

  return (
    <Pressable
      onPress={openOfficialBroadcast}
      disabled={opening}
      accessibilityRole="button"
      accessibilityLabel="Open Sri Harmandir Sahib official live Kirtan"
      style={({ pressed }) => [
        styles.card,
        isLightSurface && styles.lightCardShadow,
        {
          backgroundColor: colors.surface,
          borderColor: pressed ? colors.primary : colors.border,
          opacity: opening ? 0.78 : pressed ? 0.94 : 1,
        },
      ]}
    >
      {/* Subtle fixed upper scrim for surface depth without Fabric layout loops */}
      <View
        pointerEvents="none"
        style={[
          styles.topWash,
          { backgroundColor: colors.surface_2 || colors.surfaceHover },
        ]}
      />

      {/* Main Content Row */}
      <View style={styles.topRow}>
        <View
          style={[
            styles.thumbWrap,
            {
              borderColor: colors.border_2 || colors.border,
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
              backgroundColor: colors.iconBg || colors.surface_2,
              borderColor: colors.iconBorder || colors.border_2,
            },
          ]}
        >
          <IconPlay size={15} color={colors.onPrimary} />
        </View>
      </View>

      {/* Footer Info & External Link Indicator */}
      <View
        style={[
          styles.footerRow,
          { borderTopColor: colors.borderSubtle || colors.border },
        ]}
      >
        <Text
          numberOfLines={1}
          style={[styles.note, { color: colors.muted }]}
        >
          Official SGPC broadcast · Opens on sgpc.net
        </Text>

        <View style={styles.listenLinkWrap}>
          <Text style={[styles.listenLinkText, { color: colors.accentGold || colors.accent }]}>
            Listen Live
          </Text>
          <IconArrowRight
            size={14}
            color={colors.accentGold || colors.accent}
          />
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

  topWash: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 76,
    opacity: 0.24,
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

  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 3,
    borderRadius: RADII.full,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 1,
  },

  liveDot: {
    width: 6,
    height: 6,
    borderRadius: RADII.full,
  },

  badgeText: {
    fontFamily: FONTS.uiBold,
    fontSize: 10,
    letterSpacing: 0.9,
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

  note: {
    flex: 1,
    fontFamily: FONTS.uiRegular,
    fontSize: 11.5,
  },

  listenLinkWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },

  listenLinkText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12,
  },

  error: {
    fontFamily: FONTS.uiMedium,
    fontSize: 12,
  },
});

export default LiveKirtanCard;
