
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
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { useUserPreferences } from '../context/UserPreferencesContext';
import { useReader } from '../context/ReaderContext';

import {
  getAvailableOfflineSources,
  getOfflineRaags,
  searchOfflineScripture,
} from '../services/scriptureDb';

import {
  GRANTH_SOURCES,
  isEnglishSearchType,
  SEARCH_TYPES,
  shouldUseNativeSearchKeyboard,
} from '../utils/sources';

import { PunjabiKeyboard } from '../components/PunjabiKeyboard';
import { removeLastGurmukhiGrapheme } from '../utils/unicodeText';

import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../components/StateViews';

import {
  IconArrowRight,
  IconCheck,
  IconClose,
  IconKeyboard,
  IconSearch,
} from '../components/Icons';

import { FONTS, RADII, SPACING } from '../theme/tokens';

const RESULTS_LIMIT = 25;

// --------------------------------------------------
// SEARCH SCREEN
// --------------------------------------------------

export const SearchScreen = ({ navigation, route }) => {
  const {
    colors,
    isDark,
    punjlish,
    punjlishFontSize,
    hindiTransliteration,
    hindiTransliterationFontSize,
  } = useUserPreferences();

  const { navigateToAng } = useReader();

  const incomingQuery =
    route?.params?.q ?? route?.params?.initialQuery ?? '';

  const rawType =
    route?.params?.type ?? route?.params?.initialType;

  const parsedParamType =
    rawType !== undefined &&
    rawType !== null &&
    !Number.isNaN(Number(rawType))
      ? Number(rawType)
      : null;

  const derivedInitialType =
    parsedParamType !== null
      ? parsedParamType
      : incomingQuery && /[a-zA-Z]/.test(incomingQuery)
        ? 3
        : 0;

  // -----------------------------------------------
  // STATE
  // -----------------------------------------------

  const [query, setQuery] = useState(incomingQuery);
  const [searchType, setSearchType] = useState(derivedInitialType);
  const [source, setSource] = useState(
    route?.params?.source || 'G',
  );

  const [ang, setAng] = useState('');
  const [skip, setSkip] = useState(0);

  const [results, setResults] = useState([]);
  const [totalCount, setTotalCount] = useState(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [showKeyboard, setShowKeyboard] = useState(false);
  const [showSourceModal, setShowSourceModal] = useState(false);

  const [raagOptions, setRaagOptions] = useState([]);
  const [raagOptionsLoading, setRaagOptionsLoading] = useState(false);
  const [raagOptionsError, setRaagOptionsError] = useState('');

  const [availableSources, setAvailableSources] = useState({
    G: { available: true, count: 60555, maxPage: 1430 },
    D: { available: true, count: 67758, maxPage: 1428 },
    B: { available: true, count: 7232, maxPage: 40 },
    N: { available: true, count: 806, maxPage: 65 },
    A: { available: false, count: 0, maxPage: 0 },
  });

  const inputRef = useRef(null);
  const listRef = useRef(null);
  const searchRequestIdRef = useRef(0);

  // -----------------------------------------------
  // ACTIVE SEARCH INFORMATION
  // -----------------------------------------------

  const activeTypeInfo = useMemo(
    () =>
      SEARCH_TYPES.find(type => type.id === searchType) ||
      SEARCH_TYPES[0],
    [searchType],
  );

  const activeSourceInfo = useMemo(
    () =>
      GRANTH_SOURCES.find(item => item.code === source) ||
      GRANTH_SOURCES[0],
    [source],
  );

  const isEnglishSearch = isEnglishSearchType(searchType);

  const hasActiveFilters =
    source !== 'G' ||
    Boolean(ang) ||
    searchType !== 0;

  // -----------------------------------------------
  // LOAD RAAG OPTIONS
  // -----------------------------------------------

  const loadRaagOptions = useCallback(async () => {
    setRaagOptionsLoading(true);
    setRaagOptionsError('');

    try {
      const raags = await getOfflineRaags('G');
      setRaagOptions(raags || []);
    } catch (loadError) {
      console.error(
        'Unable to load the offline Raag index.',
        loadError,
      );

      setRaagOptionsError(
        'The local Raag index could not be loaded.',
      );
    } finally {
      setRaagOptionsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (searchType === 8) {
      loadRaagOptions();
    }
  }, [loadRaagOptions, searchType]);

  // -----------------------------------------------
  // CHECK OFFLINE SCRIPTURE SOURCES
  // -----------------------------------------------

  useEffect(() => {
    let active = true;

    getAvailableOfflineSources()
      .then(availability => {
        if (
          active &&
          availability &&
          Object.keys(availability).length > 0
        ) {
          setAvailableSources(availability);
        }
      })
      .catch(loadError => {
        console.error(
          'Unable to inspect offline scripture sources.',
          loadError,
        );
      });

    return () => {
      active = false;
    };
  }, []);

  // -----------------------------------------------
  // SYNC HOME SCREEN SEARCH PARAMETERS
  // -----------------------------------------------

  useEffect(() => {
    const paramQ =
      route?.params?.q ?? route?.params?.initialQuery;

    const paramT =
      route?.params?.type ?? route?.params?.initialType;

    const paramSource = route?.params?.source;

    if (
      paramQ !== undefined ||
      route?.params?.fromHomeNonce !== undefined
    ) {
      const nextQ = paramQ ?? '';
      let nextType = 0;

      if (
        paramT !== undefined &&
        paramT !== null &&
        !Number.isNaN(Number(paramT))
      ) {
        nextType = Number(paramT);
      } else if (nextQ && /[a-zA-Z]/.test(nextQ)) {
        nextType = 3;
      }

      setQuery(nextQ);
      setSearchType(nextType);
      setSkip(0);

      if (
        paramSource &&
        availableSources[paramSource]?.available
      ) {
        setSource(paramSource);
      }

      setShowKeyboard(false);

      if (!isEnglishSearchType(nextType)) {
        Keyboard.dismiss();
        inputRef.current?.blur();
      }
    }
  }, [
    route?.params?.q,
    route?.params?.initialQuery,
    route?.params?.type,
    route?.params?.initialType,
    route?.params?.source,
    route?.params?.fromHomeNonce,
    availableSources,
  ]);

  // -----------------------------------------------
  // ANDROID BACK BUTTON
  // -----------------------------------------------

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener(
        'hardwareBackPress',
        () => {
          if (showSourceModal) {
            setShowSourceModal(false);
            return true;
          }

          if (showKeyboard) {
            setShowKeyboard(false);
            return true;
          }

          return false;
        },
      );

      return () => subscription.remove();
    }, [showSourceModal, showKeyboard]),
  );

  // -----------------------------------------------
  // OFFLINE SQLITE SEARCH
  // -----------------------------------------------

  useEffect(() => {
    const trimmed = (query || '').trim();

    if (!trimmed) {
      searchRequestIdRef.current += 1;

      setResults([]);
      setTotalCount(0);
      setLoading(false);
      setError(null);

      return;
    }

    let cancelled = false;

    const requestId = ++searchRequestIdRef.current;

    setLoading(true);
    setError(null);

    const timer = setTimeout(async () => {
      try {
        const response = await searchOfflineScripture({
          query: trimmed,
          searchType,
          source,
          ang,
          limit: RESULTS_LIMIT,
          offset: skip,
        });

        if (
          !cancelled &&
          requestId === searchRequestIdRef.current
        ) {
          setResults(response.results || []);
          setTotalCount(response.total || 0);
        }
      } catch (searchError) {
        if (
          !cancelled &&
          requestId === searchRequestIdRef.current
        ) {
          setError(
            searchError?.message ||
              'Error occurred while searching offline scripture.',
          );

          setResults([]);
          setTotalCount(0);
        }
      } finally {
        if (
          !cancelled &&
          requestId === searchRequestIdRef.current
        ) {
          setLoading(false);
        }
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, searchType, source, ang, skip]);

  // -----------------------------------------------
  // KEYBOARD HANDLERS
  // -----------------------------------------------

  const handleToggleKeyboard = () => {
    setShowKeyboard(previous => {
      const next = !previous;

      if (next) {
        Keyboard.dismiss();
        inputRef.current?.blur();
      } else if (isEnglishSearch) {
        setTimeout(() => inputRef.current?.focus(), 60);
      }

      return next;
    });
  };

  const handleCloseKeyboard = () => {
    setShowKeyboard(false);

    if (isEnglishSearch) {
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  };

  const handleKeyboardPress = useCallback(character => {
    setQuery(previous =>
      previous ? previous + character : character,
    );

    setSkip(0);
  }, []);

  const handleKeyboardBackspace = useCallback(() => {
    setQuery(removeLastGurmukhiGrapheme);
    setSkip(0);
  }, []);

  const handleKeyboardClear = useCallback(() => {
    setQuery('');
    setSkip(0);
  }, []);

  const handleKeyboardSearch = useCallback(() => {
    setShowKeyboard(false);
    Keyboard.dismiss();
    inputRef.current?.blur();
  }, []);

  // -----------------------------------------------
  // SEARCH TYPE SELECTION
  // -----------------------------------------------

  const handleSelectSearchType = type => {
    const nextIsEnglish = isEnglishSearchType(type.id);

    setSearchType(type.id);
    setSkip(0);
    setShowKeyboard(false);

    if (nextIsEnglish) {
      Keyboard.dismiss();
      setTimeout(() => inputRef.current?.focus(), 80);
    } else {
      Keyboard.dismiss();
      inputRef.current?.blur();
    }
  };

  // -----------------------------------------------
  // RESET FILTERS
  // -----------------------------------------------

  const handleClearFilters = () => {
    setSearchType(0);
    setSource('G');
    setAng('');
    setSkip(0);
    setShowKeyboard(false);

    Keyboard.dismiss();
    inputRef.current?.blur();
  };

  // -----------------------------------------------
  // OPEN SCRIPTURE RESULT
  // -----------------------------------------------

  const handleSelectResult = item => {
    const targetSource = item.source || source || 'G';
    const targetPage = parseInt(item.pageNumber, 10) || 1;

    navigateToAng(targetSource, targetPage);

    navigation.navigate('ReaderTab', {
      source: targetSource,
      ang: targetPage,
      highlight: item.id,
      lineno: item.lineNumber,
    });
  };

  // -----------------------------------------------
  // SELECT RAAG
  // -----------------------------------------------

  const handleSelectRaag = raag => {
    setQuery(raag);
    setSkip(0);
    setShowKeyboard(false);

    Keyboard.dismiss();
  };

  // -----------------------------------------------
  // SEARCH HEADER
  // -----------------------------------------------

  const renderSearchHeader = () => (
    <View style={styles.headerWrapper}>

      {/* Heading */}
      <View style={styles.pageTitleBlock}>
        <View
          style={[
            styles.headingEyebrow,
            {
              backgroundColor: isDark
                ? colors.accentSoft
                : colors.primaryLight,
            },
          ]}
        >
          <IconSearch
            size={13}
            color={isDark ? colors.accent : colors.primary}
          />

          <Text
            style={[
              styles.headingEyebrowText,
              { color: isDark ? colors.accent : colors.primary },
            ]}
          >
            GURBANI DISCOVERY
          </Text>
        </View>

        <Text
          style={[
            styles.pageTitle,
            { color: colors.heading },
          ]}
        >
          Search Gurbani
        </Text>

        <Text
          style={[
            styles.pageSubtitle,
            { color: colors.textSecondary },
          ]}
        >
          Discover sacred verses across scripture, by Gurmukhi
          letters, words, English meaning and Raag.
        </Text>
      </View>

      {/* Main Search Card */}
      <View
        style={[
          styles.searchCard,
          !isDark && styles.lightCardShadow,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
      >
        <View style={styles.searchCardHeading}>
          <Text
            style={[
              styles.cardSectionTitle,
              { color: colors.heading },
            ]}
          >
            Search the Scriptures
          </Text>

            
        </View>

        {/* Search Input */}
        <View
          style={[
            styles.inputRow,
            {
              backgroundColor: colors.surfaceHover,
              borderColor: showKeyboard
                ? colors.primary
                : colors.border,
            },
          ]}
        >
          <Pressable
            onPress={handleToggleKeyboard}
            hitSlop={8}
            accessibilityLabel="Toggle Punjabi keyboard"
            style={styles.searchIconAdornment}
          >
            <IconSearch
              size={19}
              color={isDark ? colors.accent : colors.primary}
            />
          </Pressable>

          <TextInput
            ref={inputRef}
            editable={searchType !== 8}
            value={query}
            onChangeText={text => {
              setQuery(text);
              setSkip(0);
            }}
            onPressIn={() => {
              if (
                !isEnglishSearch &&
                searchType !== 8 &&
                !showKeyboard
              ) {
                Keyboard.dismiss();
                setShowKeyboard(true);
              }
            }}
            onFocus={() => {
              if (!isEnglishSearch && searchType !== 8) {
                Keyboard.dismiss();
                setShowKeyboard(true);
              }
            }}
            showSoftInputOnFocus={shouldUseNativeSearchKeyboard(
              searchType,
              showKeyboard,
            )}
            placeholder={
              searchType === 8
                ? 'Choose a Raag below'
                : activeTypeInfo.placeholder
            }
            placeholderTextColor={colors.muted}
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
            style={[
              styles.mainInput,
              {
                color: colors.text,
                fontFamily:
                  searchType === 8
                    ? FONTS.uiRegular
                    : FONTS.gurbaniRegular,
              },
            ]}
          />

          {searchType !== 8 && (
            <Pressable
              onPress={handleToggleKeyboard}
              hitSlop={6}
              accessibilityLabel="Toggle Gurmukhi keyboard"
              style={[
                styles.keyboardButton,
                {
                  backgroundColor: showKeyboard
                    ? colors.primary
                    : colors.surface,
                  borderColor: showKeyboard
                    ? colors.primary
                    : colors.border,
                },
              ]}
            >
              <IconKeyboard
                size={19}
                color={
                  showKeyboard
                    ? colors.onPrimary
                    : colors.textSecondary
                }
              />
            </Pressable>
          )}

          {Boolean(query) && (
            <Pressable
              onPress={() => {
                setQuery('');
                setSkip(0);
              }}
              hitSlop={7}
              accessibilityLabel="Clear search"
              style={styles.clearButton}
            >
              <IconClose
                size={17}
                color={colors.muted}
              />
            </Pressable>
          )}
        </View>

        {/* Active Search Mode */}
        <View style={styles.activeModeRow}>
          <Text
            style={[
              styles.activeModeLabel,
              { color: colors.muted },
            ]}
          >
            SEARCHING BY
          </Text>

          <Text
            style={[
              styles.activeModeValue,
              { color: isDark ? colors.accent : colors.primary },
            ]}
            numberOfLines={1}
          >
            {activeTypeInfo.label}
          </Text>
        </View>

        {/* Custom Punjabi Keyboard */}
        {showKeyboard && (
          <View style={styles.keyboardContainer}>
            <PunjabiKeyboard
              onKeyPress={handleKeyboardPress}
              onBackspace={handleKeyboardBackspace}
              onClear={handleKeyboardClear}
              onSearch={handleKeyboardSearch}
              onClose={handleCloseKeyboard}
            />
          </View>
        )}

        {/* Search Methods */}
        <View style={styles.sectionBlock}>
          <Text
            style={[
              styles.filterHeading,
              { color: colors.textSecondary },
            ]}
          >
            SEARCH METHOD
          </Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.modeScroll}
          >
            {SEARCH_TYPES.map(type => {
              const active = searchType === type.id;

              return (
                <Pressable
                  key={type.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => handleSelectSearchType(type)}
                  style={[
                    styles.modePill,
                    {
                      backgroundColor: active
                        ? colors.primary
                        : colors.surfaceHover,

                      borderColor: active
                        ? colors.primary
                        : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.modePillText,
                      {
                        color: active
                          ? colors.onPrimary
                          : colors.textSecondary,
                      },
                    ]}
                  >
                    {type.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Advanced Filters */}
        <View
          style={[
            styles.filtersContainer,
            { borderTopColor: colors.borderSubtle },
          ]}
        >
          <Text
            style={[
              styles.filterHeading,
              { color: colors.textSecondary },
            ]}
          >
            REFINE YOUR SEARCH
          </Text>

          <View style={styles.filtersRow}>
            {/* Scripture Source */}
            <View style={styles.filterGroup}>
              <Text
                style={[
                  styles.filterLabel,
                  { color: colors.muted },
                ]}
              >
                Scripture
              </Text>

              <Pressable
                accessibilityRole="button"
                onPress={() => setShowSourceModal(true)}
                style={[
                  styles.pickerBtn,
                  {
                    backgroundColor: colors.surfaceHover,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={[
                    styles.pickerText,
                    { color: colors.text },
                  ]}
                >
                  {activeSourceInfo.name}
                </Text>

                <Text
                  style={[
                    styles.pickerArrow,
                    { color: colors.accent },
                  ]}
                >
                  ▾
                </Text>
              </Pressable>
            </View>

            {/* Ang Filter */}
            <View style={styles.filterGroup}>
              <Text
                style={[
                  styles.filterLabel,
                  { color: colors.muted },
                ]}
              >
                Ang
              </Text>

              <TextInput
                value={ang}
                onChangeText={value => {
                  setAng(value.replace(/[^0-9]/g, ''));
                  setSkip(0);
                }}
                keyboardType="number-pad"
                placeholder="Any"
                placeholderTextColor={colors.muted}
                style={[
                  styles.angFilterInput,
                  {
                    backgroundColor: colors.surfaceHover,
                    borderColor: colors.border,
                    color: colors.text,
                  },
                ]}
              />
            </View>

            {hasActiveFilters && (
              <Pressable
                onPress={handleClearFilters}
                style={styles.resetBtn}
              >
                <Text
                  style={[
                    styles.resetText,
                    { color: colors.accent },
                  ]}
                >
                  Reset
                </Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>

      {/* Search Result Count */}
      {!loading &&
        !error &&
        query.trim().length > 0 &&
        results.length > 0 && (
          <View
            style={[
              styles.countHeader,
              { borderBottomColor: colors.borderSubtle },
            ]}
          >
            <View>
              <Text
                style={[
                  styles.countTitle,
                  { color: colors.heading },
                ]}
              >
                Search Results
              </Text>

              <Text
                style={[
                  styles.countText,
                  { color: colors.textSecondary },
                ]}
              >
                {totalCount.toLocaleString()} matching verses
              </Text>
            </View>

            <View
              style={[
                styles.resultModeBadge,
                { backgroundColor: colors.accentSoft },
              ]}
            >
              <Text
                style={[
                  styles.resultModeText,
                  { color: colors.accent },
                ]}
              >
                {activeTypeInfo.label}
              </Text>
            </View>
          </View>
        )}
    </View>
  );

  // -----------------------------------------------
  // EMPTY, LOADING AND RAAG STATES
  // -----------------------------------------------

  const renderEmptyOrStatus = () => {
    if (loading) {
      return (
        <View style={styles.statusContainer}>
          <LoadingState message="Searching the sacred scripture..." />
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

    // Raag Browser
    if (searchType === 8 && !query.trim()) {
      return (
        <View
          style={[
            styles.raagBrowser,
            !isDark && styles.lightCardShadow,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <View
            style={[
              styles.raagIcon,
              {
                backgroundColor: isDark
                  ? colors.accentSoft
                  : colors.primaryLight,
              },
            ]}
          >
            <IconSearch
              size={21}
              color={isDark ? colors.accent : colors.primary}
            />
          </View>

          <Text
            style={[
              styles.readyTitle,
              { color: colors.heading },
            ]}
          >
            Explore Gurbani by Raag
          </Text>

          <Text
            style={[
              styles.readyText,
              { color: colors.textSecondary },
            ]}
          >
            Select a Raag to discover verses from the local
            Sri Guru Granth Sahib Ji index.
          </Text>

          {raagOptionsLoading ? (
            <LoadingState message="Loading Raags from offline scripture..." />
          ) : raagOptionsError ? (
            <Pressable
              accessibilityRole="button"
              onPress={loadRaagOptions}
              style={styles.raagRetry}
            >
              <Text
                style={[
                  styles.raagRetryText,
                  { color: colors.error },
                ]}
              >
                {raagOptionsError} Tap to retry.
              </Text>
            </Pressable>
          ) : (
            <View style={styles.raagOptions}>
              {raagOptions.map(raag => (
                <Pressable
                  key={raag}
                  accessibilityRole="button"
                  onPress={() => handleSelectRaag(raag)}
                  style={[
                    styles.raagOption,
                    {
                      backgroundColor: colors.surfaceHover,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.raagOptionText,
                      { color: colors.text },
                    ]}
                  >
                    {raag}
                  </Text>

                  <IconArrowRight
                    size={14}
                    color={isDark ? colors.accent : colors.primary}
                  />
                </Pressable>
              ))}
            </View>
          )}
        </View>
      );
    }

    // Initial Search State
    if (!query.trim()) {
      return (
        <View
          style={[
            styles.readyCard,
            !isDark && styles.lightCardShadow,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <View
            style={[
              styles.readyIconCircle,
              {
                backgroundColor: isDark
                  ? colors.accentSoft
                  : colors.primaryLight,
              },
            ]}
          >
            <IconSearch
              size={26}
              color={isDark ? colors.accent : colors.primary}
            />
          </View>

          <Text
            style={[
              styles.readyTitle,
              { color: colors.heading },
            ]}
          >
            Discover Gurbani
          </Text>

          <Text
            style={[
              styles.readyText,
              { color: colors.textSecondary },
            ]}
          >
            Search using Gurmukhi letters, complete Shabad
            words, English keywords or the Raag of a verse.
          </Text>

          <View style={styles.suggestionRow}>
            {['First Letters', 'Full Words', 'English'].map(item => (
              <View
                key={item}
                style={[
                  styles.suggestionPill,
                  { backgroundColor: colors.surfaceHover },
                ]}
              >
                <Text
                  style={[
                    styles.suggestionText,
                    { color: colors.textSecondary },
                  ]}
                >
                  {item}
                </Text>
              </View>
            ))}
          </View>
        </View>
      );
    }

    // No Results
    return (
      <EmptyState
        title={`No verses found for "${query}"`}
        message="Try First Letter (Anywhere), verify the spelling, or broaden your search."
        actionLabel="Try First-Letter Anywhere"
        onAction={() => {
          setSearchType(1);
          setSkip(0);
        }}
      />
    );
  };

  // -----------------------------------------------
  // PAGINATION
  // -----------------------------------------------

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
    const endItem = Math.min(
      skip + RESULTS_LIMIT,
      totalCount,
    );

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
            setSkip(previous =>
              Math.max(previous - RESULTS_LIMIT, 0),
            );

            listRef.current?.scrollToOffset({
              offset: 0,
              animated: true,
            });
          }}
          style={[
            styles.pageBtn,
            {
              backgroundColor: colors.surfaceHover,
              borderColor: colors.border,
              opacity: hasPrev ? 1 : 0.4,
            },
          ]}
        >
          <Text
            style={[
              styles.pageBtnText,
              { color: colors.text },
            ]}
          >
            Previous
          </Text>
        </Pressable>

        <View style={styles.pageSummary}>
          <Text
            style={[
              styles.pageSummaryText,
              { color: colors.heading },
            ]}
          >
            {startItem}–{endItem}
          </Text>

          <Text
            style={[
              styles.pageSummaryCaption,
              { color: colors.muted },
            ]}
          >
            of {totalCount}
          </Text>
        </View>

        <Pressable
          disabled={!hasNext}
          onPress={() => {
            setSkip(previous => previous + RESULTS_LIMIT);

            listRef.current?.scrollToOffset({
              offset: 0,
              animated: true,
            });
          }}
          style={[
            styles.pageBtn,
            {
              backgroundColor: hasNext
                ? colors.primary
                : colors.surfaceHover,
              borderColor: hasNext
                ? colors.primary
                : colors.border,
              opacity: hasNext ? 1 : 0.4,
            },
          ]}
        >
          <Text
            style={[
              styles.pageBtnText,
              {
                color: hasNext
                  ? colors.onPrimary
                  : colors.text,
              },
            ]}
          >
            Next
          </Text>

          <IconArrowRight
            size={14}
            color={hasNext ? colors.onPrimary : colors.text}
          />
        </Pressable>
      </View>
    );
  };

  // -----------------------------------------------
  // RESULT CARD
  // -----------------------------------------------

  const renderItem = ({ item }) => (
    <Pressable
      accessibilityRole="button"
      onPress={() => handleSelectResult(item)}
      style={({ pressed }) => [
        styles.resultCard,
        {
          backgroundColor: pressed
            ? colors.surfaceHover
            : colors.surface,
          borderColor: colors.border,
          opacity: pressed ? 0.9 : 1,
        },
      ]}
    >
      <View style={[styles.resultAccent, { backgroundColor: colors.accent }]} />

      <View style={styles.resultInner}>
        <View style={styles.resultTextCol}>
          <Text
            style={[
              styles.resultVerse,
              { color: colors.scripture },
            ]}
          >
            {item.verse}
          </Text>

          {punjlish && Boolean(item.transliteration) && (
            <Text
              style={[
                styles.resultTranslit,
                {
                  color: colors.textSecondary,
                  fontSize: punjlishFontSize,
                  lineHeight: Math.round(
                    punjlishFontSize * 1.5,
                  ),
                },
              ]}
            >
              {item.transliteration}
            </Text>
          )}

          {hindiTransliteration &&
            Boolean(item.hindiTransliteration) && (
              <Text
                style={[
                  styles.resultTranslit,
                  {
                    color: colors.textSecondary,
                    fontSize: hindiTransliterationFontSize,
                    lineHeight: Math.round(
                      hindiTransliterationFontSize * 1.55,
                    ),
                  },
                ]}
              >
                {item.hindiTransliteration}
              </Text>
            )}
        </View>

        <View style={styles.resultMetaCol}>
          <View
            style={[
              styles.angBadge,
              { backgroundColor: colors.accentSoft },
            ]}
          >
            <Text
              style={[
                styles.angBadgeText,
                { color: colors.accent },
              ]}
            >
              ਅੰਗ {item.pageNumber || '—'}
            </Text>
          </View>

          <IconArrowRight
            size={17}
            color={colors.accent}
          />
        </View>
      </View>
    </Pressable>
  );

  // -----------------------------------------------
  // MAIN SCREEN
  // -----------------------------------------------

  return (
    <SafeAreaView
      edges={['top']}
      style={[
        styles.safe,
        { backgroundColor: colors.background },
      ]}
    >
      <FlatList
        ref={listRef}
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
        contentContainerStyle={styles.listContent}
      />

      {/* -------------------------------------------
          SCRIPTURE SOURCE MODAL
      ------------------------------------------- */}

      <Modal
        visible={showSourceModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowSourceModal(false)}
      >
        <Pressable
          style={[
            styles.modalBackdrop,
            { backgroundColor: colors.dialogBackdrop },
          ]}
          onPress={() => setShowSourceModal(false)}
        >
          <View
            style={[
              styles.modalCard,
              !isDark && styles.lightModalShadow,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={styles.modalHeader}>
              <View style={styles.modalHeading}>
                <Text
                  style={[
                    styles.modalTitle,
                    { color: colors.heading },
                  ]}
                >
                  Scripture Sources
                </Text>

                <Text
                  style={[
                    styles.modalSubtitle,
                    { color: colors.textSecondary },
                  ]}
                >
                  Choose a scripture collection
                </Text>
              </View>

              <Pressable
                onPress={() => setShowSourceModal(false)}
                hitSlop={8}
                style={[
                  styles.modalClose,
                  {
                    backgroundColor: isDark
                      ? colors.surfaceHover
                      : colors.primaryLight,
                  },
                ]}
              >
                <IconClose
                  size={18}
                  color={isDark ? colors.textSecondary : colors.primary}
                />
              </Pressable>
            </View>

            {GRANTH_SOURCES.map(item => {
              const selected = item.code === source;
              const availability = availableSources[item.code];

              const isAvailable = availability
                ? availability.available
                : item.code !== 'A';

              const pageLabel =
                availability?.maxPage > 0
                  ? availability.maxPage
                  : item.totalPages;

              return (
                <Pressable
                  key={item.code}
                  disabled={!isAvailable}
                  onPress={() => {
                    if (!isAvailable) return;

                    setSource(item.code);
                    setSkip(0);
                    setShowSourceModal(false);
                  }}
                  style={[
                    styles.sourceOption,
                    selected && !isDark && styles.lightSelectedSourceShadow,
                    {
                      backgroundColor: selected
                        ? isDark
                          ? colors.surfaceHover
                          : '#E6F2EB'
                        : colors.surface,

                      borderColor: selected
                        ? isDark
                          ? colors.accent
                          : colors.primary
                        : colors.border,

                      opacity: isAvailable ? 1 : 0.45,
                    },
                  ]}
                >
                  {selected && !isDark && (
                    <Svg
                      pointerEvents="none"
                      style={StyleSheet.absoluteFill}
                    >
                      <Defs>
                        <LinearGradient
                          id="lightSourceSelectedGrad"
                          x1="0%"
                          y1="0%"
                          x2="100%"
                          y2="100%"
                        >
                          <Stop
                            offset="0%"
                            stopColor="#DDF0E6"
                            stopOpacity={1}
                          />
                          <Stop
                            offset="100%"
                            stopColor="#F5FBF7"
                            stopOpacity={1}
                          />
                        </LinearGradient>
                      </Defs>
                      <Rect
                        width="100%"
                        height="100%"
                        fill="url(#lightSourceSelectedGrad)"
                      />
                    </Svg>
                  )}

                  <View style={styles.sourceOptionText}>
                    <Text
                      style={[
                        styles.sourceName,
                        {
                          color:
                            selected && !isDark
                              ? colors.primary
                              : colors.heading,
                        },
                      ]}
                    >
                      {item.name}
                    </Text>

                    <Text
                      style={[
                        styles.sourceDesc,
                        {
                          color:
                            selected && !isDark
                              ? '#2B5344'
                              : colors.textSecondary,
                        },
                      ]}
                    >
                      {isAvailable
                        ? `${pageLabel} Angs · ${
                            availability?.count
                              ? `${availability.count.toLocaleString()} lines offline`
                              : 'Offline ready'
                          }`
                        : 'Not included in offline database'}
                    </Text>
                  </View>

                  {selected && (
                    <View
                      style={[
                        styles.sourceCheck,
                        {
                          backgroundColor: isDark
                            ? colors.accentSoft
                            : colors.primary,
                        },
                      ]}
                    >
                      <IconCheck
                        size={17}
                        color={isDark ? colors.accent : '#FFFFFF'}
                      />
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
};

// --------------------------------------------------
// STYLES
// --------------------------------------------------

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },

  listContent: {
    paddingHorizontal: SPACING.base,
    paddingTop: SPACING.md,
    paddingBottom: 130,
  },

  headerWrapper: {
    gap: SPACING.lg,
    marginBottom: SPACING.lg,
  },

  // PAGE HEADING

  pageTitleBlock: {
    gap: 8,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.xs,
  },

  headingEyebrow: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.full,
    marginBottom: 3,
  },

  headingEyebrowText: {
    fontFamily: FONTS.uiBold,
    fontSize: 9,
    letterSpacing: 0.8,
  },

  pageTitle: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 29,
    letterSpacing: -0.35,
  },

  pageSubtitle: {
    fontFamily: FONTS.uiRegular,
    fontSize: 12,
    lineHeight: 19,
    maxWidth: 340,
  },

  // SEARCH CARD

  searchCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: SPACING.base,
    gap: SPACING.md,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 18,
    elevation: 4,
  },

  searchCardHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  cardSectionTitle: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 16,
  },

  offlineBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: RADII.full,
  },

  offlineDot: {
    width: 6,
    height: 6,
    borderRadius: RADII.full,
  },

  offlineBadgeText: {
    fontFamily: FONTS.uiBold,
    fontSize: 9,
    letterSpacing: 0.5,
  },

  // INPUT

  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: SPACING.sm,
    minHeight: 56,
    gap: SPACING.xs,
  },

  searchIconAdornment: {
    width: 34,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },

  mainInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 18,
    paddingVertical: 9,
    includeFontPadding: true,
  },

  keyboardButton: {
    width: 36,
    height: 36,
    borderRadius: RADII.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  clearButton: {
    width: 28,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },

  activeModeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },

  activeModeLabel: {
    fontFamily: FONTS.uiBold,
    fontSize: 9,
    letterSpacing: 0.7,
  },

  activeModeValue: {
    flex: 1,
    textAlign: 'right',
    fontFamily: FONTS.uiSemiBold,
    fontSize: 11,
  },

  keyboardContainer: {
    overflow: 'hidden',
    borderRadius: RADII.md,
  },

  // SEARCH METHOD

  sectionBlock: {
    gap: 9,
  },

  filterHeading: {
    fontFamily: FONTS.uiBold,
    fontSize: 10,
    letterSpacing: 0.8,
  },

  modeScroll: {
    gap: 7,
    paddingRight: 5,
  },

  modePill: {
    minHeight: 38,
    justifyContent: 'center',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: RADII.full,
    borderWidth: 1,
  },

  modePillText: {
    fontFamily: FONTS.uiMedium,
    fontSize: 11,
  },

  // FILTERS

  filtersContainer: {
    paddingTop: SPACING.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },

  filtersRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    gap: SPACING.md,
  },

  filterGroup: {
    flex: 1,
    minWidth: 105,
    gap: 6,
  },

  filterLabel: {
    fontFamily: FONTS.uiMedium,
    fontSize: 11,
  },

  pickerBtn: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 10,
    gap: 5,
  },

  pickerText: {
    flex: 1,
    fontFamily: FONTS.uiMedium,
    fontSize: 12,
  },

  pickerArrow: {
    fontSize: 15,
    fontWeight: '600',
  },

  angFilterInput: {
    minHeight: 42,
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 10,
    paddingVertical: 5,
    fontFamily: FONTS.uiMedium,
    fontSize: 13,
    textAlign: 'center',
  },

  resetBtn: {
    minHeight: 42,
    justifyContent: 'center',
    paddingHorizontal: 3,
  },

  resetText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 11,
  },

  // RESULTS COUNT

  countHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: SPACING.md,
    marginBottom: SPACING.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },

  countTitle: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 18,
  },

  countText: {
    fontFamily: FONTS.uiRegular,
    fontSize: 11,
    marginTop: 3,
  },

  resultModeBadge: {
    maxWidth: '48%',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: RADII.full,
  },

  resultModeText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 9,
  },

  // INITIAL EMPTY STATE

  readyCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: SPACING.xl,
    alignItems: 'center',
    gap: SPACING.sm,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 3,
  },

  readyIconCircle: {
    width: 58,
    height: 58,
    borderRadius: RADII.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 5,
  },

  readyTitle: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 19,
    textAlign: 'center',
  },

  readyText: {
    fontFamily: FONTS.uiRegular,
    fontSize: 12,
    lineHeight: 20,
    textAlign: 'center',
  },

  suggestionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 7,
    marginTop: SPACING.sm,
  },

  suggestionPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.full,
  },

  suggestionText: {
    fontFamily: FONTS.uiMedium,
    fontSize: 10,
  },

  statusContainer: {
    paddingVertical: SPACING.lg,
  },

  // RAAG BROWSER

  raagBrowser: {
    borderWidth: 1,
    borderRadius: 22,
    padding: SPACING.base,
    gap: SPACING.md,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 3,
  },

  raagIcon: {
    width: 43,
    height: 43,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADII.md,
  },

  raagOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },

  raagOption: {
    minHeight: 39,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderWidth: 1,
    borderRadius: RADII.full,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },

  raagOptionText: {
    fontFamily: FONTS.uiMedium,
    fontSize: 12,
  },

  raagRetry: {
    paddingVertical: SPACING.sm,
  },

  raagRetryText: {
    fontFamily: FONTS.uiMedium,
    fontSize: 12,
  },

  // RESULT CARD

  resultCard: {
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: SPACING.md,
    overflow: 'hidden',
    flexDirection: 'row',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 3,
  },

  resultAccent: {
    width: 3,
  },

  resultInner: {
    flex: 1,
    paddingHorizontal: SPACING.base,
    paddingVertical: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },

  resultTextCol: {
    flex: 1,
    gap: 7,
  },

  resultVerse: {
    fontFamily: FONTS.gurbaniRegular,
    fontSize: 20,
    lineHeight: 34,
    includeFontPadding: true,
  },

  resultTranslit: {
    fontFamily: FONTS.editorialItalic,
    fontSize: 13,
    lineHeight: 20,
  },

  resultMetaCol: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 10,
  },

  angBadge: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: RADII.sm,
  },

  angBadgeText: {
    fontFamily: FONTS.gurbaniMedium,
    fontSize: 12,
  },

  // PAGINATION

  paginationContainer: {
    marginTop: SPACING.md,
    padding: SPACING.sm,
    borderWidth: 1,
    borderRadius: RADII.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 5,
  },

  pageBtn: {
    minHeight: 37,
    paddingHorizontal: 10,
    borderRadius: RADII.sm,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },

  pageBtnText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 10,
  },

  pageSummary: {
    alignItems: 'center',
    gap: 2,
  },

  pageSummaryText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12,
  },

  pageSummaryCaption: {
    fontFamily: FONTS.uiRegular,
    fontSize: 9,
  },

  // SOURCE MODAL

  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: SPACING.lg,
  },

  modalCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: SPACING.base,
    gap: SPACING.sm,
    maxHeight: '85%',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 22,
    elevation: 8,
  },

  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm,
  },

  modalHeading: {
    flex: 1,
    gap: 4,
  },

  modalTitle: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 19,
  },

  modalSubtitle: {
    fontFamily: FONTS.uiRegular,
    fontSize: 11,
  },

  modalClose: {
    width: 35,
    height: 35,
    borderRadius: RADII.full,
    alignItems: 'center',
    justifyContent: 'center',
  },

  sourceOption: {
    minHeight: 65,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: SPACING.md,
    borderRadius: RADII.md,
    borderWidth: 1,
    gap: 10,
    overflow: 'hidden',
  },

  lightCardShadow: {
    shadowColor: '#162D24',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },

  lightModalShadow: {
    shadowColor: '#162D24',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 18,
    elevation: 8,
  },

  lightSelectedSourceShadow: {
    shadowColor: '#1E4639',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.10,
    shadowRadius: 8,
    elevation: 2,
  },

  sourceOptionText: {
    flex: 1,
    gap: 4,
  },

  sourceName: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 14,
  },

  sourceDesc: {
    fontFamily: FONTS.uiRegular,
    fontSize: 11,
    lineHeight: 16,
  },

  sourceCheck: {
    width: 30,
    height: 30,
    borderRadius: RADII.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default SearchScreen;
