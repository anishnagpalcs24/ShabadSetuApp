import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import {
  IconArrowRight,
  IconBookOpen,
  IconCalendar,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconRefresh,
  IconTrash,
} from '../components/Icons';
import { useReader } from '../context/ReaderContext';
import { useUserPreferences } from '../context/UserPreferencesContext';
import {
  TOTAL_ANGS,
  getLocalDateKey,
  getSehajPaathStats,
  loadSehajPaathState,
  normalizeAng,
  normalizeSehajPaathState,
  resetSehajPaath,
  startSehajPaath,
  toggleAngCompleted,
} from '../services/sehajPaathStorage';
import { FONTS, RADII, SPACING } from '../theme/tokens';

const WEEKDAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const RING_SIZE = 58;
const RING_STROKE = 4;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function formatDateKey(year, monthIndex, day) {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function buildMonthCells(year, monthIndex) {
  const firstDayOfWeek = new Date(year, monthIndex, 1).getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells = [];

  for (let i = 0; i < firstDayOfWeek; i += 1) {
    cells.push({ key: `empty-pre-${i}`, day: null, dateKey: null });
  }
  for (let d = 1; d <= daysInMonth; d += 1) {
    cells.push({
      key: `day-${d}`,
      day: d,
      dateKey: formatDateKey(year, monthIndex, d),
    });
  }
  while (cells.length % 7 !== 0) {
    cells.push({ key: `empty-post-${cells.length}`, day: null, dateKey: null });
  }
  return cells;
}

export const ProgressScreen = ({ navigation }) => {
  const { colors, isDark } = useUserPreferences();
  const { navigateToAng } = useReader();

  const [paathState, setPaathState] = useState(() => normalizeSehajPaathState());
  const [angInput, setAngInput] = useState('');
  const [feedback, setFeedback] = useState('');

  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => getLocalDateKey(today), [today]);
  const [viewMonth, setViewMonth] = useState({
    year: today.getFullYear(),
    month: today.getMonth(),
  });
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);

  const refreshState = useCallback(async () => {
    const loaded = await loadSehajPaathState();
    setPaathState(loaded);
  }, []);

  useFocusEffect(
    useCallback(() => {
      refreshState();
    }, [refreshState]),
  );

  const stats = useMemo(() => getSehajPaathStats(paathState), [paathState]);
  const completedSet = useMemo(
    () => new Set(paathState.completedAngs),
    [paathState.completedAngs],
  );
  const calendarCells = useMemo(
    () => buildMonthCells(viewMonth.year, viewMonth.month),
    [viewMonth.year, viewMonth.month],
  );
  const selectedDayAngs = useMemo(
    () => paathState.dailyLogs[selectedDateKey] || [],
    [paathState.dailyLogs, selectedDateKey],
  );
  const recentLogDates = useMemo(
    () => Object.keys(paathState.dailyLogs).sort((a, b) => b.localeCompare(a)).slice(0, 14),
    [paathState.dailyLogs],
  );

  const openAngInReader = async (ang) => {
    const targetAng = normalizeAng(ang) || 1;
    const updated = await startSehajPaath({ startAng: targetAng });
    setPaathState(updated);
    navigateToAng('G', targetAng);
    navigation.navigate('MainTabs', {
      screen: 'ReaderTab',
      params: { source: 'G', ang: targetAng },
    });
  };

  const handlePrimaryRead = async () => {
    const targetAng = stats.isCompleted ? 1 : stats.nextUnreadAng;
    await openAngInReader(targetAng);
  };

  const handleMarkAng = async (ang, completed = true) => {
    const valid = normalizeAng(ang);
    if (valid === null) {
      setFeedback(`Enter an Ang number between 1 and ${TOTAL_ANGS}.`);
      return;
    }
    setFeedback('');
    const updated = await toggleAngCompleted(valid, completed);
    setPaathState(updated);
    if (completed) {
      setSelectedDateKey(getLocalDateKey());
    }
  };

  const handleCustomAngOpen = () => {
    const valid = normalizeAng(angInput.trim());
    if (valid === null) {
      setFeedback(`Please enter a valid Ang between 1 and ${TOTAL_ANGS}.`);
      return;
    }
    setFeedback('');
    setAngInput('');
    openAngInReader(valid);
  };

  const handleCustomAngToggle = () => {
    const valid = normalizeAng(angInput.trim());
    if (valid === null) {
      setFeedback(`Please enter a valid Ang between 1 and ${TOTAL_ANGS}.`);
      return;
    }
    const alreadyDone = completedSet.has(valid);
    setAngInput('');
    handleMarkAng(valid, !alreadyDone);
  };

  const handleShiftMonth = (delta) => {
    setViewMonth((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  const handleConfirmReset = () => {
    const archive = stats.isCompleted;
    Alert.alert(
      archive ? 'Complete & Start New Sehaj Paath?' : 'Reset Sehaj Paath?',
      archive
        ? 'Your Sampooran completion will be saved to your completed Paaths count, and a fresh 1,430-Ang tracker will begin.'
        : 'This clears your completed Angs and daily history for the current Sehaj Paath.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: archive ? 'Start New Paath' : 'Reset Progress',
          style: archive ? 'default' : 'destructive',
          onPress: async () => {
            const reset = await resetSehajPaath({ archiveCompleted: archive });
            setPaathState(reset);
            setFeedback('');
          },
        },
      ],
    );
  };

  const rawPct = Math.min(100, Math.max(0, Number(stats.percentage || 0)));
  const ringArcPct = rawPct > 0 ? Math.max(3, rawPct) : 0;
  const ringOffset = RING_CIRCUMFERENCE * (1 - ringArcPct / 100);
  const progressFillWidth = `${ringArcPct}%`;
  const displayPct =
    rawPct > 0 && rawPct < 1
      ? `${Number(rawPct.toFixed(1))}%`
      : `${Math.round(rawPct)}%`;

  const themeAccent = isDark ? colors.accentGold || '#D6B364' : colors.accent || '#9E7330';
  const primaryBtnBg = isDark ? colors.accentGold || '#D6B364' : colors.primary;
  const primaryBtnFg = isDark ? colors.heroStart || '#06162E' : '#FFFFFF';
  const cardBorder = isDark
    ? 'rgba(214, 179, 100, 0.28)'
    : 'rgba(158, 115, 48, 0.22)';
  const recessedBg = isDark ? '#081C38' : colors.surface_2;
  const lightElevation = !isDark ? styles.lightElevation : null;

  return (
    <SafeAreaView
      edges={['bottom']}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Overview Progress Card */}
        <View
          style={[
            styles.card,
            lightElevation,
            { backgroundColor: colors.surface, borderColor: cardBorder },
          ]}
        >
          <View style={styles.overviewHeader}>
            <View style={styles.overviewTitleWrap}>
              <View style={styles.eyebrowRow}>
                <Text style={[styles.eyebrow, { color: themeAccent }]}>
                  SEHAJ PAATH TRACKER
                </Text>
                <View
                  style={[styles.eyebrowAccentBar, { backgroundColor: themeAccent }]}
                />
              </View>
              <Text style={[styles.cardTitle, { color: colors.heading || colors.text }]}>
                Sri Guru Granth Sahib Ji
              </Text>
            </View>

            <View style={styles.ringWrap}>
              <Svg width={RING_SIZE} height={RING_SIZE}>
                <Circle
                  cx={RING_SIZE / 2}
                  cy={RING_SIZE / 2}
                  r={RING_RADIUS}
                  stroke={
                    isDark
                      ? 'rgba(255, 255, 255, 0.12)'
                      : 'rgba(158, 115, 48, 0.18)'
                  }
                  strokeWidth={RING_STROKE}
                  fill="none"
                />
                <Circle
                  cx={RING_SIZE / 2}
                  cy={RING_SIZE / 2}
                  r={RING_RADIUS}
                  stroke={stats.isCompleted ? colors.success : themeAccent}
                  strokeWidth={RING_STROKE}
                  strokeDasharray={`${RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`}
                  strokeDashoffset={ringOffset}
                  strokeLinecap="round"
                  fill="none"
                  rotation="-90"
                  origin={`${RING_SIZE / 2}, ${RING_SIZE / 2}`}
                />
              </Svg>
              <Text
                style={[
                  styles.ringPercentText,
                  {
                    color: colors.heading || colors.text,
                    fontSize: displayPct.length >= 4 ? 11 : 12.5,
                  },
                ]}
              >
                {displayPct}
              </Text>
            </View>
          </View>

          {(stats.isCompleted || stats.completedPaaths > 0) && (
            <View style={styles.badgeRow}>
              {stats.isCompleted ? (
                <View
                  style={[
                    styles.statusBadge,
                    {
                      backgroundColor: isDark
                        ? 'rgba(214, 179, 100, 0.16)'
                        : colors.accentGoldSoft,
                      borderColor: themeAccent,
                    },
                  ]}
                >
                  <Text style={[styles.statusBadgeText, { color: themeAccent }]}>
                    SAMPOORAN
                  </Text>
                </View>
              ) : null}
              {stats.completedPaaths > 0 ? (
                <View
                  style={[
                    styles.statusBadge,
                    {
                      backgroundColor: isDark
                        ? 'rgba(52, 198, 154, 0.14)'
                        : colors.primaryLight,
                      borderColor: isDark
                        ? 'rgba(52, 198, 154, 0.36)'
                        : colors.primary,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.statusBadgeText,
                      { color: isDark ? colors.success : colors.primary },
                    ]}
                  >
                    {stats.completedPaaths} COMPLETED
                  </Text>
                </View>
              ) : null}
            </View>
          )}

          <View style={styles.progressCountRow}>
            <Text style={[styles.progressBigCount, { color: colors.heading || colors.text }]}>
              {stats.completedCount.toLocaleString()}
              <Text style={[styles.progressTotalText, { color: colors.textSecondary }]}>
                {' '}
                / {TOTAL_ANGS.toLocaleString()} Angs
              </Text>
            </Text>
            <Text style={[styles.progressPercent, { color: themeAccent }]}>
              {displayPct}
            </Text>
          </View>

          <View
            style={[
              styles.progressTrack,
              {
                backgroundColor: isDark
                  ? 'rgba(255, 255, 255, 0.12)'
                  : colors.surface_2,
              },
            ]}
          >
            <View
              style={[
                styles.progressFill,
                {
                  width: progressFillWidth,
                  backgroundColor: stats.isCompleted
                    ? colors.success
                    : themeAccent,
                },
              ]}
            />
          </View>

          <View style={styles.statGrid}>
            <View
              style={[
                styles.statTile,
                {
                  backgroundColor: recessedBg,
                  borderColor: isDark
                    ? 'rgba(214, 179, 100, 0.18)'
                    : colors.border,
                },
              ]}
            >
              <Text style={[styles.statValue, { color: colors.heading || colors.text }]}>
                {stats.remainingCount.toLocaleString()}
              </Text>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
                Remaining
              </Text>
            </View>
            <View
              style={[
                styles.statTile,
                {
                  backgroundColor: recessedBg,
                  borderColor: isDark
                    ? 'rgba(214, 179, 100, 0.18)'
                    : colors.border,
                },
              ]}
            >
              <Text style={[styles.statValue, { color: colors.heading || colors.text }]}>
                {stats.daysActive}
              </Text>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
                Days Read
              </Text>
            </View>
            <View
              style={[
                styles.statTile,
                {
                  backgroundColor: recessedBg,
                  borderColor: isDark
                    ? 'rgba(214, 179, 100, 0.28)'
                    : colors.border,
                },
              ]}
            >
              <Text style={[styles.statValue, { color: themeAccent }]}>
                {stats.isCompleted ? 'Done' : stats.nextUnreadAng}
              </Text>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
                Next Ang
              </Text>
            </View>
          </View>

          <View style={styles.actionRow}>
            <Pressable
              onPress={handlePrimaryRead}
              style={({ pressed }) => [
                styles.primaryButton,
                {
                  backgroundColor: primaryBtnBg,
                  opacity: pressed ? 0.88 : 1,
                },
              ]}
            >
              <IconBookOpen size={17} color={primaryBtnFg} />
              <Text style={[styles.primaryButtonText, { color: primaryBtnFg }]}>
                {stats.isCompleted
                  ? 'Review Ang 1'
                  : stats.hasStarted
                    ? `Continue Ang ${stats.nextUnreadAng}`
                    : 'Start Sehaj Paath'}
              </Text>
              <IconArrowRight size={16} color={primaryBtnFg} />
            </Pressable>

            {!stats.isCompleted ? (
              <Pressable
                onPress={() => handleMarkAng(stats.nextUnreadAng, true)}
                style={({ pressed }) => [
                  styles.secondaryButton,
                  {
                    backgroundColor: isDark
                      ? 'rgba(214, 179, 100, 0.12)'
                      : colors.surface_2,
                    borderColor: isDark
                      ? 'rgba(214, 179, 100, 0.42)'
                      : colors.accentBorder,
                    opacity: pressed ? 0.86 : 1,
                  },
                ]}
              >
                <IconCheck size={16} color={themeAccent} />
                <Text style={[styles.secondaryButtonText, { color: themeAccent }]}>
                  Mark Ang {stats.nextUnreadAng} Complete
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        {/* Jump / Out-of-order Ang Tracker */}
        <View
          style={[
            styles.card,
            lightElevation,
            { backgroundColor: colors.surface, borderColor: cardBorder },
          ]}
        >
          <Text style={[styles.sectionHeading, { color: colors.heading || colors.text }]}>
            Jump or Mark Any Ang
          </Text>
          <Text style={[styles.sectionSub, { color: colors.textSecondary }]}>
            Open any Ang (1–1,430) in the Reader or record out-of-order reading.
          </Text>

          <View style={styles.inputRow}>
            <TextInput
              value={angInput}
              onChangeText={(text) => {
                setAngInput(text.replace(/[^0-9]/g, ''));
                if (feedback) setFeedback('');
              }}
              keyboardType="number-pad"
              maxLength={4}
              placeholder="Ang 1–1430"
              placeholderTextColor={colors.muted}
              style={[
                styles.angInput,
                {
                  color: colors.text,
                  backgroundColor: recessedBg,
                  borderColor: isDark
                    ? 'rgba(214, 179, 100, 0.24)'
                    : colors.border,
                },
              ]}
            />
            <Pressable
              onPress={handleCustomAngOpen}
              style={({ pressed }) => [
                styles.smallBtn,
                {
                  backgroundColor: recessedBg,
                  borderColor: isDark
                    ? 'rgba(214, 179, 100, 0.28)'
                    : colors.border,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Text style={[styles.smallBtnText, { color: colors.text }]}>
                Read
              </Text>
            </Pressable>
            <Pressable
              onPress={handleCustomAngToggle}
              style={({ pressed }) => [
                styles.smallBtn,
                {
                  backgroundColor: isDark
                    ? 'rgba(214, 179, 100, 0.14)'
                    : colors.accentSoft,
                  borderColor: isDark
                    ? 'rgba(214, 179, 100, 0.44)'
                    : colors.accentBorder,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <IconCheck size={15} color={themeAccent} />
              <Text style={[styles.smallBtnText, { color: themeAccent }]}>
                Toggle
              </Text>
            </Pressable>
          </View>

          {feedback ? (
            <Text style={[styles.feedbackText, { color: themeAccent }]}>
              {feedback}
            </Text>
          ) : null}
        </View>

        {/* Monthly Calendar View */}
        <View
          style={[
            styles.card,
            lightElevation,
            { backgroundColor: colors.surface, borderColor: cardBorder },
          ]}
        >
          <View style={styles.calendarTopRow}>
            <View style={styles.calendarTitleRow}>
              <IconCalendar size={18} color={themeAccent} />
              <Text style={[styles.sectionHeading, { color: colors.heading || colors.text }]}>
                {MONTH_NAMES[viewMonth.month]} {viewMonth.year}
              </Text>
            </View>
            <View style={styles.monthArrows}>
              <Pressable
                onPress={() => handleShiftMonth(-1)}
                accessibilityLabel="Previous month"
                style={[
                  styles.monthNavBtn,
                  {
                    backgroundColor: recessedBg,
                    borderColor: isDark
                      ? 'rgba(214, 179, 100, 0.24)'
                      : colors.border,
                  },
                ]}
              >
                <IconChevronLeft size={16} color={colors.text} />
              </Pressable>
              <Pressable
                onPress={() => handleShiftMonth(1)}
                accessibilityLabel="Next month"
                style={[
                  styles.monthNavBtn,
                  {
                    backgroundColor: recessedBg,
                    borderColor: isDark
                      ? 'rgba(214, 179, 100, 0.24)'
                      : colors.border,
                  },
                ]}
              >
                <IconChevronRight size={16} color={colors.text} />
              </Pressable>
            </View>
          </View>

          <View style={styles.weekRow}>
            {WEEKDAY_LABELS.map((label, idx) => (
              <Text
                key={`wk-${idx}`}
                style={[styles.weekdayLabel, { color: colors.muted }]}
              >
                {label}
              </Text>
            ))}
          </View>

          <View style={styles.calendarGrid}>
            {calendarCells.map((cell) => {
              if (!cell.day) {
                return <View key={cell.key} style={styles.dayCell} />;
              }
              const count = (paathState.dailyLogs[cell.dateKey] || []).length;
              const isSelected = cell.dateKey === selectedDateKey;
              const isToday = cell.dateKey === todayKey;

              return (
                <Pressable
                  key={cell.key}
                  onPress={() => setSelectedDateKey(cell.dateKey)}
                  style={[
                    styles.dayCell,
                    count > 0 && {
                      backgroundColor: isDark
                        ? 'rgba(52, 198, 154, 0.12)'
                        : colors.primaryLight,
                      borderColor: isDark
                        ? 'rgba(52, 198, 154, 0.30)'
                        : 'rgba(30, 70, 57, 0.20)',
                    },
                    isSelected && {
                      borderColor: themeAccent,
                      backgroundColor: isDark
                        ? 'rgba(214, 179, 100, 0.16)'
                        : colors.accentSoft,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.dayText,
                      {
                        color: isSelected
                          ? themeAccent
                          : count > 0
                            ? isDark
                              ? colors.success
                              : colors.primary
                            : isToday
                              ? colors.heading || colors.text
                              : colors.textSecondary,
                      },
                    ]}
                  >
                    {cell.day}
                  </Text>
                  {count > 0 ? (
                    <View
                      style={[
                        styles.dayDot,
                        { backgroundColor: colors.success },
                      ]}
                    />
                  ) : null}
                </Pressable>
              );
            })}
          </View>

          <View
            style={[
              styles.selectedDayPanel,
              {
                backgroundColor: recessedBg,
                borderColor: isDark
                  ? 'rgba(214, 179, 100, 0.18)'
                  : colors.border,
              },
            ]}
          >
            <Text style={[styles.selectedDayTitle, { color: colors.heading || colors.text }]}>
              {selectedDateKey === todayKey ? 'Today' : selectedDateKey} ·{' '}
              {selectedDayAngs.length}{' '}
              {selectedDayAngs.length === 1 ? 'Ang' : 'Angs'}
            </Text>
            {selectedDayAngs.length === 0 ? (
              <Text style={[styles.emptyDayText, { color: colors.muted }]}>
                No Angs completed on this day yet.
              </Text>
            ) : (
              <View style={styles.chipWrap}>
                {selectedDayAngs.map((ang) => (
                  <Pressable
                    key={`sel-${ang}`}
                    onPress={() => openAngInReader(ang)}
                    style={[
                      styles.angChip,
                      {
                        backgroundColor: colors.surface,
                        borderColor: isDark
                          ? 'rgba(214, 179, 100, 0.42)'
                          : colors.accentBorder,
                      },
                    ]}
                  >
                    <Text style={[styles.angChipText, { color: themeAccent }]}>
                      Ang {ang}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        </View>

        {/* Daily History Summary */}
        {recentLogDates.length > 0 ? (
          <View
            style={[
              styles.card,
              lightElevation,
              { backgroundColor: colors.surface, borderColor: cardBorder },
            ]}
          >
            <Text style={[styles.sectionHeading, { color: colors.heading || colors.text }]}>
              Recent Daily History
            </Text>
            {recentLogDates.map((dateKey) => {
              const angs = paathState.dailyLogs[dateKey] || [];
              return (
                <View
                  key={dateKey}
                  style={[
                    styles.historyRow,
                    {
                      borderBottomColor: isDark
                        ? 'rgba(214, 179, 100, 0.14)'
                        : colors.borderSubtle || colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.historyDate, { color: colors.text }]}>
                    {dateKey}
                  </Text>
                  <Text style={[styles.historyAngs, { color: colors.textSecondary }]}>
                    {angs.length} {angs.length === 1 ? 'Ang' : 'Angs'} (
                    {angs.slice(0, 6).join(', ')}
                    {angs.length > 6 ? '…' : ''})
                  </Text>
                </View>
              );
            })}
          </View>
        ) : null}

        {/* Reset Footer Control */}
        {stats.hasStarted ? (
          <Pressable
            onPress={handleConfirmReset}
            style={({ pressed }) => [
              styles.resetButton,
              {
                backgroundColor: colors.surface,
                borderColor: cardBorder,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            {stats.isCompleted ? (
              <IconRefresh size={16} color={themeAccent} />
            ) : (
              <IconTrash size={16} color={colors.muted} />
            )}
            <Text
              style={[
                styles.resetButtonText,
                { color: stats.isCompleted ? themeAccent : colors.textSecondary },
              ]}
            >
              {stats.isCompleted
                ? 'Archive Sampooran & Start New Sehaj Paath'
                : 'Reset Sehaj Paath Progress'}
            </Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scrollContent: {
    padding: SPACING.base,
    gap: SPACING.md,
    paddingBottom: SPACING.xxl,
  },
  card: {
    borderWidth: 1,
    borderRadius: RADII.xl,
    padding: SPACING.base,
    gap: SPACING.md,
  },
  lightElevation: {
    elevation: 2,
    shadowColor: '#162D24',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  overviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  overviewTitleWrap: {
    flex: 1,
    gap: 4,
  },
  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  eyebrow: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 11,
    letterSpacing: 1.1,
  },
  eyebrowAccentBar: {
    width: 22,
    height: 2,
    borderRadius: RADII.full,
    opacity: 0.85,
  },
  ringWrap: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringPercentText: {
    position: 'absolute',
    fontFamily: FONTS.uiBold,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
  },
  cardTitle: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 21,
  },
  statusBadge: {
    borderWidth: 1,
    borderRadius: RADII.full,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
  },
  statusBadgeText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 10,
    letterSpacing: 0.7,
  },
  progressCountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  progressBigCount: {
    fontFamily: FONTS.uiBold,
    fontSize: 22,
  },
  progressTotalText: {
    fontFamily: FONTS.uiRegular,
    fontSize: 14,
  },
  progressPercent: {
    fontFamily: FONTS.uiBold,
    fontSize: 18,
  },
  progressTrack: {
    height: 10,
    borderRadius: RADII.full,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: RADII.full,
  },
  statGrid: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  statTile: {
    flex: 1,
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.xs,
    alignItems: 'center',
    gap: 2,
  },
  statValue: {
    fontFamily: FONTS.uiBold,
    fontSize: 16,
  },
  statLabel: {
    fontFamily: FONTS.uiRegular,
    fontSize: 11,
  },
  actionRow: {
    gap: SPACING.sm,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    borderRadius: RADII.md,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.base,
  },
  primaryButtonText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 15,
    color: '#FFFFFF',
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xs,
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.base,
  },
  secondaryButtonText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 13,
  },
  sectionHeading: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 16,
  },
  sectionSub: {
    fontFamily: FONTS.uiRegular,
    fontSize: 13,
    lineHeight: 19,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  angInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    fontFamily: FONTS.uiMedium,
    fontSize: 14,
  },
  smallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  smallBtnText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 13,
  },
  feedbackText: {
    fontFamily: FONTS.uiMedium,
    fontSize: 12,
  },
  calendarTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  calendarTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  monthArrows: {
    flexDirection: 'row',
    gap: SPACING.xs,
  },
  monthNavBtn: {
    width: 32,
    height: 32,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekRow: {
    flexDirection: 'row',
  },
  weekdayLabel: {
    width: '14.2857%',
    textAlign: 'center',
    fontFamily: FONTS.uiSemiBold,
    fontSize: 11,
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.2857%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: 'transparent',
    gap: 2,
  },
  dayText: {
    fontFamily: FONTS.uiMedium,
    fontSize: 12,
  },
  dayDot: {
    width: 5,
    height: 5,
    borderRadius: RADII.full,
  },
  selectedDayPanel: {
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  selectedDayTitle: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 13,
  },
  emptyDayText: {
    fontFamily: FONTS.uiRegular,
    fontSize: 12,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
  },
  angChip: {
    borderWidth: 1,
    borderRadius: RADII.full,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
  },
  angChipText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12,
  },
  historyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: SPACING.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: SPACING.sm,
  },
  historyDate: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 13,
  },
  historyAngs: {
    flex: 1,
    textAlign: 'right',
    fontFamily: FONTS.uiRegular,
    fontSize: 12,
  },
  resetButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingVertical: SPACING.md,
  },
  resetButtonText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 13,
  },
});

export default ProgressScreen;
