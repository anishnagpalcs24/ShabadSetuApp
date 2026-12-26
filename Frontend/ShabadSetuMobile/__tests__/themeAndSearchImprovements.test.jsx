import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  DEFAULT_PREFS,
  PREFERENCES_STORAGE_KEY,
  UserPreferencesProvider,
  useUserPreferences,
} from '../src/context/UserPreferencesContext';
import { ReaderProvider } from '../src/context/ReaderContext';
import { LiveKirtanCard } from '../src/components/LiveKirtanCard';
import { HomeScreen } from '../src/screens/HomeScreen';
import { SearchScreen } from '../src/screens/SearchScreen';
import { VerseRow } from '../src/components/VerseRow';
import { searchOfflineByLanguage } from '../src/services/scriptureDb';
import { DARK_COLORS, LIGHT_COLORS } from '../src/theme/tokens';
import {
  SEARCH_LANGUAGES,
  devanagariToGurmukhiInitials,
  getVerseDisplayTextForLanguage,
  resolveSearchLanguageFromQuery,
  splitHighlightSegments,
} from '../src/utils/transliterationSearch';
import { removeLastGrapheme } from '../src/utils/unicodeText';

jest.mock('@react-navigation/native', () => {
  const ReactActual = require('react');
  return {
    ...jest.requireActual('@react-navigation/native'),
    useFocusEffect: (callback) => {
      ReactActual.useEffect(() => callback(), [callback]);
    },
  };
});

jest.mock('../src/services/scriptureDb', () => ({
  searchOfflineByLanguage: jest.fn(),
}));

jest.mock('../src/ads/InterstitialAdManager', () => ({
  showInterstitialAd: jest.fn((cb) => {
    if (typeof cb === 'function') cb();
  }),
}));

jest.mock('../src/ads/AdBanner', () => () => null);

jest.mock('../src/context/NotificationContext', () => ({
  useNotifications: () => ({
    unreadCount: 0,
    runtimeConfig: null,
    publishedContent: [],
  }),
}));

jest.mock('../src/services/hukamnamaApi', () => ({
  fetchTodayHukamnama: jest.fn().mockResolvedValue(null),
}));

jest.mock('../src/services/libraryStorage', () => ({
  getBookmarks: jest.fn().mockResolvedValue([]),
  getNotes: jest.fn().mockResolvedValue([]),
  getReadingHistory: jest.fn().mockResolvedValue([{ pageNumber: 1, title: 'Sri Guru Granth Sahib Ji · Ang 1' }]),
}));

jest.mock('../src/services/sehajPaathStorage', () => ({
  loadSehajPaathState: jest.fn().mockResolvedValue({ completedAngs: [1, 2] }),
  getSehajPaathStats: jest.fn().mockReturnValue({ completedCount: 2, percentage: 0.1 }),
}));

const collectText = (node) => {
  if (!node) return '';
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }
  if (Array.isArray(node.children)) {
    const separator = node.type === 'Text' ? '' : ' ';
    return node.children
      .map(collectText)
      .filter(Boolean)
      .join(separator)
      .replace(/\s+/g, ' ');
  }
  return '';
};

const SAMPLE_VERSE = {
  id: '0NVY',
  source: 'G',
  pageNumber: '1',
  lineNumber: '1',
  verse: 'ੴ ਸਤਿ ਨਾਮੁ ਕਰਤਾ ਪੁਰਖੁ',
  hindiTransliteration: 'ੴ सति नामु करता पुरखु',
  transliteration: 'ik oankaar sat naam karataa purakh',
  translation: 'One Universal Creator God. The Name Is Truth.',
};

describe('Theme default, Live Kirtan LIVE badge & 3-language Gurbani Search', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
    jest.useFakeTimers();
    searchOfflineByLanguage.mockResolvedValue({
      total: 1,
      results: [SAMPLE_VERSE],
    });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('defaults to Light Theme and Original Gurmukhi + Hindi transliteration on fresh install, while persisting Dark Theme across restarts', async () => {
    expect(DEFAULT_PREFS.theme).toBe('light');
    expect(DEFAULT_PREFS.showGurbani).toBe(true);
    expect(DEFAULT_PREFS.hindiTransliteration).toBe(true);
    expect(DEFAULT_PREFS.englishTranslation).toBe(false);
    expect(DEFAULT_PREFS.punjabiTeeka).toBe(false);
    expect(DEFAULT_PREFS.punjlish).toBe(false);

    let latestCtx = null;
    const Probe = () => {
      latestCtx = useUserPreferences();
      return null;
    };

    let tree;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <UserPreferencesProvider>
          <Probe />
        </UserPreferencesProvider>,
      );
    });

    expect(latestCtx.isDark).toBe(false);
    expect(latestCtx.colors.background).toBe(LIGHT_COLORS.background);

    await act(async () => {
      latestCtx.setTheme('dark');
    });

    expect(latestCtx.isDark).toBe(true);
    expect(latestCtx.colors.background).toBe(DARK_COLORS.background);

    await act(async () => {
      tree.unmount();
    });

    // Simulate app restart with saved Dark Theme preference
    let restartedCtx = null;
    const RestartProbe = () => {
      restartedCtx = useUserPreferences();
      return null;
    };

    let tree2;
    await act(async () => {
      tree2 = ReactTestRenderer.create(
        <UserPreferencesProvider>
          <RestartProbe />
        </UserPreferencesProvider>,
      );
    });

    expect(restartedCtx.isDark).toBe(true);
    expect(restartedCtx.colors.background).toBe(DARK_COLORS.background);
    const stored = JSON.parse(await AsyncStorage.getItem(PREFERENCES_STORAGE_KEY));
    expect(stored.theme).toBe('dark');

    await act(async () => {
      tree2.unmount();
    });
  });

  test('LiveKirtanCard displays compact coral LIVE badge in both Light and Dark themes', async () => {
    for (const palette of [LIGHT_COLORS, DARK_COLORS]) {
      let tree;
      await act(async () => {
        tree = ReactTestRenderer.create(<LiveKirtanCard colors={palette} />);
      });
      const text = collectText(tree.toJSON());
      expect(text).toContain('LIVE');
      expect(text).toContain('Sri Harmandir Sahib');
      const liveBadge = tree.root.findByProps({
        accessibilityLabel: 'Live broadcast',
      });
      expect(liveBadge.props.style.backgroundColor).toBe('#E85D3F');
      await act(async () => {
        tree.unmount();
      });
    }
  });

  test('SearchScreen defaults to Punjabi, strips filters, switches 3 keyboards & isolates result scripts', async () => {
    const navigation = { navigate: jest.fn() };
    let tree;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <UserPreferencesProvider>
          <ReaderProvider>
            <SearchScreen navigation={navigation} route={{}} />
          </ReaderProvider>
        </UserPreferencesProvider>,
      );
    });

    const initialText = collectText(tree.toJSON());
    expect(initialText).toContain('ਪੰਜਾਬੀ');
    expect(initialText).toContain('हिन्दी');
    expect(initialText).toContain('English');
    expect(initialText).toContain('ਗੁਰਮੁਖੀ ਕੀਬੋਰਡ');
    expect(initialText).not.toContain('ਮਾਤਰਾਵਾਂ');
    expect(initialText).not.toContain('ਪੈਰ ਬਿੰਦੀ');
    expect(initialText).not.toContain('SEARCH METHOD');
    expect(initialText).not.toContain('REFINE YOUR SEARCH');

    // Punjabi placeholder reflects typing first letters in line
    const inputEl = tree.root.findByType('TextInput');
    expect(inputEl.props.placeholder).toBe(SEARCH_LANGUAGES[0].placeholder);

    // Type a single Gurmukhi character via the Punjabi keyboard
    const ssaKey = tree.root.findByProps({ accessibilityLabel: 'Type ਸ' });
    await act(async () => {
      ssaKey.props.onPress();
    });
    await act(async () => {
      jest.advanceTimersByTime(160);
    });

    expect(searchOfflineByLanguage).toHaveBeenCalledWith(
      expect.objectContaining({ query: 'ਸ', language: 'punjabi' }),
    );

    // Punjabi selected: ONLY Gurmukhi verse shown (no Hindi/English transliteration)
    let afterPunjabiText = collectText(tree.toJSON());
    expect(afterPunjabiText).toContain(SAMPLE_VERSE.verse);
    expect(afterPunjabiText).not.toContain(SAMPLE_VERSE.hindiTransliteration);
    expect(afterPunjabiText).not.toContain(SAMPLE_VERSE.transliteration);

    // Switch to Hindi: preserves query, shows letters-only Hindi keyboard & ONLY Hindi transliteration
    const hindiTab = tree.root.findByProps({
      accessibilityLabel: 'Search in Hindi',
    });
    await act(async () => {
      hindiTab.props.onPress();
    });
    await act(async () => {
      jest.advanceTimersByTime(160);
    });

    expect(inputEl.props.value).toBe('ਸ');
    expect(inputEl.props.showSoftInputOnFocus).toBe(false);
    expect(inputEl.props.placeholder).toBe(SEARCH_LANGUAGES[1].placeholder);

    const hindiText = collectText(tree.toJSON());
    expect(hindiText).toContain('हिन्दी कीबोर्ड');
    expect(hindiText).not.toContain('मात्राएँ');
    expect(hindiText).not.toContain('नुक़्ता');
    expect(hindiText).toContain('Space');
    expect(hindiText).toContain('Clear');
    expect(hindiText).toContain(SAMPLE_VERSE.hindiTransliteration);
    expect(hindiText).not.toContain(SAMPLE_VERSE.verse);
    expect(hindiText).not.toContain(SAMPLE_VERSE.transliteration);

    // Switch to English: preserves query, hides custom keyboard, shows native English input & ONLY English translit
    const englishTab = tree.root.findByProps({
      accessibilityLabel: 'Search in English',
    });
    await act(async () => {
      englishTab.props.onPress();
    });
    await act(async () => {
      jest.advanceTimersByTime(160);
    });

    expect(inputEl.props.value).toBe('ਸ');
    expect(inputEl.props.showSoftInputOnFocus).toBe(true);
    expect(inputEl.props.placeholder).toBe(SEARCH_LANGUAGES[2].placeholder);
    const englishText = collectText(tree.toJSON());
    expect(englishText).not.toContain('हिन्दी कीबोर्ड');
    expect(englishText).not.toContain('ਗੁਰਮੁਖੀ ਕੀਬੋਰਡ');
    expect(englishText).toContain(SAMPLE_VERSE.transliteration);
    expect(englishText).not.toContain(SAMPLE_VERSE.verse);
    expect(englishText).not.toContain(SAMPLE_VERSE.hindiTransliteration);
    expect(englishText).not.toContain(SAMPLE_VERSE.translation);

    // Tapping a result opens ReaderTab at the verse Ang carrying the selected searchLanguage
    const resultRow = tree.root
      .findAll(
        (n) =>
          typeof n.props?.onPress === 'function' &&
          collectText(n).includes('Ang 1'),
      )[0];
    expect(resultRow).toBeTruthy();
    await act(async () => {
      resultRow.props.onPress();
    });
    expect(navigation.navigate).toHaveBeenCalledWith('ReaderTab', {
      source: 'G',
      ang: 1,
      highlight: '0NVY',
      lineno: '1',
      searchLanguage: 'english',
    });

    await act(async () => {
      tree.unmount();
    });
  });

  test('pure transliteration, Devanagari grapheme removal & quick-search helpers work accurately', () => {
    expect(resolveSearchLanguageFromQuery('')).toBe('punjabi');
    expect(resolveSearchLanguageFromQuery('ਸਤਿ')).toBe('punjabi');
    expect(resolveSearchLanguageFromQuery('सति')).toBe('hindi');
    expect(resolveSearchLanguageFromQuery('waheguru')).toBe('english');
    expect(devanagariToGurmukhiInitials('सनकप')).toBe('ਸਨਕਪ');
    expect(removeLastGrapheme('सति')).toBe('स');
    expect(removeLastGrapheme('ਸਤਿ')).toBe('ਸ');
    expect(getVerseDisplayTextForLanguage(SAMPLE_VERSE, 'punjabi')).toBe(
      SAMPLE_VERSE.verse,
    );
    expect(getVerseDisplayTextForLanguage(SAMPLE_VERSE, 'hindi')).toBe(
      SAMPLE_VERSE.hindiTransliteration,
    );
    expect(getVerseDisplayTextForLanguage(SAMPLE_VERSE, 'english')).toBe(
      SAMPLE_VERSE.transliteration,
    );
    expect(splitHighlightSegments('ਸੋਚੈ ਸੋਚਿ ਨ ਹੋਵਈ', 'ਸ')).toEqual([
      { text: 'ਸੋ', match: true },
      { text: 'ਚੈ ', match: false },
      { text: 'ਸੋ', match: true },
      { text: 'ਚਿ ਨ ਹੋਵਈ', match: false },
    ]);
    expect(splitHighlightSegments('सति नामु करता पुरखु', 'क')).toEqual([
      { text: 'सति नामु ', match: false },
      { text: 'क', match: true },
      { text: 'रता पुरखु', match: false },
    ]);
  });

  test('VerseRow isolates Reader output when opened from Punjabi, Hindi, or English search & bluish Dark Mode preserves Light Mode', async () => {
    expect(LIGHT_COLORS.background).toBe('#F6F2E8');
    expect(LIGHT_COLORS.surface).toBe('#FFFFFF');
    expect(LIGHT_COLORS.primary).toBe('#1E4639');

    expect(DARK_COLORS.background).toBe('#06162E');
    expect(DARK_COLORS.surface).toBe('#0B2343');
    expect(DARK_COLORS.surface_2).toBe('#102B50');
    expect(DARK_COLORS.surfaceElevated).toBe('#122D52');
    expect(DARK_COLORS.primary).toBe('#568DE8');
    expect(DARK_COLORS.accent).toBe('#568DE8');
    expect(DARK_COLORS.text).toBe('#F8FAFC');
    expect(DARK_COLORS.border).toBe('#1D3B60');
    expect(DARK_COLORS.tabBarBackground).toBe('#0A2142');

    for (const [lang, expectedField, forbiddenFields] of [
      ['hindi', SAMPLE_VERSE.hindiTransliteration, [SAMPLE_VERSE.verse, SAMPLE_VERSE.transliteration, SAMPLE_VERSE.translation]],
      ['punjabi', SAMPLE_VERSE.verse, [SAMPLE_VERSE.hindiTransliteration, SAMPLE_VERSE.transliteration, SAMPLE_VERSE.translation]],
      ['english', SAMPLE_VERSE.transliteration, [SAMPLE_VERSE.verse, SAMPLE_VERSE.hindiTransliteration, SAMPLE_VERSE.translation]],
    ]) {
      let rowTree;
      await act(async () => {
        rowTree = ReactTestRenderer.create(
          <UserPreferencesProvider>
            <VerseRow verse={SAMPLE_VERSE} onlyScriptLanguage={lang} />
          </UserPreferencesProvider>,
        );
      });
      const txt = collectText(rowTree.toJSON());
      expect(txt).toContain(expectedField);
      forbiddenFields.forEach((f) => expect(txt).not.toContain(f));
      await act(async () => {
        rowTree.unmount();
      });
    }
  });

  test('HomeScreen renders rich Pothi Sahib card, custom graphics, and consistent 0.1% progress ring in both Light and Dark themes', async () => {
    const navigation = { navigate: jest.fn() };
    for (const savedTheme of ['light', 'dark']) {
      await AsyncStorage.setItem(
        PREFERENCES_STORAGE_KEY,
        JSON.stringify({ theme: savedTheme }),
      );

      let homeTree;
      await act(async () => {
        homeTree = ReactTestRenderer.create(
          <UserPreferencesProvider>
            <HomeScreen navigation={navigation} />
          </UserPreferencesProvider>,
        );
      });

      await act(async () => {
        jest.runAllTimers();
      });

      const homeText = collectText(homeTree.toJSON());
      expect(homeText).toContain('CONTINUE YOUR PAATH');
      expect(homeText).toContain('Continue where you left off');
      expect(homeText).toContain('2 / 1,430 Angs · 0.1%');
      expect(homeText).toContain('0.1%');
      expect(homeText).toContain('Sehaj Paath');
      expect(homeText).toContain('Bookmarks');
      expect(homeText).toContain('Notes');

      // Ensure Hero, Live Kirtan, Hukamnama, Explore custom graphics, and Pothi Sahib render
      const images = homeTree.root.findAllByType('Image');
      expect(images.length).toBeGreaterThanOrEqual(8);
      expect(
        homeTree.root.findAllByProps({ accessibilityLabel: 'Sri Guru Granth Sahib Ji' }).length,
      ).toBeGreaterThanOrEqual(1);

      await act(async () => {
        homeTree.unmount();
      });
    }
  });

  test('tapping Daily Hukamnama card navigates directly without triggering an interstitial ad', async () => {
    const { showInterstitialAd } = require('../src/ads/InterstitialAdManager');
    showInterstitialAd.mockClear();

    const navigation = { navigate: jest.fn() };
    let homeTree;
    await act(async () => {
      homeTree = ReactTestRenderer.create(
        <UserPreferencesProvider>
          <HomeScreen navigation={navigation} />
        </UserPreferencesProvider>,
      );
    });

    await act(async () => {
      jest.runAllTimers();
    });

    const hukamBtn = homeTree.root.find(
      node =>
        typeof node.props?.onPress === 'function' &&
        node.props?.accessibilityLabel === "Open Today's Hukamnama",
    );

    await act(async () => {
      hukamBtn.props.onPress();
    });

    expect(showInterstitialAd).not.toHaveBeenCalled();
    expect(navigation.navigate).toHaveBeenCalledWith('Hukamnama', undefined);

    await act(async () => {
      homeTree.unmount();
    });
  });
});

