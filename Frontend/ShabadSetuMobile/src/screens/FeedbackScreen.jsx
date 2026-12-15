import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useUserPreferences } from '../context/UserPreferencesContext';
import { submitUserFeedback } from '../services/notificationsService';
import { FONTS, RADII, SPACING } from '../theme/tokens';

const CATEGORIES = [
  { id: 'feedback', label: 'General Feedback' },
  { id: 'bug', label: 'Bug Report' },
  { id: 'feature', label: 'Feature Request' },
  { id: 'support', label: 'Support Query' },
];

export const FeedbackScreen = () => {
  const { colors, isDark } = useUserPreferences();

  const [category, setCategory] = useState('feedback');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async () => {
    setStatusMessage('');
    setErrorMessage('');

    if (!subject.trim() || !message.trim()) {
      setErrorMessage('Please provide both a subject and details.');
      return;
    }

    setSubmitting(true);
    try {
      await submitUserFeedback({
        category,
        subject: subject.trim(),
        message: message.trim(),
        contactEmail: contactEmail.trim(),
      });
      setSubject('');
      setMessage('');
      setStatusMessage(
        'Thank you. Your feedback has been received by the ShabadSetu team.',
      );
    } catch {
      setErrorMessage(
        'We could not submit your feedback right now. Please check your connection and try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={[styles.heading, { color: colors.heading || colors.text }]}>
          Share Feedback or Request Support
        </Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Help us keep ShabadSetu peaceful, accurate, and dependable.
        </Text>

        <View style={styles.chipRow}>
          {CATEGORIES.map(cat => {
            const active = category === cat.id;
            return (
              <Pressable
                key={cat.id}
                accessibilityRole="button"
                onPress={() => setCategory(cat.id)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active
                      ? colors.primary
                      : colors.surface,
                    borderColor: active
                      ? colors.primary
                      : colors.borderSubtle || colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    {
                      color: active ? colors.onPrimary : colors.textSecondary,
                    },
                  ]}
                >
                  {cat.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: colors.text }]}>Subject</Text>
          <TextInput
            value={subject}
            onChangeText={setSubject}
            placeholder="Short summary..."
            placeholderTextColor={colors.textMuted}
            style={[
              styles.input,
              {
                backgroundColor: colors.surface,
                borderColor: colors.borderSubtle || colors.border,
                color: colors.text,
              },
            ]}
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: colors.text }]}>Details</Text>
          <TextInput
            value={message}
            onChangeText={setMessage}
            placeholder="Describe your feedback, suggestion, or issue..."
            placeholderTextColor={colors.textMuted}
            multiline
            numberOfLines={5}
            textAlignVertical="top"
            style={[
              styles.input,
              styles.textarea,
              {
                backgroundColor: colors.surface,
                borderColor: colors.borderSubtle || colors.border,
                color: colors.text,
              },
            ]}
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: colors.text }]}>
            Email (optional, for reply)
          </Text>
          <TextInput
            value={contactEmail}
            onChangeText={setContactEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            placeholder="you@example.com"
            placeholderTextColor={colors.textMuted}
            style={[
              styles.input,
              {
                backgroundColor: colors.surface,
                borderColor: colors.borderSubtle || colors.border,
                color: colors.text,
              },
            ]}
          />
        </View>

        {errorMessage ? (
          <Text style={[styles.feedbackText, { color: colors.error }]}>
            {errorMessage}
          </Text>
        ) : null}

        {statusMessage ? (
          <Text
            style={[
              styles.feedbackText,
              { color: isDark ? colors.accent : colors.primary },
            ]}
          >
            {statusMessage}
          </Text>
        ) : null}

        <Pressable
          accessibilityRole="button"
          disabled={submitting}
          onPress={handleSubmit}
          style={({ pressed }) => [
            styles.submitBtn,
            {
              backgroundColor: colors.primary,
              opacity: submitting ? 0.65 : pressed ? 0.88 : 1,
            },
          ]}
        >
          <Text style={[styles.submitText, { color: colors.onPrimary }]}>
            {submitting ? 'Submitting...' : 'Submit Feedback'}
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: {
    padding: SPACING.base,
    gap: SPACING.md,
  },
  heading: {
    fontFamily: FONTS.editorialSemiBold,
    fontSize: 22,
  },
  subtitle: {
    fontFamily: FONTS.uiRegular,
    fontSize: 13.5,
    lineHeight: 20,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  chip: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADII.full,
    borderWidth: 1,
  },
  chipText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 12.5,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 13,
  },
  input: {
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 2,
    fontFamily: FONTS.uiRegular,
    fontSize: 14,
  },
  textarea: {
    minHeight: 120,
  },
  feedbackText: {
    fontFamily: FONTS.uiMedium,
    fontSize: 13,
    lineHeight: 19,
  },
  submitBtn: {
    borderRadius: RADII.md,
    paddingVertical: SPACING.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.xs,
  },
  submitText: {
    fontFamily: FONTS.uiSemiBold,
    fontSize: 15,
  },
});

export default FeedbackScreen;
