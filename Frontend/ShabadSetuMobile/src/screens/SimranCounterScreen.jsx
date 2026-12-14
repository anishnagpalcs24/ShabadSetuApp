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
  const { colors } = useUserPreferences();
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

  return (
    <SafeAreaView
      edges={['bottom']}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <ScrollView contentContainerStyle={styles.content}>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.eyebrow, { color: colors.accent }]}>
            WAHEGURU SIMRAN
          </Text>
          <Text style={[styles.title, { color: colors.text }]}>
            Pause and remember
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Tap once after each repetition. Your count is saved on this device
            and starts fresh each local day.
          </Text>

          <View
            style={[
              styles.counterCircle,
              { borderColor: colors.accent, backgroundColor: colors.surfaceHover },
            ]}
          >
            <Text style={[styles.mantra, { color: colors.accent }]}>
              ਵਾਹਿਗੁਰੂ
            </Text>
            <Text style={[styles.count, { color: colors.text }]}>
              {loading ? '—' : todayCount}
            </Text>
            <Text style={[styles.countLabel, { color: colors.textSecondary }]}>
              repetitions today
            </Text>
          </View>

          <View style={styles.goalHeader}>
            <Text style={[styles.goalLabel, { color: colors.text }]}>
              TODAY&apos;S GOAL
            </Text>
            <Text style={[styles.goalValue, { color: colors.accent }]}>
              {todayCount} / {counter.goal}
            </Text>
          </View>
          <View style={[styles.track, { backgroundColor: colors.borderSubtle }]}>
            <View
              style={[
                styles.fill,
                { width: `${progress}%`, backgroundColor: colors.accent },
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
                        ? colors.primary
                        : colors.surfaceHover,
                      borderColor: selected ? colors.primary : colors.border,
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

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Count one Waheguru repetition"
            disabled={loading || saving}
            onPress={increment}
            style={[
              styles.countButton,
              {
                backgroundColor: colors.primary,
                opacity: loading || saving ? 0.6 : 1,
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
                {
                  color: colors.textSecondary,
                  opacity: todayCount === 0 ? 0.5 : 1,
                },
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
  eyebrow: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 11,
    letterSpacing: 0.9,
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
  counterCircle: {
    width: 218,
    height: 218,
    marginVertical: SPACING.sm,
    borderWidth: 1.5,
    borderRadius: RADII.full,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  mantra: { fontFamily: FONTS.gurbaniMedium, fontSize: 23 },
  count: { fontFamily: FONTS.editorialSemiBold, fontSize: 43, lineHeight: 50 },
  countLabel: { fontFamily: FONTS.uiRegular, fontSize: 12 },
  goalHeader: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  goalLabel: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 11,
    letterSpacing: 0.6,
  },
  goalValue: { fontFamily: FONTS.uiSemiBold, fontSize: 13 },
  track: {
    width: '100%',
    height: 8,
    borderRadius: RADII.full,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: RADII.full },
  goalOptions: { width: '100%', flexDirection: 'row', gap: SPACING.sm },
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
    borderRadius: RADII.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countButtonText: { fontFamily: FONTS.uiSemiBold, fontSize: 15 },
  resetButton: { padding: SPACING.sm },
  resetText: { fontFamily: FONTS.uiMedium, fontSize: 12 },
  error: {
    marginTop: SPACING.md,
    fontFamily: FONTS.uiMedium,
    fontSize: 13,
  },
});

export default SimranCounterScreen;
