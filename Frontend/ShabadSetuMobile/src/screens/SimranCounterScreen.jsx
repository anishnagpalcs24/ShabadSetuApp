import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUserPreferences } from '../context/UserPreferencesContext';
import { FONTS, RADII, SPACING } from '../theme/tokens';

const getLocalDateKey = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const STORAGE_KEY = 'shabadsetu_simran_counter';
const GOALS = [11, 27, 54, 108];
const getDefaultState = () => ({
  date: getLocalDateKey(),
  count: 0,
  goal: 27,
});

export const SimranCounterScreen = () => {
  const { colors, isDark } = useUserPreferences();
  const [counter, setCounter] = useState(getDefaultState);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const writeLock = useRef(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then(saved => {
        if (!active || !saved) return;
        const parsed = JSON.parse(saved);
        if (
          !parsed ||
          !Number.isInteger(parsed.count) ||
          parsed.count < 0 ||
          !GOALS.includes(parsed.goal)
        ) {
          throw new Error('Saved Simran counter data is invalid.');
        }
        const next = {
          date: getLocalDateKey(),
          count: parsed.date === getLocalDateKey() ? parsed.count : 0,
          goal: parsed.goal,
        };
        setCounter(next);
        if (parsed.date !== next.date) {
          return AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        }
      })
      .catch(loadError => {
        console.error('Unable to load Simran counter.', loadError);
        if (active) setError('Your counter could not be loaded.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const saveCounter = async next => {
    if (writeLock.current) return;
    writeLock.current = true;
    setSaving(true);
    setError('');
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setCounter(next);
    } catch (saveError) {
      console.error('Unable to save Simran counter.', saveError);
      setError('Your counter could not be saved. Please try again.');
    } finally {
      writeLock.current = false;
      setSaving(false);
    }
  };

  const increment = () => {
    if (loading || saving) return;
    const today = getLocalDateKey();
    const count = counter.date === today ? counter.count : 0;
    return saveCounter({ ...counter, date: today, count: count + 1 });
  };

  const reset = () => {
    Alert.alert('Reset today’s count?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reset',
        style: 'destructive',
        onPress: () =>
          saveCounter({ ...counter, date: getLocalDateKey(), count: 0 }),
      },
    ]);
  };

  const todayCount =
    counter.date === getLocalDateKey() ? counter.count : 0;
  const progress = Math.min(100, (todayCount / counter.goal) * 100);
  const goalReached = todayCount >= counter.goal;

  const themePalette = isDark
    ? {
        eyebrowBg: colors.accentSoft,
        eyebrowBorder: colors.accentBorder,
        eyebrowText: colors.accent,
        outerRingBg: colors.surface_2,
        outerRingBorder: colors.border_2,
        innerRingBg: colors.background,
        innerRingBorder: goalReached ? colors.success : colors.accent,
        mantraColor: colors.accent,
        goalPanelBg: colors.surface_2,
        goalPanelBorder: colors.border,
        goalValueColor: goalReached ? colors.success : colors.accent,
        trackBg: colors.borderSubtle,
        fillBg: goalReached ? colors.success : colors.accent,
        pillBg: colors.surface,
        pillBorder: colors.border,
        pillActiveBg: colors.iconBgPrimary,
        pillActiveBorder: colors.accent,
        ctaBg: colors.iconBgPrimary,
        ctaBorder: colors.accentBorder,
      }
    : {
        eyebrowBg: colors.primaryLight,
        eyebrowBorder: 'rgba(30, 70, 57, 0.18)',
        eyebrowText: colors.primary,
        outerRingBg: colors.primaryLight,
        outerRingBorder: 'rgba(30, 70, 57, 0.20)',
        innerRingBg: colors.surfaceElevated,
        innerRingBorder: goalReached ? colors.success : colors.primary,
        mantraColor: colors.primary,
        goalPanelBg: '#F4F8F6',
        goalPanelBorder: 'rgba(30, 70, 57, 0.14)',
        goalValueColor: goalReached ? colors.success : colors.primary,
        trackBg: '#DCE8E2',
        fillBg: goalReached ? colors.success : colors.primary,
        pillBg: colors.surface,
        pillBorder: colors.border,
        pillActiveBg: colors.primary,
        pillActiveBorder: colors.primaryHover,
        ctaBg: colors.primary,
        ctaBorder: colors.primaryHover,
      };

  return (
    <SafeAreaView
      edges={['bottom']}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View
            style={[
              styles.eyebrowPill,
              {
                backgroundColor: themePalette.eyebrowBg,
                borderColor: themePalette.eyebrowBorder,
              },
            ]}
          >
            <Text style={[styles.eyebrow, { color: themePalette.eyebrowText }]}>
              WAHEGURU SIMRAN
            </Text>
          </View>

          <Text style={[styles.title, { color: colors.heading }]}>
            Pause and remember
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Tap once after each repetition. Your count is saved on this device
            and starts fresh each local day.
          </Text>

          <View
            style={[
              styles.counterOuterRing,
              {
                backgroundColor: themePalette.outerRingBg,
                borderColor: themePalette.outerRingBorder,
              },
            ]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tap counter circle for Waheguru repetition"
              disabled={loading || saving}
              onPress={increment}
              style={({ pressed }) => [
                styles.counterCircle,
                {
                  borderColor: themePalette.innerRingBorder,
                  backgroundColor: themePalette.innerRingBg,
                  opacity: pressed ? 0.9 : 1,
                },
              ]}
            >
              <Text style={[styles.mantra, { color: themePalette.mantraColor }]}>
                ਵਾਹਿਗੁਰੂ
              </Text>
              <Text style={[styles.count, { color: colors.text }]}>
                {loading ? '—' : todayCount}
              </Text>
              <Text style={[styles.countLabel, { color: colors.muted }]}>
                repetitions today
              </Text>
            </Pressable>
          </View>

          <View
            style={[
              styles.goalSection,
              {
                backgroundColor: themePalette.goalPanelBg,
                borderColor: themePalette.goalPanelBorder,
              },
            ]}
          >
            <View style={styles.goalHeader}>
              <Text style={[styles.goalLabel, { color: colors.textSecondary }]}>
                TODAY&apos;S GOAL
              </Text>
              <Text
                style={[
                  styles.goalValue,
                  { color: themePalette.goalValueColor },
                ]}
              >
                {todayCount} / {counter.goal}
                {goalReached ? ' · Complete' : ''}
              </Text>
            </View>
            <View
              style={[styles.track, { backgroundColor: themePalette.trackBg }]}
            >
              <View
                style={[
                  styles.fill,
                  {
                    width: `${progress}%`,
                    backgroundColor: themePalette.fillBg,
                  },
                ]}
              />
            </View>
            <View style={styles.goalOptions}>
              {GOALS.map(goal => {
                const selected = counter.goal === goal;
                return (
                  <Pressable
                    key={goal}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    disabled={saving}
                    onPress={() => saveCounter({ ...counter, goal })}
                    style={[
                      styles.goalOption,
                      {
                        backgroundColor: selected
                          ? themePalette.pillActiveBg
                          : themePalette.pillBg,
                        borderColor: selected
                          ? themePalette.pillActiveBorder
                          : themePalette.pillBorder,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.goalOptionText,
                        { color: selected ? colors.onPrimary : colors.text },
                      ]}
                    >
                      {goal}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Count one Waheguru repetition"
            disabled={loading || saving}
            onPress={increment}
            style={({ pressed }) => [
              styles.countButton,
              {
                backgroundColor: themePalette.ctaBg,
                borderColor: themePalette.ctaBorder,
                opacity: loading || saving ? 0.6 : pressed ? 0.88 : 1,
              },
            ]}
          >
            <Text style={[styles.countButtonText, { color: colors.onPrimary }]}>
              {saving ? 'Saving…' : 'Count Waheguru'}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={reset}
            disabled={loading || saving || todayCount === 0}
            style={styles.resetButton}
          >
            <Text
              style={[
                styles.resetText,
                { color: colors.muted },
                todayCount === 0 && styles.resetTextDisabled,
              ]}
            >
              Reset today&apos;s count
            </Text>
          </Pressable>
        </View>
        {Boolean(error) && (
          <Text accessibilityRole="alert" style={[styles.error, { color: colors.error }]}>
            {error}
          </Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: SPACING.base, paddingBottom: SPACING.xxxl },
  card: {
    borderWidth: 1,
    borderRadius: RADII.xl,
    padding: SPACING.xl,
    alignItems: 'center',
    gap: SPACING.md,
  },
  eyebrowPill: {
    borderWidth: 1,
    borderRadius: RADII.full,
    paddingHorizontal: SPACING.md,
    paddingVertical: 4,
  },
  eyebrow: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 10.5,
    letterSpacing: 1,
  },
  title: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 25,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: FONTS.uiRegular,
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
  },
  counterOuterRing: {
    width: 232,
    height: 232,
    marginVertical: SPACING.xs,
    borderWidth: 1,
    borderRadius: RADII.full,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
  },
  counterCircle: {
    width: '100%',
    height: '100%',
    borderWidth: 1.5,
    borderRadius: RADII.full,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  mantra: { fontFamily: FONTS.gurbaniMedium, fontSize: 24 },
  count: { fontFamily: FONTS.editorialSemiBold, fontSize: 44, lineHeight: 50 },
  countLabel: { fontFamily: FONTS.uiRegular, fontSize: 12 },
  goalSection: {
    width: '100%',
    borderWidth: 1,
    borderRadius: RADII.lg,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  goalHeader: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  goalLabel: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 11,
    letterSpacing: 0.7,
  },
  goalValue: { fontFamily: FONTS.uiSemiBold, fontSize: 13 },
  track: {
    width: '100%',
    height: 7,
    borderRadius: RADII.full,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: RADII.full },
  goalOptions: { width: '100%', flexDirection: 'row', gap: SPACING.sm, marginTop: 2 },
  goalOption: {
    flex: 1,
    minHeight: 38,
    borderWidth: 1,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalOptionText: { fontFamily: FONTS.uiSemiBold, fontSize: 13 },
  countButton: {
    width: '100%',
    minHeight: 50,
    borderWidth: 1,
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countButtonText: { fontFamily: FONTS.uiSemiBold, fontSize: 15 },
  resetButton: { padding: SPACING.xs },
  resetText: { fontFamily: FONTS.uiMedium, fontSize: 12 },
  resetTextDisabled: { opacity: 0.45 },
  error: {
    marginTop: SPACING.md,
    fontFamily: FONTS.uiMedium,
    fontSize: 13,
  },
});

export default SimranCounterScreen;
