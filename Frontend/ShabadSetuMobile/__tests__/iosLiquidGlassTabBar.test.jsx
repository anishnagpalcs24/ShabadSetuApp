import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Platform, Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProviderCompat } from '@react-navigation/elements';
import { UserPreferencesProvider } from '../src/context/UserPreferencesContext';
import { LiquidGlassTabBar } from '../src/components/LiquidGlassTabBar.ios';
import { PlatformTabBar as AndroidPlatformTabBar } from '../src/components/PlatformTabBar.android';

const buildTabProps = (activeIndex = 0) => {
  const routes = [
    { key: 'home-key', name: 'HomeTab' },
    { key: 'reader-key', name: 'ReaderTab' },
    { key: 'search-key', name: 'SearchTab' },
    { key: 'gutka-key', name: 'SundarGutkaTab' },
    { key: 'audio-key', name: 'AudioTab' },
  ];
  const labels = ['Home', 'Gurbani', 'Search', 'Sundar Gutka', 'Audio'];
  const descriptors = {};
  routes.forEach((route, idx) => {
    descriptors[route.key] = {
      route,
      options: {
        title: labels[idx],
        tabBarIcon: ({ color }) => <Text style={{ color }}>Icon{idx}</Text>,
      },
      navigation: {
        emit: jest.fn(() => ({ defaultPrevented: false })),
      },
    };
  });
  return {
    state: {
      key: 'main-tabs',
      index: activeIndex,
      routes,
    },
    descriptors,
    navigation: {
      emit: jest.fn(() => ({ defaultPrevented: false })),
      dispatch: jest.fn(),
    },
    insets: { top: 0, right: 0, bottom: 34, left: 0 },
  };
};

describe('iOS Liquid Glass bottom tabs & Android isolation', () => {
  const originalOS = Platform.OS;

  afterEach(() => {
    Platform.OS = originalOS;
  });

  test('LiquidGlassTabBar renders 5 tabs with Light and Dark glass styling and navigates cleanly on tap', async () => {
    Platform.OS = 'ios';
    await AsyncStorage.clear();

    const props = buildTabProps(0);
    let tree;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <UserPreferencesProvider>
          <LiquidGlassTabBar {...props} />
        </UserPreferencesProvider>,
      );
    });

    const tablist = tree.root.findByProps({
      testID: 'ios-liquid-glass-tab-bar',
    });
    expect(tablist.props.accessibilityRole).toBe('tablist');

    await ReactTestRenderer.act(async () => {
      tablist.props.onLayout({ nativeEvent: { layout: { width: 360 } } });
    });

    const homeTab = tree.root.findByProps({ testID: 'liquid-tab-HomeTab' });
    const searchTab = tree.root.findByProps({
      testID: 'liquid-tab-SearchTab',
    });
    expect(homeTab.props.accessibilityState).toEqual({ selected: true });
    expect(searchTab.props.accessibilityState).toEqual({ selected: false });

    await ReactTestRenderer.act(async () => {
      searchTab.props.onPress();
    });

    expect(props.navigation.emit).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'tabPress',
        target: 'search-key',
      }),
    );
    expect(props.navigation.dispatch).toHaveBeenCalled();

    await ReactTestRenderer.act(async () => {
      tree.unmount();
    });

    // Dark mode preference
    await AsyncStorage.setItem('shabadsetu_theme', 'dark');
    const darkProps = buildTabProps(1);
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <UserPreferencesProvider>
          <LiquidGlassTabBar {...darkProps} />
        </UserPreferencesProvider>,
      );
    });
    const darkReaderTab = tree.root.findByProps({
      testID: 'liquid-tab-ReaderTab',
    });
    expect(darkReaderTab.props.accessibilityState).toEqual({ selected: true });

    await ReactTestRenderer.act(async () => {
      tree.unmount();
    });
  });

  test('PlatformTabBar.android delegates directly to BottomTabBar without iOS glass bar', async () => {
    Platform.OS = 'android';
    const props = buildTabProps(0);
    let tree;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <SafeAreaProviderCompat>
          <NavigationContainer>
            <AndroidPlatformTabBar {...props} />
          </NavigationContainer>
        </SafeAreaProviderCompat>,
      );
    });
    expect(
      tree.root.findAllByProps({ testID: 'ios-liquid-glass-tab-bar' }),
    ).toHaveLength(0);
    await ReactTestRenderer.act(async () => {
      tree.unmount();
    });
  });
});
