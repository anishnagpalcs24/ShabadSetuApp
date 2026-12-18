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

const FALLBACK_ARTWORK =
  Image.resolveAssetSource(require('../assets/images/logo.png'))?.uri ||
  'https://ik.imagekit.io/anish03/shabadsetu-audio/japji-sahib.mp3';

const toAudioProTrack = (track) => ({
  id: String(track.slug || track.id),
  url: track.audio_url,
  title: track.english_name || track.title || 'Gurbani Paath',
  artist: track.author || 'ShabadSetu Audio Paath',
  album: track.punjabi_name || track.gurmukhi_title || 'ShabadSetu',
  artwork: FALLBACK_ARTWORK,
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
  const [error, setError] = useState(null);
  const [isMiniPlayerVisible, setIsMiniPlayerVisible] = useState(false);

  const playlistRef = useRef(playlist);
  const currentTrackRef = useRef(currentTrack);
  const isRepeatingRef = useRef(isRepeating);
  const preferredSpeedRef = useRef(audioPlaybackSpeed || 1);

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

  const playTrack = useCallback((track) => {
    if (!track || !track.audio_url) {
      setError('This Bani recording has not been uploaded yet.');
      return;
    }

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

    setCurrentTrack(track);
    setIsMiniPlayerVisible(true);
    AudioPro.play(toAudioProTrack(track), { autoPlay: true });
    if (preferredSpeedRef.current && preferredSpeedRef.current !== 1) {
      AudioPro.setPlaybackSpeed(preferredSpeedRef.current);
    }
  }, []);

  const playNext = useCallback(() => {
    const list = playlistRef.current;
    if (!list.length) return;
    const idx = list.findIndex((t) => t.slug === currentTrackRef.current?.slug);
    const nextIdx = idx >= 0 ? (idx + 1) % list.length : 0;
    playTrack(list[nextIdx]);
  }, [playTrack]);

  const playPrevious = useCallback(() => {
    const list = playlistRef.current;
    if (!list.length) return;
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
      if (event.type === AudioProEventType.TRACK_ENDED) {
        if (isRepeatingRef.current && currentTrackRef.current) {
          AudioPro.play(toAudioProTrack(currentTrackRef.current), {
            autoPlay: true,
          });
        } else {
          playNext();
        }
      } else if (event.type === AudioProEventType.REMOTE_NEXT) {
        playNext();
      } else if (event.type === AudioProEventType.REMOTE_PREV) {
        playPrevious();
      } else if (event.type === AudioProEventType.PLAYBACK_ERROR) {
        setError(
          getOnlineErrorMessage(
            new Error(event.payload?.error || 'Network request failed'),
            'Unable to stream Gurbani audio.'
          )
        );
      }
    });

    return () => {
      sub?.remove?.();
    };
  }, [loadCatalog, playNext, playPrevious]);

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
      });
      return;
    }
    AudioPro.resume();
  }, []);

  const togglePlayPause = useCallback(() => {
    const st = AudioPro.getState();
    if (st === AudioProState.PLAYING || st === AudioProState.LOADING) {
      pause();
    } else if (currentTrackRef.current) {
      resume();
    }
  }, [pause, resume]);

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

  const closeMiniPlayer = useCallback(() => {
    AudioPro.stop();
    setIsMiniPlayerVisible(false);
  }, []);

  const resolvedTrack = useMemo(() => {
    if (currentTrack) return currentTrack;
    if (playingTrack?.id) {
      return playlist.find((t) => t.slug === playingTrack.id) || null;
    }
    return null;
  }, [currentTrack, playingTrack, playlist]);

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
      error: error || nativeError?.error || null,
      isMiniPlayerVisible,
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
      error,
      nativeError,
      isMiniPlayerVisible,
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

export default AudioPlayerContext;
