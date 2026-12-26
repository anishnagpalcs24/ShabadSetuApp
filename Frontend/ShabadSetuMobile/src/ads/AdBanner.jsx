import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet } from 'react-native';

import {
  BannerAd,
  BannerAdSize,
} from 'react-native-google-mobile-ads';
import {
  canAcceptDailyImpression,
  getPlacementAdUnitId,
  isAdsInitialized,
  isPlacementEnabled,
  onAdConfigChange,
  onAdsInitialized,
  recordAdImpression,
} from './adConfig';

const RETRY_DELAYS_MS = [4000, 10000, 20000];

const AdBanner = ({ pinned = false, style, placementKey = 'home_banner' }) => {
  const [sdkReady, setSdkReady] = useState(isAdsInitialized);
  const [placementEnabled, setPlacementEnabled] = useState(
    () => isPlacementEnabled(placementKey) && canAcceptDailyImpression(),
  );
  const [adUnitId, setAdUnitId] = useState(() =>
    getPlacementAdUnitId(placementKey),
  );
  const [bannerAttempt, setBannerAttempt] = useState(0);
  const [adLoaded, setAdLoaded] = useState(false);
  const retryTimerRef = useRef(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (retryTimerRef.current) {
        clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (sdkReady) return undefined;
    return onAdsInitialized(() => {
      if (mountedRef.current) {
        setSdkReady(true);
      }
    });
  }, [sdkReady]);

  useEffect(() => {
    const syncPlacement = () => {
      if (!mountedRef.current) return;
      const enabled =
        isPlacementEnabled(placementKey) && canAcceptDailyImpression();
      const unit = getPlacementAdUnitId(placementKey);
      setPlacementEnabled(enabled);
      setAdUnitId(unit);
      if (!enabled && retryTimerRef.current) {
        clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
    };
    syncPlacement();
    return onAdConfigChange(syncPlacement);
  }, [placementKey]);

  if (!sdkReady || !placementEnabled) {
    return null;
  }

  return (
    <View
      style={[
        styles.container,
        pinned && styles.pinnedContainer,
        pinned && adLoaded && styles.pinnedContainerLoaded,
        style,
      ]}
    >
      <BannerAd
        key={`banner-${placementKey}-${adUnitId}-${bannerAttempt}`}
        unitId={adUnitId}
        size={
          pinned
            ? BannerAdSize.INLINE_ADAPTIVE_BANNER
            : BannerAdSize.LARGE_ANCHORED_ADAPTIVE_BANNER
        }
        maxHeight={pinned ? 70 : undefined}
        onAdLoaded={() => {
          recordAdImpression('banner');
          if (mountedRef.current) {
            setAdLoaded(true);
          }
          if (retryTimerRef.current) {
            clearTimeout(retryTimerRef.current);
            retryTimerRef.current = null;
          }
        }}
        onAdFailedToLoad={error => {
          console.warn('AdMob banner failed:', error?.code, error?.message);
          if (mountedRef.current) {
            setAdLoaded(false);
          }
          if (
            bannerAttempt < RETRY_DELAYS_MS.length &&
            !retryTimerRef.current
          ) {
            const delay = RETRY_DELAYS_MS[bannerAttempt];
            retryTimerRef.current = setTimeout(() => {
              retryTimerRef.current = null;
              if (mountedRef.current) {
                setBannerAttempt(prev => prev + 1);
              }
            }, delay);
          }
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 16,
    overflow: 'hidden',
  },
  pinnedContainer: {
    marginVertical: 0,
  },
  pinnedContainerLoaded: {
    paddingTop: 2,
    paddingBottom: 0,
  },
});

export default AdBanner;
