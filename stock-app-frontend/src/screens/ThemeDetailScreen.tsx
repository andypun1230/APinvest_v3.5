import { API_BASE_URL } from '../config';
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  Pressable,
} from 'react-native';
import axios from 'axios';

type ThemeDetailResponse = {
  theme: string;
  stocks: string[];
  industryGroups: string[];
};

export default function ThemeDetailScreen({ route, navigation }: any) {
  const { theme } = route.params;
  const [data, setData] = useState<ThemeDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);

  async function fetchThemeData() {
    try {
      setLoading(true);
      const res = await axios.get<ThemeDetailResponse>(
        `${API_BASE_URL}/api/themes/${theme}`
      );
      setData(res.data);
    } catch (e) {
      console.warn(e);
      setData(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchThemeData();
  }, [theme]);

  if (loading) {
    return (
      <View style={styles.centerState}>
        <ActivityIndicator size="large" />
        <Text style={styles.stateText}>Loading theme details...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      <View style={styles.heroCard}>
        <Text style={styles.themeTitle}>{theme}</Text>
        <Text style={styles.themeSubtitle}>
          Stocks and related groups connected to this theme
        </Text>
      </View>
      

      <View style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Related stocks</Text>
        {data?.stocks?.length ? (
          data.stocks.map((ticker) => (
            <Pressable
              key={ticker}
              style={styles.stockCard}
              onPress={() => navigation.navigate('StockDetail', { ticker })}
            >
              <Text style={styles.stockTicker}>{ticker}</Text>
              <Text style={styles.stockHint}>Tap to open stock details</Text>
            </Pressable>
          ))
        ) : (
          <Text style={styles.emptyText}>No stocks found for this theme.</Text>
        )}
      </View>

      <View style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Related industry groups</Text>
        <View style={styles.chipWrap}>
          {data?.industryGroups?.length ? (
            data.industryGroups.map((group) => (
              <View key={group} style={styles.groupChip}>
                <Text style={styles.groupChipText}>{group}</Text>
              </View>
            ))
          ) : (
            <Text style={styles.emptyText}>No industry groups found.</Text>
          )}
        </View>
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
  centerState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f4f7fb',
  },
  stateText: {
    marginTop: 12,
    color: '#6b7280',
  },
  heroCard: {
    backgroundColor: '#111827',
    borderRadius: 22,
    padding: 20,
    marginBottom: 16,
  },
  themeTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#fff',
    textTransform: 'capitalize',
  },
  themeSubtitle: {
    marginTop: 8,
    fontSize: 14,
    color: '#d1d5db',
  },
  sectionCard: {
    backgroundColor: '#fff',
    borderRadius: 22,
    padding: 18,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#111827',
    marginBottom: 12,
  },
  stockCard: {
    backgroundColor: '#f9fafb',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#edf1f5',
  },
  stockTicker: {
    fontSize: 17,
    fontWeight: '800',
    color: '#111827',
  },
  stockHint: {
    marginTop: 6,
    fontSize: 13,
    color: '#6b7280',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  groupChip: {
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  groupChipText: {
    color: '#374151',
    fontWeight: '700',
    fontSize: 13,
  },
  emptyText: {
    color: '#6b7280',
  },
});