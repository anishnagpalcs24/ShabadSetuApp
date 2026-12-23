import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import BlurOverlay from 'react-native-blur-overlay';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CommonActions } from '@react-navigation/native';

import { useUserPreferences } from '../context/UserPreferencesContext';
import { FONTS } from '../theme/tokens';

const BAR_HEIGHT = 64;
const BAR_RADIUS = 32;
const PILL_INSET = 5;

const getIosMajorVersion = () => {
  if (Platform.OS !== 'ios') return 0;
  const parsed = Number.parseInt(String(Platform.Version).split('.')[0], 10);
  return Number.isFinite(parsed) ? parsed : 0;
};

/**
 * Apple Liquid Glass-inspired bottom tab bar for iOS.
 * Uses iOS 26+ native UIGlassEffect (via BlurOverlay blurMode="glass") and
 * seamlessly falls back to native UIBlurEffect material blur on iOS 15.1–18.
 */
export const LiquidGlassTabBar = ({ state, descriptors, navigation }) => {
  const { colors, isDark } = useUserPreferences();
  const insets = useSafeAreaInsets();
  const [barWidth, setBarWidth] = useState(0);

  const routeCount = Math.max(1, state?.routes?.length || 1);
  const activeIndex = state?.index ?? 0;

  const slideAnim = useRef(new Animated.Value(activeIndex)).current;
  const pressScaleAnims = useRef({}).current;

  const getScaleAnim = (key) => {
    if (!pressScaleAnims[key]) {
      pressScaleAnims[key] = new Animated.Value(1);
    }
    return pressScaleAnims[key];
  };

  useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: activeIndex,
      tension: 210,
      friction: 21,
      useNativeDriver: true,
    }).start();
  }, [activeIndex, slideAnim]);

  const supportsNativeLiquidGlass = useMemo(
    () => getIosMajorVersion() >= 26,
    [],
  );

  const innerWidth = Math.max(0, barWidth - PILL_INSET * 2);
  const slotWidth = innerWidth / routeCount;
  const activeColor = isDark ? colors.accent : colors.primary;
  const inactiveColor = isDark ? colors.textSecondary : '#42554C';

  const glassTheme = isDark
    ? {
        glassTint: 'rgba(10, 33, 66, 0.38)',
        fallbackTint: 'rgba(10, 33, 66, 0.72)',
        outerBorder: 'rgba(214, 179, 100, 0.28)',
        specularTop: 'rgba(255, 255, 255, 0.26)',
        specularMid: 'rgba(255, 255, 255, 0.06)',
        pillBg: 'rgba(86, 141, 232, 0.24)',
        pillBorder: 'rgba(214, 179, 100, 0.36)',
        pillTopGlint: 'rgba(255, 255, 255, 0.22)',
        shadowColor: '#020814',
        shadowOpacity: 0.48,
      }
    : {
        glassTint: 'rgba(255, 255, 255, 0.40)',
        fallbackTint: 'rgba(252, 249, 242, 0.78)',
        outerBorder: 'rgba(30, 70, 57, 0.16)',
        specularTop: 'rgba(255, 255, 255, 0.90)',
        specularMid: 'rgba(255, 255, 255, 0.18)',
        pillBg: 'rgba(30, 70, 57, 0.13)',
        pillBorder: 'rgba(30, 70, 57, 0.22)',
        pillTopGlint: 'rgba(255, 255, 255, 0.72)',
        shadowColor: '#162D24',
        shadowOpacity: 0.16,
      };

  const indicatorTranslateX = useMemo(() => {
    const inputRange = state.routes.map((_, idx) => idx);
    const outputRange = state.routes.map((_, idx) => idx * slotWidth);
    if (inputRange.length < 2) {
      return 0;
    }
    return slideAnim.interpolate({
      inputRange,
      outputRange,
    });
  }, [slotWidth, slideAnim, state.routes]);

  const handleTabPress = (route, focused) => {
    const event = navigation.emit({
      type: 'tabPress',
      target: route.key,
      canPreventDefault: true,
    });

    if (!focused && !event.defaultPrevented) {
      navigation.dispatch({
        ...CommonActions.navigate(route.name, route.params),
        target: state.key,
      });
    }
  };

  const handleTabLongPress = (route) => {
    navigation.emit({
      type: 'tabLongPress',
      target: route.key,
    });
  };

  const bottomOffset = Math.max(insets.bottom, 10);

  return (
    <View
      pointerEvents="box-none"
      style={[styles.outerWrap, { paddingBottom: bottomOffset }]}
    >
      <View
        testID="ios-liquid-glass-tab-bar"
        accessibilityRole="tablist"
        onLayout={(event) => {
          const nextWidth = Math.round(event.nativeEvent.layout.width);
          if (nextWidth > 0 && nextWidth !== barWidth) {
            setBarWidth(nextWidth);
          }
        }}
        style={[
          styles.capsule,
          {
            borderColor: glassTheme.outerBorder,
            shadowColor: glassTheme.shadowColor,
            shadowOpacity: glassTheme.shadowOpacity,
          },
        ]}
      >
        {/* Native iOS Liquid Glass (iOS 26 UIGlassEffect) / Material Blur fallback (iOS 15.1–18) */}
        <View pointerEvents="none" style={styles.backdropLayer}>
          <BlurOverlay
            visible
            fadeDuration={0}
            blurMode="glass"
            glassVariant="regular"
            interactive
            blurStyle={
              isDark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'
            }
            glassTint={glassTheme.glassTint}
            style={[
              styles.blurOverlay,
              !supportsNativeLiquidGlass && {
                backgroundColor: glassTheme.fallbackTint,
              },
            ]}
          />

          {/* Subtle liquid specular sheen & refractive edge depth */}
          <Svg
            pointerEvents="none"
            width="100%"
            height="100%"
            style={StyleSheet.absoluteFill}
          >
            <Defs>
              <LinearGradient
                id="liquidGlassSheen"
                x1="0%"
                y1="0%"
                x2="0%"
                y2="100%"
              >
                <Stop
                  offset="0%"
                  stopColor={glassTheme.specularTop}
                  stopOpacity={isDark ? 0.34 : 0.72}
                />
                <Stop
                  offset="42%"
                  stopColor={glassTheme.specularMid}
                  stopOpacity={0.14}
                />
                <Stop offset="100%" stopColor="#000000" stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Rect
              width="100%"
              height="100%"
              rx={BAR_RADIUS}
              fill="url(#liquidGlassSheen)"
            />
          </Svg>

          {/* Crisp specular top rim highlight */}
          <View
            style={[
              styles.topRimReflection,
              { backgroundColor: glassTheme.specularTop },
            ]}
          />
        </View>

        {/* Tab Items Row + Sliding Liquid Lens Pill */}
        <View style={styles.tabsRow}>
          {slotWidth > 0 ? (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.slidingPill,
                {
                  width: slotWidth,
                  backgroundColor: glassTheme.pillBg,
                  borderColor: glassTheme.pillBorder,
                  transform: [{ translateX: indicatorTranslateX }],
                },
              ]}
            >
              <View
                style={[
                  styles.pillInnerGlint,
                  { backgroundColor: glassTheme.pillTopGlint },
                ]}
              />
            </Animated.View>
          ) : null}

          {state.routes.map((route, index) => {
            const { options = {} } = descriptors[route.key] || {};
            const focused = index === activeIndex;
            const tintColor = focused ? activeColor : inactiveColor;
            const scaleAnim = getScaleAnim(route.key);

            const labelText =
              typeof options.tabBarLabel === 'string'
                ? options.tabBarLabel
                : typeof options.title === 'string'
                  ? options.title
                  : route.name;

            const renderedLabel =
              typeof options.tabBarLabel === 'function' ? (
                options.tabBarLabel({
                  focused,
                  color: tintColor,
                  position: 'below-icon',
                  children: labelText,
                })
              ) : (
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.72}
                  allowFontScaling={false}
                  style={[
                    styles.fallbackLabel,
                    {
                      color: tintColor,
                      fontFamily: focused ? FONTS.uiBold : FONTS.uiMedium,
                    },
                  ]}
                >
                  {labelText}
                </Text>
              );

            const renderedIcon = options.tabBarIcon
              ? options.tabBarIcon({ focused, color: tintColor, size: 19 })
              : null;

            return (
              <Pressable
                key={route.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={
                  options.tabBarAccessibilityLabel || labelText
                }
                testID={
                  options.tabBarButtonTestID || `liquid-tab-${route.name}`
                }
                onPress={() => handleTabPress(route, focused)}
                onLongPress={() => handleTabLongPress(route)}
                onPressIn={() => {
                  Animated.spring(scaleAnim, {
                    toValue: 0.92,
                    tension: 280,
                    friction: 18,
                    useNativeDriver: true,
                  }).start();
                }}
                onPressOut={() => {
                  Animated.spring(scaleAnim, {
                    toValue: focused ? 1.03 : 1,
                    tension: 220,
                    friction: 16,
                    useNativeDriver: true,
                  }).start();
                }}
                style={styles.tabButton}
              >
                <Animated.View
                  style={[
                    styles.tabButtonInner,
                    { transform: [{ scale: scaleAnim }] },
                  ]}
                >
                  {renderedIcon}
                  {renderedLabel}
                </Animated.View>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  outerWrap: {
    paddingHorizontal: 14,
    paddingTop: 4,
    backgroundColor: 'transparent',
  },
  capsule: {
    height: BAR_HEIGHT,
    borderRadius: BAR_RADIUS,
    borderWidth: StyleSheet.hairlineWidth * 2,
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 22,
    justifyContent: 'center',
  },
  backdropLayer: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: BAR_RADIUS,
    overflow: 'hidden',
  },
  blurOverlay: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: BAR_RADIUS,
  },
  topRimReflection: {
    position: 'absolute',
    top: 0.5,
    left: 22,
    right: 22,
    height: 1,
    opacity: 0.72,
  },
  tabsRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: PILL_INSET,
  },
  slidingPill: {
    position: 'absolute',
    left: PILL_INSET,
    top: PILL_INSET,
    bottom: PILL_INSET,
    borderRadius: BAR_RADIUS - PILL_INSET,
    borderWidth: 1,
    overflow: 'hidden',
  },
  pillInnerGlint: {
    position: 'absolute',
    top: 0,
    left: 14,
    right: 14,
    height: 1,
    opacity: 0.65,
  },
  tabButton: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabButtonInner: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  fallbackLabel: {
    fontSize: 10,
    lineHeight: 13,
    marginTop: 2,
    textAlign: 'center',
  },
});

export default LiquidGlassTabBar;
