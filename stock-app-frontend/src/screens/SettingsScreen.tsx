import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Switch,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppSettings } from '../context/SettingsContext';

const colorOptions = [
  { key: 'blue', hex: '#2563eb' },
  { key: 'green', hex: '#16a34a' },
  { key: 'purple', hex: '#7c3aed' },
  { key: 'red', hex: '#ef4444' },
];

const languageOptions = ['English', '繁體中文'];

export default function SettingsScreen() {
  const {
    settings,
    loading,
    setDarkMode,
    setAccentColor,
    setLanguage,
    theme,
    accentColorHex,
    t,
    isTraditionalChinese,
  } = useAppSettings();
  const insets = useSafeAreaInsets();
  const tabBarClearance = Math.max(insets.bottom, 10) + 64 + 18;

  if (loading) {
    return (
      <View
        style={[
          styles.centerState,
          {
            backgroundColor: theme.background,
            paddingTop: 18,
            paddingBottom: Math.max(insets.bottom, 20),
          },
        ]}
      >
        <ActivityIndicator size="large" color={accentColorHex} />
        <Text style={[styles.loadingText, { color: theme.subtext }]}>
          {t('loading')}
        </Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.background }]}
      contentContainerStyle={[
        styles.contentContainer,
        { paddingBottom: tabBarClearance + 24 },
      ]}
      scrollIndicatorInsets={{ bottom: tabBarClearance }}
    >
      <View style={[styles.heroCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.heroTitle, { color: theme.text }]}>{t('settings')}</Text>
        <Text style={[styles.heroSubtitle, { color: theme.subtext }]}>
          {t('settingsSubtitle')}
        </Text>
      </View>

      <View style={[styles.sectionCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('settingsBasic')}</Text>

        <View style={styles.settingRow}>
          <View style={styles.settingTextBlock}>
            <Text style={[styles.settingLabel, { color: theme.text }]}>{t('darkMode')}</Text>
            <Text style={[styles.settingHint, { color: theme.subtext }]}>
              {t('darkModeHint')}
            </Text>
          </View>
          <Switch value={settings.darkMode} onValueChange={setDarkMode} />
        </View>

        <View style={[styles.divider, { backgroundColor: theme.border }]} />

        <Text style={[styles.settingLabel, { color: theme.text }]}>{t('appThemeColor')}</Text>
        <Text style={[styles.settingHint, { color: theme.subtext }]}>
          {t('appThemeColorHint')}
        </Text>

        <View style={styles.colorRow}>
          {colorOptions.map((item) => (
            <Pressable
              key={item.key}
              style={[
                styles.colorDot,
                { backgroundColor: item.hex },
                settings.accentColor === item.key && styles.selectedColorDot,
              ]}
              onPress={() => setAccentColor(item.key)}
            />
          ))}
        </View>

        <View style={[styles.divider, { backgroundColor: theme.border }]} />

        <Text style={[styles.settingLabel, { color: theme.text }]}>{t('language')}</Text>
        <Text style={[styles.settingHint, { color: theme.subtext }]}>
          {t('languageHint')}
        </Text>

        <View style={styles.optionWrap}>
          {languageOptions.map((lang) => (
            <Pressable
              key={lang}
              style={[
                styles.optionChip,
                {
                  backgroundColor:
                    settings.language === lang ? accentColorHex : theme.background,
                  borderColor:
                    settings.language === lang ? accentColorHex : theme.border,
                },
              ]}
              onPress={() => setLanguage(lang)}
            >
              <Text
                style={[
                  styles.optionChipText,
                  { color: settings.language === lang ? '#ffffff' : theme.text },
                ]}
              >
                {lang}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={[styles.sectionCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          {isTraditionalChinese ? '免責聲明' : 'Disclaimer'}
        </Text>
        <Text style={[styles.infoText, { color: theme.subtext }]}>
          {isTraditionalChinese
            ? '本應用程式僅供教學及資訊用途，並不提供投資建議、推薦或對未來表現作出保證。使用者在作出任何財務決定前，應自行研究並作出獨立判斷。'
            : 'This app is for educational and informational purposes only. It does not provide investment advice, recommendations, or guarantees of future performance. Users should do their own research and use independent judgment before making any financial decisions.'}
        </Text>
      </View>

      <View style={[styles.sectionCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          {isTraditionalChinese ? '關於應用程式' : 'About app'}
        </Text>
        <Text style={[styles.infoText, { color: theme.subtext }]}>
          {isTraditionalChinese
            ? '此應用程式旨在幫助初學者探索股票、了解市場主題，並以簡單語言學習投資概念。目標是在不堆砌術語的情況下，讓股票發掘和市場教育更容易理解。'
            : 'This app is designed to help beginners explore stocks, understand market themes, and learn about investing concepts in simple language. The goal is to make stock discovery and market education easier to understand without overwhelming users with jargon.'}
        </Text>
      </View>

      <View style={[styles.sectionCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          {isTraditionalChinese ? '版本資訊' : 'Version info'}
        </Text>

        <View style={styles.versionRow}>
          <Text style={[styles.versionLabel, { color: theme.text }]}>
            {isTraditionalChinese ? '應用版本' : 'App version'}
          </Text>
          <Text style={[styles.versionValue, { color: theme.subtext }]}>3.6.0</Text>
        </View>

        <View style={[styles.divider, { backgroundColor: theme.border }]} />

        <View style={styles.versionRow}>
          <Text style={[styles.versionLabel, { color: theme.text }]}>
            {isTraditionalChinese ? '開發階段' : 'Improve stage'}
          </Text>
          <Text style={[styles.versionValue, { color: theme.subtext }]}>
            {isTraditionalChinese ? 'MVP / 測試中' : 'MVP / Testing'}
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  contentContainer: {
    padding: 18,
  },
  centerState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
  },
  heroCard: {
    borderRadius: 22,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: '800',
  },
  heroSubtitle: {
    marginTop: 8,
    fontSize: 14,
    lineHeight: 21,
  },
  sectionCard: {
    borderRadius: 22,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 16,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  settingTextBlock: {
    flex: 1,
    paddingRight: 12,
  },
  settingLabel: {
    fontSize: 16,
    fontWeight: '700',
  },
  settingHint: {
    marginTop: 4,
    fontSize: 13,
    lineHeight: 18,
  },
  divider: {
    height: 1,
    marginVertical: 18,
  },
  colorRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
  },
  colorDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  selectedColorDot: {
    borderColor: '#111827',
  },
  optionWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 12,
  },
  optionChip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
  },
  optionChipText: {
    fontWeight: '700',
    fontSize: 13,
  },
  infoText: {
    fontSize: 14,
    lineHeight: 22,
  },
  versionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  versionLabel: {
    fontSize: 15,
    fontWeight: '700',
  },
  versionValue: {
    fontSize: 14,
  },
});
