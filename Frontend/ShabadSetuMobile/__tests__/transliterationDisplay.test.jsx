import React from 'react';
import { StyleSheet } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  PREFERENCES_STORAGE_KEY,
  UserPreferencesProvider,
} from '../src/context/UserPreferencesContext';
import { ReaderProvider } from '../src/context/ReaderContext';
import { VerseRow } from '../src/components/VerseRow';
import { HukamnamaScreen } from '../src/screens/HukamnamaScreen';
import { getStandaloneTransliterationDisplay } from '../src/utils/gurbani';
import { LIGHT_COLORS } from '../src/theme/tokens';

const SAMPLE_VERSE = {
  id: 'v1',
  verse: 'ਸੋਰਠਿ ਮਹਲਾ ੫ ਘਰੁ ੧ ਤਿਤੁਕੇ',
  transliteration: 'sorth mahlaa 5 ghar 1 tituke',
  hindiTransliteration: 'सोरठि महला ५ घरु १ तितुके',
  translation: 'Sorath, Fifth Mehl, First House, Ti-Tukas:',
  teeka: '',
};

const renderVerseWithPrefs = async prefs => {
  await AsyncStorage.setItem(
    PREFERENCES_STORAGE_KEY,
    JSON.stringify({ theme: 'light', fontSize: 'large', ...prefs }),
  );
  let tree;
  await act(async () => {
    tree = ReactTestRenderer.create(
      <UserPreferencesProvider>
        <VerseRow verse={SAMPLE_VERSE} />
      </UserPreferencesProvider>,
    );
  });
  return tree;
};

describe('Standalone Hindi / English Transliteration font size and color', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  test('getStandaloneTransliterationDisplay applies scripture color & gurbaniFontSize only when selected alone', () => {
    const hindiOnly = getStandaloneTransliterationDisplay({
      showGurbani: false,
      punjlish: false,
      hindiTransliteration: true,
      gurbaniFontSize: 34,
      punjlishFontSize: 14,
      hindiTransliterationFontSize: 14,
      colors: LIGHT_COLORS,
    });
    expect(hindiOnly.hindiAlone).toBe(true);
    expect(hindiOnly.hindiColor).toBe(LIGHT_COLORS.scripture);
    expect(hindiOnly.hindiFontSize).toBe(34);

    const englishOnly = getStandaloneTransliterationDisplay({
      showGurbani: false,
      punjlish: true,
      hindiTransliteration: false,
      gurbaniFontSize: 28,
      punjlishFontSize: 14,
      hindiTransliterationFontSize: 14,
      colors: LIGHT_COLORS,
    });
    expect(englishOnly.englishAlone).toBe(true);
    expect(englishOnly.englishColor).toBe(LIGHT_COLORS.scripture);
    expect(englishOnly.englishFontSize).toBe(28);

    const bothTogether = getStandaloneTransliterationDisplay({
      showGurbani: false,
      punjlish: true,
      hindiTransliteration: true,
      gurbaniFontSize: 34,
      punjlishFontSize: 14,
      hindiTransliterationFontSize: 14,
      colors: LIGHT_COLORS,
    });
    expect(bothTogether.englishAlone).toBe(false);
    expect(bothTogether.hindiAlone).toBe(false);
    expect(bothTogether.englishColor).toBe(LIGHT_COLORS.textSecondary);
    expect(bothTogether.hindiColor).toBe(LIGHT_COLORS.textSecondary);
    expect(bothTogether.hindiFontSize).toBe(14);
  });

  test('VerseRow renders Hindi transliteration alone in scripture color and gurbaniFontSize', async () => {
    const tree = await renderVerseWithPrefs({
      showGurbani: false,
      punjlish: false,
      hindiTransliteration: true,
      fontSize: 'xlarge',
    });

    const hindiNode = tree.root.findByProps({
      children: SAMPLE_VERSE.hindiTransliteration,
    });
    const style = StyleSheet.flatten(hindiNode.props.style);
    expect(style.color).toBe(LIGHT_COLORS.scripture);
    expect(style.fontSize).toBe(34);

    await act(async () => {
      tree.unmount();
    });
  });

  test('HukamnamaScreen top font size buttons resize Hindi transliteration when selected alone', async () => {
    await AsyncStorage.setItem(
      PREFERENCES_STORAGE_KEY,
      JSON.stringify({
        theme: 'light',
        showGurbani: false,
        punjlish: false,
        hindiTransliteration: true,
        fontSize: 'medium',
      }),
    );

    let tree;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <UserPreferencesProvider>
          <ReaderProvider>
            <HukamnamaScreen
              navigation={{ navigate: jest.fn(), goBack: jest.fn() }}
              route={{
                params: {
                  prefetchedHukamnama: {
                    ang: 608,
                    dateLabel: 'Wednesday, December 16, 2026',
                    raag: 'Raag Sorath',
                    writer: 'Guru Arjan Dev Ji',
                    verses: [SAMPLE_VERSE],
                  },
                },
              }}
            />
          </ReaderProvider>
        </UserPreferencesProvider>,
      );
    });

    const getHindiStyle = () =>
      StyleSheet.flatten(
        tree.root.findByProps({ children: SAMPLE_VERSE.hindiTransliteration })
          .props.style,
      );

    expect(getHindiStyle().color).toBe(LIGHT_COLORS.scripture);
    expect(getHindiStyle().fontSize).toBe(23);

    const aDoublePlusBtn = tree.root.findAll(
      n =>
        n.props.onPress &&
        n.findAllByType('Text').some(t => t.children.join('') === 'A++'),
    )[0];

    await act(async () => {
      aDoublePlusBtn.props.onPress();
    });

    expect(getHindiStyle().fontSize).toBe(34);
    expect(getHindiStyle().color).toBe(LIGHT_COLORS.scripture);

    await act(async () => {
      tree.unmount();
    });
  });
});
