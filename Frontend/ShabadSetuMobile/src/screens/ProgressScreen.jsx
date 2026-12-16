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

  const progressFillWidth = `${Math.min(100, Math.max(0, stats.percentage))}%`;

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
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.overviewHeader}>
            <View style={styles.overviewTitleWrap}>
              <Text style={[styles.eyebrow, { color: colors.accentGold }]}>
                SEHAJ PAATH TRACKER
              </Text>
              <Text style={[styles.cardTitle, { color: colors.text }]}>
                Sri Guru Granth Sahib Ji
              </Text>
            </View>
            {stats.isCompleted ? (
              <View
                style={[
                  styles.statusBadge,
                  {
                    backgroundColor: colors.accentGoldSoft,
                    borderColor: colors.accentGold,
                  },
                ]}
              >
                <Text style={[styles.statusBadgeText, { color: colors.accentGold }]}>
                  SAMPOORAN
                </Text>
              </View>
            ) : stats.completedPaaths > 0 ? (
              <View
                style={[
                  styles.statusBadge,
                  {
                    backgroundColor: colors.accentSoft,
                    borderColor: colors.accentBorder,
                  },
                ]}
              >
                <Text style={[styles.statusBadgeText, { color: colors.accent }]}>
                  {stats.completedPaaths} COMPLETED
                </Text>
              </View>
            ) : null}
          </View>

          <View style={styles.progressCountRow}>
            <Text style={[styles.progressBigCount, { color: colors.text }]}>
              {stats.completedCount.toLocaleString()}
              <Text style={[styles.progressTotalText, { color: colors.muted }]}>
                {' '}
                / {TOTAL_ANGS.toLocaleString()} Angs
              </Text>
            </Text>
            <Text style={[styles.progressPercent, { color: colors.accent }]}>
              {stats.percentage}%
            </Text>
          </View>

          <View
            style={[
              styles.progressTrack,
              { backgroundColor: isDark ? colors.surface_2 : colors.border },
            ]}
          >
            <View
              style={[
                styles.progressFill,
                {
                  width: progressFillWidth,
                  backgroundColor: stats.isCompleted
                    ? colors.accentGold
                    : colors.accent,
                },
              ]}
            />
          </View>

          <View style={styles.statGrid}>
            <View
              style={[
                styles.statTile,
                {
                  backgroundColor: colors.surface_2,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text style={[styles.statValue, { color: colors.text }]}>
                {stats.remainingCount.toLocaleString()}
              </Text>
              <Text style={[styles.statLabel, { color: colors.muted }]}>
                Remaining
              </Text>
            </View>
            <View
              style={[
                styles.statTile,
                {
                  backgroundColor: colors.surface_2,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text style={[styles.statValue, { color: colors.text }]}>
                {stats.daysActive}
              </Text>
              <Text style={[styles.statLabel, { color: colors.muted }]}>
                Days Read
              </Text>
            </View>
            <View
              style={[
                styles.statTile,
                {
                  backgroundColor: colors.surface_2,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text style={[styles.statValue, { color: colors.accent }]}>
                {stats.isCompleted ? 'Done' : stats.nextUnreadAng}
              </Text>
              <Text style={[styles.statLabel, { color: colors.muted }]}>
                Next Ang
              </Text>
            </View>
          </View>

          <View style={styles.actionRow}>
            <Pressable
              onPress={handlePrimaryRead}
              style={[
                styles.primaryButton,
                { backgroundColor: colors.primary },
              ]}
            >
              <IconBookOpen size={17} color="#FFFFFF" />
              <Text style={styles.primaryButtonText}>
                {stats.isCompleted
                  ? 'Review Ang 1'
                  : stats.hasStarted
                    ? `Continue Ang ${stats.nextUnreadAng}`
                    : 'Start Sehaj Paath'}
              </Text>
              <IconArrowRight size={16} color="#FFFFFF" />
            </Pressable>

            {!stats.isCompleted ? (
              <Pressable
                onPress={() => handleMarkAng(stats.nextUnreadAng, true)}
                style={[
                  styles.secondaryButton,
                  {
                    backgroundColor: colors.surface_2,
                    borderColor: colors.accentBorder,
                  },
                ]}
              >
                <IconCheck size={16} color={colors.accent} />
                <Text style={[styles.secondaryButtonText, { color: colors.accent }]}>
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
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionHeading, { color: colors.text }]}>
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
                  backgroundColor: colors.surface_2,
                  borderColor: colors.border,
                },
              ]}
            />
            <Pressable
              onPress={handleCustomAngOpen}
              style={[
                styles.smallBtn,
                {
                  backgroundColor: colors.surface_2,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text style={[styles.smallBtnText, { color: colors.text }]}>
                Read
              </Text>
            </Pressable>
            <Pressable
              onPress={handleCustomAngToggle}
              style={[
                styles.smallBtn,
                {
                  backgroundColor: colors.accentSoft,
                  borderColor: colors.accentBorder,
                },
              ]}
            >
              <IconCheck size={15} color={colors.accent} />
              <Text style={[styles.smallBtnText, { color: colors.accent }]}>
                Toggle
              </Text>
            </Pressable>
          </View>

          {feedback ? (
            <Text style={[styles.feedbackText, { color: colors.accentGold }]}>
              {feedback}
            </Text>
          ) : null}
        </View>

        {/* Monthly Calendar View */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.calendarTopRow}>
            <View style={styles.calendarTitleRow}>
              <IconCalendar size={18} color={colors.accent} />
              <Text style={[styles.sectionHeading, { color: colors.text }]}>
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
                    backgroundColor: colors.surface_2,
                    borderColor: colors.border,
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
                    backgroundColor: colors.surface_2,
                    borderColor: colors.border,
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
                      backgroundColor: colors.accentSoft,
                      borderColor: colors.accentBorder,
                    },
                    isSelected && {
                      borderColor: colors.accentGold,
                      backgroundColor: colors.accentGoldSoft,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.dayText,
                      {
                        color: isSelected
                          ? colors.accentGold
                          : count > 0
                            ? colors.accent
                            : isToday
                              ? colors.text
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
                backgroundColor: colors.surface_2,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.selectedDayTitle, { color: colors.text }]}>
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
                        borderColor: colors.accentBorder,
                      },
                    ]}
                  >
                    <Text style={[styles.angChipText, { color: colors.accent }]}>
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
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.sectionHeading, { color: colors.text }]}>
              Recent Daily History
            </Text>
            {recentLogDates.map((dateKey) => {
              const angs = paathState.dailyLogs[dateKey] || [];
              return (
                <View
                  key={dateKey}
                  style={[styles.historyRow, { borderBottomColor: colors.border }]}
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
            style={[
              styles.resetButton,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            {stats.isCompleted ? (
              <IconRefresh size={16} color={colors.accent} />
            ) : (
              <IconTrash size={16} color={colors.muted} />
            )}
            <Text
              style={[
                styles.resetButtonText,
                { color: stats.isCompleted ? colors.accent : colors.textSecondary },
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
    borderRadius: RADII.lg,
    padding: SPACING.base,
    gap: SPACING.md,
  },
  overviewHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  overviewTitleWrap: {
    flex: 1,
    gap: 2,
  },
  eyebrow: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 11,
    letterSpacing: 0.9,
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
