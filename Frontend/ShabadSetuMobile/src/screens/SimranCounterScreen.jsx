import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { IconCheck } from '../components/Icons';
import { useUserPreferences } from '../context/UserPreferencesContext';
import { FONTS, RADII, SPACING } from '../theme/tokens';

const RING_SIZE = 236;
const RING_STROKE = 5;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const SPARK_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

const getLocalDateKey = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const STORAGE_KEY = 'shabadsetu_simran_counter';
const PRESET_GOALS = [13, 130, 1300];
const MAX_CUSTOM_GOAL = 99999;

const parseGoalValue = value => {
  const numeric =
    typeof value === 'number' ? value : Number(String(value).trim());
  if (!Number.isInteger(numeric) || numeric < 1 || numeric > MAX_CUSTOM_GOAL) {
    return null;
  }
  return numeric;
};

const getDefaultState = () => ({
  date: getLocalDateKey(),
  count: 0,
  goal: PRESET_GOALS[0],
});

export const SimranCounterScreen = () => {
  const { colors, isDark } = useUserPreferences();
  const [counter, setCounter] = useState(getDefaultState);
  const [customGoalInput, setCustomGoalInput] = useState('');
  const [isEditingCustomGoal, setIsEditingCustomGoal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const writeLock = useRef(false);
  const customInputRef = useRef(null);
  const committedGoalRef = useRef(PRESET_GOALS[0]);
  const skipNextBlurCommitRef = useRef(false);
  const tapScale = useRef(new Animated.Value(1)).current;
  const burstAnim = useRef(new Animated.Value(0)).current;
  const goalBadgeAnim = useRef(new Animated.Value(0)).current;
  const wasGoalReachedRef = useRef(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then(saved => {
        if (!active || !saved) return;
        const parsed = JSON.parse(saved);
        const validGoal = parseGoalValue(parsed?.goal);
        if (
          !parsed ||
          !Number.isInteger(parsed.count) ||
          parsed.count < 0 ||
          validGoal === null
        ) {
          throw new Error('Saved Simran counter data is invalid.');
        }
        const next = {
          date: getLocalDateKey(),
          count: parsed.date === getLocalDateKey() ? parsed.count : 0,
          goal: validGoal,
        };
        committedGoalRef.current = validGoal;
        setCounter(next);
        setCustomGoalInput(
          PRESET_GOALS.includes(validGoal) ? '' : String(validGoal),
        );
        if (parsed.date !== next.date) {
          return AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        }
      })
      .catch(loadError => {
        if (typeof __DEV__ !== 'undefined' && __DEV__) {
          console.error('Unable to load Simran counter.', loadError);
        }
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
      if (typeof __DEV__ !== 'undefined' && __DEV__) {
        console.error('Unable to save Simran counter.', saveError);
      }
      setError('Your counter could not be saved. Please try again.');
    } finally {
      writeLock.current = false;
      setSaving(false);
    }
  };

  const triggerTapPulse = () => {
    tapScale.setValue(0.95);
    Animated.spring(tapScale, {
      toValue: 1,
      friction: 5,
      tension: 180,
      useNativeDriver: true,
    }).start();
  };

  const triggerGoalCelebration = () => {
    burstAnim.stopAnimation();
    burstAnim.setValue(0);
    Animated.timing(burstAnim, {
      toValue: 1,
      duration: 950,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  };

  const increment = () => {
    if (loading || saving) return;
    triggerTapPulse();
    const today = getLocalDateKey();
    const count = counter.date === today ? counter.count : 0;
    const nextCount = count + 1;
    const pendingCustom = isEditingCustomGoal
      ? parseGoalValue(customGoalInput)
      : null;
    const activeGoal = pendingCustom ?? counter.goal;
    if (isEditingCustomGoal) {
      skipNextBlurCommitRef.current = true;
      customInputRef.current?.blur();
      setIsEditingCustomGoal(false);
      setCustomGoalInput(
        PRESET_GOALS.includes(activeGoal) ? '' : String(activeGoal),
      );
    }
    committedGoalRef.current = activeGoal;
    if (nextCount >= activeGoal) {
      triggerGoalCelebration();
      if (count >= activeGoal) {
        goalBadgeAnim.stopAnimation();
        goalBadgeAnim.setValue(0.92);
        Animated.spring(goalBadgeAnim, {
          toValue: 1,
          friction: 5,
          tension: 180,
          useNativeDriver: true,
        }).start();
      }
    }
    return saveCounter({
      ...counter,
      goal: activeGoal,
      date: today,
      count: nextCount,
    });
  };

  const selectPresetGoal = goal => {
    if (isEditingCustomGoal) {
      skipNextBlurCommitRef.current = true;
      customInputRef.current?.blur();
    }
    setIsEditingCustomGoal(false);
    setCustomGoalInput('');
    if (todayCount >= goal && committedGoalRef.current > todayCount) {
      triggerGoalCelebration();
    }
    committedGoalRef.current = goal;
    return saveCounter({ ...counter, goal });
  };

  const handleCustomGoalChange = rawText => {
    const digitsOnly = rawText.replace(/[^0-9]/g, '');
    setCustomGoalInput(digitsOnly);
    const parsed = parseGoalValue(digitsOnly);
    if (parsed !== null) {
      setCounter(prev => ({ ...prev, goal: parsed }));
    }
  };

  const commitCustomGoal = () => {
    if (skipNextBlurCommitRef.current) {
      skipNextBlurCommitRef.current = false;
      setIsEditingCustomGoal(false);
      return Promise.resolve();
    }
    setIsEditingCustomGoal(false);
    const parsed = parseGoalValue(customGoalInput);
    if (parsed === null) {
      const fallbackGoal = committedGoalRef.current;
      setCounter(prev => ({ ...prev, goal: fallbackGoal }));
      setCustomGoalInput(
        PRESET_GOALS.includes(fallbackGoal) ? '' : String(fallbackGoal),
      );
      return Promise.resolve();
    }
    if (todayCount >= parsed && committedGoalRef.current > todayCount) {
      triggerGoalCelebration();
    }
    committedGoalRef.current = parsed;
    setCustomGoalInput(PRESET_GOALS.includes(parsed) ? '' : String(parsed));
    return saveCounter({ ...counter, goal: parsed });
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
  const isCustomGoalSelected =
    isEditingCustomGoal || !PRESET_GOALS.includes(counter.goal);
  const ringOffset = RING_CIRCUMFERENCE * (1 - progress / 100);

  useEffect(() => {
    if (goalReached && !wasGoalReachedRef.current && !loading) {
      goalBadgeAnim.setValue(0);
      Animated.spring(goalBadgeAnim, {
        toValue: 1,
        friction: 6,
        tension: 140,
        useNativeDriver: true,
      }).start();
    } else if (goalReached && loading) {
      goalBadgeAnim.setValue(1);
    } else if (!goalReached) {
      goalBadgeAnim.setValue(0);
    }
    wasGoalReachedRef.current = goalReached;
  }, [goalBadgeAnim, goalReached, loading]);

  const darkGold = colors.accentGold || '#D6B364';
  const themePalette = isDark
    ? {
        cardBorder: 'rgba(214, 179, 100, 0.28)',
        eyebrowBg: 'rgba(214, 179, 100, 0.12)',
        eyebrowBorder: 'rgba(214, 179, 100, 0.34)',
        eyebrowText: darkGold,
        ringTrack: 'rgba(255, 255, 255, 0.10)',
        ringProgress: goalReached ? colors.success : darkGold,
        innerRingBg: '#071B37',
        innerRingBorder: goalReached
          ? 'rgba(52, 198, 154, 0.50)'
          : 'rgba(214, 179, 100, 0.32)',
        mantraColor: darkGold,
        goalPanelBg: '#081C38',
        goalPanelBorder: goalReached
          ? 'rgba(52, 198, 154, 0.36)'
          : 'rgba(214, 179, 100, 0.22)',
        goalValueColor: goalReached ? colors.success : darkGold,
        trackBg: 'rgba(255, 255, 255, 0.10)',
        fillBg: goalReached ? colors.success : darkGold,
        pillBg: '#0B2343',
        pillBorder: 'rgba(214, 179, 100, 0.22)',
        pillActiveBg: darkGold,
        pillActiveBorder: darkGold,
        pillActiveText: colors.heroStart || '#06162E',
        ctaBg: darkGold,
        ctaBorder: darkGold,
        ctaText: colors.heroStart || '#06162E',
        burstPrimary: colors.success || '#34C69A',
        burstSecondary: darkGold,
      }
    : {
        cardBorder: 'rgba(158, 115, 48, 0.22)',
        eyebrowBg: colors.primaryLight,
        eyebrowBorder: 'rgba(30, 70, 57, 0.18)',
        eyebrowText: colors.primary,
        ringTrack: 'rgba(30, 70, 57, 0.12)',
        ringProgress: goalReached ? colors.success : colors.primary,
        innerRingBg: colors.surfaceElevated,
        innerRingBorder: goalReached
          ? 'rgba(38, 115, 75, 0.45)'
          : 'rgba(30, 70, 57, 0.24)',
        mantraColor: colors.primary,
        goalPanelBg: '#F4F8F6',
        goalPanelBorder: goalReached
          ? 'rgba(38, 115, 75, 0.32)'
          : 'rgba(30, 70, 57, 0.14)',
        goalValueColor: goalReached ? colors.success : colors.primary,
        trackBg: '#DCE8E2',
        fillBg: goalReached ? colors.success : colors.primary,
        pillBg: colors.surface,
        pillBorder: colors.border,
        pillActiveBg: colors.primary,
        pillActiveBorder: colors.primaryHover,
        pillActiveText: colors.onPrimary,
        ctaBg: colors.primary,
        ctaBorder: colors.primaryHover,
        ctaText: colors.onPrimary,
        burstPrimary: colors.success || '#26734B',
        burstSecondary: colors.accent || '#9E7330',
      };

  const halo1Scale = burstAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.38],
  });
  const halo1Opacity = burstAnim.interpolate({
    inputRange: [0, 0.15, 1],
    outputRange: [0, 0.65, 0],
  });
  const halo2Scale = burstAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.24],
  });
  const halo2Opacity = burstAnim.interpolate({
    inputRange: [0, 0.12, 1],
    outputRange: [0, 0.72, 0],
  });

  return (
    <SafeAreaView
      edges={['bottom']}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.card,
            !isDark && styles.lightElevation,
            { backgroundColor: colors.surface, borderColor: themePalette.cardBorder },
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

          <View style={styles.ringStage}>
            {/* Expanding halo pulse rings on goal completion */}
            <Animated.View
              pointerEvents="none"
              style={[
                styles.celebrationHalo,
                {
                  borderColor: themePalette.burstPrimary,
                  opacity: halo1Opacity,
                  transform: [{ scale: halo1Scale }],
                },
              ]}
            />
            <Animated.View
              pointerEvents="none"
              style={[
                styles.celebrationHalo,
                {
                  borderColor: themePalette.burstSecondary,
                  opacity: halo2Opacity,
                  transform: [{ scale: halo2Scale }],
                },
              ]}
            />

            {/* Radial gold & emerald shimmer particles on goal completion */}
            {SPARK_ANGLES.map((deg, idx) => {
              const rad = (deg * Math.PI) / 180;
              const endX = Math.cos(rad) * 144;
              const endY = Math.sin(rad) * 144;
              const startX = Math.cos(rad) * 106;
              const startY = Math.sin(rad) * 106;
              const tx = burstAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [startX, endX],
              });
              const ty = burstAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [startY, endY],
              });
              const sOpacity = burstAnim.interpolate({
                inputRange: [0, 0.2, 0.85, 1],
                outputRange: [0, 1, 0.7, 0],
              });
              const sScale = burstAnim.interpolate({
                inputRange: [0, 0.35, 1],
                outputRange: [0.4, 1.25, 0.35],
              });
              return (
                <Animated.View
                  key={deg}
                  pointerEvents="none"
                  style={[
                    styles.sparkDot,
                    {
                      backgroundColor:
                        idx % 2 === 0
                          ? themePalette.burstSecondary
                          : themePalette.burstPrimary,
                      opacity: sOpacity,
                      transform: [
                        { translateX: tx },
                        { translateY: ty },
                        { scale: sScale },
                      ],
                    },
                  ]}
                />
              );
            })}

            <Animated.View
              style={[
                styles.counterRingContainer,
                { transform: [{ scale: tapScale }] },
              ]}
            >
              <Svg
                width={RING_SIZE}
                height={RING_SIZE}
                style={StyleSheet.absoluteFill}
              >
                <Circle
                  cx={RING_SIZE / 2}
                  cy={RING_SIZE / 2}
                  r={RING_RADIUS}
                  stroke={themePalette.ringTrack}
                  strokeWidth={RING_STROKE}
                  fill="none"
                />
                <Circle
                  cx={RING_SIZE / 2}
                  cy={RING_SIZE / 2}
                  r={RING_RADIUS}
                  stroke={themePalette.ringProgress}
                  strokeWidth={RING_STROKE}
                  strokeDasharray={`${RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`}
                  strokeDashoffset={ringOffset}
                  strokeLinecap="round"
                  fill="none"
                  rotation="-90"
                  origin={`${RING_SIZE / 2}, ${RING_SIZE / 2}`}
                />
              </Svg>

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
                    opacity: pressed ? 0.92 : 1,
                  },
                ]}
              >
                <Text
                  style={[styles.mantra, { color: themePalette.mantraColor }]}
                >
                  ਵਾਹਿਗੁਰੂ
                </Text>
                <Text style={[styles.count, { color: colors.text }]}>
                  {loading ? '—' : todayCount}
                </Text>
                <Text style={[styles.countLabel, { color: colors.textSecondary }]}>
                  repetitions today
                </Text>
              </Pressable>
            </Animated.View>
          </View>

          {goalReached ? (
            <Animated.View
              style={[
                styles.goalCompleteBanner,
                {
                  backgroundColor: isDark
                    ? 'rgba(52, 198, 154, 0.14)'
                    : 'rgba(38, 115, 75, 0.10)',
                  borderColor: isDark
                    ? 'rgba(52, 198, 154, 0.36)'
                    : 'rgba(38, 115, 75, 0.28)',
                  opacity: goalBadgeAnim,
                  transform: [
                    {
                      scale: goalBadgeAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.9, 1],
                      }),
                    },
                  ],
                },
              ]}
            >
              <IconCheck
                size={15}
                color={colors.success || themePalette.goalValueColor}
              />
              <Text
                style={[
                  styles.goalCompleteText,
                  { color: colors.success || themePalette.goalValueColor },
                ]}
              >
                Daily Goal Complete · ਸਤਿਨਾਮੁ ਵਾਹਿਗੁਰੂ
              </Text>
            </Animated.View>
          ) : null}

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
              {PRESET_GOALS.map(goal => {
                const selected = !isEditingCustomGoal && counter.goal === goal;
                return (
                  <Pressable
                    key={goal}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    disabled={saving}
                    onPress={() => selectPresetGoal(goal)}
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
                        {
                          color: selected
                            ? themePalette.pillActiveText
                            : colors.text,
                        },
                      ]}
                    >
                      {goal}
                    </Text>
                  </Pressable>
                );
              })}
              <TextInput
                ref={customInputRef}
                accessibilityLabel="Custom daily Simran goal"
                editable={!loading && !saving}
                keyboardType="number-pad"
                maxLength={5}
                onBlur={commitCustomGoal}
                onChangeText={handleCustomGoalChange}
                onFocus={() => setIsEditingCustomGoal(true)}
                onSubmitEditing={() => {
                  customInputRef.current?.blur();
                  commitCustomGoal();
                }}
                placeholder="Custom"
                placeholderTextColor={
                  isCustomGoalSelected
                    ? themePalette.pillActiveText
                    : colors.muted
                }
                returnKeyType="done"
                selectionColor={
                  isCustomGoalSelected
                    ? themePalette.pillActiveText
                    : themePalette.eyebrowText
                }
                style={[
                  styles.goalOption,
                  styles.customGoalInput,
                  {
                    backgroundColor: isCustomGoalSelected
                      ? themePalette.pillActiveBg
                      : themePalette.pillBg,
                    borderColor: isCustomGoalSelected
                      ? themePalette.pillActiveBorder
                      : themePalette.pillBorder,
                    color: isCustomGoalSelected
                      ? themePalette.pillActiveText
                      : colors.text,
                  },
                ]}
                value={customGoalInput}
              />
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
            <Text style={[styles.countButtonText, { color: themePalette.ctaText }]}>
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
  lightElevation: {
    elevation: 2,
    shadowColor: '#162D24',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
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
  ringStage: {
    width: RING_SIZE,
    height: RING_SIZE,
    marginVertical: SPACING.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  celebrationHalo: {
    position: 'absolute',
    width: RING_SIZE,
    height: RING_SIZE,
    borderRadius: RING_SIZE / 2,
    borderWidth: 2,
  },
  sparkDot: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  counterRingContainer: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
  },
  counterCircle: {
    width: '100%',
    height: '100%',
    borderWidth: 1,
    borderRadius: RADII.full,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  goalCompleteBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderWidth: 1,
    borderRadius: RADII.full,
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
  },
  goalCompleteText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12,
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
  customGoalInput: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12.5,
    height: 38,
    paddingHorizontal: 6,
    paddingVertical: 0,
    textAlign: 'center',
    textAlignVertical: 'center',
  },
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
