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
import { fetchLiveStreamStatus } from '../services/notificationsService';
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

function deriveWhepUrl(hlsUrl, streamObj) {
  if (streamObj?.whep_url) return String(streamObj.whep_url);
  if (!hlsUrl) return '';
  try {
    const parsed = new URL(hlsUrl);
    if (!/\/index\.m3u8$/i.test(parsed.pathname)) return '';
    if (parsed.port === '8888') {
      parsed.port = '8889';
      parsed.pathname = parsed.pathname.replace(/\/index\.m3u8$/i, '/whep');
      parsed.search = '';
      return parsed.toString();
    }
    if (parsed.pathname.startsWith('/hls/')) {
      parsed.pathname = parsed.pathname
        .replace(/^\/hls\//, '/whip/')
        .replace(/\/index\.m3u8$/i, '/whep');
      parsed.search = '';
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

function buildHlsEmbedHtml(hlsUrl, posterUrl = '', whepUrl = '') {
  const safeHls = JSON.stringify(String(hlsUrl || ''));
  const safePoster = JSON.stringify(String(posterUrl || ''));
  const safeWhep = JSON.stringify(String(whepUrl || ''));
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <script src="https://cdn.jsdelivr.net/npm/hls.js@1.5.17/dist/hls.min.js"></script>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; -webkit-tap-highlight-color: transparent; }
    html, body { width: 100%; height: 100%; background: #000; overflow: hidden; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #fff; }
    .stage { position: relative; width: 100%; height: 100%; background: #000; }
    video { width: 100%; height: 100%; background: #000; object-fit: contain; display: block; }
    .hud-bottom { position: absolute; left: 0; right: 0; bottom: 0; padding: 24px 10px 8px; background: linear-gradient(to top, rgba(0,0,0,0.85), rgba(0,0,0,0.4) 58%, transparent); transition: opacity 0.2s ease; z-index: 5; }
    .stage.hidden-ui .hud-bottom { opacity: 0; pointer-events: none; }
    .scrub { width: 100%; height: 3px; appearance: none; -webkit-appearance: none; border-radius: 99px; outline: none; margin-bottom: 6px; background: rgba(255,255,255,0.28); }
    .scrub::-webkit-slider-thumb { appearance: none; -webkit-appearance: none; width: 12px; height: 12px; border-radius: 50%; background: #fff; }
    .row { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
    .left, .right { display: flex; align-items: center; gap: 4px; }
    button.ctrl { border: 0; background: transparent; color: #fff; height: 32px; min-width: 32px; padding: 0 6px; border-radius: 6px; font-size: 13px; font-weight: 600; display: inline-flex; align-items: center; justify-content: center; gap: 4px; }
    button.ctrl:active { background: rgba(255,255,255,0.18); }
    .live-indicator { display: inline-flex; align-items: center; gap: 5px; border: 0; background: transparent; color: #fff; font-size: 12px; font-weight: 600; padding: 4px 6px; border-radius: 6px; }
    .live-indicator .ldot { width: 7px; height: 7px; border-radius: 50%; background: #ff0000; }
    .live-indicator.behind { opacity: 0.85; }
    .live-indicator.behind .ldot { background: #9e9e9e; }
  </style>
</head>
<body>
  <div id="stage" class="stage">
    <video id="video" playsinline webkit-playsinline autoplay></video>
    <div class="hud-bottom" id="hudBottom">
      <input id="scrub" class="scrub" type="range" min="0" max="30" step="0.2" value="30" />
      <div class="row">
        <div class="left">
          <button id="playBtn" class="ctrl" aria-label="Play or Pause">&#10074;&#10074;</button>
          <button id="muteBtn" class="ctrl" aria-label="Mute or Unmute">&#128266;</button>
          <button id="liveBtn" class="live-indicator" aria-label="Live"><span class="ldot"></span><span>Live</span></button>
        </div>
        <div class="right">
          <button id="fsBtn" class="ctrl" aria-label="Fullscreen">&#x26F6;</button>
        </div>
      </div>
    </div>
  </div>
  <script>
    (function() {
      var stage = document.getElementById('stage');
      var video = document.getElementById('video');
      var scrub = document.getElementById('scrub');
      var playBtn = document.getElementById('playBtn');
      var muteBtn = document.getElementById('muteBtn');
      var liveBtn = document.getElementById('liveBtn');
      var fsBtn = document.getElementById('fsBtn');

      var hlsUrl = ${safeHls};
      var whepUrl = ${safeWhep};
      var poster = ${safePoster};
      if (poster) video.setAttribute('poster', poster);

      var engine = 'hls';
      var hls = null;
      var pc = null;
      var whepLoc = null;
      var hideTimer = null;
      var behindSec = 0;

      function post(type, detail) {
        try {
          window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ type: type, detail: detail || '' }));
        } catch (e) {}
      }

      var connectTimeout = setTimeout(function() {
        if (video.readyState < 2) {
          if (engine === 'whep') {
            startHls();
            connectTimeout = setTimeout(function() {
              if (video.readyState < 2) post('error', 'timeout');
            }, 8000);
          } else {
            post('error', 'timeout');
          }
        }
      }, 8000);

      function showUI() {
        stage.classList.remove('hidden-ui');
        if (hideTimer) clearTimeout(hideTimer);
        if (!video.paused) {
          hideTimer = setTimeout(function() { stage.classList.add('hidden-ui'); }, 3200);
        }
      }

      function updateLiveUi() {
        var behind = (engine === 'hls' && behindSec > 3) || video.paused;
        liveBtn.classList.toggle('behind', behind);
        playBtn.innerHTML = video.paused ? '&#9654;' : '&#10074;&#10074;';
        muteBtn.innerHTML = video.muted ? '&#128263;' : '&#128266;';
        if (engine === 'whep') {
          var col = video.paused ? 'rgba(255,255,255,0.8)' : '#ff0000';
          scrub.style.background = 'linear-gradient(to right, ' + col + ' 0%, ' + col + ' 100%, rgba(255,255,255,0.28) 100%)';
        }
      }

      function destroyAll() {
        if (hls) { try { hls.destroy(); } catch (e) {} hls = null; }
        if (pc) { try { pc.close(); } catch (e) {} pc = null; }
        if (whepLoc) { fetch(whepLoc, { method: 'DELETE' }).catch(function() {}); whepLoc = null; }
        video.srcObject = null;
        video.removeAttribute('src');
      }

      function startWhep() {
        destroyAll();
        engine = 'whep';
        post('buffering');
        try {
          pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
          pc.addTransceiver('video', { direction: 'recvonly' });
          pc.addTransceiver('audio', { direction: 'recvonly' });
          var ms = new MediaStream();
          pc.ontrack = function(ev) {
            if (ev.track) {
              ms.addTrack(ev.track);
              if (video.srcObject !== ms) video.srcObject = ms;
              video.play().catch(function() { video.muted = true; updateLiveUi(); video.play().catch(function() {}); });
            }
          };
          pc.onconnectionstatechange = function() {
            if (pc.connectionState === 'connected') {
              clearTimeout(connectTimeout);
              post('playing');
            } else if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
              startHls();
            }
          };
          pc.createOffer().then(function(o) { return pc.setLocalDescription(o); }).then(function() {
            return new Promise(function(res) {
              if (pc.iceGatheringState === 'complete') return res();
              var t = setTimeout(res, 1500);
              pc.onicegatheringstatechange = function() { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } };
            });
          }).then(function() {
            return fetch(whepUrl, { method: 'POST', headers: { 'Content-Type': 'application/sdp' }, body: pc.localDescription.sdp });
          }).then(function(r) {
            if (!r.ok) throw new Error('unavailable');
            var loc = r.headers.get('Location');
            if (loc) try { whepLoc = new URL(loc, whepUrl).toString(); } catch (e) {}
            return r.text();
          }).then(function(sdp) {
            return pc.setRemoteDescription({ type: 'answer', sdp: sdp });
          }).catch(function() {
            startHls();
          });
        } catch (e) {
          startHls();
        }
      }

      function startHls() {
        destroyAll();
        engine = 'hls';
        if (window.Hls && window.Hls.isSupported()) {
          hls = new window.Hls({
            lowLatencyMode: true,
            liveSyncDurationCount: 1,
            liveMaxLatencyDurationCount: 3,
            maxLiveSyncPlaybackRate: 1.5,
            backBufferLength: 35,
            maxBufferLength: 10
          });
          hls.loadSource(hlsUrl);
          hls.attachMedia(video);
          hls.on(window.Hls.Events.MANIFEST_PARSED, function() {
            clearTimeout(connectTimeout);
            post('playing');
            video.play().catch(function() { video.muted = true; updateLiveUi(); video.play().catch(function() {}); });
          });
          hls.on(window.Hls.Events.ERROR, function(_e, data) {
            if (!data || !data.fatal) return;
            if (data.type === window.Hls.ErrorTypes.NETWORK_ERROR) {
              post('buffering');
              hls.startLoad();
            } else if (data.type === window.Hls.ErrorTypes.MEDIA_ERROR) {
              hls.recoverMediaError();
            } else {
              hls.destroy();
              post('error', 'stream_error');
            }
          });
        } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
          video.src = hlsUrl;
          video.addEventListener('loadedmetadata', function() {
            clearTimeout(connectTimeout);
            post('playing');
            video.play().catch(function() {});
          });
        } else {
          post('error', 'unsupported');
        }
      }

      video.addEventListener('waiting', function() { post('buffering'); });
      video.addEventListener('playing', function() { clearTimeout(connectTimeout); post('playing'); updateLiveUi(); showUI(); });
      video.addEventListener('canplay', function() { clearTimeout(connectTimeout); post('playing'); });
      video.addEventListener('pause', updateLiveUi);
      video.addEventListener('volumechange', updateLiveUi);
      video.addEventListener('error', function() { if (engine === 'hls') post('error', 'video_error'); });
      video.addEventListener('timeupdate', function() {
        if (engine !== 'hls' || !video.seekable || video.seekable.length === 0) return;
        var s = video.seekable.start(0);
        var e = video.seekable.end(video.seekable.length - 1);
        scrub.min = s;
        scrub.max = Math.max(s + 1, e);
        scrub.value = video.currentTime;
        behindSec = Math.max(0, e - video.currentTime);
        var pct = Math.min(100, Math.max(0, ((video.currentTime - s) / Math.max(1, e - s)) * 100));
        var col = (behindSec > 3 || video.paused) ? 'rgba(255,255,255,0.8)' : '#ff0000';
        scrub.style.background = 'linear-gradient(to right, ' + col + ' 0%, ' + col + ' ' + pct + '%, rgba(255,255,255,0.28) ' + pct + '%, rgba(255,255,255,0.28) 100%)';
        updateLiveUi();
      });

      stage.addEventListener('click', function(ev) {
        if (ev.target.closest('#hudBottom')) return;
        showUI();
      });
      playBtn.addEventListener('click', function() { if (video.paused) video.play().catch(function(){}); else video.pause(); showUI(); });
      muteBtn.addEventListener('click', function() { video.muted = !video.muted; updateLiveUi(); showUI(); });
      liveBtn.addEventListener('click', function() {
        if (engine === 'hls') {
          if (hls && hls.liveSyncPosition) video.currentTime = hls.liveSyncPosition;
          else if (video.seekable && video.seekable.length > 0) video.currentTime = video.seekable.end(video.seekable.length - 1);
          behindSec = 0;
          if (whepUrl) startWhep();
        }
        video.play().catch(function(){});
        updateLiveUi();
        showUI();
      });
      scrub.addEventListener('input', function() {
        if (engine === 'whep') { startHls(); return; }
        video.currentTime = parseFloat(scrub.value);
        showUI();
      });
      fsBtn.addEventListener('click', function() {
        if (document.fullscreenElement) document.exitFullscreen && document.exitFullscreen();
        else if (stage.requestFullscreen) stage.requestFullscreen();
        else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
      });

      if (whepUrl) startWhep(); else startHls();
    })();
  </script>
</body>
</html>`;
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

  const streamId = stream?.id || params?.streamId || null;
  const title = stream?.title || params?.title || 'ShabadSetu Live Stream';
  const description = stream?.description || params?.description || '';
  const initialStatus = String(stream?.status || params?.status || 'live').toLowerCase();
  const [liveStatus, setLiveStatus] = useState(initialStatus);

  const sourceType = String(
    stream?.source_type || stream?.sourceType || '',
  ).toLowerCase();
  const playbackProtocol = String(
    stream?.playback_protocol || stream?.playbackProtocol || '',
  ).toLowerCase();
  const playbackUrl = String(
    stream?.playback_url || stream?.playbackUrl || params?.playbackUrl || '',
  ).trim();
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

  const isNativeHls = useMemo(() => {
    if (playbackProtocol === 'hls' && playbackUrl) return true;
    if ((sourceType === 'webrtc' || sourceType === 'rtmp') && playbackUrl) return true;
    if (/\.m3u8(\?|$)/i.test(playbackUrl || youtubeUrl)) return true;
    return false;
  }, [playbackProtocol, playbackUrl, sourceType, youtubeUrl]);

  const effectiveHlsUrl = isNativeHls ? playbackUrl || youtubeUrl : '';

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

  // Sync live status while viewer is watching so ended/reconnecting updates cleanly
  useEffect(() => {
    if (!streamId) return undefined;
    let active = true;
    const poll = () => {
      fetchLiveStreamStatus(streamId)
        .then((next) => {
          if (active && next?.status) {
            setLiveStatus(String(next.status).toLowerCase());
          }
        })
        .catch(() => {});
    };
    const timer = setInterval(poll, 15000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [streamId]);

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
  }, [videoId, effectiveHlsUrl]);

  const status = liveStatus;
  const isOfflineOrEnded = status === 'ended' || status === 'offline' || status === 'failed';
  const badgeText =
    status === 'live'
      ? 'LIVE BROADCAST'
      : status === 'reconnecting'
      ? 'RECONNECTING'
      : isOfflineOrEnded
      ? 'BROADCAST ENDED'
      : 'SCHEDULED STREAM';
  const chipText =
    status === 'live'
      ? 'LIVE NOW'
      : status === 'reconnecting'
      ? 'RECONNECTING'
      : isOfflineOrEnded
      ? 'OFFLINE'
      : 'SCHEDULED';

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
              {badgeText}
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
          {isOfflineOrEnded ? (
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
                  This live broadcast has ended.
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={handleReload}
                  style={styles.retryBtn}
                >
                  <IconRefresh size={15} color="#0A1B35" />
                  <Text style={styles.retryText}>Check Again</Text>
                </Pressable>
              </View>
            </View>
          ) : isNativeHls && effectiveHlsUrl && !webError ? (
            <View style={styles.videoFrame}>
              <WebView
                key={`hls-${streamId || effectiveHlsUrl}-${reloadNonce}`}
                source={{
                  html: buildHlsEmbedHtml(
                    effectiveHlsUrl,
                    thumbnailUrl || '',
                    deriveWhepUrl(effectiveHlsUrl, stream),
                  ),
                  baseUrl:
                    typeof __DEV__ !== 'undefined' &&
                    __DEV__ &&
                    effectiveHlsUrl.startsWith('http://')
                      ? 'http://localhost'
                      : 'https://www.shabadsetu.in',
                }}
                originWhitelist={['*']}
                javaScriptEnabled
                domStorageEnabled
                allowsInlineMediaPlayback
                allowsFullscreenVideo
                mixedContentMode={
                  typeof __DEV__ !== 'undefined' &&
                  __DEV__ &&
                  effectiveHlsUrl.startsWith('http://')
                    ? 'always'
                    : 'never'
                }
                mediaPlaybackRequiresUserAction={false}
                setSupportMultipleWindows={false}
                onMessage={({ nativeEvent }) => {
                  try {
                    const msg = JSON.parse(nativeEvent?.data || '{}');
                    if (msg.type === 'playing') {
                      setWebLoading(false);
                      setWebError(false);
                    } else if (msg.type === 'buffering') {
                      setWebLoading(true);
                    } else if (msg.type === 'error') {
                      setWebLoading(false);
                      setWebError(true);
                    }
                  } catch {
                    // Ignore malformed messages
                  }
                }}
                onError={() => {
                  setWebLoading(false);
                  setWebError(true);
                }}
                style={styles.webview}
              />
              {webLoading ? (
                <View style={styles.loadingOverlay}>
                  <ActivityIndicator size="large" color="#D6B364" />
                  <Text style={styles.loadingText}>
                    Connecting to ShabadSetu Live Kirtan...
                  </Text>
                </View>
              ) : null}
            </View>
          ) : videoId && !webError ? (
            <View style={styles.videoFrame}>
              <WebView
                key={`yt-${videoId}-${reloadNonce}`}
                source={{
                  html: buildEmbedHtml(videoId),
                  baseUrl: 'https://www.shabadsetu.in',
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
                    reqUrl.startsWith('https://www.shabadsetu.in') ||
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
                {chipText}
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
