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
  } = useAppSettings();

  if (loading) {
    return (
      <View style={[styles.centerState, { backgroundColor: theme.background }]}>
        <ActivityIndicator size="large" color={accentColorHex} />
        <Text style={[styles.loadingText, { color: theme.subtext }]}>
          Loading settings...
        </Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.background }]}
      contentContainerStyle={styles.contentContainer}
    >
      <View style={[styles.heroCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.heroTitle, { color: theme.text }]}>Settings</Text>
        <Text style={[styles.heroSubtitle, { color: theme.subtext }]}>
          Control your app appearance, preferences, and app information.
        </Text>
      </View>

      <View style={[styles.sectionCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>Basic</Text>

        <View style={styles.settingRow}>
          <View style={styles.settingTextBlock}>
            <Text style={[styles.settingLabel, { color: theme.text }]}>Dark mode</Text>
            <Text style={[styles.settingHint, { color: theme.subtext }]}>
              Toggle app appearance preference
            </Text>
          </View>
          <Switch value={settings.darkMode} onValueChange={setDarkMode} />
        </View>

        <View style={[styles.divider, { backgroundColor: theme.border }]} />

        <Text style={[styles.settingLabel, { color: theme.text }]}>App theme / color</Text>
        <Text style={[styles.settingHint, { color: theme.subtext }]}>
          Choose your preferred accent color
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

        <Text style={[styles.settingLabel, { color: theme.text }]}>Language</Text>
        <Text style={[styles.settingHint, { color: theme.subtext }]}>
          Choose your app language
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
        <Text style={[styles.sectionTitle, { color: theme.text }]}>Disclaimer</Text>
        <Text style={[styles.infoText, { color: theme.subtext }]}>
          This app is for educational and informational purposes only. It does not
          provide investment advice, recommendations, or guarantees of future
          performance. Users should do their own research and use independent
          judgment before making any financial decisions.
        </Text>
      </View>

      <View style={[styles.sectionCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>About app</Text>
        <Text style={[styles.infoText, { color: theme.subtext }]}>
          This app is designed to help beginners explore stocks, understand market
          themes, and learn about investing concepts in simple language. The goal is
          to make stock discovery and market education easier to understand without
          overwhelming users with jargon.
        </Text>
      </View>

      <View style={[styles.sectionCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>Version info</Text>

        <View style={styles.versionRow}>
          <Text style={[styles.versionLabel, { color: theme.text }]}>App version</Text>
          <Text style={[styles.versionValue, { color: theme.subtext }]}>0.1.0</Text>
        </View>

        <View style={[styles.divider, { backgroundColor: theme.border }]} />

        <View style={styles.versionRow}>
          <Text style={[styles.versionLabel, { color: theme.text }]}>Build stage</Text>
          <Text style={[styles.versionValue, { color: theme.subtext }]}>MVP / Testing</Text>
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
    paddingBottom: 28,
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