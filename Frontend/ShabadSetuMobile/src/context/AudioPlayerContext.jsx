import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Image } from 'react-native';
import {
  AudioPro,
  AudioProContentType,
  AudioProEventType,
  AudioProState,
  useAudioPro,
} from 'react-native-audio-pro';
import audioApi from '../services/audioApi';
import AUDIO_CATALOG_FALLBACK from '../config/audioCatalogFallback';
import { getOnlineErrorMessage } from '../utils/onlineError';
import { useUserPreferences } from './UserPreferencesContext';

const AudioPlayerContext = createContext(null);

export const LIVE_KIRTAN_TRACK_ID = 'sgpc-live-kirtan';
export const LIVE_KIRTAN_LOUDNESS_GAIN_MB = 2000;

export const LIVE_KIRTAN_STREAMS = [
  'https://radio.sikhnet.com/proxy/channel09/live',
  'https://live.sgpc.net:8442/;',
  'https://live.sgpc.net:8443/;',
  'http://123.63.122.242:8000/;',
];

const FALLBACK_ARTWORK =
  Image.resolveAssetSource(require('../assets/images/logo.png'))?.uri ||
  'https://ik.imagekit.io/anish03/shabadsetu-audio/japji-sahib.mp3';

const LIVE_KIRTAN_ARTWORK =
  Image.resolveAssetSource(require('../assets/images/hero-sanctuary.jpg'))
    ?.uri || FALLBACK_ARTWORK;

const buildLiveKirtanTrack = (url) => ({
  id: LIVE_KIRTAN_TRACK_ID,
  slug: LIVE_KIRTAN_TRACK_ID,
  isLive: true,
  audio_url: url,
  title: 'Sri Harmandir Sahib',
  english_name: 'Sri Harmandir Sahib',
  punjabi_name: 'ਸ੍ਰੀ ਹਰਿਮੰਦਰ ਸਾਹਿਬ',
  author: 'Gurbani Kirtan · Sri Amritsar',
  artwork: LIVE_KIRTAN_ARTWORK,
});

const toAudioProTrack = (track) => ({
  id: String(track.slug || track.id),
  url: track.audio_url,
  title: track.english_name || track.title || 'Gurbani Paath',
  artist: track.author || 'ShabadSetu Audio Paath',
  album: track.punjabi_name || track.gurmukhi_title || 'ShabadSetu',
  artwork: track.artwork || FALLBACK_ARTWORK,
});

export const AudioPlayerProvider = ({ children }) => {
  const { audioPlaybackSpeed, setAudioPlaybackSpeed } = useUserPreferences();
  const {
    state,
    position,
    duration: nativeDurationMs,
    playingTrack,
    playbackSpeed,
    volume: nativeVolume,
    error: nativeError,
  } = useAudioPro();

  const [playlist, setPlaylist] = useState(() =>
    AUDIO_CATALOG_FALLBACK.filter((b) => b.is_available)
  );
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState(null);
  const [currentTrack, setCurrentTrack] = useState(null);
  const [isMuted, setIsMuted] = useState(false);
  const [lastNonZeroVolume, setLastNonZeroVolume] = useState(1);
  const [isRepeating, setIsRepeating] = useState(false);
  const [isShuffled, setIsShuffled] = useState(false);
  const [error, setError] = useState(null);
  const [isMiniPlayerVisible, setIsMiniPlayerVisible] = useState(false);
  const [liveKirtanError, setLiveKirtanError] = useState(null);

  const playlistRef = useRef(playlist);
  const currentTrackRef = useRef(currentTrack);
  const isRepeatingRef = useRef(isRepeating);
  const isShuffledRef = useRef(isShuffled);
  const playHistoryRef = useRef([]);
  const preferredSpeedRef = useRef(audioPlaybackSpeed || 1);
  const liveFallbackIdxRef = useRef(0);
  const liveConnectTimerRef = useRef(null);

  useEffect(() => {
    preferredSpeedRef.current = audioPlaybackSpeed || 1;
  }, [audioPlaybackSpeed]);

  useEffect(() => {
    playlistRef.current = playlist;
  }, [playlist]);

  useEffect(() => {
    currentTrackRef.current = currentTrack;
  }, [currentTrack]);

  useEffect(() => {
    isRepeatingRef.current = isRepeating;
  }, [isRepeating]);

  useEffect(() => {
    isShuffledRef.current = isShuffled;
  }, [isShuffled]);

  const clearLiveConnectTimer = useCallback(() => {
    if (liveConnectTimerRef.current) {
      clearTimeout(liveConnectTimerRef.current);
      liveConnectTimerRef.current = null;
    }
  }, []);

  const tryPlayLiveAtIndex = useCallback(
    (idx) => {
      clearLiveConnectTimer();
      if (idx >= LIVE_KIRTAN_STREAMS.length) {
        AudioPro.stop();
        setIsMiniPlayerVisible(false);
        setLiveKirtanError(
          'Unable to connect to Sri Harmandir Sahib Live Kirtan. Please check your connection and try again.',
        );
        return false;
      }

      liveFallbackIdxRef.current = idx;
      const track = buildLiveKirtanTrack(LIVE_KIRTAN_STREAMS[idx]);
      currentTrackRef.current = track;
      setCurrentTrack(track);
      setIsMiniPlayerVisible(true);
      setIsMuted(false);
      setError(null);
      setLiveKirtanError(null);

      AudioPro.setVolume(1);
      AudioPro.play(toAudioProTrack(track), {
        autoPlay: true,
        volume: 1,
        loudnessGainMb: LIVE_KIRTAN_LOUDNESS_GAIN_MB,
      });
      AudioPro.setPlaybackSpeed(1);

      liveConnectTimerRef.current = setTimeout(() => {
        if (
          currentTrackRef.current?.isLive &&
          AudioPro.getState() === AudioProState.LOADING
        ) {
          tryPlayLiveAtIndex(idx + 1);
        }
      }, 12000);

      return true;
    },
    [clearLiveConnectTimer],
  );

  const startLiveKirtan = useCallback(() => {
    tryPlayLiveAtIndex(0);
  }, [tryPlayLiveAtIndex]);

  const stopLiveKirtan = useCallback(() => {
    clearLiveConnectTimer();
    setLiveKirtanError(null);
    if (currentTrackRef.current?.isLive) {
      AudioPro.stop();
      setIsMiniPlayerVisible(false);
    }
  }, [clearLiveConnectTimer]);

  const toggleLiveKirtan = useCallback(() => {
    const st = AudioPro.getState();
    const liveActive =
      currentTrackRef.current?.isLive &&
      (st === AudioProState.PLAYING || st === AudioProState.LOADING);
    if (liveActive) {
      stopLiveKirtan();
      return;
    }
    startLiveKirtan();
  }, [startLiveKirtan, stopLiveKirtan]);

  const loadCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const data = await audioApi.getCatalog({ available: true });
      const serverBanis = data?.data?.banis || data?.banis || [];
      if (Array.isArray(serverBanis) && serverBanis.length > 0) {
        const merged = serverBanis
          .filter((b) => b.is_available && b.audio_url)
          .map((b) => {
            const fb = AUDIO_CATALOG_FALLBACK.find((f) => f.slug === b.slug);
            return fb ? { ...fb, ...b } : b;
          });
        if (merged.length > 0) {
          setPlaylist(merged);
        }
      }
    } catch (err) {
      const fallbackPlaylist = AUDIO_CATALOG_FALLBACK.filter(
        (b) => b.is_available && b.audio_url,
      );
      setPlaylist(fallbackPlaylist);
      setCatalogError(
        fallbackPlaylist.length > 0 ? null : getOnlineErrorMessage(err),
      );
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  const playTrack = useCallback((track, { recordHistory = true } = {}) => {
    if (!track || !track.audio_url) {
      setError('This Bani recording has not been uploaded yet.');
      return;
    }

    clearLiveConnectTimer();
    setLiveKirtanError(null);
    setError(null);

    if (
      currentTrackRef.current?.slug === track.slug &&
      AudioPro.getPlayingTrack()?.id === track.slug
    ) {
      const st = AudioPro.getState();
      if (st === AudioProState.PAUSED || st === AudioProState.STOPPED) {
        AudioPro.resume();
      }
      setIsMiniPlayerVisible(true);
      return;
    }

    if (
      recordHistory &&
      currentTrackRef.current?.slug &&
      !currentTrackRef.current?.isLive &&
      currentTrackRef.current.slug !== track.slug
    ) {
      playHistoryRef.current = [
        ...playHistoryRef.current.slice(-29),
        currentTrackRef.current.slug,
      ];
    }

    setCurrentTrack(track);
    setIsMiniPlayerVisible(true);
    AudioPro.play(toAudioProTrack(track), {
      autoPlay: true,
      loudnessGainMb: 0,
    });
    if (preferredSpeedRef.current && preferredSpeedRef.current !== 1) {
      AudioPro.setPlaybackSpeed(preferredSpeedRef.current);
    }
  }, [clearLiveConnectTimer]);

  const playNext = useCallback(() => {
    const list = playlistRef.current;
    if (!list.length) return;
    if (list.length === 1) {
      playTrack(list[0], { recordHistory: false });
      return;
    }
    const idx = list.findIndex((t) => t.slug === currentTrackRef.current?.slug);
    let nextIdx;
    if (isShuffledRef.current) {
      nextIdx = Math.floor(Math.random() * list.length);
      if (nextIdx === idx) {
        nextIdx = (nextIdx + 1) % list.length;
      }
    } else {
      nextIdx = idx >= 0 ? (idx + 1) % list.length : 0;
    }
    playTrack(list[nextIdx]);
  }, [playTrack]);

  const playPrevious = useCallback(() => {
    const list = playlistRef.current;
    if (!list.length) return;
    if (isShuffledRef.current && playHistoryRef.current.length > 0) {
      const prevSlug = playHistoryRef.current[playHistoryRef.current.length - 1];
      playHistoryRef.current = playHistoryRef.current.slice(0, -1);
      const historyTrack = list.find((t) => t.slug === prevSlug);
      if (historyTrack) {
        playTrack(historyTrack, { recordHistory: false });
        return;
      }
    }
    const idx = list.findIndex((t) => t.slug === currentTrackRef.current?.slug);
    const prevIdx = idx > 0 ? idx - 1 : list.length - 1;
    playTrack(list[prevIdx]);
  }, [playTrack]);

  useEffect(() => {
    AudioPro.configure({
      contentType: AudioProContentType.MUSIC,
      showNextPrevControls: true,
      showSkipControls: false,
      progressIntervalMs: 1000,
    });

    loadCatalog();

    const sub = AudioPro.addEventListener((event) => {
      if (event.type === AudioProEventType.STATE_CHANGED) {
        if (event.payload?.state !== AudioProState.LOADING) {
          clearLiveConnectTimer();
        }
      } else if (event.type === AudioProEventType.TRACK_ENDED) {
        clearLiveConnectTimer();
        if (currentTrackRef.current?.isLive) {
          tryPlayLiveAtIndex(liveFallbackIdxRef.current);
          return;
        }
        if (isRepeatingRef.current && currentTrackRef.current) {
          AudioPro.play(toAudioProTrack(currentTrackRef.current), {
            autoPlay: true,
            loudnessGainMb: 0,
          });
          if (preferredSpeedRef.current && preferredSpeedRef.current !== 1) {
            AudioPro.setPlaybackSpeed(preferredSpeedRef.current);
          }
        } else {
          playNext();
        }
      } else if (event.type === AudioProEventType.REMOTE_NEXT) {
        if (!currentTrackRef.current?.isLive) {
          playNext();
        }
      } else if (event.type === AudioProEventType.REMOTE_PREV) {
        if (!currentTrackRef.current?.isLive) {
          playPrevious();
        }
      } else if (event.type === AudioProEventType.PLAYBACK_ERROR) {
        clearLiveConnectTimer();
        if (
          currentTrackRef.current?.isLive ||
          event.track?.id === LIVE_KIRTAN_TRACK_ID
        ) {
          tryPlayLiveAtIndex(liveFallbackIdxRef.current + 1);
          return;
        }
        setError(
          getOnlineErrorMessage(
            new Error(event.payload?.error || 'Network request failed'),
            'Unable to stream Gurbani audio.'
          )
        );
      }
    });

    return () => {
      clearLiveConnectTimer();
      sub?.remove?.();
    };
  }, [clearLiveConnectTimer, loadCatalog, playNext, playPrevious, tryPlayLiveAtIndex]);

  const pause = useCallback(() => {
    AudioPro.pause();
  }, []);

  const resume = useCallback(() => {
    if (
      currentTrackRef.current &&
      AudioPro.getState() === AudioProState.IDLE
    ) {
      AudioPro.play(toAudioProTrack(currentTrackRef.current), {
        autoPlay: true,
        loudnessGainMb: currentTrackRef.current?.isLive
          ? LIVE_KIRTAN_LOUDNESS_GAIN_MB
          : 0,
      });
      return;
    }
    AudioPro.resume();
  }, []);

  const togglePlayPause = useCallback(() => {
    if (currentTrackRef.current?.isLive) {
      toggleLiveKirtan();
      return;
    }
    const st = AudioPro.getState();
    if (st === AudioProState.PLAYING || st === AudioProState.LOADING) {
      pause();
    } else if (currentTrackRef.current) {
      resume();
    }
  }, [pause, resume, toggleLiveKirtan]);

  const seek = useCallback((seconds) => {
    const targetMs = Math.max(0, Math.round((Number(seconds) || 0) * 1000));
    AudioPro.seekTo(targetMs);
  }, []);

  const seekBy = useCallback(
    (deltaSeconds) => {
      const currentSec = (position || 0) / 1000;
      seek(Math.max(0, currentSec + deltaSeconds));
    },
    [position, seek]
  );

  const setPlaybackRate = useCallback(
    (rate) => {
      const clamped = Math.max(0.25, Math.min(2.0, Number(rate) || 1));
      AudioPro.setPlaybackSpeed(clamped);
      setAudioPlaybackSpeed(clamped);
    },
    [setAudioPlaybackSpeed]
  );

  const setVolume = useCallback((vol) => {
    const clamped = Math.max(0, Math.min(1, Number(vol) || 0));
    AudioPro.setVolume(clamped);
    if (clamped > 0) {
      setIsMuted(false);
      setLastNonZeroVolume(clamped);
    } else {
      setIsMuted(true);
    }
  }, []);

  const toggleMute = useCallback(() => {
    if (isMuted) {
      const restore = lastNonZeroVolume > 0 ? lastNonZeroVolume : 1;
      AudioPro.setVolume(restore);
      setIsMuted(false);
    } else {
      if (nativeVolume > 0) {
        setLastNonZeroVolume(nativeVolume);
      }
      AudioPro.setVolume(0);
      setIsMuted(true);
    }
  }, [isMuted, lastNonZeroVolume, nativeVolume]);

  const toggleRepeat = useCallback(() => {
    setIsRepeating((prev) => !prev);
  }, []);

  const toggleShuffle = useCallback(() => {
    setIsShuffled((prev) => !prev);
  }, []);

  const closeMiniPlayer = useCallback(() => {
    clearLiveConnectTimer();
    setLiveKirtanError(null);
    AudioPro.stop();
    setIsMiniPlayerVisible(false);
  }, [clearLiveConnectTimer]);

  const resolvedTrack = useMemo(() => {
    if (currentTrack) return currentTrack;
    if (playingTrack?.id === LIVE_KIRTAN_TRACK_ID) {
      return buildLiveKirtanTrack(playingTrack.url);
    }
    if (playingTrack?.id) {
      return playlist.find((t) => t.slug === playingTrack.id) || null;
    }
    return null;
  }, [currentTrack, playingTrack, playlist]);

  const isLiveKirtanTrack =
    resolvedTrack?.slug === LIVE_KIRTAN_TRACK_ID ||
    playingTrack?.id === LIVE_KIRTAN_TRACK_ID;
  const liveKirtanStatus = !isLiveKirtanTrack
    ? 'idle'
    : state === AudioProState.LOADING
      ? 'buffering'
      : state === AudioProState.PLAYING
        ? 'playing'
        : 'idle';

  const isPlaying = state === AudioProState.PLAYING;
  const isLoading = state === AudioProState.LOADING;
  const currentTime = (position || 0) / 1000;
  const duration =
    nativeDurationMs > 0
      ? nativeDurationMs / 1000
      : resolvedTrack?.duration_seconds || 0;

  const value = useMemo(
    () => ({
      playlist,
      catalogLoading,
      catalogError,
      refreshCatalog: loadCatalog,
      currentTrack: resolvedTrack,
      isPlaying,
      isLoading,
      currentTime,
      duration,
      volume: isMuted ? 0 : nativeVolume,
      isMuted,
      playbackRate: playbackSpeed || 1,
      isRepeating,
      isShuffled,
      error: error || nativeError?.error || null,
      isMiniPlayerVisible,
      liveKirtanStatus,
      liveKirtanError,
      startLiveKirtan,
      stopLiveKirtan,
      toggleLiveKirtan,
      playTrack,
      pause,
      resume,
      togglePlayPause,
      seek,
      seekBy,
      setPlaybackRate,
      setVolume,
      toggleMute,
      toggleRepeat,
      toggleShuffle,
      playNext,
      playPrevious,
      closeMiniPlayer,
    }),
    [
      playlist,
      catalogLoading,
      catalogError,
      loadCatalog,
      resolvedTrack,
      isPlaying,
      isLoading,
      currentTime,
      duration,
      isMuted,
      nativeVolume,
      playbackSpeed,
      isRepeating,
      isShuffled,
      error,
      nativeError,
      isMiniPlayerVisible,
      liveKirtanStatus,
      liveKirtanError,
      startLiveKirtan,
      stopLiveKirtan,
      toggleLiveKirtan,
      playTrack,
      pause,
      resume,
      togglePlayPause,
      seek,
      seekBy,
      setPlaybackRate,
      setVolume,
      toggleMute,
      toggleRepeat,
      toggleShuffle,
      playNext,
      playPrevious,
      closeMiniPlayer,
    ]
  );

  return (
    <AudioPlayerContext.Provider value={value}>
      {children}
    </AudioPlayerContext.Provider>
  );
};

export const useAudioPlayer = () => {
  const ctx = useContext(AudioPlayerContext);
  if (!ctx) {
    throw new Error('useAudioPlayer must be used within AudioPlayerProvider');
  }
  return ctx;
};

export const useAudioPlayerOptional = () => useContext(AudioPlayerContext);

export default AudioPlayerContext;
