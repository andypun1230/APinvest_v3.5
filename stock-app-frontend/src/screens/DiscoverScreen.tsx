import { API_BASE_URL } from '../config';
import React, { useEffect, useState } from 'react';
import { useAppSettings } from '../context/SettingsContext';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  ScrollView,
  Pressable,
} from 'react-native';
import axios from 'axios';

const themes = ['ai', 'semis', 'defense', 'dividend', 'etf', 'ev'];

type DiscoverResult = {
  ticker: string;
  name?: string;
  reason: string;
  explanation: string;
  price?: number;
  changePercent?: number;
};

type ThemeDetailResponse = {
  theme: string;
  stocks: string[];
  industryGroups: string[];
};

export default function DiscoverScreen({ navigation }: any) {
  const { theme, accentColorHex } = useAppSettings();
  const [risk, setRisk] = useState<'low' | 'medium' | 'high'>('medium');
  const [selectedTheme, setSelectedTheme] = useState<string>('ai');
  const [industryGroups, setIndustryGroups] = useState<string[]>([]);
  const [selectedGroups, setSelectedGroups] = useState<string[]>([]);
  const [results, setResults] = useState<DiscoverResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [groupsLoading, setGroupsLoading] = useState(false);

  useEffect(() => {
    async function fetchGroups() {
      try {
        setGroupsLoading(true);
        setSelectedGroups([]);
        const res = await axios.get<ThemeDetailResponse>(
          `${API_BASE_URL}/api/themes/${selectedTheme}`
        );
        setIndustryGroups(res.data?.industryGroups || []);
      } catch (e) {
        console.warn(e);
        setIndustryGroups([]);
      } finally {
        setGroupsLoading(false);
      }
    }

    fetchGroups();
  }, [selectedTheme]);

  const toggleGroup = (group: string) => {
    setSelectedGroups((prev) =>
      prev.includes(group) ? prev.filter((g) => g !== group) : [...prev, group]
    );
  };

  const discover = async () => {
    try {
      setLoading(true);
  
      const res = await axios.post(`${API_BASE_URL}/api/discover`, {
        risk,
        theme: selectedTheme,
        industryGroups: selectedGroups,
      });
  
      setResults(res.data || []);
    } catch (e) {
      console.warn(e);
      setResults([]);
    } finally {
      setLoading(false);
    }
  };
  const refreshIdeas = async () => {
    try {
      setLoading(true);
  
      const excludeTickers = results.map((item) => item.ticker);
  
      const res = await axios.post(`${API_BASE_URL}/api/discover`, {
        risk,
        theme: selectedTheme,
        industryGroups: selectedGroups,
        excludeTickers,
      });
  
      const newResults = res.data || [];
  
      setResults((prev) => [...prev, ...newResults]);
    } catch (e) {
      console.warn(e);
    } finally {
      setLoading(false);
    }
  };
  const riskDescription =
    risk === 'low'
      ? 'Focus on steadier and lower-volatility ideas.'
      : risk === 'medium'
      ? 'A balanced mix of growth and stability.'
      : 'More aggressive ideas with higher upside and volatility.';

  const getRiskCardStyle = (level: 'low' | 'medium' | 'high') => {
    const isSelected = risk === level;

    if (!isSelected) return styles.riskCard;
    if (level === 'low') return [styles.riskCard, styles.selectedLowRiskCard];
    if (level === 'medium') return [styles.riskCard, styles.selectedMediumRiskCard];
    return [styles.riskCard, styles.selectedHighRiskCard];
  };

  const getRiskTextStyle = (level: 'low' | 'medium' | 'high') => {
    const isSelected = risk === level;
    return [styles.riskCardTitle, isSelected && styles.selectedRiskCardTitle];
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.background }]}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.headerBlock}>
        <Text style={styles.eyebrow}>Discover</Text>
        <Text style={styles.headerTitle}>Find stocks that match your style</Text>
        <Text style={styles.headerSubtitle}>
          Choose risk, pick a theme, then explore only the industry groups that match it.
        </Text>
      </View>

      <View style={[
    styles.sectionCard,
    {
      backgroundColor: theme.card,
      borderColor: theme.border,
    },
  ]}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>1. Choose your risk level</Text>
        <Text style={styles.sectionSubtitle}>
          This helps shape the type of ideas shown to you.
        </Text>

        <View style={styles.riskRow}>
          {(['low', 'medium', 'high'] as const).map((r) => (
            <TouchableOpacity
              key={r}
              style={getRiskCardStyle(r)}
              onPress={() => setRisk(r)}
            >
              <Text style={getRiskTextStyle(r)}>{r.toUpperCase()}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.riskDescription}>{riskDescription}</Text>
      </View>

      <View style={[
    styles.sectionCard,
    {
      backgroundColor: theme.card,
      borderColor: theme.border,
    },
  ]}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>2. Choose a theme</Text>
        <Text style={styles.sectionSubtitle}>
          This controls which industry groups appear below.
        </Text>

        <View style={styles.chipWrap}>
          {themes.map((theme) => (
            <TouchableOpacity
              key={theme}
              style={[
                styles.themeChip,
                selectedTheme === theme && styles.selectedThemeChip,
              ]}
              onPress={() => setSelectedTheme(theme)}
            >
              <Text
                style={[
                  styles.themeChipText,
                  selectedTheme === theme && styles.selectedThemeChipText,
                ]}
              >
                {theme.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={[
    styles.sectionCard,
    {
      backgroundColor: theme.card,
      borderColor: theme.border,
    },
  ]}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>3. Related industry groups</Text>
        <Text style={styles.sectionSubtitle}>
          Only groups connected to your selected theme are shown here.
        </Text>

        {groupsLoading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="small" />
            <Text style={styles.loadingText}>Loading matching industry groups...</Text>
          </View>
        ) : (
          <View style={styles.chipWrap}>
            {industryGroups.map((group) => (
              <TouchableOpacity
                key={group}
                style={[
                  styles.industryChip,
                  selectedGroups.includes(group) && styles.selectedIndustryChip,
                ]}
                onPress={() => toggleGroup(group)}
              >
                <Text
                  style={[
                    styles.industryChipText,
                    selectedGroups.includes(group) && styles.selectedIndustryChipText,
                  ]}
                >
                  {group}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>

      <TouchableOpacity
        style={[styles.discoverButton, { backgroundColor: accentColorHex }]}
        onPress={discover}
        activeOpacity={0.85}
      >
        <Text style={styles.discoverButtonText}>Discover ideas</Text>
      </TouchableOpacity>

      <View style={[
    styles.resultsSection,
    {
      backgroundColor: theme.card,
      borderColor: theme.border,
    },
  ]}>
  <View style={styles.sectionHeaderRow}>
    <Text style={[styles.sectionTitle, { color: theme.text }]}>Suggested ideas</Text>
    {results.length > 0 ? (
      <Pressable
        style={styles.smallRefreshButton}
        onPress={refreshIdeas}
        disabled={loading}
      >
        <Text style={styles.smallRefreshButtonText}>
          {loading ? 'Loading...' : 'Refresh'}
        </Text>
      </Pressable>
    ) : null}
  </View>

  <Text style={styles.sectionSubtitle}>
    Beginner-friendly outputs based on your profile.
  </Text>

        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" />
            <Text style={styles.loadingText}>Finding matching stocks...</Text>
          </View>
        ) : results.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No ideas yet</Text>
            <Text style={styles.emptyText}>
              Choose your preferences and tap “Discover ideas” to generate suggestions.
            </Text>
          </View>
        ) : (
          <FlatList
            data={results}
            keyExtractor={(item) => item.ticker}
            scrollEnabled={false}
            renderItem={({ item }) => (
              <Pressable
                style={({ pressed }) => [
                  styles.resultCard,
                  pressed && styles.resultCardPressed,
                ]}
                onPress={() =>
                  navigation.navigate('StockDetail', { ticker: item.ticker })
                }
              >
                <View style={styles.resultTopRow}>
                  <Text style={styles.resultTicker}>{item.ticker}</Text>
                  <View style={styles.matchBadge}>
                    <Text style={styles.matchBadgeText}>Tap to open</Text>
                  </View>
                </View>
                {typeof item.price === 'number' ? (
        <Text style={styles.resultPrice}>
          ${item.price.toFixed(2)}{' '}
          <Text
            style={{
              color: (item.changePercent || 0) >= 0 ? '#047857' : '#b91c1c',
            }}
          >
            {(item.changePercent || 0) >= 0 ? '+' : ''}
            {item.changePercent?.toFixed?.(2) ?? item.changePercent}%
          </Text>
        </Text>
      ) : null}
                <Text style={styles.resultExplanation}>
                  {item.explanation || item.reason}
                </Text>

                <Text style={styles.resultHint}>
                  This stock was selected because it fits your chosen profile.
                </Text>
              </Pressable>
            )}
          />
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f4f7fb',
  },
  contentContainer: {
    padding: 18,
    paddingBottom: 28,
  },
  headerBlock: {
    marginBottom: 16,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: '#2563eb',
    marginBottom: 8,
  },
  headerTitle: {
    fontSize: 30,
    fontWeight: '800',
    color: '#111827',
  },
  headerSubtitle: {
    marginTop: 8,
    fontSize: 15,
    lineHeight: 22,
    color: '#6b7280',
  },
  sectionCard: {
    backgroundColor: '#ffffff',
    borderRadius: 22,
    padding: 18,
    marginBottom: 16,
    shadowColor: '#000000',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#111827',
  
  },
  sectionSubtitle: {
    fontSize: 13,
    color: '#6b7280',
    lineHeight: 18,
    marginBottom: 14,
  },
  riskRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  riskCard: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#dbe2ea',
    backgroundColor: '#f9fafb',
    alignItems: 'center',
  },
  selectedLowRiskCard: {
    backgroundColor: '#16a34a',
    borderColor: '#16a34a',
  },
  selectedMediumRiskCard: {
    backgroundColor: '#facc15',
    borderColor: '#facc15',
  },
  selectedHighRiskCard: {
    backgroundColor: '#dc2626',
    borderColor: '#dc2626',
  },
  riskCardTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#111827',
  },
  selectedRiskCardTitle: {
    color: '#ffffff',
  },
  riskDescription: {
    fontSize: 14,
    color: '#4b5563',
    lineHeight: 20,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  themeChip: {
    backgroundColor: '#eef2f7',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
  },
  selectedThemeChip: {
    backgroundColor: '#111827',
  },
  themeChipText: {
    color: '#374151',
    fontWeight: '700',
    fontSize: 13,
  },
  selectedThemeChipText: {
    color: '#ffffff',
  },
  industryChip: {
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  selectedIndustryChip: {
    backgroundColor: '#dbeafe',
    borderColor: '#bfdbfe',
  },
  industryChipText: {
    color: '#374151',
    fontWeight: '700',
    fontSize: 13,
  },
  selectedIndustryChipText: {
    color: '#1d4ed8',
  },
  discoverButton: {
    backgroundColor: '#111827',
    borderRadius: 18,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 18,
  },
  discoverButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
  },
  resultsSection: {
    backgroundColor: '#ffffff',
    borderRadius: 22,
    padding: 18,
    shadowColor: '#000000',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  loadingBox: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#6b7280',
  },
  emptyCard: {
    backgroundColor: '#f9fafb',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: '#edf1f5',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#111827',
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: '#6b7280',
    lineHeight: 20,
  },
  resultCard: {
    backgroundColor: '#f9fafb',
    borderRadius: 18,
    padding: 18,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#edf1f5',
  },
  resultCardPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.99 }],
  },
  resultTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  resultTicker: {
    fontSize: 20,
    fontWeight: '800',
    color: '#111827',
  },
  resultPrice: {
    marginTop: 8,
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
  },
  matchBadge: {
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  matchBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#047857',
  },
  resultExplanation: {
    marginTop: 12,
    fontSize: 15,
    lineHeight: 22,
    color: '#1f2937',
    fontWeight: '600',
  },
  resultHint: {
    marginTop: 8,
    fontSize: 13,
    lineHeight: 18,
    color: '#6b7280',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  
  smallRefreshButton: {
    backgroundColor: '#eef2ff',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  
  smallRefreshButtonText: {
    color: '#3730a3',
    fontSize: 13,
    fontWeight: '800',
  },
});