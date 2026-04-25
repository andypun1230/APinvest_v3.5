import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { AppLanguage, translations, TranslationKey } from '../i18n/translations';
import AsyncStorage from '@react-native-async-storage/async-storage';

type AppSettings = {
  darkMode: boolean;
  accentColor: string;
  language: string;
};

type ThemeColors = {
  background: string;
  card: string;
  text: string;
  subtext: string;
  border: string;
};

type SettingsContextType = {
  settings: AppSettings;
  loading: boolean;
  theme: ThemeColors;
  accentColorHex: string;
  language: AppLanguage;
  isTraditionalChinese: boolean;
  t: (key: TranslationKey) => string;
  setDarkMode: (value: boolean) => void;
  setAccentColor: (value: string) => void;
  setLanguage: (value: string) => void;
};

const DEFAULT_SETTINGS: AppSettings = {
  darkMode: false,
  accentColor: 'blue',
  language: 'English',
};

const lightTheme: ThemeColors = {
  background: '#f4f7fb',
  card: '#ffffff',
  text: '#111827',
  subtext: '#6b7280',
  border: '#edf1f5',
};

const darkTheme: ThemeColors = {
  background: '#0f172a',
  card: '#1f2937',
  text: '#f9fafb',
  subtext: '#9ca3af',
  border: '#374151',
};

const accentMap: Record<string, string> = {
  blue: '#2563eb',
  green: '#16a34a',
  purple: '#7c3aed',
  red: '#ef4444',
};

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

const STORAGE_KEY = 'app_settings';
const SETTINGS_RESTORE_TIMEOUT_MS = 2_500;

function normalizeLanguage(value?: string | null): AppLanguage {
  if (value === '繁體中文' || value === 'Chinese') {
    return '繁體中文';
  }

  return 'English';
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      setTimeout(() => reject(new Error(`${label} timed out`)), timeoutMs);
    }),
  ]);
}

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    async function loadSettings() {
      try {
        const raw = await withTimeout(
          AsyncStorage.getItem(STORAGE_KEY),
          SETTINGS_RESTORE_TIMEOUT_MS,
          'settings restore'
        );

        if (!mounted) return;

        if (raw) {
          const parsed = JSON.parse(raw);
          setSettings({
            darkMode: parsed.darkMode ?? DEFAULT_SETTINGS.darkMode,
            accentColor: parsed.accentColor ?? DEFAULT_SETTINGS.accentColor,
            language: normalizeLanguage(parsed.language),
          });
        }
      } catch (e) {
        console.warn('Settings restore skipped; using defaults.', e);
        if (mounted) {
          setSettings(DEFAULT_SETTINGS);
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    loadSettings();

    return () => {
      mounted = false;
    };
  }, []);

  async function save(next: AppSettings) {
    try {
      setSettings(next);
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch (e) {
      console.warn('Failed to save settings', e);
    }
  }

  const theme = settings.darkMode ? darkTheme : lightTheme;
  const accentColorHex = accentMap[settings.accentColor] || '#2563eb';
  const language = normalizeLanguage(settings.language);
  const isTraditionalChinese = language === '繁體中文';

  const t = (key: TranslationKey) => {
    const lang = language;
    return translations[lang]?.[key] ?? key;
  };

  const value: SettingsContextType = useMemo(
    () => ({
      settings,
      loading,
      theme,
      accentColorHex,
      language,
      isTraditionalChinese,
      t,
      setDarkMode: (value: boolean) => save({ ...settings, darkMode: value }),
      setAccentColor: (value: string) => save({ ...settings, accentColor: value }),
      setLanguage: (value: string) => save({ ...settings, language: normalizeLanguage(value) }),
    }),
    [settings, loading, theme, accentColorHex, language, isTraditionalChinese]
  );

  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useAppSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error('useAppSettings must be used inside SettingsProvider');
  }
  return ctx;
}
