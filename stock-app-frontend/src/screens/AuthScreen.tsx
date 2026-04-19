import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useAppSettings } from '../context/SettingsContext';

export default function AuthScreen() {
  const { signIn, signUp } = useAuth();
  const { theme, accentColorHex } = useAppSettings();

  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit() {
    try {
      setLoading(true);
      setMessage(null);

      const result =
        mode === 'login'
          ? await signIn(email.trim(), password)
          : await signUp(email.trim(), password);

      if (result.error) {
        setMessage(result.error);
        return;
      }

      if (mode === 'signup') {
        setMessage('Account created. Check your email if confirmation is required.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View
        style={[
          styles.card,
          { backgroundColor: theme.card, borderColor: theme.border },
        ]}
      >
        <Text style={[styles.title, { color: theme.text }]}>
          {mode === 'login' ? 'Login' : 'Create account'}
        </Text>
        <Text style={[styles.subtitle, { color: theme.subtext }]}>
          Sign in to save your watchlist and settings to your account later.
        </Text>

        <TextInput
          style={[
            styles.input,
            {
              backgroundColor: theme.card,
              borderColor: theme.border,
              color: theme.text,
            },
          ]}
          placeholder="Email"
          placeholderTextColor={theme.subtext}
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />

        <TextInput
          style={[
            styles.input,
            {
              backgroundColor: theme.card,
              borderColor: theme.border,
              color: theme.text,
            },
          ]}
          placeholder="Password"
          placeholderTextColor={theme.subtext}
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />

        <Pressable
          style={[styles.primaryButton, { backgroundColor: accentColorHex }]}
          onPress={handleSubmit}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text style={styles.primaryButtonText}>
              {mode === 'login' ? 'Login' : 'Sign up'}
            </Text>
          )}
        </Pressable>

        {message ? (
          <Text style={[styles.message, { color: theme.subtext }]}>{message}</Text>
        ) : null}

        <Pressable
          style={styles.secondaryButton}
          onPress={() => setMode(mode === 'login' ? 'signup' : 'login')}
        >
          <Text style={[styles.secondaryButtonText, { color: accentColorHex }]}>
            {mode === 'login'
              ? 'Need an account? Sign up'
              : 'Already have an account? Login'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: 18,
  },
  card: {
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
  },
  subtitle: {
    marginTop: 8,
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 18,
  },
  input: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    marginBottom: 12,
  },
  primaryButton: {
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: 'center',
    marginTop: 6,
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  message: {
    marginTop: 12,
    fontSize: 14,
    lineHeight: 20,
  },
  secondaryButton: {
    marginTop: 14,
    alignItems: 'center',
  },
  secondaryButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
});