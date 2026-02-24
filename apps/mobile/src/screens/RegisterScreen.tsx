import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing, typography, radii } from '../theme/tokens';

interface RegisterScreenProps {
  onRegister: (username: string, email: string, password: string) => Promise<void>;
  onNavigateLogin: () => void;
}

function calculateAge(dateOfBirth: string): number {
  const dob = new Date(dateOfBirth);
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const monthDiff = today.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
    age--;
  }
  return age;
}

export default function RegisterScreen({ onRegister, onNavigateLogin }: RegisterScreenProps) {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [loading, setLoading] = useState(false);
  const [ageWarning, setAgeWarning] = useState('');

  const handleDobChange = (text: string) => {
    setDateOfBirth(text);
    setAgeWarning('');
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (dateRegex.test(text)) {
      const age = calculateAge(text);
      if (age < 13) {
        setAgeWarning('You must be at least 13 years old to use VenueVue.');
      } else if (age >= 13 && age < 18) {
        setAgeWarning('Users aged 13-17 require guardian consent to use VenueVue.');
      }
    }
  };

  const handleRegister = async () => {
    if (!username.trim() || !email.trim() || !password.trim() || !dateOfBirth.trim()) {
      Alert.alert('Error', 'Please fill in all fields including date of birth');
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert('Error', 'Passwords do not match');
      return;
    }
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(dateOfBirth)) {
      Alert.alert('Error', 'Please enter date of birth in YYYY-MM-DD format');
      return;
    }
    const age = calculateAge(dateOfBirth);
    if (age < 13) {
      Alert.alert('Age Restriction', 'You must be at least 13 years old to create an account.');
      return;
    }
    setLoading(true);
    try {
      await onRegister(username.trim(), email.trim(), password.trim());
    } catch (err: any) {
      Alert.alert('Registration Failed', err?.message || 'Could not create account');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView style={styles.inner} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Text style={styles.brand}>VenueVue</Text>
            <Text style={styles.tagline}>Create your account</Text>
          </View>

          <View style={styles.form}>
            <TextInput style={styles.input} placeholder="Username" placeholderTextColor={colors.text.muted} value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} />
            <TextInput style={styles.input} placeholder="Email" placeholderTextColor={colors.text.muted} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
            <TextInput
              style={styles.input}
              placeholder="Date of Birth (YYYY-MM-DD)"
              placeholderTextColor={colors.text.muted}
              value={dateOfBirth}
              onChangeText={handleDobChange}
              autoCapitalize="none"
              keyboardType="numbers-and-punctuation"
              maxLength={10}
            />
            {ageWarning !== '' && (
              <Text style={[styles.ageWarning, calculateAge(dateOfBirth) < 13 ? styles.ageError : styles.ageNotice]}>
                {ageWarning}
              </Text>
            )}
            <TextInput style={styles.input} placeholder="Password" placeholderTextColor={colors.text.muted} value={password} onChangeText={setPassword} secureTextEntry />
            <TextInput style={styles.input} placeholder="Confirm Password" placeholderTextColor={colors.text.muted} value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry />
            <TouchableOpacity style={styles.registerBtn} onPress={handleRegister} disabled={loading}>
              {loading ? <ActivityIndicator color="#000" /> : <Text style={styles.registerBtnText}>Create Account</Text>}
            </TouchableOpacity>
          </View>

          <TouchableOpacity onPress={onNavigateLogin} style={styles.loginLink}>
            <Text style={styles.loginText}>Already have an account? <Text style={styles.loginHighlight}>Sign In</Text></Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  inner: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: spacing.xl },
  header: { alignItems: 'center', marginBottom: spacing.xxxl },
  brand: { fontSize: typography.fontSize['4xl'], fontWeight: '800', color: colors.neon.cyan, letterSpacing: 2 },
  tagline: { fontSize: typography.fontSize.base, color: colors.text.secondary, marginTop: spacing.sm },
  form: { gap: spacing.md },
  input: {
    backgroundColor: colors.surface.primary,
    borderWidth: 1, borderColor: colors.border.soft,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg, paddingVertical: spacing.md + 2,
    color: colors.text.primary, fontSize: typography.fontSize.base,
  },
  registerBtn: { backgroundColor: colors.neon.cyan, borderRadius: radii.full, paddingVertical: spacing.md + 2, alignItems: 'center', marginTop: spacing.sm },
  registerBtnText: { color: '#000', fontSize: typography.fontSize.base, fontWeight: '700' },
  loginLink: { alignItems: 'center', marginTop: spacing.xxl, marginBottom: spacing.xxxl },
  loginText: { color: colors.text.secondary, fontSize: typography.fontSize.sm },
  loginHighlight: { color: colors.neon.cyan, fontWeight: '600' },
  ageWarning: { fontSize: typography.fontSize.xs, paddingHorizontal: spacing.xs, marginTop: -spacing.xs },
  ageError: { color: colors.status.error },
  ageNotice: { color: colors.status.warning },
});
