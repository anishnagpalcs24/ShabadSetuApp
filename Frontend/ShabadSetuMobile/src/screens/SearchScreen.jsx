import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  BackHandler,
  FlatList,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { useUserPreferences } from '../context/UserPreferencesContext';
import { useReader } from '../context/ReaderContext';
import { searchOfflineByLanguage } from '../services/scriptureDb';
import { PunjabiKeyboard } from '../components/PunjabiKeyboard';
import { HindiKeyboard } from '../components/HindiKeyboard';
import {
  SEARCH_LANGUAGES,
  getAngLabelForLanguage,
  getVerseDisplayTextForLanguage,
  resolveSearchLanguageFromQuery,
  splitHighlightSegments,
} from '../utils/transliterationSearch';
import { removeLastGrapheme } from '../utils/unicodeText';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../components/StateViews';
import {
  IconArrowLeft,
  IconArrowRight,
  IconClose,
  IconKeyboard,
  IconSearch,
} from '../components/Icons';
import { FONTS, RADII, SPACING } from '../theme/tokens';

const RESULTS_LIMIT = 25;
const SEARCH_DEBOUNCE_MS = 150;

export const SearchScreen = ({ navigation, route }) => {
  const {
    colors,
    isDark,
    gurbaniFontSize,
    punjlishFontSize,
    hindiTransliterationFontSize,
  } = useUserPreferences();
  const insets = useSafeAreaInsets();

  const { navigateToAng } = useReader();

  const incomingQuery =
    route?.params?.q ?? route?.params?.initialQuery ?? '';

  const initialLang = incomingQuery
    ? resolveSearchLanguageFromQuery(incomingQuery)
    : 'punjabi';

  const [query, setQuery] = useState(incomingQuery);
  const [language, setLanguage] = useState(initialLang);
  const [skip, setSkip] = useState(0);

  const [results, setResults] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [showKeyboard, setShowKeyboard] = useState(initialLang !== 'english');

  const inputRef = useRef(null);
  const listRef = useRef(null);
  const focusTimerRef = useRef(null);
  const searchRequestIdRef = useRef(0);

  const activeLanguageInfo = useMemo(
    () =>
      SEARCH_LANGUAGES.find((item) => item.id === language) ||
      SEARCH_LANGUAGES[0],
    [language],
  );

  const isEnglish = language === 'english';

  useEffect(() => {
    return () => {
      if (focusTimerRef.current) {
        clearTimeout(focusTimerRef.current);
      }
    };
  }, []);

  // Sync incoming quick search queries from HomeScreen cleanly
  useEffect(() => {
    const paramQ = route?.params?.q ?? route?.params?.initialQuery;
    if (paramQ !== undefined || route?.params?.fromHomeNonce !== undefined) {
      const nextQ = paramQ ?? '';
      const nextLang = nextQ
        ? resolveSearchLanguageFromQuery(nextQ)
        : 'punjabi';

      setQuery(nextQ);
      setLanguage(nextLang);
      setSkip(0);
      setShowKeyboard(nextLang !== 'english');

      if (nextLang !== 'english') {
        Keyboard.dismiss();
        inputRef.current?.blur();
      }
    }
  }, [
    route?.params?.q,
    route?.params?.initialQuery,
    route?.params?.fromHomeNonce,
  ]);

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener(
        'hardwareBackPress',
        () => {
          if (showKeyboard) {
            setShowKeyboard(false);
            return true;
          }
          return false;
        },
      );
      return () => subscription.remove();
    }, [showKeyboard]),
  );

  // Real-time search from the very first non-whitespace character
  useEffect(() => {
    const trimmed = (query || '').trim();

    if (!trimmed) {
      searchRequestIdRef.current += 1;
      setResults([]);
      setTotalCount(0);
      setLoading(false);
      setError(null);
      return undefined;
    }

    let cancelled = false;
    const requestId = ++searchRequestIdRef.current;

    setLoading(true);
    setError(null);

    const timer = setTimeout(async () => {
      try {
        const response = await searchOfflineByLanguage({
          query: trimmed,
          language,
          source: 'G',
          limit: RESULTS_LIMIT,
          offset: skip,
        });

        if (!cancelled && requestId === searchRequestIdRef.current) {
          setResults(response.results || []);
          setTotalCount(response.total || 0);
        }
      } catch (searchError) {
        if (!cancelled && requestId === searchRequestIdRef.current) {
          setError(
            searchError?.message ||
              'Unable to search scripture right now. Please try again.',
          );
          setResults([]);
          setTotalCount(0);
        }
      } finally {
        if (!cancelled && requestId === searchRequestIdRef.current) {
          setLoading(false);
        }
      }
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, language, skip]);

  const scheduleEnglishInputFocus = useCallback(() => {
    if (focusTimerRef.current) {
      clearTimeout(focusTimerRef.current);
    }
    focusTimerRef.current = setTimeout(() => {
      inputRef.current?.focus();
    }, 60);
  }, []);

  const handleSelectLanguage = useCallback(
    (nextLangId) => {
      setLanguage(nextLangId);
      setSkip(0);

      if (nextLangId === 'english') {
        setShowKeyboard(false);
        scheduleEnglishInputFocus();
      } else {
        Keyboard.dismiss();
        inputRef.current?.blur();
        setShowKeyboard(true);
      }
    },
    [scheduleEnglishInputFocus],
  );

  const handleToggleKeyboard = useCallback(() => {
    if (isEnglish) {
      setShowKeyboard(false);
      scheduleEnglishInputFocus();
      return;
    }

    setShowKeyboard((prev) => {
      const next = !prev;
      if (next) {
        Keyboard.dismiss();
        inputRef.current?.blur();
      }
      return next;
    });
  }, [isEnglish, scheduleEnglishInputFocus]);

  const handleCloseKeyboard = useCallback(() => {
    setShowKeyboard(false);
  }, []);

  const handleKeyboardPress = useCallback((character) => {
    setQuery((previous) => (previous ? previous + character : character));
    setSkip(0);
  }, []);

  const handleKeyboardBackspace = useCallback(() => {
    setQuery(removeLastGrapheme);
    setSkip(0);
  }, []);

  const handleKeyboardClear = useCallback(() => {
    setQuery('');
    setSkip(0);
  }, []);

  const handleSelectResult = useCallback(
    (item) => {
      const targetSource = item.source || 'G';
      const targetPage = parseInt(item.pageNumber, 10) || 1;
      Keyboard.dismiss();
      navigateToAng(targetSource, targetPage);
      navigation.navigate('ReaderTab', {
        source: targetSource,
        ang: targetPage,
        highlight: item.id,
        lineno: item.lineNumber,
        searchLanguage: language,
      });
    },
    [language, navigateToAng, navigation],
  );

  const getResultTextStyle = useCallback(() => {
    if (language === 'hindi') {
      return {
        fontFamily: FONTS.uiMedium,
        fontSize: Math.max(17, hindiTransliterationFontSize),
        lineHeight: Math.round(Math.max(17, hindiTransliterationFontSize) * 1.55),
      };
    }
    if (language === 'english') {
      return {
        fontFamily: FONTS.uiMedium,
        fontSize: Math.max(16, punjlishFontSize),
        lineHeight: Math.round(Math.max(16, punjlishFontSize) * 1.55),
      };
    }
    const baseGurmukhi = Math.min(Math.max(gurbaniFontSize - 2, 18), 24);
    return {
      fontFamily: FONTS.gurbaniMedium,
      fontSize: baseGurmukhi,
      lineHeight: Math.round(baseGurmukhi * 1.55),
    };
  }, [gurbaniFontSize, hindiTransliterationFontSize, language, punjlishFontSize]);

  const darkGold = colors.accentGold || '#D6B364';
  const darkGoldSoft = 'rgba(214, 179, 100, 0.14)';
  const darkGoldBorder = 'rgba(214, 179, 100, 0.30)';
  const darkGoldBorderStrong = 'rgba(214, 179, 100, 0.55)';
  const darkAccentText = '#F3D27A';

  const highlightStyle = useMemo(
    () => ({
      backgroundColor: isDark ? 'rgba(214, 179, 100, 0.18)' : colors.accentSoft,
      color: isDark ? darkAccentText : colors.primary,
      fontFamily: language === 'punjabi' ? FONTS.gurbaniBold : FONTS.uiBold,
    }),
    [colors.accentSoft, colors.primary, darkAccentText, isDark, language],
  );

  const renderHighlightedVerse = useCallback(
    (displayText) => {
      const segments = splitHighlightSegments(displayText, query);
      return segments.map((seg, idx) =>
        seg.match ? (
          <Text key={`h-${idx}`} style={highlightStyle}>
            {seg.text}
          </Text>
        ) : (
          <React.Fragment key={`p-${idx}`}>{seg.text}</React.Fragment>
        ),
      );
    },
    [highlightStyle, query],
  );

  const renderSearchHeader = () => (
    <View style={styles.headerWrapper}>
      <View style={styles.pageTitleBlock}>
        <View style={styles.headingEyebrowRow}>
          <View
            style={[
              styles.headingEyebrow,
              {
                backgroundColor: isDark
                  ? darkGoldSoft
                  : colors.primaryLight,
                borderColor: isDark ? darkGoldBorder : 'transparent',
                borderWidth: isDark ? 1 : 0,
              },
            ]}
          >
            <IconSearch
              size={13}
              color={isDark ? darkGold : colors.primary}
            />
            <Text
              style={[
                styles.headingEyebrowText,
                { color: isDark ? darkGold : colors.primary },
              ]}
            >
              GURBANI SEARCH
            </Text>
          </View>
          {isDark ? (
            <View
              style={[
                styles.headingAccentBar,
                { backgroundColor: darkGold },
              ]}
            />
          ) : null}
        </View>

        <Text style={[styles.pageTitle, { color: colors.heading }]}>
          Search Gurbani
        </Text>
      </View>

      <View
        style={[
          styles.searchCard,
          !isDark && styles.lightCardShadow,
          {
            backgroundColor: colors.surface,
            borderColor: isDark ? darkGoldBorder : colors.border,
          },
        ]}
      >
        {/* Three-Language Segmented Selector */}
        <View
          accessibilityRole="tablist"
          style={[
            styles.segmentedTrack,
            {
              backgroundColor: isDark
                ? '#071B37'
                : colors.surface_2 || colors.background,
              borderColor: isDark ? '#1A365C' : colors.border,
            },
          ]}
        >
          {SEARCH_LANGUAGES.map((lang) => {
            const active = language === lang.id;
            return (
              <Pressable
                key={lang.id}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`Search in ${lang.title}`}
                onPress={() => handleSelectLanguage(lang.id)}
                style={[
                  styles.segmentBtn,
                  active && {
                    backgroundColor: isDark
                      ? 'rgba(214, 179, 100, 0.16)'
                      : colors.primary,
                    borderColor: isDark ? darkGoldBorderStrong : colors.primary,
                  },
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={[
                    styles.segmentLabel,
                    {
                      color: active
                        ? isDark
                          ? darkGold
                          : colors.onPrimary
                        : colors.textSecondary,
                    },
                    active && styles.segmentLabelActive,
                  ]}
                >
                  {lang.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Search Input Row */}
        <View
          style={[
            styles.inputRow,
            {
              backgroundColor: isDark ? '#081D3B' : colors.surfaceHover,
              borderColor: showKeyboard
                ? isDark
                  ? darkGoldBorderStrong
                  : colors.primary
                : isDark
                ? '#1E3D65'
                : colors.border,
            },
          ]}
        >
          <Pressable
            onPress={handleToggleKeyboard}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Toggle search keyboard"
            style={styles.searchIconAdornment}
          >
            <IconSearch
              size={19}
              color={isDark ? darkGold : colors.primary}
            />
          </Pressable>

          <TextInput
            ref={inputRef}
            value={query}
            onChangeText={(text) => {
              setQuery(text);
              setSkip(0);
            }}
            onPressIn={() => {
              if (!isEnglish) {
                Keyboard.dismiss();
                if (!showKeyboard) {
                  setShowKeyboard(true);
                }
              }
            }}
            onFocus={() => {
              if (!isEnglish) {
                Keyboard.dismiss();
                setShowKeyboard(true);
              }
            }}
            showSoftInputOnFocus={isEnglish && !showKeyboard}
            placeholder={activeLanguageInfo.placeholder}
            placeholderTextColor={colors.muted}
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
            style={[
              styles.mainInput,
              {
                color: colors.text,
                fontFamily:
                  language === 'punjabi'
                    ? FONTS.gurbaniRegular
                    : FONTS.uiRegular,
              },
            ]}
          />

          {!isEnglish && (
            <Pressable
              onPress={handleToggleKeyboard}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={`Toggle ${activeLanguageInfo.title} keyboard`}
              style={[
                styles.keyboardButton,
                {
                  backgroundColor: showKeyboard
                    ? isDark
                      ? darkGoldSoft
                      : colors.primary
                    : isDark
                    ? '#102B50'
                    : colors.surface,
                  borderColor: showKeyboard
                    ? isDark
                      ? darkGoldBorderStrong
                      : colors.primary
                    : colors.border,
                },
              ]}
            >
              <IconKeyboard
                size={18}
                color={
                  showKeyboard
                    ? isDark
                      ? darkGold
                      : colors.onPrimary
                    : colors.textSecondary
                }
              />
            </Pressable>
          )}

          {Boolean(query) && (
            <Pressable
              onPress={handleKeyboardClear}
              hitSlop={7}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              style={styles.clearButton}
            >
              <IconClose size={17} color={colors.muted} />
            </Pressable>
          )}
        </View>
      </View>

      {!loading && !error && query.trim().length > 0 && results.length > 0 && (
        <View
          style={[
            styles.countHeader,
            { borderBottomColor: colors.borderSubtle || colors.border },
          ]}
        >
          <Text style={[styles.countText, { color: colors.textSecondary }]}>
            {totalCount.toLocaleString()} matching verses
          </Text>
          <View
            style={[
              styles.resultModeBadge,
              {
                backgroundColor: isDark ? darkGoldSoft : colors.accentSoft,
                borderColor: isDark ? darkGoldBorder : 'transparent',
                borderWidth: isDark ? 1 : 0,
              },
            ]}
          >
            <Text
              style={[
                styles.resultModeText,
                { color: isDark ? darkGold : colors.accent },
              ]}
            >
              {activeLanguageInfo.label}
            </Text>
          </View>
        </View>
      )}
    </View>
  );

  const renderEmptyOrStatus = () => {
    if (loading) {
      return (
        <View style={styles.statusContainer}>
          <LoadingState message="Searching Gurbani..." />
        </View>
      );
    }

    if (error) {
      return (
        <View style={styles.statusContainer}>
          <ErrorState message={error} />
        </View>
      );
    }

    if (!query.trim()) {
      return (
        <View
          style={[
            styles.readyCard,
            !isDark && styles.lightCardShadow,
            {
              backgroundColor: colors.surface,
              borderColor: isDark ? darkGoldBorder : colors.border,
            },
          ]}
        >
          <View
            style={[
              styles.readyIconCircle,
              {
                backgroundColor: isDark ? darkGoldSoft : colors.primaryLight,
                borderColor: isDark ? darkGoldBorder : 'transparent',
                borderWidth: isDark ? 1 : 0,
              },
            ]}
          >
            <IconSearch
              size={22}
              color={isDark ? darkGold : colors.primary}
            />
          </View>

          <Text style={[styles.readyTitle, { color: colors.heading }]}>
            Instant Gurbani Search
          </Text>

          <Text style={[styles.readyText, { color: colors.textSecondary }]}>
            Start typing even a single character in {activeLanguageInfo.title} to
            see live results immediately.
          </Text>
        </View>
      );
    }

    return (
      <EmptyState
        title={`No verses found for "${query.trim()}"`}
        message={`Try another first letter or word in ${activeLanguageInfo.title}.`}
      />
    );
  };

  const renderFooter = () => {
    if (
      loading ||
      error ||
      totalCount <= RESULTS_LIMIT ||
      results.length === 0
    ) {
      return null;
    }

    const startItem = skip + 1;
    const endItem = Math.min(skip + RESULTS_LIMIT, totalCount);
    const hasPrev = skip > 0;
    const hasNext = skip + RESULTS_LIMIT < totalCount;

    return (
      <View
        style={[
          styles.paginationContainer,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
      >
        <Pressable
          disabled={!hasPrev}
          onPress={() => {
            setSkip((prev) => Math.max(prev - RESULTS_LIMIT, 0));
            listRef.current?.scrollToOffset({ offset: 0, animated: true });
          }}
          style={[
            styles.pageBtn,
            {
              backgroundColor: hasPrev ? colors.surfaceHover : colors.background,
              borderColor: colors.border,
            },
            !hasPrev && styles.pageBtnDisabled,
          ]}
        >
          <IconArrowLeft size={14} color={colors.text} />
          <Text style={[styles.pageBtnText, { color: colors.text }]}>Prev</Text>
        </Pressable>

        <Text style={[styles.pageMetaText, { color: colors.textSecondary }]}>
          {startItem}–{endItem} of {totalCount.toLocaleString()}
        </Text>

        <Pressable
          disabled={!hasNext}
          onPress={() => {
            setSkip((prev) => prev + RESULTS_LIMIT);
            listRef.current?.scrollToOffset({ offset: 0, animated: true });
          }}
          style={[
            styles.pageBtn,
            {
              backgroundColor: hasNext
                ? isDark
                  ? darkGold
                  : colors.primary
                : colors.background,
              borderColor: hasNext
                ? isDark
                  ? darkGold
                  : colors.primary
                : colors.border,
            },
            !hasNext && styles.pageBtnDisabled,
          ]}
        >
          <Text
            style={[
              styles.pageBtnText,
              {
                color: hasNext
                  ? isDark
                    ? colors.heroStart || '#06162E'
                    : colors.onPrimary
                  : colors.text,
              },
            ]}
          >
            Next
          </Text>
          <IconArrowRight
            size={14}
            color={
              hasNext
                ? isDark
                  ? colors.heroStart || '#06162E'
                  : colors.onPrimary
                : colors.text
            }
          />
        </Pressable>
      </View>
    );
  };

  const renderItem = ({ item }) => {
    const primaryText = getVerseDisplayTextForLanguage(item, language);
    const textStyle = getResultTextStyle();

    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => handleSelectResult(item)}
        style={({ pressed }) => [
          styles.resultCard,
          {
            backgroundColor: pressed ? colors.surfaceHover : colors.surface,
            borderColor: isDark ? darkGoldBorder : colors.border,
          },
          pressed && styles.resultCardPressed,
        ]}
      >
        <View
          style={[
            styles.resultAccent,
            { backgroundColor: isDark ? darkGold : colors.accent },
          ]}
        />

        <View style={styles.resultInner}>
          <View style={styles.resultTextCol}>
            {primaryText ? (
              <Text
                style={[
                  textStyle,
                  { color: colors.scripture || colors.text },
                ]}
              >
                {renderHighlightedVerse(primaryText)}
              </Text>
            ) : (
              <Text style={[styles.unavailableText, { color: colors.muted }]}>
                Transliteration unavailable for this verse.
              </Text>
            )}
          </View>

          <View style={styles.resultMetaCol}>
            <View
              style={[
                styles.angBadge,
                { backgroundColor: isDark ? darkGoldSoft : colors.accentSoft },
              ]}
            >
              <Text
                style={[
                  styles.angBadgeText,
                  { color: isDark ? darkGold : colors.accent },
                ]}
              >
                {getAngLabelForLanguage(item.pageNumber, language)}
              </Text>
            </View>

            <IconArrowRight size={16} color={isDark ? darkGold : colors.accent} />
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <FlatList
        ref={listRef}
        style={styles.resultsList}
        data={loading || error ? [] : results}
        keyExtractor={(item, index) =>
          `${item.source}-${item.id || index}-${index}`
        }
        renderItem={renderItem}
        ListHeaderComponent={renderSearchHeader()}
        ListEmptyComponent={renderEmptyOrStatus()}
        ListFooterComponent={renderFooter()}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.listContent,
          Platform.OS === 'ios' && {
            paddingBottom: Math.max(insets.bottom, 10) + 92,
          },
        ]}
      />

      {showKeyboard && language === 'punjabi' ? (
        <View
          style={[
            styles.keyboardDock,
            Platform.OS === 'ios' && {
              paddingBottom: Math.max(insets.bottom, 10) + 74,
            },
          ]}
        >
          <PunjabiKeyboard
            onKeyPress={handleKeyboardPress}
            onBackspace={handleKeyboardBackspace}
            onClear={handleKeyboardClear}
            onSearch={handleCloseKeyboard}
            onClose={handleCloseKeyboard}
          />
        </View>
      ) : null}

      {showKeyboard && language === 'hindi' ? (
        <View
          style={[
            styles.keyboardDock,
            Platform.OS === 'ios' && {
              paddingBottom: Math.max(insets.bottom, 10) + 74,
            },
          ]}
        >
          <HindiKeyboard
            onKeyPress={handleKeyboardPress}
            onBackspace={handleKeyboardBackspace}
            onClear={handleKeyboardClear}
            onSearch={handleCloseKeyboard}
            onClose={handleCloseKeyboard}
          />
        </View>
      ) : null}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  resultsList: { flex: 1 },
  listContent: {
    paddingHorizontal: SPACING.base,
    paddingTop: SPACING.xs,
    paddingBottom: SPACING.xl,
  },
  headerWrapper: {
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  pageTitleBlock: {
    gap: 5,
  },
  headingEyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headingEyebrow: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.full,
  },
  headingAccentBar: {
    width: 24,
    height: 2,
    borderRadius: RADII.full,
    opacity: 0.85,
  },
  headingEyebrowText: {
    fontFamily: FONTS.uiBold,
    fontSize: 10.5,
    letterSpacing: 1,
  },
  pageTitle: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 25,
  },
  searchCard: {
    borderWidth: 1,
    borderRadius: RADII.xl,
    padding: SPACING.md,
    gap: SPACING.md,
  },
  lightCardShadow: {
    elevation: 2,
    shadowColor: '#162D24',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  segmentedTrack: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: RADII.lg,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xs,
  },
  segmentLabel: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 13.5,
  },
  segmentLabelActive: {
    fontFamily: FONTS.uiBold,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADII.lg,
    paddingHorizontal: SPACING.sm,
    minHeight: 48,
    gap: SPACING.xs,
  },
  searchIconAdornment: {
    padding: 4,
  },
  mainInput: {
    flex: 1,
    fontSize: 16,
    paddingVertical: SPACING.xs,
  },
  keyboardButton: {
    width: 34,
    height: 34,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearButton: {
    padding: 4,
  },
  countHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: SPACING.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  countText: {
    fontFamily: FONTS.uiMedium,
    fontSize: 12.5,
  },
  resultModeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: RADII.full,
  },
  resultModeText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 11.5,
  },
  statusContainer: {
    paddingVertical: SPACING.xl,
  },
  readyCard: {
    width: '100%',
    borderWidth: 1,
    borderRadius: RADII.xl,
    paddingVertical: SPACING.lg,
    paddingHorizontal: SPACING.base,
    alignItems: 'center',
    gap: SPACING.xs,
  },
  readyIconCircle: {
    width: 48,
    height: 48,
    borderRadius: RADII.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  readyTitle: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 19,
    textAlign: 'center',
  },
  readyText: {
    fontFamily: FONTS.uiRegular,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
  },
  resultCard: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: RADII.lg,
    overflow: 'hidden',
    marginBottom: SPACING.sm,
  },
  resultCardPressed: {
    opacity: 0.9,
  },
  resultAccent: {
    width: 3.5,
  },
  resultInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  resultTextCol: {
    flex: 1,
    minWidth: 0,
  },
  unavailableText: {
    fontFamily: FONTS.uiRegular,
    fontSize: 13,
    fontStyle: 'italic',
  },
  resultMetaCol: {
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: SPACING.xs,
  },
  angBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADII.md,
  },
  angBadgeText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 11,
  },
  paginationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: RADII.lg,
    padding: SPACING.sm,
    marginTop: SPACING.sm,
  },
  pageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  pageBtnDisabled: {
    opacity: 0.4,
  },
  pageBtnText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 13,
  },
  pageMetaText: {
    fontFamily: FONTS.uiMedium,
    fontSize: 12,
  },
  keyboardDock: {
    paddingHorizontal: 0,
  },
});

export default SearchScreen;
