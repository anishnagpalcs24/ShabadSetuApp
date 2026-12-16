import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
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
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);
  const [resultModalVisible, setResultModalVisible] = useState(false);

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
      });

      if (!order?.keyId || !order?.orderId) {
        throw new SevaApiError(
          'Online Seva contributions are temporarily unavailable. Please try again soon.',
          'NOT_CONFIGURED',
        );
      }

      const checkoutOptions = {
        description: `ShabadSetu Seva (₹${formatIndianRupees(
          effectiveAmount,
        )})`,
        currency: order.currency || 'INR',
        key: order.keyId,
        amount: String(order.amount),
        order_id: order.orderId,
        name: 'ShabadSetu',
        theme: {
          color: isDark ? colors.surface : colors.primary,
          backdrop_color: colors.background,
        },
        notes: {
          type: 'one_time',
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
        title: 'Seva Contribution Received',
        amountRupees: effectiveAmount,
        paymentId:
          verified?.paymentId || paymentData?.razorpay_payment_id || '',
        orderId: verified?.orderId || order.orderId,
        timestamp: new Date().toLocaleString('en-IN', {
          dateStyle: 'medium',
          timeStyle: 'short',
        }),
        text: `Waheguru Ji Ka Khalsa, Waheguru Ji Ki Fateh. Thank you for your ₹${formatIndianRupees(
          effectiveAmount,
        )} Seva.`,
      });
      setResultModalVisible(true);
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
          title: 'Contribution Cancelled',
          text: 'No amount was charged. You can contribute whenever you are ready.',
        });
      } else if (error instanceof SevaApiError) {
        const isNotConfigured = error.code === 'NOT_CONFIGURED';
        setStatusMessage({
          type: isNotConfigured ? 'info' : 'error',
          title: isNotConfigured
            ? 'Temporarily Unavailable'
            : 'Contribution Could Not Be Verified',
          amountRupees: effectiveAmount,
          text: error.message,
        });
        if (!isNotConfigured) {
          setResultModalVisible(true);
        }
      } else {
        setStatusMessage({
          type: 'error',
          title: 'Payment Not Completed',
          amountRupees: effectiveAmount,
          text: 'Your Seva contribution could not be processed. If any amount was debited, it will be automatically refunded by your bank.',
        });
        setResultModalVisible(true);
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

          {/* 4. PROMINENT RAZORPAY DONATE BUTTON */}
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
            <Pressable
              testID="seva-status-banner"
              accessibilityRole={
                statusMessage.type === 'info' ? 'text' : 'button'
              }
              onPress={() => {
                if (statusMessage.type !== 'info') {
                  setResultModalVisible(true);
                }
              }}
              style={[
                styles.statusCard,
                {
                  backgroundColor:
                    statusMessage.type === 'error'
                      ? colors.errorSoft
                      : innerSurface,
                  borderColor:
                    statusMessage.type === 'success'
                      ? isDark
                        ? 'rgba(52, 198, 154, 0.35)'
                        : 'rgba(38, 115, 75, 0.28)'
                      : statusMessage.type === 'error'
                      ? isDark
                        ? 'rgba(240, 113, 113, 0.38)'
                        : 'rgba(185, 74, 66, 0.28)'
                      : colors.borderSubtle || colors.border,
                },
              ]}
            >
              <View
                style={[
                  styles.statusIconCircle,
                  {
                    backgroundColor:
                      statusMessage.type === 'success'
                        ? isDark
                          ? 'rgba(52, 198, 154, 0.16)'
                          : 'rgba(38, 115, 75, 0.12)'
                        : statusMessage.type === 'error'
                        ? isDark
                          ? 'rgba(240, 113, 113, 0.18)'
                          : 'rgba(185, 74, 66, 0.14)'
                        : colors.iconBgSoft || colors.surface,
                  },
                ]}
              >
                {statusMessage.type === 'success' ? (
                  <IconCheck size={16} color={colors.success} />
                ) : statusMessage.type === 'error' ? (
                  <IconClose size={14} color={colors.error} />
                ) : (
                  <IconHeart size={14} color={colors.muted} />
                )}
              </View>

              <View style={styles.statusBody}>
                <Text
                  style={[
                    styles.statusTitle,
                    {
                      color:
                        statusMessage.type === 'error'
                          ? colors.error
                          : colors.heading || colors.text,
                    },
                  ]}
                >
                  {statusMessage.title ||
                    (statusMessage.type === 'success'
                      ? 'Seva Contribution Received'
                      : 'Status')}
                </Text>
                <Text
                  style={[
                    styles.statusSubtext,
                    { color: colors.textSecondary },
                  ]}
                >
                  {statusMessage.type === 'success' && statusMessage.paymentId
                    ? `₹${formatIndianRupees(statusMessage.amountRupees)} verified · Ref ${statusMessage.paymentId}`
                    : statusMessage.text}
                </Text>
              </View>

              {statusMessage.type !== 'info' ? (
                <Text
                  style={[
                    styles.statusActionLink,
                    {
                      color:
                        statusMessage.type === 'error'
                          ? colors.error
                          : colors.primary,
                    },
                  ]}
                >
                  {statusMessage.type === 'success' ? 'Receipt' : 'Details'}
                </Text>
              ) : null}
            </Pressable>
          )}

          {/* 5. THANK-YOU MESSAGE */}
          <Text
            style={[styles.thankYouNote, { color: colors.textSecondary }]}
          >
            Powered securely by Razorpay.{'\n'}Thank you for your generous
            support.
          </Text>
        </View>

        {/* 6. OTHER WAYS TO DO SEVA */}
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

        {/* 7. BOTTOM: WHERE YOUR SEVA GOES */}
        <View
          style={[
            styles.disclosureBlock,
            {
              backgroundColor: colors.surface_2,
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

      {/* PAYMENT RESULT RECEIPT / STATUS DIALOG */}
      <Modal
        visible={Boolean(resultModalVisible && statusMessage && statusMessage.type !== 'info')}
        transparent
        animationType="fade"
        onRequestClose={() => setResultModalVisible(false)}
      >
        <View
          style={[
            styles.modalBackdrop,
            { backgroundColor: colors.dialogBackdrop || 'rgba(3, 14, 31, 0.78)' },
          ]}
        >
          <View
            testID="seva-result-modal"
            style={[
              styles.receiptCard,
              lightElevation,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <View
              style={[
                styles.receiptHalo,
                {
                  backgroundColor:
                    statusMessage?.type === 'success'
                      ? isDark
                        ? 'rgba(52, 198, 154, 0.16)'
                        : 'rgba(38, 115, 75, 0.12)'
                      : isDark
                      ? 'rgba(240, 113, 113, 0.18)'
                      : 'rgba(185, 74, 66, 0.14)',
                },
              ]}
            >
              {statusMessage?.type === 'success' ? (
                <IconCheck size={28} color={colors.success} />
              ) : (
                <IconClose size={24} color={colors.error} />
              )}
            </View>

            <Text style={[styles.receiptTitle, { color: colors.heading }]}>
              {statusMessage?.type === 'success'
                ? 'Seva Contribution Received'
                : statusMessage?.title || 'Payment Not Completed'}
            </Text>

            {statusMessage?.amountRupees ? (
              <Text
                style={[
                  styles.receiptAmount,
                  {
                    color:
                      statusMessage.type === 'success'
                        ? colors.success
                        : colors.heading,
                  },
                ]}
              >
                ₹{formatIndianRupees(statusMessage.amountRupees)}
              </Text>
            ) : null}

            <Text
              style={[
                styles.receiptGreeting,
                { color: colors.textSecondary },
              ]}
            >
              {statusMessage?.text}
            </Text>

            {statusMessage?.type === 'success' && statusMessage?.paymentId ? (
              <View
                style={[
                  styles.receiptDetailsBox,
                  {
                    backgroundColor: innerSurface,
                    borderColor: colors.borderSubtle || colors.border,
                  },
                ]}
              >
                <View style={styles.receiptDetailRow}>
                  <Text
                    style={[styles.receiptDetailLabel, { color: colors.muted }]}
                  >
                    Status
                  </Text>
                  <Text
                    style={[
                      styles.receiptDetailValue,
                      { color: colors.success },
                    ]}
                  >
                    Verified
                  </Text>
                </View>

                <View style={styles.receiptDetailRow}>
                  <Text
                    style={[styles.receiptDetailLabel, { color: colors.muted }]}
                  >
                    Reference ID
                  </Text>
                  <Text
                    selectable
                    style={[styles.receiptDetailValue, { color: colors.text }]}
                  >
                    {statusMessage.paymentId}
                  </Text>
                </View>

                {statusMessage.timestamp ? (
                  <View style={styles.receiptDetailRow}>
                    <Text
                      style={[styles.receiptDetailLabel, { color: colors.muted }]}
                    >
                      Date
                    </Text>
                    <Text
                      style={[
                        styles.receiptDetailValue,
                        { color: colors.textSecondary },
                      ]}
                    >
                      {statusMessage.timestamp}
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : null}

            <View style={styles.receiptActions}>
              {statusMessage?.type === 'error' ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setResultModalVisible(false);
                    handleDonate();
                  }}
                  style={({ pressed }) => [
                    styles.receiptPrimaryBtn,
                    {
                      backgroundColor: colors.primary,
                      opacity: pressed ? 0.86 : 1,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.receiptPrimaryBtnText,
                      { color: colors.onPrimary },
                    ]}
                  >
                    Try Again
                  </Text>
                </Pressable>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setResultModalVisible(false)}
                  style={({ pressed }) => [
                    styles.receiptPrimaryBtn,
                    {
                      backgroundColor: colors.primary,
                      opacity: pressed ? 0.86 : 1,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.receiptPrimaryBtnText,
                      { color: colors.onPrimary },
                    ]}
                  >
                    Done
                  </Text>
                </Pressable>
              )}

              {statusMessage?.type === 'error' ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setResultModalVisible(false)}
                  style={styles.receiptSecondaryBtn}
                >
                  <Text
                    style={[
                      styles.receiptSecondaryBtnText,
                      { color: colors.muted },
                    ]}
                  >
                    Dismiss
                  </Text>
                </Pressable>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  onPress={handleShareApp}
                  style={styles.receiptSecondaryBtn}
                >
                  <Text
                    style={[
                      styles.receiptSecondaryBtnText,
                      { color: isDark ? colors.accent : colors.primary },
                    ]}
                  >
                    Share ShabadSetu
                  </Text>
                </Pressable>
              )}
            </View>
          </View>
        </View>
      </Modal>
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
  statusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    borderRadius: RADII.lg,
    borderWidth: 1,
  },
  statusIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusBody: {
    flex: 1,
    gap: 2,
  },
  statusTitle: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 13.5,
  },
  statusSubtext: {
    fontFamily: FONTS.uiRegular,
    fontSize: 12,
    lineHeight: 17,
  },
  statusActionLink: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12.5,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.lg,
  },
  receiptCard: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.xl,
    alignItems: 'center',
    gap: SPACING.md,
  },
  receiptHalo: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  receiptTitle: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 20,
    textAlign: 'center',
  },
  receiptAmount: {
    fontFamily: FONTS.uiBold,
    fontSize: 34,
    letterSpacing: -0.5,
  },
  receiptGreeting: {
    fontFamily: FONTS.uiRegular,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
  },
  receiptDetailsBox: {
    width: '100%',
    borderRadius: RADII.lg,
    borderWidth: 1,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 2,
    gap: 8,
  },
  receiptDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  receiptDetailLabel: {
    fontFamily: FONTS.uiMedium,
    fontSize: 12.5,
  },
  receiptDetailValue: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12.5,
  },
  receiptActions: {
    width: '100%',
    gap: SPACING.sm,
    marginTop: 4,
  },
  receiptPrimaryBtn: {
    width: '100%',
    borderRadius: RADII.full,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  receiptPrimaryBtnText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 15,
  },
  receiptSecondaryBtn: {
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  receiptSecondaryBtnText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 13.5,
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
