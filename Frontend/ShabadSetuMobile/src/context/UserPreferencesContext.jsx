import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from 'react';
import { AppState, useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AMRITVELA_COLORS,
  LIGHT_COLORS,
  DARK_COLORS,
  GURBANI_FONT_SIZES,
  TRANSLITERATION_FONT_SIZES,
} from '../theme/tokens';

const STORAGE_KEY = 'shabadsetu_guest_prefs';

export const PREFERENCES_STORAGE_KEY = STORAGE_KEY;

export const DEFAULT_PREFS = {
  theme: 'light', // 'light' | 'dark' | 'system'
  fontSize: 'medium',
  showGurbani: true,
  larivaar: false,
  englishTranslation: false,
  punjabiTeeka: false,
  punjlish: false,
  hindiTransliteration: true,
  punjlishFontSize: 'aPlus',
  hindiTransliterationFontSize: 'aPlus',
  amritvelaMode: false,
  audioPlaybackSpeed: 1,
};

const parseSavedPreferences = saved => {
  const parsed = JSON.parse(saved);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Saved preferences are invalid.');
  }
  delete parsed.listenHighlightEnabled;
  delete parsed.speechDisclosureAccepted;
  return { ...DEFAULT_PREFS, ...parsed };
};

const UserPreferencesContext = createContext(null);

export const UserPreferencesProvider = ({ children }) => {
  const systemScheme = useColorScheme();
  const [prefs, setPrefs] = useState(DEFAULT_PREFS);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then(saved => {
        if (mounted && saved) {
          setPrefs(parseSavedPreferences(saved));
        }
      })
      .catch(error => {
        if (typeof __DEV__ !== 'undefined' && __DEV__) {
          console.warn('Unable to load saved preferences.', error);
        }
      })
      .finally(() => {
        if (mounted) {
          setHydrated(true);
        }
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextState => {
      if (nextState !== 'active') return;
      AsyncStorage.getItem(STORAGE_KEY)
        .then(saved => {
          if (saved) {
            setPrefs(parseSavedPreferences(saved));
          }
        })
        .catch(error => {
          if (typeof __DEV__ !== 'undefined' && __DEV__) {
            console.warn('Unable to refresh saved preferences.', error);
          }
        });
    });
    return () => subscription.remove();
  }, []);

  const updatePreference = useCallback((key, value) => {
    setPrefs(prev => {
      const next = { ...prev, [key]: value };
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(error => {
        if (typeof __DEV__ !== 'undefined' && __DEV__) {
          console.warn('Unable to save preference.', error);
        }
      });
      return next;
    });
  }, []);

  const resolvedTheme =
    prefs.theme === 'system'
      ? systemScheme === 'dark'
        ? 'dark'
        : 'light'
      : prefs.theme;

  const toggleTheme = useCallback(() => {
    setPrefs(prev => {
      const currentlyDark =
        prev.theme === 'dark' ||
        (prev.theme === 'system' && systemScheme === 'dark');
      const nextTheme = currentlyDark ? 'light' : 'dark';
      const next = { ...prev, theme: nextTheme };
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(error => {
        if (typeof __DEV__ !== 'undefined' && __DEV__) {
          console.warn('Unable to save theme preference.', error);
        }
      });
      return next;
    });
  }, [systemScheme]);

  const value = useMemo(() => {
    const isDark = resolvedTheme === 'dark';
    const gurbaniFontSize =
      GURBANI_FONT_SIZES[prefs.fontSize] || GURBANI_FONT_SIZES.medium;
    const punjlishFontSize =
      TRANSLITERATION_FONT_SIZES[prefs.punjlishFontSize] ||
      TRANSLITERATION_FONT_SIZES.aPlus;
    const hindiTransliterationFontSize =
      TRANSLITERATION_FONT_SIZES[prefs.hindiTransliterationFontSize] ||
      TRANSLITERATION_FONT_SIZES.aPlus;

    return {
      ...prefs,
      themePreference: prefs.theme,
      resolvedTheme,
      hydrated,
      isDark,
      colors: prefs.amritvelaMode
        ? AMRITVELA_COLORS
        : isDark
        ? DARK_COLORS
        : LIGHT_COLORS,
      gurbaniFontSize,
      punjlishFontSize,
      punjlishFontSizeId: prefs.punjlishFontSize,
      hindiTransliterationFontSize,
      hindiTransliterationFontSizeId: prefs.hindiTransliterationFontSize,
      toggleTheme,
      setTheme: val => updatePreference('theme', val),
      setFontSize: size => updatePreference('fontSize', size),
      setShowGurbani: val => updatePreference('showGurbani', val),
      setLarivaar: val => updatePreference('larivaar', val),
      setEnglishTranslation: val => updatePreference('englishTranslation', val),
      setPunjabiTeeka: val => updatePreference('punjabiTeeka', val),
      setPunjlish: val => updatePreference('punjlish', val),
      setHindiTransliteration: val =>
        updatePreference('hindiTransliteration', val),
      setPunjlishFontSize: size => updatePreference('punjlishFontSize', size),
      setHindiTransliterationFontSize: size =>
        updatePreference('hindiTransliterationFontSize', size),
      setAmritvelaMode: val => updatePreference('amritvelaMode', Boolean(val)),
      setAudioPlaybackSpeed: speed =>
        updatePreference('audioPlaybackSpeed', speed),
    };
  }, [prefs, resolvedTheme, hydrated, toggleTheme, updatePreference]);

  return (
    <UserPreferencesContext.Provider value={value}>
      {children}
    </UserPreferencesContext.Provider>
  );
};

export const useUserPreferences = () => {
  const ctx = useContext(UserPreferencesContext);
  if (!ctx) {
    throw new Error(
      'useUserPreferences must be used within UserPreferencesProvider',
    );
  }
  return ctx;
};

export default UserPreferencesContext;
