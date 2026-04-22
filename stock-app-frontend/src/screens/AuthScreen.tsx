import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { useAppSettings } from '../context/SettingsContext';

export default function AuthScreen() {
  const { signIn, signUp } = useAuth();
  const { theme, accentColorHex, isTraditionalChinese, t } = useAppSettings();
  const insets = useSafeAreaInsets();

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
        setMessage(
          isTraditionalChinese
            ? '帳戶已建立。如需要確認，請檢查你的電郵。'
            : 'Account created. Check your email if confirmation is required.'
        );
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.background,
          paddingTop: Math.max(insets.top, 20),
          paddingBottom: Math.max(insets.bottom, 20),
        },
      ]}
    >
      <View
        style={[
          styles.card,
          { backgroundColor: theme.card, borderColor: theme.border },
        ]}
      >
        <Text style={[styles.title, { color: theme.text }]}>
          {mode === 'login' ? t('login') : t('createAccount')}
        </Text>
        <Text style={[styles.subtitle, { color: theme.subtext }]}>
          {isTraditionalChinese
            ? '登入後即可將自選股和設定儲存到你的帳戶。'
            : 'Sign in to save your watchlist and settings to your account later.'}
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
          placeholder={t('email')}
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
          placeholder={t('password')}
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
                {mode === 'login' ? t('login') : t('signUp')}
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
              ? isTraditionalChinese
                ? '還沒有帳戶？立即註冊'
                : 'Need an account? Sign up'
              : isTraditionalChinese
              ? '已經有帳戶？立即登入'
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
