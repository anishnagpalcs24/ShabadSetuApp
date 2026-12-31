import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Animated, Linking, Pressable, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AudioPro,
  AudioProEventType,
  AudioProState,
  useAudioPro,
} from 'react-native-audio-pro';
import { formatAudioTime } from '../src/utils/audioFormatters';
import { AUDIO_CATALOG_FALLBACK } from '../src/config/audioCatalogFallback';
import {
  GRANTH_SOURCES,
  isEnglishSearchType,
  SEARCH_TYPES,
  shouldUseNativeSearchKeyboard,
} from '../src/utils/sources';
import {
  searchOfflineScripture,
  getOfflineAngVerses,
  getAvailableOfflineSources,
} from '../src/services/scriptureDb';
import { resolveQuickSearchAction } from '../src/utils/quickSearch';
import {
  CORE_ROWS,
  PAIR_BINDI,
  MATRAS,
} from '../src/components/PunjabiKeyboard';
import { removeLastGurmukhiGrapheme } from '../src/utils/unicodeText';
import {
  UserPreferencesProvider,
  useUserPreferences,
} from '../src/context/UserPreferencesContext';
import AudioPlayerContext, {
  AudioPlayerProvider,
  LIVE_KIRTAN_LOUDNESS_GAIN_MB,
  LIVE_KIRTAN_STREAMS,
  LIVE_KIRTAN_TRACK_ID,
} from '../src/context/AudioPlayerContext';
import { AudioLibraryScreen } from '../src/screens/AudioLibraryScreen';
import { SettingsScreen } from '../src/screens/SettingsScreen';
import { ReaderSettingsSheet } from '../src/components/ReaderSettingsSheet';
import { ReaderProvider } from '../src/context/ReaderContext';
import { HukamnamaScreen } from '../src/screens/HukamnamaScreen';
import { LiveKirtanCard } from '../src/components/LiveKirtanCard';
import {
  HUKAMNAMA_ENDPOINTS,
  fetchTodayHukamnama,
  getAmritsarDateParts,
  normalizeHukamnamaPayload,
} from '../src/services/hukamnamaApi';
import { getOnlineErrorMessage } from '../src/utils/onlineError';
import { VerseRow } from '../src/components/VerseRow';
import { SimranCounterScreen } from '../src/screens/SimranCounterScreen';
import {
  getBaniReadingPosition,
  saveBaniReadingPosition,
} from '../src/services/libraryStorage';

const PreferenceProbe = () => {
  const {
    punjlishFontSizeId,
    hindiTransliterationFontSizeId,
    setPunjlishFontSize,
  } = useUserPreferences();

  return (
    <View>
      <Pressable
        testID="preference-state"
        accessibilityLabel={`${punjlishFontSizeId}|${hindiTransliterationFontSizeId}`}
      />
      <Pressable
        testID="update-preferences"
        onPress={() => {
          setPunjlishFontSize('aDoublePlus');
        }}
      />
    </View>
  );
};

describe('ShabadSetu Audio & Scripture Helpers', () => {
  test('Settings exposes independent transliteration sizes without speech recognition', async () => {
    await AsyncStorage.clear();
    let tree;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <UserPreferencesProvider>
          <AudioPlayerProvider>
            <SettingsScreen navigation={{ navigate: jest.fn() }} />
          </AudioPlayerProvider>
        </UserPreferencesProvider>,
      );
    });

    const textContent = tree.root
      .findAllByType('Text')
      .map(node => node.children.join(''))
      .join('\n');
    expect(textContent).toContain('Transliteration Font');
    expect(textContent).toContain('English (Roman)');
    expect(textContent).toContain('Hindi (Devanagari)');
    expect(textContent).not.toContain('Listen & Highlight');
    expect(textContent).not.toContain('Online Punjabi recognition');

    const englishRow = tree.root.findAll(
      n =>
        typeof n.props?.onPress === 'function' &&
        n.findAllByType('Text').some(t => t.children.join('') === 'English (Roman)'),
    )[0];
    expect(englishRow).toBeTruthy();

    await ReactTestRenderer.act(async () => {
      englishRow.props.onPress();
    });

    const aDoublePlusOption = tree.root.findAll(
      n =>
        typeof n.props?.onPress === 'function' &&
        n.findAllByType('Text').some(t => t.children.join('') === 'A++'),
    )[0];
    expect(aDoublePlusOption).toBeTruthy();

    await ReactTestRenderer.act(async () => {
      aDoublePlusOption.props.onPress();
    });

    const updatedText = tree.root
      .findAllByType('Text')
      .map(node => node.children.join(''))
      .join('\n');
    expect(updatedText).toContain('A++');

    await ReactTestRenderer.act(async () => {
      tree.unmount();
    });
  });

  test('reader display settings include scripture and transliteration toggles', async () => {
    await AsyncStorage.clear();
    let tree;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <UserPreferencesProvider>
          <ReaderSettingsSheet visible onClose={jest.fn()} />
        </UserPreferencesProvider>,
      );
    });

    const textContent = tree.root
      .findAllByType('Text')
      .map(node => node.children.join(''))
      .join('\n');
    expect(textContent).toContain('Gurbani Font Size');
    expect(textContent).toContain('English Translation');
    expect(textContent).toContain('Punjabi Translation');
    expect(textContent).toContain('English Transliteration');
    expect(textContent).toContain('Hindi Transliteration');
    expect(textContent).toContain('Original Gurbani');

    await ReactTestRenderer.act(async () => {
      tree.unmount();
    });
  });

  test('independent transliteration sizes persist', async () => {
    await AsyncStorage.clear();
    let tree;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <UserPreferencesProvider>
          <PreferenceProbe />
        </UserPreferencesProvider>,
      );
    });

    const preferenceState = () =>
      tree.root.findByProps({ testID: 'preference-state' }).props
        .accessibilityLabel;
    expect(preferenceState()).toBe('aPlus|aPlus');

    await ReactTestRenderer.act(async () => {
      tree.root.findByProps({ testID: 'update-preferences' }).props.onPress();
    });
    expect(preferenceState()).toBe('aDoublePlus|aPlus');
    const saved = JSON.parse(
      await AsyncStorage.getItem('shabadsetu_guest_prefs'),
    );
    expect(saved.punjlishFontSize).toBe('aDoublePlus');
    expect(saved.hindiTransliterationFontSize).toBe('aPlus');
    expect(saved.listenHighlightEnabled).toBeUndefined();

    await ReactTestRenderer.act(async () => {
      tree.unmount();
    });
  });

  test('Gurmukhi can be hidden while Hindi transliteration remains visible', async () => {
    await AsyncStorage.setItem(
      'shabadsetu_guest_prefs',
      JSON.stringify({
        showGurbani: false,
        hindiTransliteration: true,
        englishTranslation: false,
        punjabiTeeka: false,
        punjlish: false,
      }),
    );
    let verseTree;
    await ReactTestRenderer.act(async () => {
      verseTree = ReactTestRenderer.create(
        <UserPreferencesProvider>
          <VerseRow
            verse={{
              verse: 'ਸਤਿ ਨਾਮੁ',
              hindiTransliteration: 'सत नाम',
              translation: 'True Name',
              teeka: 'ਪੰਜਾਬੀ ਟੀਕਾ',
            }}
          />
        </UserPreferencesProvider>,
      );
    });
    const text = verseTree.root
      .findAllByType('Text')
      .map(node => node.children.join(''))
      .join('\n');
    expect(text).toContain('सत नाम');
    expect(text).not.toContain('ਸਤਿ ਨਾਮੁ');
    expect(text).not.toContain('True Name');
    await ReactTestRenderer.act(async () => {
      verseTree.unmount();
    });
  });

  test('formatAudioTime handles seconds, hours, and invalid inputs', () => {
    expect(formatAudioTime(0)).toBe('0:00');
    expect(formatAudioTime(-5)).toBe('0:00');
    expect(formatAudioTime(NaN)).toBe('0:00');
    expect(formatAudioTime(65)).toBe('1:05');
    expect(formatAudioTime(1650)).toBe('27:30');
    expect(formatAudioTime(5000)).toBe('1:23:20');
  });

  test('online request failures give friendly user-facing messages without exposing HTTP codes', () => {
    expect(getOnlineErrorMessage(new TypeError('Network request failed'))).toBe(
      'You’re offline. Check your internet connection and try again.',
    );
    expect(getOnlineErrorMessage(new Error('Request timed out'))).toBe(
      'This is taking longer than expected. Please try again.',
    );
    expect(getOnlineErrorMessage(new Error('HTTP 503'))).toBe(
      'We couldn’t load this content. Please try again.',
    );
  });

  test('AUDIO_CATALOG_FALLBACK preserves all 9 available tracks with URLs', () => {
    expect(AUDIO_CATALOG_FALLBACK).toHaveLength(9);
    AUDIO_CATALOG_FALLBACK.forEach(track => {
      expect(track.is_available).toBe(true);
      expect(track.audio_url).toMatch(
        /^https:\/\/ik\.imagekit\.io\/anish03\/shabadsetu-audio\//,
      );
    });
  });

  test('selecting an audio track starts playback without navigating away', async () => {
    const playTrack = jest.fn();
    const navigation = { navigate: jest.fn() };
    let tree;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <UserPreferencesProvider>
          <AudioPlayerContext.Provider
            value={{
              playlist: AUDIO_CATALOG_FALLBACK,
              catalogError: null,
              currentTrack: null,
              isPlaying: false,
              playTrack,
              togglePlayPause: jest.fn(),
            }}
          >
            <AudioLibraryScreen navigation={navigation} />
          </AudioPlayerContext.Provider>
        </UserPreferencesProvider>,
      );
    });

    await ReactTestRenderer.act(async () => {
      tree.root
        .findByProps({ testID: 'audio-track-japji-sahib' })
        .props.onPress();
    });
    expect(playTrack).toHaveBeenCalledWith(
      expect.objectContaining({ slug: 'japji-sahib' }),
    );
    expect(navigation.navigate).not.toHaveBeenCalled();

    await ReactTestRenderer.act(async () => {
      tree.unmount();
    });
  });

  test('GRANTH_SOURCES and SEARCH_TYPES match expected configuration', () => {
    expect(GRANTH_SOURCES.map(s => s.code)).toEqual(['G', 'D', 'B', 'N', 'A']);
    expect(SEARCH_TYPES).toHaveLength(9);
    expect(SEARCH_TYPES.find(item => item.id === 8).label).toBe('Raag');
  });

  test('native English keyboard is limited to English search modes', () => {
    [3, 5, 7].forEach(searchType => {
      expect(isEnglishSearchType(searchType)).toBe(true);
      expect(shouldUseNativeSearchKeyboard(searchType, false)).toBe(true);
      expect(shouldUseNativeSearchKeyboard(searchType, true)).toBe(false);
    });

    [0, 1, 2, 4, 6, 8].forEach(searchType => {
      expect(isEnglishSearchType(searchType)).toBe(false);
      expect(shouldUseNativeSearchKeyboard(searchType, false)).toBe(false);
    });
  });

  test('scriptureDb queries SQLite cleanly for Ang verses and search modes', async () => {
    const angVerses = await getOfflineAngVerses(1, 'G');
    expect(Array.isArray(angVerses)).toBe(true);

    const emptySearch = await searchOfflineScripture({ query: '   ' });
    expect(emptySearch).toEqual({ results: [], total: 0 });

    const romanSearch = await searchOfflineScripture({
      query: 's g',
      searchType: 0,
      source: 'G',
    });
    expect(romanSearch).toEqual({ results: [], total: 0 });

    const availability = await getAvailableOfflineSources();
    expect(availability).toEqual({});
  });

  test('resolveQuickSearchAction reproduces website HomePage quick search rules', () => {
    expect(resolveQuickSearchAction('')).toEqual({
      target: 'Search',
      params: { q: '', type: 0 },
    });
    expect(resolveQuickSearchAction('   ')).toEqual({
      target: 'Search',
      params: { q: '', type: 0 },
    });
    expect(resolveQuickSearchAction('1')).toEqual({
      target: 'Reader',
      source: 'G',
      ang: 1,
    });
    expect(resolveQuickSearchAction('1430')).toEqual({
      target: 'Reader',
      source: 'G',
      ang: 1430,
    });
    expect(resolveQuickSearchAction('satnam')).toEqual({
      target: 'Search',
      params: { q: 'satnam', type: 3 },
    });
    expect(resolveQuickSearchAction('ਸ ਗ')).toEqual({
      target: 'Search',
      params: { q: 'ਸ ਗ', type: 0 },
    });
    expect(resolveQuickSearchAction('1431')).toEqual({
      target: 'Search',
      params: { q: '1431', type: 0 },
    });
  });

  test('PunjabiKeyboard preserves exact 35 Akhar, 6 Bindi, and 14 Matras', () => {
    expect(CORE_ROWS.flat()).toHaveLength(35);
    expect(PAIR_BINDI).toHaveLength(6);
    expect(MATRAS).toHaveLength(14);
  });

  test('Gurmukhi backspace removes a whole combining character cluster', () => {
    expect(removeLastGurmukhiGrapheme('ਕੀ')).toBe('');
    expect(removeLastGurmukhiGrapheme('ਕ੍ਖ')).toBe('');
    expect(removeLastGurmukhiGrapheme('ਸਤਿ ')).toBe('ਸਤਿ');
  });

  test('Simran counter increments and persists its local daily count', async () => {
    await AsyncStorage.clear();
    let tree;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <UserPreferencesProvider>
          <SimranCounterScreen />
        </UserPreferencesProvider>,
      );
    });

    const countButton = tree.root.findByProps({
      accessibilityLabel: 'Count one Waheguru repetition',
    });
    await ReactTestRenderer.act(async () => {
      await countButton.props.onPress();
    });
    const saved = JSON.parse(
      await AsyncStorage.getItem('shabadsetu_simran_counter'),
    );
    expect(saved.count).toBe(1);
    const text = tree.root
      .findAllByType('Text')
      .map(node => node.children.join(''))
      .join('\n');
    expect(text).toContain('1');
    await ReactTestRenderer.act(async () => {
      tree.unmount();
    });
  });

  test('Simran counter triggers celebration burst on every tap after goal completion', async () => {
    const today = new Date();
    const dateKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    await AsyncStorage.setItem(
      'shabadsetu_simran_counter',
      JSON.stringify({ date: dateKey, count: 11, goal: 11 }),
    );
    const timingSpy = jest.spyOn(Animated, 'timing');
    let tree;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <UserPreferencesProvider>
          <SimranCounterScreen />
        </UserPreferencesProvider>,
      );
    });
    timingSpy.mockClear();

    const countButton = tree.root.findByProps({
      accessibilityLabel: 'Count one Waheguru repetition',
    });
    await ReactTestRenderer.act(async () => {
      await countButton.props.onPress();
    });
    await ReactTestRenderer.act(async () => {
      await countButton.props.onPress();
    });

    const burstCalls = timingSpy.mock.calls.filter(
      ([, config]) => config?.toValue === 1 && config?.duration === 950,
    );
    expect(burstCalls).toHaveLength(2);
    const saved = JSON.parse(
      await AsyncStorage.getItem('shabadsetu_simran_counter'),
    );
    expect(saved.count).toBe(13);

    timingSpy.mockRestore();
    await ReactTestRenderer.act(async () => {
      tree.unmount();
    });
  });

  test('Simran counter lets the user enter and persist a custom 4th goal', async () => {
    await AsyncStorage.clear();
    let tree;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <UserPreferencesProvider>
          <SimranCounterScreen />
        </UserPreferencesProvider>,
      );
    });

    const customInput = tree.root.findByProps({
      accessibilityLabel: 'Custom daily Simran goal',
    });
    await ReactTestRenderer.act(async () => {
      customInput.props.onFocus();
      customInput.props.onChangeText('50');
    });
    await ReactTestRenderer.act(async () => {
      await customInput.props.onBlur();
    });

    const saved = JSON.parse(
      await AsyncStorage.getItem('shabadsetu_simran_counter'),
    );
    expect(saved.goal).toBe(50);

    const text = tree.root
      .findAllByType('Text')
      .map(node => node.children.join(''))
      .join('\n');
    expect(text).toContain('0 / 50');

    await ReactTestRenderer.act(async () => {
      tree.unmount();
    });
  });

  test('Bani reading positions are stored per Bani for later resume', async () => {
    await AsyncStorage.clear();
    await saveBaniReadingPosition(3, 'verse-42', 2);
    await saveBaniReadingPosition(4, 'verse-7', 1);
    await expect(getBaniReadingPosition(3)).resolves.toEqual({
      verseId: 'verse-42',
      ashtpadiNum: 2,
    });
    await expect(getBaniReadingPosition(4)).resolves.toEqual({
      verseId: 'verse-7',
      ashtpadiNum: 1,
    });
  });

  test('hukamnamaApi refreshes stale Hukamnama and normalizes the current date', async () => {
    expect(() =>
      normalizeHukamnamaPayload({ error: 'Invalid API format.' }),
    ).toThrow();

    const samplePayload = {
      date: {
        gregorian: { day: 'Tuesday', month: 'December', date: 8, year: 2026 },
        nanakshahi: {
          english: { date: 25, month: 'Maghar', year: 558 },
          punjabi: { day: 'ਮੰਗਲਵਾਰ', date: '੨੫', month: 'ਮੱਘਰ', year: '੫੫੮' },
        },
      },
      hukamnamainfo: {
        pageno: 632,
        raag: { english: 'Raag Sorath', unicode: 'ਰਾਗੁ ਸੋਰਠਿ' },
        writer: {
          english: 'Guru Tegh Bahadur Ji',
          unicode: 'ਗੁਰੂ ਤੇਗ਼ ਬਹਾਦਰ ਜੀ',
        },
        shabadid: ['F7C'],
      },
      hukamnama: [
        {
          line: {
            id: '9LQB',
            gurmukhi: { unicode: 'ਸੋਰਠਿ ਮਹਲਾ ੯ ॥' },
            larivaar: { unicode: 'ਸੋਰਠਿਮਹਲਾ੯॥' },
            translation: {
              english: { default: "Sorat'h, Ninth Mehl:" },
              punjabi: {
                default: { unicode: 'ਰਾਗ ਸੋਰਠਿ, ਨੌਵੇਂ ਪਾਤਸ਼ਾਹ ਜੀ ਦੀ ਬਾਣੀ।' },
              },
            },
            linenum: 1,
          },
        },
      ],
    };

    const parsed = normalizeHukamnamaPayload(samplePayload, 'GurbaniNow API');
    expect(parsed.ang).toBe(632);
    expect(parsed.raag).toBe('Raag Sorath');
    expect(parsed.date.gregorianLabel).toContain('December 8');
    expect(parsed.verses[0].verse).toBe('ਸੋਰਠਿ ਮਹਲਾ ੯ ॥');
    expect(parsed.verses[0].teeka).toContain('ਰਾਗ ਸੋਰਠਿ');

    const today = getAmritsarDateParts();
    const prevFetch = global.fetch;
    const baniDbTodayPayload = {
      isLatest: true,
      date: {
        gregorian: {
          month: today.month,
          date: today.day,
          year: today.year,
        },
      },
      shabadIds: [2405],
      shabads: [
        {
          shabadInfo: {
            shabadId: 2405,
            pageNo: 634,
            source: { sourceId: 'G', english: 'Sri Guru Granth Sahib Ji' },
            raag: { english: 'Raag Sorath', unicode: 'ਰਾਗੁ ਸੋਰਠਿ' },
            writer: { english: 'Guru Tegh Bahaadur Ji' },
          },
          verses: [
            {
              verseId: 27487,
              shabadId: 2405,
              verse: { unicode: 'ਸੋਰਠਿ ਮਹਲਾ ੯ ॥' },
              larivaar: { unicode: 'ਸੋਰਠਿਮਹਲਾ੯॥' },
              translation: { en: { bdb: "Sorat'h, Ninth Mehl:" } },
              transliteration: { english: 'soraTh mahalaa nauvaa ||' },
              pageNo: 634,
              lineNo: 1,
            },
          ],
        },
      ],
    };

    // Primary lookup uses ShabadSetu Backend first (edge-cached, avoids direct DNS failures)
    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ success: true, data: baniDbTodayPayload }),
    });

    const fetchedToday = await fetchTodayHukamnama();
    expect(fetchedToday.ang).toBe(634);
    expect(fetchedToday.raag).toBe('Raag Sorath');
    expect(fetchedToday.sourceApi).toBe('ShabadSetu Backend');
    expect(fetchedToday.isLatestPublishedDate).toBe(true);
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/v1/hukamnama/today?_='),
      expect.objectContaining({ method: 'GET' }),
    );

    // Falls back to BaniDB API when backend endpoints fail
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 500 })
      .mockResolvedValueOnce({ ok: false, status: 500 })
      .mockResolvedValueOnce({ ok: true, json: async () => baniDbTodayPayload });

    const baniDbFallback = await fetchTodayHukamnama();
    expect(baniDbFallback.ang).toBe(634);
    expect(baniDbFallback.sourceApi).toBe('BaniDB API');
    expect(baniDbFallback.isLatestPublishedDate).toBe(true);
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining(
        `${HUKAMNAMA_ENDPOINTS.baniDbByDate}/${today.year}/${today.month}/${today.day}?_=`,
      ),
      expect.objectContaining({ method: 'GET' }),
    );

    global.fetch = jest
      .fn()
      .mockRejectedValue(new Error('Network request failed'));
    await expect(fetchTodayHukamnama()).rejects.toThrow(
      'You’re offline. Check your internet connection and try again.',
    );

    // Falls back to GurbaniNow /today when backend & BaniDB endpoints return HTTP 500
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 500 })
      .mockResolvedValueOnce({ ok: false, status: 500 })
      .mockResolvedValueOnce({ ok: false, status: 500 })
      .mockResolvedValueOnce({ ok: false, status: 500 })
      .mockResolvedValueOnce({ ok: false, status: 500 })
      .mockResolvedValueOnce({ ok: true, json: async () => samplePayload });

    const fallbackLatest = await fetchTodayHukamnama();
    expect(fallbackLatest.ang).toBe(632);
    expect(fallbackLatest.sourceApi).toBe('GurbaniNow API');
    expect(fallbackLatest.isLatestPublishedDate).toBe(false);

    // Never exposes raw HTTP status codes when all endpoints fail
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 500 });
    await expect(fetchTodayHukamnama()).rejects.toThrow(
      'We couldn’t load this content. Please try again.',
    );

    global.fetch = prevFetch;
  });

  test('Live Kirtan card plays full-quality audio in-app and falls back on stream error', async () => {
    const openUrl = jest.spyOn(Linking, 'openURL');
    let eventListener = null;
    AudioPro.addEventListener.mockImplementation(cb => {
      eventListener = cb;
      return { remove: jest.fn() };
    });

    const cardColors = {
      surface: '#0B2343',
      surface_2: '#102B50',
      border: '#1D3B60',
      text: '#F8FAFC',
      heading: '#F8FAFC',
      textSecondary: '#B9C9DD',
      muted: '#8299B7',
      accent: '#568DE8',
      accentGold: '#D6B364',
      primary: '#568DE8',
      onPrimary: '#FFFFFF',
      error: '#F07171',
    };

    useAudioPro.mockReturnValue({
      state: AudioProState.IDLE,
      position: 0,
      duration: 0,
      playingTrack: null,
      playbackSpeed: 1,
      volume: 1,
      error: null,
    });
    AudioPro.getState.mockReturnValue(AudioProState.IDLE);

    let tree;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <UserPreferencesProvider>
          <AudioPlayerProvider>
            <LiveKirtanCard colors={cardColors} />
          </AudioPlayerProvider>
        </UserPreferencesProvider>,
      );
    });

    const getRenderedText = () =>
      tree.root
        .findAllByType('Text')
        .map(node => node.children.join(''))
        .join('\n');

    expect(getRenderedText()).toContain(
      'Official SGPC broadcast · Courtesy: SGPC, Sri Amritsar',
    );
    expect(getRenderedText()).not.toContain('Opens on sgpc.net');

    const playButton = tree.root.findByProps({
      accessibilityLabel: 'Play Sri Harmandir Sahib live Kirtan',
    });

    AudioPro.play.mockClear();
    await ReactTestRenderer.act(async () => {
      playButton.props.onPress();
    });

    expect(openUrl).not.toHaveBeenCalled();
    expect(AudioPro.play).toHaveBeenCalledWith(
      expect.objectContaining({
        id: LIVE_KIRTAN_TRACK_ID,
        url: LIVE_KIRTAN_STREAMS[0],
      }),
      expect.objectContaining({
        autoPlay: true,
        volume: 1,
        loudnessGainMb: LIVE_KIRTAN_LOUDNESS_GAIN_MB,
      }),
    );
    expect(AudioPro.setVolume).toHaveBeenCalledWith(1);
    expect(AudioPro.setVolume.mock.invocationCallOrder[0]).toBeLessThan(
      AudioPro.play.mock.invocationCallOrder[0],
    );

    // Buffering state
    useAudioPro.mockReturnValue({
      state: AudioProState.LOADING,
      position: 0,
      duration: 0,
      playingTrack: { id: LIVE_KIRTAN_TRACK_ID, url: LIVE_KIRTAN_STREAMS[0] },
      playbackSpeed: 1,
      volume: 1,
      error: null,
    });
    AudioPro.getState.mockReturnValue(AudioProState.LOADING);
    await ReactTestRenderer.act(async () => {
      tree.update(
        <UserPreferencesProvider>
          <AudioPlayerProvider>
            <LiveKirtanCard colors={cardColors} />
          </AudioPlayerProvider>
        </UserPreferencesProvider>,
      );
    });
    expect(getRenderedText()).toContain('Connecting to Sri Amritsar...');

    // Automatic fallback on PLAYBACK_ERROR
    AudioPro.play.mockClear();
    await ReactTestRenderer.act(async () => {
      eventListener?.({
        type: AudioProEventType.PLAYBACK_ERROR,
        track: { id: LIVE_KIRTAN_TRACK_ID },
        payload: { error: 'Stream error' },
      });
    });
    expect(AudioPro.play).toHaveBeenCalledWith(
      expect.objectContaining({
        id: LIVE_KIRTAN_TRACK_ID,
        url: LIVE_KIRTAN_STREAMS[1],
      }),
      expect.objectContaining({ autoPlay: true, volume: 1 }),
    );

    // Playing state renders cleanly without quality toggle pill
    useAudioPro.mockReturnValue({
      state: AudioProState.PLAYING,
      position: 0,
      duration: 0,
      playingTrack: { id: LIVE_KIRTAN_TRACK_ID, url: LIVE_KIRTAN_STREAMS[1] },
      playbackSpeed: 1,
      volume: 1,
      error: null,
    });
    AudioPro.getState.mockReturnValue(AudioProState.PLAYING);
    await ReactTestRenderer.act(async () => {
      tree.update(
        <UserPreferencesProvider>
          <AudioPlayerProvider>
            <LiveKirtanCard colors={cardColors} />
          </AudioPlayerProvider>
        </UserPreferencesProvider>,
      );
    });
    expect(getRenderedText()).toContain('Playing Live · Sri Harmandir Sahib');
    expect(getRenderedText()).not.toContain('HD Stream');
    expect(getRenderedText()).not.toContain('Data Saver');

    openUrl.mockRestore();
    useAudioPro.mockReturnValue({
      state: AudioProState.IDLE,
      position: 0,
      duration: 0,
      playingTrack: null,
      playbackSpeed: 1,
      volume: 1,
      error: null,
    });
    AudioPro.getState.mockReturnValue(AudioProState.IDLE);
    await ReactTestRenderer.act(async () => {
      tree.unmount();
    });
  });

  test('HukamnamaScreen renders prefetched online Hukamnama cleanly', async () => {
    const mockNav = { navigate: jest.fn(), goBack: jest.fn() };
    const prefetched = normalizeHukamnamaPayload(
      {
        date: {
          gregorian: { day: 'Tuesday', month: 'December', date: 8, year: 2026 },
          nanakshahi: { english: { date: 25, month: 'Maghar', year: 558 } },
        },
        hukamnamainfo: {
          pageno: 632,
          raag: { english: 'Raag Sorath' },
          writer: { english: 'Guru Tegh Bahadur Ji' },
        },
        hukamnama: [
          {
            line: {
              id: 'R1ZW',
              gurmukhi: { unicode: 'ਨਾਨਕ ਕਹਤ ਚੇਤ ਚਿੰਤਾਮਨਿ ਤੈ ਭੀ ਉਤਰਹਿ ਪਾਰਾ ॥' },
              translation: {
                english: { default: 'Says Nanak, remember the Chintaamani...' },
              },
            },
          },
        ],
      },
      'GurbaniNow API',
    );

    await AsyncStorage.setItem(
      'shabadsetu_guest_prefs',
      JSON.stringify({
        englishTranslation: true,
        punjabiTeeka: false,
      }),
    );

    let tree;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <UserPreferencesProvider>
          <ReaderProvider>
            <HukamnamaScreen
              navigation={mockNav}
              route={{ params: { prefetchedHukamnama: prefetched } }}
            />
          </ReaderProvider>
        </UserPreferencesProvider>,
      );
    });
    const rendered = tree.root
      .findAllByType('Text')
      .map(node => node.children.join(''))
      .join('\n');
    expect(rendered).toContain('Ang 632');
    expect(rendered).toContain('Raag Sorath');
    expect(rendered).toContain('ਨਾਨਕ ਕਹਤ ਚੇਤ ਚਿੰਤਾਮਨਿ ਤੈ ਭੀ ਉਤਰਹਿ ਪਾਰਾ ॥');
    expect(rendered).not.toContain('Says Nanak');
    await ReactTestRenderer.act(async () => {
      tree.unmount();
    });
  });
});
