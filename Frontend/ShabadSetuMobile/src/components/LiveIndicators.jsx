import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

/**
 * Compact 3-bar equalizer that animates continuously while live audio plays.
 * Uses native-driver scaleY transforms to avoid layout thrash.
 */
export const LiveEqualizer = ({ active = false, color = '#D6B364', size = 14 }) => {
  const bar1 = useRef(new Animated.Value(0.4)).current;
  const bar2 = useRef(new Animated.Value(0.85)).current;
  const bar3 = useRef(new Animated.Value(0.55)).current;

  useEffect(() => {
    if (!active) {
      bar1.setValue(0.45);
      bar2.setValue(0.8);
      bar3.setValue(0.55);
      return undefined;
    }

    const makeLoop = (anim, min, max, duration) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(anim, {
            toValue: max,
            duration,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(anim, {
            toValue: min,
            duration,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ]),
      );

    const a1 = makeLoop(bar1, 0.3, 1, 340);
    const a2 = makeLoop(bar2, 0.35, 1, 460);
    const a3 = makeLoop(bar3, 0.25, 0.95, 390);

    a1.start();
    a2.start();
    a3.start();

    return () => {
      a1.stop();
      a2.stop();
      a3.stop();
    };
  }, [active, bar1, bar2, bar3]);

  const barWidth = Math.max(2, Math.round(size * 0.18));
  const gap = Math.max(2, Math.round(size * 0.13));

  return (
    <View
      style={[
        styles.eqWrap,
        {
          height: size,
          gap,
        },
      ]}
      accessibilityElementsHidden
    >
      {[bar1, bar2, bar3].map((anim, idx) => (
        <Animated.View
          key={idx}
          style={[
            styles.eqBar,
            {
              width: barWidth,
              height: size,
              backgroundColor: color,
              transform: [{ scaleY: anim }],
            },
          ]}
        />
      ))}
    </View>
  );
};

/**
 * Pulsing live broadcast dot shown inside LIVE badges during active streaming.
 */
export const LivePulseDot = ({ active = false, color = '#FFFFFF', size = 6 }) => {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!active) {
      pulse.setValue(0);
      return undefined;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 850,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 850,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [active, pulse]);

  const ringScale = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 2.0],
  });
  const ringOpacity = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.7, 0],
  });

  return (
    <View
      style={[
        styles.dotWrap,
        { width: size * 2, height: size * 2 },
      ]}
    >
      {active ? (
        <Animated.View
          style={[
            styles.dotRing,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: color,
              opacity: ringOpacity,
              transform: [{ scale: ringScale }],
            },
          ]}
        />
      ) : null}
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  eqWrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  eqBar: {
    borderRadius: 2,
  },
  dotWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotRing: {
    position: 'absolute',
  },
});
