
import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  createBottomTabNavigator,
} from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { useUserPreferences } from '../context/UserPreferencesContext';
import { PlatformTabBar } from '../components/PlatformTabBar';

import { HomeScreen } from '../screens/HomeScreen';
import { ReaderScreen } from '../screens/ReaderScreen';

// Support both named and default SearchScreen exports
import * as SearchScreenModule from '../screens/SearchScreen';

import { NitnemScreen } from '../screens/NitnemScreen';
import { SundarGutkaScreen } from '../screens/SundarGutkaScreen';
import { BaniReaderScreen } from '../screens/BaniReaderScreen';
import { AudioLibraryScreen } from '../screens/AudioLibraryScreen';
import { AudioPlayerScreen } from '../screens/AudioPlayerScreen';
import { LibraryScreen } from '../screens/LibraryScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { ProgressScreen } from '../screens/ProgressScreen';
import { HukamnamaScreen } from '../screens/HukamnamaScreen';
import { SimranCounterScreen } from '../screens/SimranCounterScreen';
import { SevaScreen } from '../screens/SevaScreen';
import { NotificationsScreen } from '../screens/NotificationsScreen';
import { LiveStreamPlayerScreen } from '../screens/LiveStreamPlayerScreen';
import { FeedbackScreen } from '../screens/FeedbackScreen';

import { MiniPlayer } from '../components/MiniPlayer';

import {
  IconBookOpen,
  IconHeadphones,
  IconHome,
  IconLayers,
  IconSearch,
} from '../components/Icons';

import { FONTS } from '../theme/tokens';

const Tab = createBottomTabNavigator();
const RootStack = createNativeStackNavigator();
const NitnemStack = createNativeStackNavigator();
const SundarGutkaStack = createNativeStackNavigator();
const AudioStack = createNativeStackNavigator();

// Resolve SearchScreen export
const SearchScreenComponent =
  SearchScreenModule.SearchScreen ||
  SearchScreenModule.default;

// Safe fallback in case the SearchScreen export is missing
const SearchTabComponent = (props) => {
  if (
    typeof SearchScreenComponent !== 'function' &&
    typeof SearchScreenComponent !== 'object'
  ) {
    return (
      <View style={styles.searchError}>
        <Text style={styles.searchErrorTitle}>
          Search screen could not be loaded
        </Text>
        <Text style={styles.searchErrorText}>
          Check the SearchScreen.jsx component export.
        </Text>
      </View>
    );
  }

  const Screen = SearchScreenComponent;

  return <Screen {...props} />;
};

// Get the currently active nested route
const getLeafRouteName = (state) => {
  if (!state || !state.routes || state.index === undefined) {
    return '';
  }

  const activeRoute = state.routes[state.index];

  if (activeRoute?.state) {
    return getLeafRouteName(activeRoute.state);
  }

  return activeRoute?.name || '';
};

// Nitnem Stack
const NitnemNavigator = () => (
  <NitnemStack.Navigator screenOptions={{ headerShown: false }}>
    <NitnemStack.Screen
      name="Nitnem"
      component={NitnemScreen}
    />

    <NitnemStack.Screen
      name="BaniReader"
      component={BaniReaderScreen}
    />
  </NitnemStack.Navigator>
);

// Sundar Gutka Stack
const SundarGutkaNavigator = () => (
  <SundarGutkaStack.Navigator
    screenOptions={{ headerShown: false }}
  >
    <SundarGutkaStack.Screen
      name="SundarGutka"
      component={SundarGutkaScreen}
    />

    <SundarGutkaStack.Screen
      name="BaniReader"
      component={BaniReaderScreen}
      initialParams={{ fromSundarGutka: true }}
    />
  </SundarGutkaStack.Navigator>
);

// Audio Stack
const AudioNavigator = () => (
  <AudioStack.Navigator screenOptions={{ headerShown: false }}>
    <AudioStack.Screen
      name="AudioLibrary"
      component={AudioLibraryScreen}
    />

    <AudioStack.Screen
      name="AudioPlayer"
      component={AudioPlayerScreen}
    />
  </AudioStack.Navigator>
);

// Bottom Tab Bar + Persistent MiniPlayer
const CustomTabBarWithMiniPlayer = (props) => {
  const leafName = getLeafRouteName(props.state);
  const isIos = Platform.OS === 'ios';

  return (
    <View
      pointerEvents={isIos ? 'box-none' : 'auto'}
      style={isIos ? styles.iosFloatingTabWrapper : undefined}
    >
      <View style={isIos ? styles.iosMiniPlayerWrap : undefined}>
        <MiniPlayer
          currentRouteName={leafName}
          onOpenFullPlayer={(slug) =>
            props.navigation.navigate('AudioTab', {
              screen: 'AudioPlayer',
              params: { slug },
            })
          }
        />
      </View>

      <PlatformTabBar {...props} />
    </View>
  );
};

const renderTabBar = (tabProps) => (
  <CustomTabBarWithMiniPlayer {...tabProps} />
);

// Tab Icon Wrapper
const TabIconWrapper = ({
  focused,
  accentColor,
  children,
}) => (
  <View
    style={[
      styles.iconWrap,
      focused && Platform.OS !== 'ios' && {
        backgroundColor: accentColor,
      },
    ]}
  >
    {children}
  </View>
);

// Tab Labels
const renderTabLabel = (label) => ({ focused, color }) => (
  <Text
    numberOfLines={1}
    adjustsFontSizeToFit
    minimumFontScale={0.75}
    allowFontScaling={false}
    style={[
      styles.tabLabel,
      {
        color,
        fontFamily: focused
          ? FONTS.uiBold
          : FONTS.uiMedium,
      },
    ]}
  >
    {label}
  </Text>
);

// Tab Icons
const renderHomeIcon = (accentSoft) => ({ focused, color }) => (
  <TabIconWrapper focused={focused} accentColor={accentSoft}>
    <IconHome size={19} color={color} />
  </TabIconWrapper>
);

const renderReaderIcon = (accentSoft) => ({ focused, color }) => (
  <TabIconWrapper focused={focused} accentColor={accentSoft}>
    <IconBookOpen size={19} color={color} />
  </TabIconWrapper>
);

const renderSearchIcon = (accentSoft) => ({ focused, color }) => (
  <TabIconWrapper focused={focused} accentColor={accentSoft}>
    <IconSearch size={19} color={color} />
  </TabIconWrapper>
);

const renderSundarGutkaIcon = (accentSoft) => ({ focused, color }) => (
  <TabIconWrapper focused={focused} accentColor={accentSoft}>
    <IconLayers size={19} color={color} />
  </TabIconWrapper>
);

const renderAudioIcon = (accentSoft) => ({ focused, color }) => (
  <TabIconWrapper focused={focused} accentColor={accentSoft}>
    <IconHeadphones size={19} color={color} />
  </TabIconWrapper>
);

// Main Bottom Tab Navigator
const MainTabNavigator = () => {
  const { colors, isDark, amritvelaMode } = useUserPreferences();
  const insets = useSafeAreaInsets();

  const pillBg = isDark || amritvelaMode
    ? colors.accentSoft
    : 'rgba(36, 72, 61, 0.10)';

  return (
    <Tab.Navigator
      backBehavior="history"
      tabBar={renderTabBar}
      screenOptions={{
        headerShown: false,
        tabBarAllowFontScaling: false,

        tabBarActiveTintColor: isDark
          ? colors.accent
          : colors.primary,

        tabBarInactiveTintColor: colors.muted,

        tabBarItemStyle: styles.tabItem,

        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: StyleSheet.hairlineWidth,
          height: 60 + insets.bottom,
          paddingBottom: Math.max(8, insets.bottom),
          paddingTop: 5,
          paddingHorizontal: 2,
        },
      }}
    >
      {/* Home */}
      <Tab.Screen
        name="HomeTab"
        component={HomeScreen}
        options={{
          tabBarLabel: renderTabLabel('Home'),
          tabBarIcon: renderHomeIcon(pillBg),
        }}
      />

      {/* Gurbani Reader */}
      <Tab.Screen
        name="ReaderTab"
        component={ReaderScreen}
        options={{
          tabBarLabel: renderTabLabel('Gurbani'),
          tabBarIcon: renderReaderIcon(pillBg),
        }}
      />

      {/* Search */}
      <Tab.Screen
        name="SearchTab"
        component={SearchTabComponent}
        options={{
          tabBarLabel: renderTabLabel('Search'),
          tabBarIcon: renderSearchIcon(pillBg),
        }}
      />

      {/* Sundar Gutka */}
      <Tab.Screen
        name="SundarGutkaTab"
        component={SundarGutkaNavigator}
        options={{
          tabBarLabel: renderTabLabel('Sundar Gutka'),
          tabBarIcon: renderSundarGutkaIcon(pillBg),
        }}
      />

      {/* Audio Paath */}
      <Tab.Screen
        name="AudioTab"
        component={AudioNavigator}
        options={{
          tabBarLabel: renderTabLabel('Audio'),
          tabBarIcon: renderAudioIcon(pillBg),
        }}
      />
    </Tab.Navigator>
  );
};

// Root Stack Navigator
export const AppNavigator = () => {
  const { colors, isDark } = useUserPreferences();

  return (
    <RootStack.Navigator
      screenOptions={{
        headerStyle: {
          backgroundColor: colors.surface,
        },

        headerTintColor: colors.primary,

        headerTitleStyle: {
          fontFamily: FONTS.editorialSemiBold,
          color: colors.text,
          fontSize: 18,
        },

        headerShadowVisible: false,

        contentStyle: {
          backgroundColor: colors.background,
        },
      }}
    >
      <RootStack.Screen
        name="MainTabs"
        component={MainTabNavigator}
        options={{ headerShown: false }}
      />

      <RootStack.Screen
        name="Library"
        component={LibraryScreen}
        options={{ title: 'My Library' }}
      />

      <RootStack.Screen
        name="Progress"
        component={ProgressScreen}
        options={{ title: 'Sehaj Paath Tracker' }}
      />

      <RootStack.Screen
        name="Settings"
        component={SettingsScreen}
        options={{ title: 'Settings' }}
      />

      <RootStack.Screen
        name="Nitnem"
        component={NitnemNavigator}
        options={{ headerShown: false }}
      />

      <RootStack.Screen
        name="Hukamnama"
        component={HukamnamaScreen}
        options={{
          title: 'Daily Hukamnama',
          headerTintColor: isDark ? colors.accentGold || '#D6B364' : colors.primary,
        }}
      />

      <RootStack.Screen
        name="SimranCounter"
        component={SimranCounterScreen}
        options={{ title: 'Waheguru Simran' }}
      />

      <RootStack.Screen
        name="Seva"
        component={SevaScreen}
        options={{ headerShown: false }}
      />

      <RootStack.Screen
        name="Notifications"
        component={NotificationsScreen}
        options={{ title: 'Notifications' }}
      />

      <RootStack.Screen
        name="LiveStreamPlayer"
        component={LiveStreamPlayerScreen}
        options={{ headerShown: false }}
      />

      <RootStack.Screen
        name="Feedback"
        component={FeedbackScreen}
        options={{ title: 'Feedback & Support' }}
      />
    </RootStack.Navigator>
  );
};

const styles = StyleSheet.create({
  iosFloatingTabWrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },

  iosMiniPlayerWrap: {
    marginHorizontal: 14,
    borderRadius: 18,
    overflow: 'hidden',
  },

  tabItem: {
    paddingHorizontal: 1,
  },

  iconWrap: {
    width: 34,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },

  tabLabel: {
    fontSize: 10,
    lineHeight: 13,
    marginTop: 2,
    textAlign: 'center',
  },

  searchError: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },

  searchErrorTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#C64B4B',
  },

  searchErrorText: {
    fontSize: 13,
    marginTop: 8,
    textAlign: 'center',
    color: '#888888',
  },
});

export default AppNavigator;
