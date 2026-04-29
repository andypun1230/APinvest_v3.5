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
import { API_BASE_URL } from '../config';

type AuthUiMode = 'login' | 'signup';

type AuthActionResult = {
  error?: boolean;
  code?: string;
  status?: number;
  message?: string;
};

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function getFriendlyAuthMessage(
  mode: AuthUiMode,
  errorCode: string | undefined,
  errorStatus: number | undefined,
  errorMessage: string | undefined,
  isTraditionalChinese: boolean
) {
  const raw = `${errorCode || ''} ${errorMessage || ''}`.toLowerCase();
  const normalizedCode = String(errorCode || '').toLowerCase();
  const loginFallback = isTraditionalChinese
    ? '暫時無法登入，請稍後再試。'
    : 'Unable to log in right now. Please try again.';
  const signupFallback = isTraditionalChinese
    ? '暫時無法建立帳戶，請稍後再試。'
    : 'Unable to create account right now. Please try again.';

  if (
    raw.includes('invalid login credentials') ||
    raw.includes('invalid_credentials') ||
    raw.includes('invalid login') ||
    raw.includes('wrong password') ||
    (mode === 'login' && (normalizedCode === '400' || errorStatus === 400))
  ) {
    return isTraditionalChinese ? '電郵或密碼不正確。' : 'Email or password is incorrect.';
  }

  if (raw.includes('email not confirmed') || raw.includes('email_not_confirmed')) {
    return isTraditionalChinese ? '請先確認電郵後再登入。' : 'Please confirm your email before logging in.';
  }

  if (
    raw.includes('already registered') ||
    raw.includes('already exists') ||
    raw.includes('email_exists') ||
    raw.includes('user already registered') ||
    raw.includes('email address is already registered') ||
    raw.includes('a user with this email address has already been registered')
  ) {
    return isTraditionalChinese
      ? '此電郵已註冊帳戶，請直接登入。'
      : 'An account with this email already exists. Please log in instead.';
  }

  if (
    raw.includes('unable to validate email address') ||
    raw.includes('invalid email') ||
    raw.includes('email address is invalid')
  ) {
    return isTraditionalChinese ? '請輸入有效的電郵地址。' : 'Please enter a valid email address.';
  }

  if (
    raw.includes('password should be at least') ||
    raw.includes('password must be at least') ||
    raw.includes('password must contain') ||
    raw.includes('weak password') ||
    raw.includes('password is too short') ||
    (mode === 'signup' && raw.includes('password'))
  ) {
    return isTraditionalChinese ? '密碼至少需要 6 個字元。' : 'Password must be at least 6 characters.';
  }

  if (
    raw.includes('network') ||
    raw.includes('fetch') ||
    raw.includes('failed to fetch') ||
    raw.includes('timeout')
  ) {
    return mode === 'login' ? loginFallback : signupFallback;
  }

  return mode === 'login'
    ? isTraditionalChinese
      ? '電郵或密碼不正確。'
      : 'Email or password is incorrect.'
    : signupFallback;
}

export default function AuthScreen() {
  const { signIn, signUp } = useAuth();
  const { theme, accentColorHex, isTraditionalChinese, t } = useAppSettings();
  const insets = useSafeAreaInsets();

  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function getValidationMessage(nextMode: AuthUiMode, nextEmail: string, nextPassword: string) {
    if (!nextEmail) {
      return isTraditionalChinese ? '請輸入電郵。' : 'Please enter your email.';
    }

    if (!isValidEmail(nextEmail)) {
      return isTraditionalChinese ? '請輸入有效的電郵地址。' : 'Please enter a valid email address.';
    }

    if (!nextPassword) {
      return isTraditionalChinese ? '請輸入密碼。' : 'Please enter your password.';
    }

    if (nextMode === 'signup' && nextPassword.length < 6) {
      return isTraditionalChinese ? '密碼至少需要 6 個字元。' : 'Password must be at least 6 characters.';
    }

    return null;
  }

  function getAuthFallback(nextMode: AuthUiMode) {
    return getFriendlyAuthMessage(nextMode, undefined, undefined, undefined, isTraditionalChinese);
  }

  function sanitizeAuthUiMessage(nextMode: AuthUiMode, nextMessage: string) {
    const lower = nextMessage.toLowerCase();
    const looksTechnical =
      lower.includes('authapierror') ||
      lower.includes('[object object]') ||
      lower.includes('signinerror') ||
      lower.includes('signup error') ||
      lower.includes('supabase') ||
      lower.includes('stack trace') ||
      lower.includes(' at ') ||
      lower.includes('error:') ||
      lower.includes('error ') ||
      lower.includes('exception');

    return looksTechnical ? getAuthFallback(nextMode) : nextMessage;
  }

  function showAuthMessage(nextMessage: string, nextMode: AuthUiMode = mode) {
    setMessage(sanitizeAuthUiMessage(nextMode, nextMessage));
  }

  async function checkEmailExists(nextEmail: string) {
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/auth/check-email?email=${encodeURIComponent(nextEmail)}`
      );

      if (!response.ok) {
        return false;
      }

      const payload = await response.json();
      return payload?.exists === true;
    } catch (_error) {
      return false;
    }
  }

  async function handleSubmit() {
    const trimmedEmail = email.trim();
    const validationMessage = getValidationMessage(mode, trimmedEmail, password);

    setMessage(null);

    if (validationMessage) {
      showAuthMessage(validationMessage);
      return;
    }

    try {
      setLoading(true);

      if (mode === 'signup') {
        const emailExists = await checkEmailExists(trimmedEmail);

        if (emailExists) {
          showAuthMessage(
            getFriendlyAuthMessage(mode, 'email_exists', undefined, undefined, isTraditionalChinese)
          );
          return;
        }
      }

      const result =
        mode === 'login'
          ? await signIn(trimmedEmail, password)
          : await signUp(trimmedEmail, password);

      if (result.error) {
        showAuthMessage(
          getFriendlyAuthMessage(mode, result.code, result.status, result.message, isTraditionalChinese)
        );
        return;
      }

      if (mode === 'signup') {
        showAuthMessage(
          isTraditionalChinese
            ? '帳戶已建立。請到電郵確認帳戶，然後返回 APinvest 登入。'
            : 'Account created. Please check your email to confirm your account, then return to APinvest and log in.'
        );
      }
    } catch (_error) {
      showAuthMessage(getAuthFallback(mode));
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
          onChangeText={(value) => {
            setEmail(value);
            if (message) {
              setMessage(null);
            }
          }}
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
          onChangeText={(value) => {
            setPassword(value);
            if (message) {
              setMessage(null);
            }
          }}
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
          onPress={() => {
            setMode(mode === 'login' ? 'signup' : 'login');
            setMessage(null);
          }}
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
