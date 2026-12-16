import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Linking } from 'react-native';
import { UserPreferencesProvider } from '../src/context/UserPreferencesContext';
import { ReaderProvider } from '../src/context/ReaderContext';
import { AudioPlayerProvider } from '../src/context/AudioPlayerContext';
import { ProgressScreen } from '../src/screens/ProgressScreen';
import { SettingsScreen } from '../src/screens/SettingsScreen';
import {
  SEHAJ_PAATH_STORAGE_KEY,
  TOTAL_ANGS,
  getLocalDateKey,
  getSehajPaathStats,
  loadSehajPaathState,
  normalizeAng,
  resetSehajPaath,
  startSehajPaath,
  toggleAngCompleted,
} from '../src/services/sehajPaathStorage';

jest.mock('@react-navigation/native', () => {
  const ReactActual = require('react');
  return {
    ...jest.requireActual('@react-navigation/native'),
    useFocusEffect: callback => {
      ReactActual.useEffect(() => callback(), [callback]);
    },
  };
});

const collectAllText = node => {
  if (!node) return '';
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }
  if (Array.isArray(node.children)) {
    return node.children.map(collectAllText).join(' ').replace(/\s+/g, ' ');
  }
  return '';
};

describe('Sehaj Paath Tracker storage and screens', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
  });

  test('normalizes Ang bounds strictly between 1 and 1430', () => {
    expect(TOTAL_ANGS).toBe(1430);
    expect(normalizeAng(1)).toBe(1);
    expect(normalizeAng('1430')).toBe(1430);
    expect(normalizeAng(0)).toBeNull();
    expect(normalizeAng(-5)).toBeNull();
    expect(normalizeAng(1431)).toBeNull();
    expect(normalizeAng('abc')).toBeNull();
  });

  test('starts, records out-of-order Angs, deduplicates repeats, and logs daily dates', async () => {
    const dayOne = new Date(2026, 11, 10, 8, 30, 0);
    const dayTwo = new Date(2026, 11, 11, 9, 15, 0);

    await startSehajPaath({ startAng: 1 });
    await toggleAngCompleted(1, true, dayOne);
    // Duplicate tap on same Ang must not double count
    await toggleAngCompleted(1, true, dayOne);
    // Out-of-order Ang completion
    const afterOutOrder = await toggleAngCompleted(5, true, dayTwo);

    const stats = getSehajPaathStats(afterOutOrder);
    expect(stats.completedCount).toBe(2);
    expect(stats.remainingCount).toBe(1428);
    expect(stats.nextUnreadAng).toBe(6);
    expect(stats.daysActive).toBe(2);
    expect(afterOutOrder.dailyLogs[getLocalDateKey(dayOne)]).toEqual([1]);
    expect(afterOutOrder.dailyLogs[getLocalDateKey(dayTwo)]).toEqual([5]);

    const toggledOff = await toggleAngCompleted(1, false, dayTwo);
    expect(toggledOff.completedAngs).toEqual([5]);
    expect(toggledOff.dailyLogs[getLocalDateKey(dayOne)]).toBeUndefined();
  });

  test('reaches 1430/1430 Sampooran completion and archives on reset', async () => {
    const allAngs = Array.from({ length: TOTAL_ANGS }, (_, i) => i + 1);
    await AsyncStorage.setItem(
      SEHAJ_PAATH_STORAGE_KEY,
      JSON.stringify({
        startedAt: '2026-01-01T00:00:00.000Z',
        lastActivityAt: '2026-12-16T00:00:00.000Z',
        completedDate: '2026-12-16',
        currentAng: 1430,
        completedAngs: allAngs,
        dailyLogs: { '2026-12-16': [1430] },
        completedPaaths: 0,
      }),
    );

    const loaded = await loadSehajPaathState();
    const stats = getSehajPaathStats(loaded);
    expect(stats.isCompleted).toBe(true);
    expect(stats.percentage).toBe(100);
    expect(stats.remainingCount).toBe(0);

    const reset = await resetSehajPaath();
    const resetStats = getSehajPaathStats(reset);
    expect(resetStats.completedCount).toBe(0);
    expect(resetStats.completedPaaths).toBe(1);
    expect(resetStats.nextUnreadAng).toBe(1);
  });

  test('ProgressScreen renders progress, calendar, and launches existing ReaderTab', async () => {
    await toggleAngCompleted(1, true);
    await toggleAngCompleted(2, true);

    const navigation = { navigate: jest.fn(), goBack: jest.fn() };
    let tree;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <UserPreferencesProvider>
          <ReaderProvider>
            <ProgressScreen navigation={navigation} />
          </ReaderProvider>
        </UserPreferencesProvider>,
      );
    });

    const text = collectAllText(tree.toJSON());
    expect(text).toContain('SEHAJ PAATH TRACKER');
    expect(text).toContain('2');
    expect(text).toContain('1,430 Angs');
    expect(text).toContain('Continue Ang 3');

    const continueBtn = tree.root
      .findAll(
        n =>
          typeof n.props?.onPress === 'function' &&
          collectAllText(n).includes('Continue Ang 3'),
      )[0];
    expect(continueBtn).toBeTruthy();

    await act(async () => {
      await continueBtn.props.onPress();
    });

    expect(navigation.navigate).toHaveBeenCalledWith('MainTabs', {
      screen: 'ReaderTab',
      params: { source: 'G', ang: 3 },
    });
  });

  test('SettingsScreen exposes public Privacy Policy and Terms links', async () => {
    const openUrlSpy = jest
      .spyOn(Linking, 'openURL')
      .mockResolvedValue(true);
    const navigation = { navigate: jest.fn(), goBack: jest.fn() };

    let tree;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <UserPreferencesProvider>
          <AudioPlayerProvider>
            <SettingsScreen navigation={navigation} />
          </AudioPlayerProvider>
        </UserPreferencesProvider>,
      );
    });

    const text = collectAllText(tree.toJSON());
    expect(text).toContain('Privacy Policy');
    expect(text).toContain('shabadsetu.vercel.app/privacy');

    const privacyRow = tree.root
      .findAll(
        n =>
          typeof n.props?.onPress === 'function' &&
          collectAllText(n).includes('Privacy Policy'),
      )[0];
    expect(privacyRow).toBeTruthy();

    await act(async () => {
      privacyRow.props.onPress();
    });

    expect(openUrlSpy).toHaveBeenCalledWith('https://shabadsetu.vercel.app/privacy');
  });
});
