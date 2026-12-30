import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import {
  extractYouTubeVideoId,
  getYouTubeThumbnailUrl,
} from '../screens/LiveStreamPlayerScreen';
import { LivePulseDot } from './LiveIndicators';
import { IconArrowRight, IconClose, IconPlay, Radio } from './Icons';
import { FONTS, RADII, SPACING } from '../theme/tokens';

const AUTO_SLIDE_INTERVAL_MS = 4500;
const RESUME_AFTER_DRAG_MS = 3500;
const CARD_GAP = SPACING.md;

function resolveThumbnailUri(stream) {
  if (!stream) return null;
  const direct = String(
    stream.thumbnail_url || stream.thumbnailUrl || '',
  ).trim();
  if (direct) return direct;
  const videoId =
    stream.youtube_video_id ||
    stream.youtubeVideoId ||
    extractYouTubeVideoId(
      stream.youtube_url || stream.youtubeUrl || stream.stream_url,
    );
  return getYouTubeThumbnailUrl(videoId);
}

const StreamCardVisual = ({
  stream,
  isActive,
  cardWidth,
  colors,
  isDark,
  onSelectStream,
  thumbFailed,
  onThumbError,
  index,
}) => {
  const themeGold = isDark
    ? colors.accentGold || '#D6B364'
    : colors.accent || '#9E7330';
  const inactiveBorder = isDark
    ? 'rgba(214, 179, 100, 0.26)'
    : 'rgba(158, 115, 48, 0.26)';
  const activeBorder = isDark ? themeGold : colors.primary || '#1E4639';
  const playBg = isDark ? '#D6B364' : colors.accent || '#9E7330';
  const playIconColor = isDark ? '#06162E' : '#FFFFFF';
  const thumbBorderColor = isDark
    ? 'rgba(214, 179, 100, 0.28)'
    : 'rgba(158, 115, 48, 0.24)';
  const thumbUri = thumbFailed ? null : resolveThumbnailUri(stream);
  const titleText = String(stream?.title || '').trim();
  const descriptionText = String(stream?.description || '').trim();
  const gradientId = `specialStreamSheen-${String(stream?.id || index)}`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${titleText || 'Live stream'}, Live Now`}
      onPress={() => onSelectStream?.(stream)}
      style={({ pressed }) => [
        styles.card,
        !isDark && styles.lightCardShadow,
        isDark && isActive && styles.darkActiveGlow,
        {
          width: cardWidth,
          backgroundColor: colors.surface,
          borderColor: isActive || pressed ? activeBorder : inactiveBorder,
          borderWidth: isActive ? 1.25 : 1,
          opacity: pressed ? 0.93 : 1,
        },
      ]}
    >
      {/* Subtle diagonal Amritvela sheen */}
      <Svg
        pointerEvents="none"
        width="100%"
        height="100%"
        style={StyleSheet.absoluteFill}
      >
        <Defs>
          <LinearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop
              offset="0%"
              stopColor={isDark ? themeGold : '#D9BE87'}
              stopOpacity={isDark ? 0.11 : 0.14}
            />
            <Stop offset="65%" stopColor={colors.surface} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${gradientId})`} />
      </Svg>

      {/* Subtle Gurdwara dome silhouette watermark on the right side */}
      <View pointerEvents="none" style={styles.domeWatermark}>
        <Svg width={96} height={76} viewBox="0 0 96 76">
          <Path
            d="M48 4 L49.6 10 C55 15 62 24 63 36 L75 36 L75 28 C78 24 81 24 84 28 L84 36 L90 36 L90 76 L6 76 L6 36 L12 36 L12 28 C15 24 18 24 21 28 L21 36 L33 36 C34 24 41 15 46.4 10 Z"
            fill={themeGold}
            fillOpacity={isDark ? 0.08 : 0.075}
          />
        </Svg>
      </View>

      {/* Left thumbnail with overlaid LIVE NOW badge */}
      <View
        style={[
          styles.thumbFrame,
          {
            backgroundColor: colors.surface_2 || colors.surfaceHover,
            borderColor: thumbBorderColor,
          },
        ]}
      >
        {thumbUri ? (
          <Image
            source={{ uri: thumbUri }}
            resizeMode="cover"
            style={styles.thumbImage}
            onError={() => onThumbError?.(stream)}
            accessibilityLabel={titleText || 'Live stream thumbnail'}
          />
        ) : (
          <View style={styles.thumbFallback}>
            <Radio size={22} color={themeGold} />
          </View>
        )}

        <View style={styles.liveNowPill}>
          <LivePulseDot active color="#FFFFFF" size={5} />
          <Text style={styles.liveNowPillText}>LIVE NOW</Text>
        </View>
      </View>

      {/* Middle metadata */}
      <View style={styles.metaCol}>
        <View style={styles.streamTypeRow}>
          <Radio size={12} color={themeGold} />
          <Text style={[styles.streamTypeText, { color: themeGold }]}>
            Live Stream
          </Text>
        </View>

        <Text
          numberOfLines={2}
          ellipsizeMode="tail"
          style={[styles.streamTitle, { color: colors.heading || colors.text }]}
        >
          {titleText}
        </Text>

        {descriptionText ? (
          <Text
            numberOfLines={1}
            ellipsizeMode="tail"
            style={[styles.streamDesc, { color: colors.textSecondary }]}
          >
            {descriptionText}
          </Text>
        ) : null}
      </View>

      {/* Right circular saffron-gold play button */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Play ${titleText || 'live stream'}`}
        onPress={() => onSelectStream?.(stream)}
        hitSlop={6}
        style={({ pressed }) => [
          styles.playCircleBtn,
          {
            backgroundColor: playBg,
            opacity: pressed ? 0.84 : 1,
          },
        ]}
      >
        <View style={styles.playIconNudge}>
          <IconPlay size={14} color={playIconColor} />
        </View>
      </Pressable>
    </Pressable>
  );
};

export const SpecialLiveStreamSection = ({
  streams,
  colors,
  isDark,
  onSelectStream,
}) => {
  const { width: windowWidth } = useWindowDimensions();
  const safeWindowWidth = Number(windowWidth) > 0 ? windowWidth : 390;

  const liveStreams = useMemo(
    () =>
      Array.isArray(streams)
        ? streams.filter((item) => {
            if (!item || item.is_featured === false) return false;
            const st = String(item.status || '').toLowerCase();
            return st === 'live' || st === 'reconnecting';
          })
        : [],
    [streams],
  );

  const isMulti = liveStreams.length > 1;
  const availableWidth = Math.max(260, safeWindowWidth - SPACING.base * 2);
  const cardWidth = isMulti
    ? Math.max(248, Math.round(availableWidth * 0.88))
    : availableWidth;
  const snapInterval = cardWidth + CARD_GAP;

  const scrollRef = useRef(null);
  const resumeTimerRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isInteracting, setIsInteracting] = useState(false);
  const [viewAllVisible, setViewAllVisible] = useState(false);
  const [failedThumbKeys, setFailedThumbKeys] = useState({});

  const clearResumeTimer = useCallback(() => {
    if (resumeTimerRef.current) {
      clearTimeout(resumeTimerRef.current);
      resumeTimerRef.current = null;
    }
  }, []);

  const pauseAutoSlide = useCallback(() => {
    clearResumeTimer();
    setIsInteracting(true);
  }, [clearResumeTimer]);

  const scheduleResumeAutoSlide = useCallback(
    (delayMs = RESUME_AFTER_DRAG_MS) => {
      clearResumeTimer();
      resumeTimerRef.current = setTimeout(() => {
        setIsInteracting(false);
      }, delayMs);
    },
    [clearResumeTimer],
  );

  useEffect(() => () => clearResumeTimer(), [clearResumeTimer]);

  // Keep active index & modal safe when live stream list changes dynamically
  useEffect(() => {
    if (liveStreams.length === 0) {
      setActiveIndex(0);
      setViewAllVisible(false);
      return;
    }
    if (activeIndex >= liveStreams.length) {
      const clamped = liveStreams.length - 1;
      setActiveIndex(clamped);
      scrollRef.current?.scrollTo?.({
        x: clamped * snapInterval,
        animated: false,
      });
    }
  }, [activeIndex, liveStreams.length, snapInterval]);

  const scrollToIndex = useCallback(
    (index, animated = true) => {
      if (liveStreams.length === 0) return;
      const clamped = Math.max(0, Math.min(index, liveStreams.length - 1));
      setActiveIndex(clamped);
      scrollRef.current?.scrollTo?.({
        x: clamped * snapInterval,
        animated,
      });
    },
    [liveStreams.length, snapInterval],
  );

  // Automatic right-to-left sliding when multiple live streams exist
  useEffect(() => {
    if (!isMulti || isInteracting || viewAllVisible) {
      return undefined;
    }
    const slideTimer = setTimeout(() => {
      const nextIdx = (activeIndex + 1) % liveStreams.length;
      scrollToIndex(nextIdx, true);
    }, AUTO_SLIDE_INTERVAL_MS);

    return () => clearTimeout(slideTimer);
  }, [
    activeIndex,
    isInteracting,
    isMulti,
    liveStreams.length,
    scrollToIndex,
    viewAllVisible,
  ]);

  const syncIndexFromEvent = useCallback(
    event => {
      if (!isMulti || snapInterval <= 0) return;
      const offsetX = Number(event?.nativeEvent?.contentOffset?.x || 0);
      const nextIdx = Math.max(
        0,
        Math.min(Math.round(offsetX / snapInterval), liveStreams.length - 1),
      );
      setActiveIndex(prev => (prev === nextIdx ? prev : nextIdx));
    },
    [isMulti, liveStreams.length, snapInterval],
  );

  const handleThumbError = useCallback(stream => {
    const key = String(stream?.id || stream?.youtube_video_id || '');
    if (!key) return;
    setFailedThumbKeys(prev => (prev[key] ? prev : { ...prev, [key]: true }));
  }, []);

  if (liveStreams.length === 0) {
    return null;
  }

  const themeGold = isDark
    ? colors.accentGold || '#D6B364'
    : colors.accent || '#9E7330';
  const sectionHeadingColor = isDark ? colors.textSecondary : '#3A4F45';
  const inactiveDotBg = isDark
    ? 'rgba(130, 153, 183, 0.36)'
    : 'rgba(123, 138, 130, 0.34)';
  const modalBorderColor = isDark
    ? 'rgba(214, 179, 100, 0.32)'
    : colors.border;
  const modalHeaderDividerColor = isDark
    ? 'rgba(214, 179, 100, 0.18)'
    : colors.border;
  const modalCloseBg = isDark
    ? 'rgba(214, 179, 100, 0.12)'
    : colors.surface_2 || '#EFE9DB';

  return (
    <View style={styles.sectionBlock}>
      {/* Section Heading: SPECIAL LIVE STREAM ——  View All → */}
      <View style={styles.sectionHeaderRow}>
        <View style={styles.sectionTitleGroup}>
          <Text style={[styles.sectionLabel, { color: sectionHeadingColor }]}>
            SPECIAL LIVE STREAM
          </Text>
          <View
            style={[styles.sectionAccentBar, { backgroundColor: themeGold }]}
          />
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="View all active live streams"
          onPress={() => setViewAllVisible(true)}
          hitSlop={8}
          style={styles.sectionHeaderAction}
        >
          <Text style={[styles.sectionActionText, { color: themeGold }]}>
            View All
          </Text>
          <IconArrowRight size={13} color={themeGold} />
        </Pressable>
      </View>

      {/* Horizontal Carousel */}
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={isMulti ? snapInterval : undefined}
        snapToAlignment="start"
        scrollEnabled={isMulti}
        scrollEventThrottle={16}
        onTouchStart={pauseAutoSlide}
        onScrollBeginDrag={pauseAutoSlide}
        onScroll={event => {
          if (isInteracting) {
            syncIndexFromEvent(event);
          }
        }}
        onScrollEndDrag={event => {
          syncIndexFromEvent(event);
          scheduleResumeAutoSlide(RESUME_AFTER_DRAG_MS);
        }}
        onMomentumScrollEnd={event => {
          syncIndexFromEvent(event);
          scheduleResumeAutoSlide(1500);
        }}
        style={isMulti ? styles.carouselEdgeBleed : undefined}
        contentContainerStyle={
          isMulti ? styles.carouselMultiContent : styles.carouselSingleContent
        }
      >
        {liveStreams.map((stream, index) => {
          const itemKey = String(
            stream.id || stream.youtube_video_id || `live-${index}`,
          );
          return (
            <StreamCardVisual
              key={itemKey}
              stream={stream}
              index={index}
              isActive={index === activeIndex}
              cardWidth={cardWidth}
              colors={colors}
              isDark={isDark}
              onSelectStream={onSelectStream}
              thumbFailed={Boolean(failedThumbKeys[itemKey])}
              onThumbError={handleThumbError}
            />
          );
        })}
      </ScrollView>

      {/* Synchronized Pagination Dots */}
      <View
        accessibilityRole="tablist"
        accessibilityLabel="Live stream pages"
        style={styles.dotsRow}
      >
        {liveStreams.map((stream, index) => {
          const isDotActive = index === activeIndex;
          const dotKey = String(
            stream.id || stream.youtube_video_id || `dot-${index}`,
          );
          return (
            <Pressable
              key={dotKey}
              accessibilityRole="button"
              accessibilityLabel={`Live stream ${index + 1} of ${liveStreams.length}`}
              accessibilityState={{ selected: isDotActive }}
              hitSlop={6}
              onPress={() => {
                pauseAutoSlide();
                scrollToIndex(index, true);
                scheduleResumeAutoSlide(RESUME_AFTER_DRAG_MS);
              }}
              style={[
                styles.dot,
                isDotActive
                  ? [styles.dotActive, { backgroundColor: themeGold }]
                  : { backgroundColor: inactiveDotBg },
              ]}
            />
          );
        })}
      </View>

      {/* View All Modal */}
      <Modal
        visible={viewAllVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setViewAllVisible(false)}
      >
        <View
          style={[
            styles.modalBackdrop,
            { backgroundColor: colors.modalBackdrop || 'rgba(3, 14, 31, 0.82)' },
          ]}
        >
          <View
            style={[
              styles.modalSheet,
              {
                backgroundColor: colors.background,
                borderColor: modalBorderColor,
              },
            ]}
          >
            <View
              style={[
                styles.modalHeader,
                { borderBottomColor: modalHeaderDividerColor },
              ]}
            >
              <View style={styles.sectionTitleGroup}>
                <Text
                  style={[
                    styles.modalTitle,
                    { color: colors.heading || colors.text },
                  ]}
                >
                  Special Live Streams
                </Text>
                <View style={styles.countPill}>
                  <Text style={styles.countPillText}>
                    {liveStreams.length} LIVE
                  </Text>
                </View>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close live streams list"
                onPress={() => setViewAllVisible(false)}
                hitSlop={8}
                style={[styles.modalCloseBtn, { backgroundColor: modalCloseBg }]}
              >
                <IconClose size={18} color={colors.heading || colors.text} />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.modalListContent}
            >
              {liveStreams.map((stream, index) => {
                const itemKey = String(
                  stream.id || stream.youtube_video_id || `modal-${index}`,
                );
                return (
                  <StreamCardVisual
                    key={`modal-${itemKey}`}
                    stream={stream}
                    index={index}
                    isActive={index === activeIndex}
                    cardWidth="100%"
                    colors={colors}
                    isDark={isDark}
                    thumbFailed={Boolean(failedThumbKeys[itemKey])}
                    onThumbError={handleThumbError}
                    onSelectStream={selected => {
                      setViewAllVisible(false);
                      onSelectStream?.(selected);
                    }}
                  />
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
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

  sectionLabel: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 11.5,
    letterSpacing: 1.6,
    textTransform: 'uppercase',
  },

  sectionAccentBar: {
    width: 24,
    height: 2,
    borderRadius: RADII.full,
    opacity: 0.85,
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

  carouselEdgeBleed: {
    marginHorizontal: -SPACING.base,
  },

  carouselMultiContent: {
    paddingHorizontal: SPACING.base,
    gap: CARD_GAP,
  },

  carouselSingleContent: {
    gap: CARD_GAP,
  },

  card: {
    position: 'relative',
    overflow: 'hidden',
    borderRadius: RADII.xl,
    padding: 12,
    minHeight: 104,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },

  lightCardShadow: {
    elevation: 2,
    shadowColor: '#162D24',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },

  darkActiveGlow: {
    shadowColor: '#D6B364',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 8,
  },

  domeWatermark: {
    position: 'absolute',
    right: 10,
    bottom: -2,
    zIndex: 0,
  },

  thumbFrame: {
    position: 'relative',
    width: 106,
    height: 80,
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
    zIndex: 1,
  },

  thumbImage: {
    width: '100%',
    height: '100%',
  },

  thumbFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  liveNowPill: {
    position: 'absolute',
    top: 6,
    left: 6,
    backgroundColor: '#E53935',
    borderRadius: RADII.full,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },

  liveNowPillText: {
    fontFamily: FONTS.uiBold,
    fontSize: 8.5,
    lineHeight: 11,
    letterSpacing: 0.45,
    color: '#FFFFFF',
  },

  metaCol: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    gap: 3,
    zIndex: 1,
  },

  streamTypeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },

  streamTypeText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 11,
    lineHeight: 14,
  },

  streamTitle: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 16,
    lineHeight: 20,
  },

  streamDesc: {
    fontFamily: FONTS.uiRegular,
    fontSize: 12,
    lineHeight: 16,
  },

  playCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: RADII.full,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },

  playIconNudge: {
    marginLeft: 1.5,
  },

  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingTop: 2,
  },

  dot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },

  dotActive: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },

  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },

  modalSheet: {
    maxHeight: '72%',
    borderTopLeftRadius: RADII.xl + 4,
    borderTopRightRadius: RADII.xl + 4,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingBottom: SPACING.xl,
  },

  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.base,
    paddingVertical: SPACING.md + 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },

  modalTitle: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 18,
  },

  countPill: {
    backgroundColor: '#E53935',
    borderRadius: RADII.full,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },

  countPillText: {
    fontFamily: FONTS.uiBold,
    fontSize: 10,
    letterSpacing: 0.5,
    color: '#FFFFFF',
  },

  modalCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: RADII.full,
    alignItems: 'center',
    justifyContent: 'center',
  },

  modalListContent: {
    padding: SPACING.base,
    gap: SPACING.md,
  },
});

export default SpecialLiveStreamSection;
