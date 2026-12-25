import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AudioPro, AudioProState } from 'react-native-audio-pro';
import { WebView } from 'react-native-webview';

import { useUserPreferences } from '../context/UserPreferencesContext';
import {
  IconArrowLeft,
  IconCalendar,
  IconRefresh,
  Radio,
} from '../components/Icons';
import { FONTS, RADII, SPACING } from '../theme/tokens';

const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;

export function extractYouTubeVideoId(urlOrId) {
  const raw = String(urlOrId || '').trim();
  if (!raw) return null;
  if (YOUTUBE_ID_RE.test(raw)) return raw;

  try {
    const parsed = new URL(raw);
    const host = parsed.hostname.toLowerCase();
    let candidate = null;

    if (host === 'youtu.be') {
      candidate = parsed.pathname.replace(/^\/+/, '').split('/')[0];
    } else if (
      host === 'youtube.com' ||
      host === 'www.youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'www.youtube-nocookie.com'
    ) {
      if (parsed.pathname === '/watch') {
        candidate = parsed.searchParams.get('v');
      } else if (parsed.pathname.startsWith('/live/')) {
        candidate = parsed.pathname.slice('/live/'.length).split('/')[0];
      } else if (parsed.pathname.startsWith('/embed/')) {
        candidate = parsed.pathname.slice('/embed/'.length).split('/')[0];
      } else if (parsed.pathname.startsWith('/shorts/')) {
        candidate = parsed.pathname.slice('/shorts/'.length).split('/')[0];
      } else if (parsed.pathname.startsWith('/v/')) {
        candidate = parsed.pathname.slice('/v/'.length).split('/')[0];
      }
    }

    return candidate && YOUTUBE_ID_RE.test(candidate) ? candidate : null;
  } catch {
    const match =
      /(?:v=|youtu\.be\/|\/live\/|\/embed\/|\/shorts\/)([A-Za-z0-9_-]{11})/.exec(
        raw,
      );
    return match ? match[1] : null;
  }
}

export function getYouTubeThumbnailUrl(videoId) {
  return videoId && YOUTUBE_ID_RE.test(String(videoId))
    ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`
    : null;
}

function buildEmbedHtml(videoId) {
  const safeId = encodeURIComponent(videoId);
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: 100%; height: 100%; background: #000000; overflow: hidden; }
    iframe { width: 100%; height: 100%; border: 0; display: block; }
  </style>
</head>
<body>
  <iframe
    src="https://www.youtube.com/embed/${safeId}?autoplay=1&playsinline=1&rel=0&modestbranding=1&iv_load_policy=3"
    title="ShabadSetu Live Broadcast"
    referrerpolicy="strict-origin-when-cross-origin"
    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
    allowfullscreen
  ></iframe>
</body>
</html>`;
}

function formatStreamDateLabel(isoValue) {
  if (!isoValue) return '';
  const dt = new Date(isoValue);
  if (Number.isNaN(dt.getTime())) return '';
  try {
    return dt.toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return dt.toISOString();
  }
}

export const LiveStreamPlayerScreen = ({ navigation, route }) => {
  const { colors, isDark } = useUserPreferences();
  const params = route?.params || {};
  const stream = params.stream || params;

  const title = stream?.title || params?.title || 'ShabadSetu Live Stream';
  const description = stream?.description || params?.description || '';
  const status = String(stream?.status || params?.status || 'live').toLowerCase();
  const youtubeUrl =
    stream?.youtube_url ||
    stream?.youtubeUrl ||
    params?.youtubeUrl ||
    stream?.stream_url ||
    params?.streamUrl ||
    '';

  const videoId = useMemo(
    () =>
      extractYouTubeVideoId(
        stream?.youtube_video_id || stream?.youtubeVideoId || youtubeUrl,
      ),
    [stream?.youtube_video_id, stream?.youtubeVideoId, youtubeUrl],
  );

  const thumbnailUrl =
    stream?.thumbnail_url ||
    stream?.thumbnailUrl ||
    params?.thumbnailUrl ||
    getYouTubeThumbnailUrl(videoId);

  const timeLabel = formatStreamDateLabel(
    stream?.started_at ||
      stream?.startedAt ||
      stream?.scheduled_start_at ||
      stream?.scheduledStartAt,
  );

  const [reloadNonce, setReloadNonce] = useState(0);
  const [webLoading, setWebLoading] = useState(true);
  const [webError, setWebError] = useState(false);

  // Pause background Kirtan / Audio Paath so in-app broadcast audio is clear
  useEffect(() => {
    try {
      const currentState = AudioPro?.getState?.();
      if (
        currentState === AudioProState.PLAYING ||
        currentState === AudioProState.LOADING
      ) {
        AudioPro?.stop?.();
      }
    } catch {
      // Non-fatal audio stop guard
    }
  }, [videoId]);

  const accentGold = isDark ? colors.accentGold || '#D6B364' : colors.accent || '#9E7330';
  const surfaceBg = colors.surface;
  const headingColor = colors.heading || colors.text;
  const borderSubtle = isDark ? 'rgba(214, 179, 100, 0.24)' : colors.border;

  const handleReload = () => {
    setWebError(false);
    setWebLoading(true);
    setReloadNonce(n => n + 1);
  };

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <View
        style={[
          styles.header,
          { borderBottomColor: borderSubtle, backgroundColor: surfaceBg },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => navigation.goBack()}
          style={({ pressed }) => [
            styles.backBtn,
            {
              backgroundColor: isDark
                ? 'rgba(214, 179, 100, 0.12)'
                : colors.primaryLight || '#E5EFEA',
              opacity: pressed ? 0.72 : 1,
            },
          ]}
        >
          <IconArrowLeft size={19} color={headingColor} />
        </Pressable>

        <View style={styles.headerCenter}>
          <View
            style={[
              styles.headerBadge,
              status === 'live' ? styles.livePillBg : { backgroundColor: isDark ? 'rgba(214, 179, 100, 0.16)' : '#F2EBDC' },
            ]}
          >
            <Text
              style={[
                styles.headerBadgeText,
                status === 'live' ? styles.livePillText : { color: accentGold },
              ]}
            >
              {status === 'live' ? 'LIVE BROADCAST' : 'SCHEDULED STREAM'}
            </Text>
          </View>
          <Text
            numberOfLines={1}
            style={[styles.headerTitle, { color: headingColor }]}
          >
            {title}
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Reload stream"
          onPress={handleReload}
          style={({ pressed }) => [
            styles.backBtn,
            {
              backgroundColor: isDark
                ? 'rgba(214, 179, 100, 0.12)'
                : colors.primaryLight || '#E5EFEA',
              opacity: pressed ? 0.72 : 1,
            },
          ]}
        >
          <IconRefresh size={17} color={accentGold} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.playerShell, { borderColor: borderSubtle }]}>
          {videoId && !webError ? (
            <View style={styles.videoFrame}>
              <WebView
                key={`yt-${videoId}-${reloadNonce}`}
                source={{
                  html: buildEmbedHtml(videoId),
                  baseUrl: 'https://shabadsetu.vercel.app',
                }}
                originWhitelist={['*']}
                javaScriptEnabled
                domStorageEnabled
                allowsInlineMediaPlayback
                allowsFullscreenVideo
                mediaPlaybackRequiresUserAction={false}
                setSupportMultipleWindows={false}
                onLoadEnd={() => setWebLoading(false)}
                onError={() => {
                  setWebLoading(false);
                  setWebError(true);
                }}
                onHttpError={({ nativeEvent }) => {
                  if (nativeEvent?.statusCode >= 500) {
                    setWebLoading(false);
                    setWebError(true);
                  }
                }}
                onShouldStartLoadWithRequest={request => {
                  const reqUrl = String(request?.url || '');
                  if (
                    reqUrl.startsWith('about:blank') ||
                    reqUrl.startsWith('https://shabadsetu.vercel.app') ||
                    reqUrl.startsWith('https://www.youtube.com/embed/') ||
                    reqUrl.startsWith('https://www.youtube-nocookie.com/embed/')
                  ) {
                    return true;
                  }
                  // Keep navigation inside our app rather than opening external YouTube app/browser
                  return false;
                }}
                style={styles.webview}
              />
              {webLoading ? (
                <View style={styles.loadingOverlay}>
                  <ActivityIndicator size="large" color="#D6B364" />
                  <Text style={styles.loadingText}>
                    Loading broadcast in ShabadSetu...
                  </Text>
                </View>
              ) : null}
            </View>
          ) : (
            <View style={styles.fallbackFrame}>
              {thumbnailUrl ? (
                <Image
                  source={{ uri: thumbnailUrl }}
                  resizeMode="cover"
                  style={styles.fallbackImage}
                />
              ) : null}
              <View style={styles.fallbackOverlay}>
                <Radio size={28} color="#D6B364" />
                <Text style={styles.fallbackHeading}>
                  {webError
                    ? 'Could not load video player right now'
                    : 'Stream link unavailable'}
                </Text>
                {webError ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={handleReload}
                    style={styles.retryBtn}
                  >
                    <IconRefresh size={15} color="#0A1B35" />
                    <Text style={styles.retryText}>Retry Player</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          )}
        </View>

        <View
          style={[
            styles.infoCard,
            { backgroundColor: surfaceBg, borderColor: borderSubtle },
          ]}
        >
          <View style={styles.metaRow}>
            <View
              style={[
                styles.statusChip,
                status === 'live'
                  ? styles.livePillBg
                  : { backgroundColor: isDark ? 'rgba(214, 179, 100, 0.16)' : '#F2EBDC' },
              ]}
            >
              <Text
                style={[
                  styles.statusChipText,
                  status === 'live' ? styles.livePillText : { color: accentGold },
                ]}
              >
                {status === 'live' ? 'LIVE NOW' : 'SCHEDULED'}
              </Text>
            </View>

            {timeLabel ? (
              <View style={styles.timeWrap}>
                <IconCalendar size={14} color={colors.textSecondary} />
                <Text style={[styles.timeText, { color: colors.textSecondary }]}>
                  {timeLabel}
                </Text>
              </View>
            ) : null}
          </View>

          <Text style={[styles.streamTitle, { color: headingColor }]}>
            {title}
          </Text>

          {description ? (
            <Text style={[styles.streamDesc, { color: colors.textSecondary }]}>
              {description}
            </Text>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: RADII.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
    gap: 2,
  },
  headerBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADII.sm,
  },
  headerBadgeText: {
    fontFamily: FONTS.uiBold,
    fontSize: 10,
    letterSpacing: 0.7,
  },
  headerTitle: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 15,
  },
  livePillBg: {
    backgroundColor: '#E85D3F',
  },
  livePillText: {
    color: '#FFFFFF',
  },
  scrollContent: {
    padding: SPACING.md,
    gap: SPACING.md,
  },
  playerShell: {
    borderRadius: RADII.xl,
    overflow: 'hidden',
    borderWidth: 1,
    backgroundColor: '#000000',
  },
  videoFrame: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#000000',
    position: 'relative',
  },
  webview: {
    flex: 1,
    backgroundColor: '#000000',
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(4, 15, 34, 0.86)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  loadingText: {
    fontFamily: FONTS.uiMedium,
    fontSize: 13,
    color: '#E7EEF8',
  },
  fallbackFrame: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#071B37',
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fallbackImage: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.38,
  },
  fallbackOverlay: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.lg,
  },
  fallbackHeading: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 14,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#D6B364',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.md,
    marginTop: 4,
  },
  retryText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 13,
    color: '#0A1B35',
  },
  infoCard: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: SPACING.xs,
  },
  statusChip: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADII.sm,
  },
  statusChipText: {
    fontFamily: FONTS.uiBold,
    fontSize: 10.5,
    letterSpacing: 0.6,
  },
  timeWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  timeText: {
    fontFamily: FONTS.uiRegular,
    fontSize: 12,
  },
  streamTitle: {
    fontFamily: FONTS.uiBold,
    fontSize: 17,
    lineHeight: 23,
  },
  streamDesc: {
    fontFamily: FONTS.uiRegular,
    fontSize: 13.5,
    lineHeight: 20,
  },
});

export default LiveStreamPlayerScreen;
