import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import RazorpayCheckout from 'react-native-razorpay';

import { useUserPreferences } from '../context/UserPreferencesContext';
import { SevaApiError, sevaApi } from '../services/sevaApi';
import { logTechnicalError } from '../utils/onlineError';
import {
  IconBookOpen,
  IconCheck,
  IconChevronRight,
  IconClose,
  IconHeart,
  IconShare,
} from '../components/Icons';
import { FONTS, RADII, SPACING } from '../theme/tokens';

const PRESET_AMOUNTS = [100, 500, 1000];
const MIN_SEVA_AMOUNT = 1;
const MAX_SEVA_AMOUNT = 500000;

const formatIndianRupees = value => {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    return '0';
  }
  return Math.round(num).toLocaleString('en-IN');
};

export const SevaScreen = ({ navigation }) => {
  const { colors, isDark } = useUserPreferences();

  const [selectedPreset, setSelectedPreset] = useState(100);
  const [isCustomSelected, setIsCustomSelected] = useState(false);
  const [customAmountInput, setCustomAmountInput] = useState('');
  const [frequency, setFrequency] = useState('monthly');
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);

  const customInputRef = useRef(null);

  const effectiveAmount = useMemo(() => {
    if (!isCustomSelected) {
      return selectedPreset;
    }
    const parsed = parseInt(customAmountInput.replace(/[^0-9]/g, ''), 10);
    return Number.isFinite(parsed) ? parsed : 0;
  }, [isCustomSelected, customAmountInput, selectedPreset]);

  const handleSelectPreset = amount => {
    setIsCustomSelected(false);
    setSelectedPreset(amount);
    setStatusMessage(null);
  };

  const handleSelectOther = () => {
    setIsCustomSelected(true);
    setStatusMessage(null);
    setTimeout(() => {
      customInputRef.current?.focus();
    }, 60);
  };

  const handleCustomAmountChange = text => {
    const digitsOnly = text.replace(/[^0-9]/g, '').slice(0, 6);
    setCustomAmountInput(digitsOnly);
    setStatusMessage(null);
  };

  const handleDonate = async () => {
    if (submitting) {
      return;
    }

    if (
      !Number.isInteger(effectiveAmount) ||
      effectiveAmount < MIN_SEVA_AMOUNT ||
      effectiveAmount > MAX_SEVA_AMOUNT
    ) {
      setStatusMessage({
        type: 'error',
        text: `Please enter a whole rupee amount between ₹${MIN_SEVA_AMOUNT} and ₹${MAX_SEVA_AMOUNT.toLocaleString('en-IN')}.`,
      });
      return;
    }

    setSubmitting(true);
    setStatusMessage(null);

    try {
      const order = await sevaApi.createOrder({
        amountRupees: effectiveAmount,
        frequency,
      });

      if (!order?.keyId || !order?.orderId) {
        throw new SevaApiError(
          'Online Seva contributions are temporarily unavailable. Please try again soon.',
          'NOT_CONFIGURED',
        );
      }

      const frequencyLabel =
        frequency === 'monthly' ? 'Monthly Seva' : 'One-Time Seva';

      const checkoutOptions = {
        description: `ShabadSetu ${frequencyLabel} (₹${formatIndianRupees(
          effectiveAmount,
        )})`,
        currency: order.currency || 'INR',
        key: order.keyId,
        amount: String(order.amount),
        order_id: order.orderId,
        name: 'ShabadSetu',
        theme: {
          color: colors.primary,
        },
        notes: {
          frequency,
        },
      };

      const paymentData = await RazorpayCheckout.open(checkoutOptions);

      const verified = await sevaApi.verifyPayment({
        razorpay_order_id: paymentData?.razorpay_order_id || order.orderId,
        razorpay_payment_id: paymentData?.razorpay_payment_id,
        razorpay_signature: paymentData?.razorpay_signature,
      });

      setStatusMessage({
        type: 'success',
        text: `Waheguru Ji Ka Khalsa, Waheguru Ji Ki Fateh. Thank you for your ₹${formatIndianRupees(
          effectiveAmount,
        )} Seva.${
          verified?.paymentId ? ` Reference: ${verified.paymentId}` : ''
        }`,
      });
    } catch (error) {
      const rawDesc = String(
        error?.description || error?.message || '',
      ).toLowerCase();
      const cancelled =
        error?.code === 0 ||
        error?.code === 2 ||
        rawDesc.includes('cancel');

      if (!cancelled && error?.code !== 'NOT_CONFIGURED') {
        logTechnicalError('SevaScreen.handleDonate', error);
      }

      if (cancelled) {
        setStatusMessage({
          type: 'info',
          text: 'Contribution cancelled. No amount was charged.',
        });
      } else if (error instanceof SevaApiError) {
        setStatusMessage({
          type: error.code === 'NOT_CONFIGURED' ? 'info' : 'error',
          text: error.message,
        });
      } else {
        setStatusMessage({
          type: 'error',
          text: 'Unable to complete the contribution right now. Please try again.',
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleShareApp = async () => {
    try {
      await Share.share({
        title: 'ShabadSetu — Gurbani, Nitnem & Audio Paath',
        message:
          'Discover ShabadSetu — read Sri Guru Granth Sahib Ji offline, explore Nitnem & Sundar Gutka, read daily Hukamnama, and listen to Audio Paath.',
      });
    } catch (error) {
      logTechnicalError('SevaScreen.handleShareApp', error);
    }
  };

  const lightElevation = !isDark ? styles.lightElevation : null;
  const activeChipBg = colors.primary;
  const activeChipText = colors.onPrimary;
  const cardBg = colors.surface;
  const innerSurface = isDark ? colors.surface_2 : colors.background;

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      {/* 1. HEADER: SEVA HEADING WITH CLOSE BUTTON */}
      <View
        style={[
          styles.header,
          {
            borderBottomColor: colors.borderSubtle || colors.border,
          },
        ]}
      >
        <View style={styles.headerSideSpacer} />
        <Text
          accessibilityRole="header"
          style={[styles.headerTitle, { color: colors.heading }]}
        >
          Seva
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close Seva screen"
          onPress={() => navigation.goBack()}
          hitSlop={10}
          style={({ pressed }) => [
            styles.closeButton,
            {
              borderColor: colors.border_2 || colors.border,
              backgroundColor: pressed ? colors.surfaceHover : 'transparent',
            },
          ]}
        >
          <IconClose size={16} color={colors.text} />
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollContent}
      >
        {/* 2. WELCOMING HEADING & MISSION */}
        <View style={styles.introSection}>
          <Text style={[styles.heroHeading, { color: colors.heading }]}>
            Support our mission. Serve millions.
          </Text>
          <Text style={[styles.heroSubtitle, { color: colors.textSecondary }]}>
            ShabadSetu is crafted with devotion to help seekers read, search,
            and listen to Gurbani with peace and simplicity every day.
          </Text>
        </View>

        {/* 3-6. MAIN DONATION FORM CARD */}
        <View
          style={[
            styles.donationCard,
            lightElevation,
            {
              backgroundColor: cardBg,
              borderColor: colors.border,
            },
          ]}
        >
          {/* 3A. AMOUNT DISPLAY */}
          <View
            style={[
              styles.amountDisplayBox,
              {
                backgroundColor: innerSurface,
                borderColor: colors.border,
              },
            ]}
          >
            {isCustomSelected ? (
              <View style={styles.customInputRow}>
                <Text style={[styles.currencyGlyph, { color: colors.heading }]}>
                  ₹
                </Text>
                <TextInput
                  ref={customInputRef}
                  value={customAmountInput}
                  onChangeText={handleCustomAmountChange}
                  keyboardType="number-pad"
                  placeholder="Enter amount"
                  placeholderTextColor={colors.muted}
                  maxLength={6}
                  accessibilityLabel="Enter custom Seva amount in rupees"
                  style={[
                    styles.customAmountInput,
                    { color: colors.heading },
                  ]}
                />
                {frequency === 'monthly' && (
                  <Text
                    style={[
                      styles.frequencySuffix,
                      { color: colors.textSecondary },
                    ]}
                  >
                    /month
                  </Text>
                )}
              </View>
            ) : (
              <View style={styles.displayAmountRow}>
                <Text style={[styles.currencyGlyph, { color: colors.heading }]}>
                  ₹
                </Text>
                <Text
                  testID="seva-displayed-amount"
                  style={[styles.displayAmountValue, { color: colors.heading }]}
                >
                  {formatIndianRupees(effectiveAmount)}
                </Text>
                {frequency === 'monthly' && (
                  <Text
                    style={[
                      styles.frequencySuffix,
                      { color: colors.textSecondary },
                    ]}
                  >
                    /month
                  </Text>
                )}
              </View>
            )}
          </View>

          {/* 3B. PRESET AMOUNT SELECTORS */}
          <View style={styles.presetRow}>
            {PRESET_AMOUNTS.map(amount => {
              const selected = !isCustomSelected && selectedPreset === amount;
              return (
                <Pressable
                  key={amount}
                  testID={`seva-preset-${amount}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => handleSelectPreset(amount)}
                  style={({ pressed }) => [
                    styles.presetButton,
                    {
                      backgroundColor: selected ? activeChipBg : 'transparent',
                      borderColor: selected
                        ? activeChipBg
                        : colors.border_2 || colors.border,
                      opacity: pressed ? 0.86 : 1,
                    },
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.8}
                    style={[
                      styles.presetText,
                      {
                        color: selected ? activeChipText : colors.text,
                      },
                    ]}
                  >
                    ₹{formatIndianRupees(amount)}
                  </Text>
                </Pressable>
              );
            })}

            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: isCustomSelected }}
              onPress={handleSelectOther}
              style={({ pressed }) => [
                styles.presetButton,
                {
                  backgroundColor: isCustomSelected
                    ? activeChipBg
                    : 'transparent',
                  borderColor: isCustomSelected
                    ? activeChipBg
                    : colors.border_2 || colors.border,
                  opacity: pressed ? 0.86 : 1,
                },
              ]}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.presetText,
                  {
                    color: isCustomSelected ? activeChipText : colors.text,
                  },
                ]}
              >
                Other
              </Text>
            </Pressable>
          </View>

          {/* 4. MONTHLY & ONE-TIME FREQUENCY SELECTOR */}
          <View
            style={[
              styles.frequencyPill,
              {
                backgroundColor: innerSurface,
                borderColor: colors.border,
              },
            ]}
          >
            {[
              { id: 'monthly', label: 'Monthly' },
              { id: 'one_time', label: 'One Time' },
            ].map((option, index) => {
              const selected = frequency === option.id;
              return (
                <Pressable
                  key={option.id}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  onPress={() => {
                    setFrequency(option.id);
                    setStatusMessage(null);
                  }}
                  style={({ pressed }) => [
                    styles.frequencyOption,
                    index === 0 && {
                      borderRightWidth: StyleSheet.hairlineWidth,
                      borderRightColor: colors.border,
                    },
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <View
                    style={[
                      styles.radioOuter,
                      {
                        borderColor: selected
                          ? colors.primary
                          : colors.muted,
                      },
                    ]}
                  >
                    {selected && (
                      <View
                        style={[
                          styles.radioInner,
                          { backgroundColor: colors.primary },
                        ]}
                      />
                    )}
                  </View>
                  <Text
                    style={[
                      styles.frequencyLabel,
                      {
                        color: selected ? colors.primary : colors.textSecondary,
                        fontFamily: selected
                          ? FONTS.uiSemiBold
                          : FONTS.uiMedium,
                      },
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* 5. PROMINENT RAZORPAY DONATE BUTTON */}
          <View style={styles.donateBtnWrap}>
            <Pressable
              testID="seva-donate-button"
              accessibilityRole="button"
              accessibilityLabel="Donate via Razorpay"
              disabled={submitting}
              onPress={handleDonate}
              style={({ pressed }) => [
                styles.donateButton,
                {
                  backgroundColor: colors.primary,
                  opacity: submitting || pressed ? 0.88 : 1,
                },
              ]}
            >
              {submitting ? (
                <ActivityIndicator size="small" color={colors.onPrimary} />
              ) : (
                <View style={styles.donateHeartBadge}>
                  <IconHeart size={15} color={colors.primary} filled />
                </View>
              )}
              <Text style={[styles.donateButtonText, { color: colors.onPrimary }]}>
                {submitting ? 'Opening Razorpay…' : 'Donate'}
              </Text>
            </Pressable>
          </View>

          {Boolean(statusMessage?.text) && (
            <View
              testID="seva-status-banner"
              style={[
                styles.statusBanner,
                {
                  backgroundColor:
                    statusMessage.type === 'error'
                      ? colors.errorSoft
                      : innerSurface,
                  borderColor:
                    statusMessage.type === 'success'
                      ? colors.success
                      : statusMessage.type === 'error'
                      ? colors.error
                      : colors.border_2 || colors.border,
                },
              ]}
            >
              {statusMessage.type === 'success' && (
                <IconCheck size={16} color={colors.success} />
              )}
              <Text
                style={[
                  styles.statusText,
                  {
                    color:
                      statusMessage.type === 'error'
                        ? colors.error
                        : colors.text,
                  },
                ]}
              >
                {statusMessage.text}
              </Text>
            </View>
          )}

          {/* 6. THANK-YOU MESSAGE */}
          <Text
            style={[styles.thankYouNote, { color: colors.textSecondary }]}
          >
            Powered securely by Razorpay.{'\n'}Thank you for your generous
            support.
          </Text>
        </View>

        {/* 7. OTHER WAYS TO DO SEVA */}
        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionTitle, { color: colors.heading }]}>
            Other Ways to Do Seva
          </Text>

          <Pressable
            accessibilityRole="button"
            onPress={handleShareApp}
            style={({ pressed }) => [
              styles.otherWayCard,
              lightElevation,
              {
                backgroundColor: cardBg,
                borderColor: colors.border,
                opacity: pressed ? 0.88 : 1,
              },
            ]}
          >
            <View
              style={[
                styles.otherWayIconCircle,
                {
                  backgroundColor: isDark
                    ? colors.surfaceLight
                    : colors.iconBgSoft,
                },
              ]}
            >
              <IconShare
                size={18}
                color={isDark ? colors.accent : colors.primary}
              />
            </View>
            <View style={styles.otherWayTextCol}>
              <Text style={[styles.otherWayTitle, { color: colors.text }]}>
                Spread the word
              </Text>
              <Text
                style={[
                  styles.otherWaySubtitle,
                  { color: colors.textSecondary },
                ]}
              >
                Share ShabadSetu with friends and family
              </Text>
            </View>
            <IconChevronRight size={18} color={colors.muted} />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.navigate('Hukamnama')}
            style={({ pressed }) => [
              styles.otherWayCard,
              lightElevation,
              {
                backgroundColor: cardBg,
                borderColor: colors.border,
                opacity: pressed ? 0.88 : 1,
              },
            ]}
          >
            <View
              style={[
                styles.otherWayIconCircle,
                {
                  backgroundColor: isDark
                    ? colors.surfaceLight
                    : colors.iconBgSoft,
                },
              ]}
            >
              <IconBookOpen
                size={18}
                color={isDark ? colors.accent : colors.primary}
              />
            </View>
            <View style={styles.otherWayTextCol}>
              <Text style={[styles.otherWayTitle, { color: colors.text }]}>
                Read & Share Hukamnama
              </Text>
              <Text
                style={[
                  styles.otherWaySubtitle,
                  { color: colors.textSecondary },
                ]}
              >
                Share daily Gurbani wisdom from Sri Harmandir Sahib
              </Text>
            </View>
            <IconChevronRight size={18} color={colors.muted} />
          </Pressable>
        </View>

        {/* 8. BOTTOM: WHERE YOUR SEVA GOES */}
        <View
          style={[
            styles.disclosureBlock,
            {
              backgroundColor: isDark ? colors.surface_2 : colors.surface_2,
              borderColor: colors.borderSubtle || colors.border,
            },
          ]}
        >
          <Text style={[styles.disclosureHeading, { color: colors.heading }]}>
            Where Your Seva Goes
          </Text>
          <Text
            style={[styles.disclosureBody, { color: colors.textSecondary }]}
          >
            Your contribution helps us develop, maintain and promote ShabadSetu
            so Gurbani can reach a wider audience. The remaining funds, after
            ShabadSetu&apos;s allocated expenses, will be shared with Gurdwara
            societies to support religious and community activities.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  lightElevation: {
    elevation: 2,
    shadowColor: '#162D24',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.base,
    paddingVertical: SPACING.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerSideSpacer: {
    width: 34,
  },
  headerTitle: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 21,
    textAlign: 'center',
  },
  closeButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1.25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: SPACING.base,
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.xxl,
    gap: SPACING.lg,
  },
  introSection: {
    gap: SPACING.xs,
  },
  heroHeading: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 22,
    lineHeight: 29,
  },
  heroSubtitle: {
    fontFamily: FONTS.uiRegular,
    fontSize: 14,
    lineHeight: 21,
  },
  donationCard: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: SPACING.base,
    gap: SPACING.md,
  },
  amountDisplayBox: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    paddingVertical: SPACING.lg,
    paddingHorizontal: SPACING.base,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 88,
  },
  displayAmountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    gap: 4,
  },
  customInputRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    gap: 6,
    width: '100%',
  },
  currencyGlyph: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 28,
  },
  displayAmountValue: {
    fontFamily: FONTS.uiBold,
    fontSize: 38,
    letterSpacing: -0.5,
  },
  customAmountInput: {
    fontFamily: FONTS.uiBold,
    fontSize: 28,
    minWidth: 120,
    maxWidth: 200,
    textAlign: 'center',
    paddingVertical: 2,
  },
  frequencySuffix: {
    fontFamily: FONTS.uiMedium,
    fontSize: 15,
    marginLeft: 2,
  },
  presetRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  presetButton: {
    flex: 1,
    minHeight: 46,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  presetText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 14,
  },
  frequencyPill: {
    flexDirection: 'row',
    borderRadius: RADII.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  frequencyOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    paddingVertical: 13,
  },
  radioOuter: {
    width: 19,
    height: 19,
    borderRadius: 9.5,
    borderWidth: 1.8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  frequencyLabel: {
    fontSize: 14,
  },
  donateBtnWrap: {
    alignItems: 'center',
    paddingTop: 2,
  },
  donateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    minWidth: 196,
    paddingHorizontal: SPACING.xl,
    paddingVertical: 14,
    borderRadius: RADII.full,
  },
  donateHeartBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  donateButtonText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 17,
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  statusText: {
    flex: 1,
    fontFamily: FONTS.uiMedium,
    fontSize: 12.5,
    lineHeight: 18,
  },
  thankYouNote: {
    fontFamily: FONTS.uiRegular,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    paddingTop: 2,
  },
  sectionBlock: {
    gap: SPACING.sm,
  },
  sectionTitle: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 17,
    marginBottom: 2,
  },
  otherWayCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingHorizontal: SPACING.base,
    paddingVertical: 14,
    borderRadius: RADII.lg,
    borderWidth: 1,
  },
  otherWayIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  otherWayTextCol: {
    flex: 1,
    gap: 2,
  },
  otherWayTitle: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 15,
  },
  otherWaySubtitle: {
    fontFamily: FONTS.uiRegular,
    fontSize: 12.5,
    lineHeight: 17,
  },
  disclosureBlock: {
    borderRadius: RADII.md,
    borderWidth: 1,
    paddingHorizontal: SPACING.base,
    paddingVertical: SPACING.md,
    gap: 6,
  },
  disclosureHeading: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 13.5,
  },
  disclosureBody: {
    fontFamily: FONTS.uiRegular,
    fontSize: 12.5,
    lineHeight: 19,
  },
});

export default SevaScreen;
