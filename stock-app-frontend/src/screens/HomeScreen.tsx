import { API_BASE_URL } from '../config';
import React, { useEffect, useMemo, useState } from 'react';
import { useAppSettings } from '../context/SettingsContext';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Pressable,
  RefreshControl,
} from 'react-native';
import axios from 'axios';

type FeaturedStock = {
  ticker: string;
  reason: string;
};

type IndexMovement = {
  name: string;
  ticker: string;
  price: number;
  changePercent: number;
};

type NewsHeadline = {
  headline: string;
  source: string;
};

type Overview = {
  marketPulse: string;
  hotSectors: string[];
  featuredStocks: FeaturedStock[];
  indexMovements: IndexMovement[];
  newsHeadlines: NewsHeadline[];
};

export default function HomeScreen({ navigation }: any) {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { theme, accentColorHex } = useAppSettings();

  const marketTone = useMemo(() => {
    const pulse = overview?.marketPulse?.toLowerCase() || '';

    if (pulse.includes('risk') && pulse.includes('on')) {
      return {
        badge: '🟢 Risk-On',
        title: 'Growth mood is active',
        subtitle: 'Momentum stocks may attract more attention today.',
      };
    }

    if (pulse.includes('risk') && pulse.includes('off')) {
      return {
        badge: '🔴 Risk-Off',
        title: 'Market is more defensive',
        subtitle: 'Safer and steadier names may hold up better.',
      };
    }

    return {
      badge: '🟡 Mixed',
      title: 'Market tone is balanced',
      subtitle: 'Some sectors may lead while others stay quiet.',
    };
  }, [overview]);

  async function fetchHomeData(isRefreshing = false) {
    try {
      if (isRefreshing) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError(null);
      const res = await axios.get<Overview>(`${API_BASE_URL}/api/market-overview`);
      setOverview(res.data);
    } catch (err) {
      console.warn(err);
      setError('Unable to load the home screen right now. Please try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    fetchHomeData();
  }, []);

  function handleOpenStock(ticker: string) {
    navigation.navigate('StockDetail', { ticker });
  }

  if (loading) {
    return (
      <View style={styles.centerState}>
        <ActivityIndicator size="large" />
        <Text style={styles.stateTitle}>Loading market snapshot...</Text>
        <Text style={styles.stateText}>Getting the latest overview for Home.</Text>
      </View>
    );
  }

  if (error || !overview) {
    return (
      <View style={styles.centerState}>
        <Text style={styles.stateTitle}>Home screen unavailable</Text>
        <Text style={styles.stateText}>{error || 'No data available yet.'}</Text>
        <Pressable style={[
    styles.retryButton,
    { backgroundColor: accentColorHex }
  ]} onPress={() => fetchHomeData()}>
          <Text style={styles.retryButtonText}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.background }]}
      contentContainerStyle={styles.contentContainer}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => fetchHomeData(true)} />
      }
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.topHeaderBlock}>
        <Text style={[
    styles.eyebrow,
    { color: accentColorHex }
  ]}>APinvest</Text>
        <Text style={styles.headerTitle}>Today’s market snapshot</Text>
        <Text style={styles.headerSubtitle}>
          A simple daily view of market mood, active themes, and names worth watching.
        </Text>
      </View>

      <View style={[
    styles.sectionCard,
    {
      backgroundColor: theme.card,
      borderColor: theme.border,
    },
  ]}>
        <Text style={styles.sectionLabel}>Market mood</Text>
        <View style={styles.heroCard}>
          <Text style={styles.heroBadge}>{marketTone.badge}</Text>
          <Text style={styles.heroTitle}>{marketTone.title}</Text>
          <Text style={styles.heroText}>{marketTone.subtitle}</Text>
        </View>
      </View>

      <View style={[
    styles.sectionCard,
    {
      backgroundColor: theme.card,
      borderColor: theme.border,
    },
  ]}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Hot themes</Text>
          <Text style={styles.sectionSubtitle}>Where attention may be flowing now</Text>
        </View>

        <View style={styles.chipWrap}>
  {overview.hotSectors.map((sector) => (
    <Pressable
      key={sector}
      style={({ pressed }) => [
        styles.themeChip,
        pressed && styles.themeChipPressed,
      ]}
      onPress={() => navigation.navigate('ThemeDetail', { theme: sector })}
    >
      <Text style={styles.themeChipText}>{sector}</Text>
    </Pressable>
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
  <View style={styles.sectionHeader}>
    <Text style={[styles.sectionTitle, { color: theme.text }]}>Index movements</Text>
    <Text style={styles.sectionSubtitle}>
      Quick look at the broader market tone
    </Text>
  </View>

  {overview.indexMovements.map((item) => {
    const positive = item.changePercent >= 0;

    return (
      <View key={item.ticker} style={styles.indexCard}>
        <View>
          <Text style={styles.indexName}>{item.name}</Text>
          <Text style={styles.indexTicker}>{item.ticker}</Text>
        </View>

        <View style={styles.indexRight}>
          <Text style={styles.indexPrice}>
            ${item.price?.toFixed?.(2) ?? item.price}
          </Text>
          <Text
            style={[
              styles.indexChange,
              { color: positive ? '#047857' : '#b91c1c' },
            ]}
          >
            {positive ? '+' : ''}
            {item.changePercent?.toFixed?.(2) ?? item.changePercent}%
          </Text>
        </View>
      </View>
    );
  })}
</View>
      <View style={[
    styles.sectionCard,
    {
      backgroundColor: theme.card,
      borderColor: theme.border,
    },
  ]}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Stocks to watch</Text>
          <Text style={styles.sectionSubtitle}>Tap a card to prepare for stock detail navigation later</Text>
        </View>

        {overview.featuredStocks.map((stock) => (
          <Pressable
            key={stock.ticker}
            style={({ pressed }) => [styles.stockCard, pressed && styles.stockCardPressed]}
            onPress={() => handleOpenStock(stock.ticker)}
          >
            <View style={styles.stockCardTopRow}>
              <Text style={styles.stockTicker}>{stock.ticker}</Text>
              <View style={styles.signalPill}>
                <Text style={styles.signalPillText}>Tap to open</Text>
              </View>
            </View>
            <Text style={styles.stockReason}>{stock.reason}</Text>
            <Text style={styles.stockHint}>
              This name is highlighted because it fits the current theme on Home.
            </Text>
          </Pressable>
        ))}
      </View>


<View style={[
    styles.sectionCard,
    {
      backgroundColor: theme.card,
      borderColor: theme.border,
    },
  ]}>
  <View style={styles.sectionHeader}>
    <Text style={[styles.sectionTitle, { color: theme.text }]}>News headlines</Text>
    <Text style={styles.sectionSubtitle}>
      Quick market headlines for daily context
    </Text>
  </View>

  {overview.newsHeadlines.length > 0 ? (
    overview.newsHeadlines.map((item, index) => (
      <View key={`${item.headline}-${index}`} style={styles.newsHeadlineCard}>
        <Text style={styles.newsHeadlineText}>{item.headline}</Text>
        <Text style={styles.newsSourceText}>{item.source}</Text>
      </View>
    ))
  ) : (
    <Text style={styles.emptySectionText}>
      No market headlines available right now.
    </Text>
  )}
</View>
      <View style={[
    styles.sectionCard,
    {
      backgroundColor: theme.card,
      borderColor: theme.border,
    },
  ]}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Quick notes</Text>
          <Text style={styles.sectionSubtitle}>Keep Home useful, visual, and calm</Text>
        </View>

        <View style={styles.noteCard}>
          <Text style={styles.noteTitle}>What this screen should do</Text>
          <Text style={styles.noteText}>• Give users a reason to open the app daily.</Text>
          <Text style={styles.noteText}>• Keep each section separated and easy to scan.</Text>
          <Text style={styles.noteText}>• Lead users into Search, Discover, and AI Chat naturally.</Text>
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
    padding: 24,
    backgroundColor: '#f4f7fb',
  },
  stateTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginTop: 14,
    marginBottom: 8,
    color: '#111827',
  },
  stateText: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    lineHeight: 20,
  },
  retryButton: {
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    
  },
  retryButtonText: {
    color: '#ffffff',
    fontWeight: '600',
  },
  topHeaderBlock: {
    marginBottom: 16,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    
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
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#6b7280',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  heroCard: {
    backgroundColor: '#111827',
    borderRadius: 20,
    padding: 20,
  },
  heroBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#1f2937',
    color: '#ffffff',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    overflow: 'hidden',
    fontSize: 12,
    fontWeight: '700',
  },
  heroTitle: {
    marginTop: 16,
    fontSize: 22,
    fontWeight: '800',
    color: '#ffffff',
  },
  heroText: {
    marginTop: 8,
    fontSize: 14,
    lineHeight: 21,
    color: '#d1d5db',
  },
  sectionHeader: {
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#111827',
  },
  sectionSubtitle: {
    marginTop: 4,
    fontSize: 13,
    color: '#6b7280',
    lineHeight: 18,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  themeChip: {
    backgroundColor: '#e8eefc',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
  },
  themeChipText: {
    color: '#1d4ed8',
    fontWeight: '700',
    fontSize: 13,
  },
  stockCard: {
    backgroundColor: '#f9fafb',
    borderRadius: 18,
    padding: 18,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#edf1f5',
  },
  stockCardPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.99 }],
  },
  stockCardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  stockTicker: {
    fontSize: 20,
    fontWeight: '800',
    color: '#111827',
  },
  signalPill: {
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  signalPillText: {
    color: '#047857',
    fontWeight: '700',
    fontSize: 12,
  },
  stockReason: {
    marginTop: 12,
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    lineHeight: 22,
  },
  stockHint: {
    marginTop: 8,
    fontSize: 13,
    color: '#6b7280',
    lineHeight: 19,
  },
  noteCard: {
    backgroundColor: '#f9fafb',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: '#edf1f5',
  },
  noteTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 8,
  },
  noteText: {
    fontSize: 14,
    color: '#4b5563',
    lineHeight: 21,
    marginBottom: 4,
  },
  indexCard: {
    backgroundColor: '#f9fafb',
    borderRadius: 18,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#edf1f5',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  
  indexName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#111827',
  },
  
  indexTicker: {
    marginTop: 4,
    fontSize: 13,
    color: '#6b7280',
  },
  
  indexRight: {
    alignItems: 'flex-end',
  },
  
  indexPrice: {
    fontSize: 16,
    fontWeight: '800',
    color: '#111827',
  },
  
  indexChange: {
    marginTop: 4,
    fontSize: 13,
    fontWeight: '700',
  },
  
  newsHeadlineCard: {
    backgroundColor: '#f9fafb',
    borderRadius: 18,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#edf1f5',
  },
  
  newsHeadlineText: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '700',
    color: '#111827',
  },
  
  newsSourceText: {
    marginTop: 8,
    fontSize: 13,
    color: '#6b7280',
  },
  
  emptySectionText: {
    fontSize: 14,
    color: '#6b7280',
  },
  industryChip: {
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  
  industryChipText: {
    color: '#374151',
    fontWeight: '700',
    fontSize: 13,
  },

  themeChipPressed: {
    opacity: 0.85,
  },
});