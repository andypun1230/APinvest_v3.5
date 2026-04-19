import { API_BASE_URL } from '../config';
import React, { useEffect, useState } from 'react';
import { useAppSettings } from '../context/SettingsContext';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Pressable,
} from 'react-native';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';

type SimilarStock = {
  ticker: string;
  reason: string;
};

type NewsItem = {
  headline: string;
  source: string;
  datetime: string;
};

type StockSummary = {
  ticker: string;
  name: string;
  price: number;
  changePercent: number;
  sector: string;
  industry: string;
  story: string;
  trend: string;
  strength: number;
  risk: number;
  momentum: string;
  whyMoved: string;
  similarStocks: SimilarStock[];
  news: NewsItem[];
};



const bookmarkColors = [
  { key: 'blue', hex: '#2563eb' },
  { key: 'green', hex: '#16a34a' },
  { key: 'yellow', hex: '#eab308' },
  { key: 'red', hex: '#ef4444' },
  { key: 'purple', hex: '#7c3aed' },
];

export default function StockDetailScreen({ route, navigation }: any) {
  const { user, session } = useAuth();
const USER_ID = user?.id;
  const { ticker } = route.params;
  const { theme, accentColorHex } = useAppSettings();

  const [stock, setStock] = useState<StockSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [aiExplanation, setAiExplanation] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const [similarLoading, setSimilarLoading] = useState(false);

  const [bookmarkColor, setBookmarkColor] = useState('blue');
  const [saveLoading, setSaveLoading] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  function formatStrength(value: number) {
    if (value >= 4) return 'Strong';
    if (value >= 2) return 'Moderate';
    return 'Low';
  }

  function getStrengthColor(value: number) {
    if (value >= 4) return '#16a34a';
    if (value >= 2) return '#eab308';
    return '#ef4444';
  }

  function formatRisk(value: number) {
    if (value >= 3) return 'High';
    if (value >= 2) return 'Medium';
    return 'Low';
  }

  function getRiskColor(value: number) {
    if (value >= 3) return '#ef4444';
    if (value >= 2) return '#eab308';
    return '#16a34a';
  }

  function getMomentumColor(value: string) {
    if (value === 'strong') return '#16a34a';
    if (value === 'mixed') return '#eab308';
    return '#ef4444';
  }

  function formatMomentum(value: string) {
    if (!value) return 'Unknown';
    return value.charAt(0).toUpperCase() + value.slice(1);
  }

  async function fetchStock() {
    try {
      setLoading(true);
      setError(null);

      const res = await axios.get<StockSummary>(`${API_BASE_URL}/api/stocks/${ticker}`);
      setStock(res.data);
    } catch (err) {
      console.warn(err);
      setError('Unable to load stock details right now.');
    } finally {
      setLoading(false);
    }
  }

  async function handleAiMode(mode: 'takeaway' | 'beginner') {
    if (!stock) return;

    try {
      setAiLoading(true);
      setAiError(null);

      const res = await axios.post(`${API_BASE_URL}/api/ai/explain-stock`, {
        name: stock.name,
        industry: stock.industry,
        mode,
      });

      setAiExplanation(res.data?.text || 'No AI explanation available.');
    } catch (err) {
      console.warn(err);
      setAiError('Unable to generate AI text right now.');
    } finally {
      setAiLoading(false);
    }
  }

  async function refreshSimilarStocks() {
    if (!stock) return;

    try {
      setSimilarLoading(true);

      const exclude = stock.similarStocks.map((item) => item.ticker).join(',');

      const res = await axios.get(
        `${API_BASE_URL}/api/stocks/${stock.ticker}/similar`,
        {
          params: { exclude },
        }
      );

      const newSimilar = Array.isArray(res.data) ? res.data : [];

      setStock((prev) =>
        prev
          ? {
              ...prev,
              similarStocks: newSimilar,
            }
          : prev
      );
    } catch (e) {
      console.warn(e);
    } finally {
      setSimilarLoading(false);
    }
  }

  async function saveToWatchlist() {
    if (!stock) return;
  
    if (!USER_ID || !session?.access_token) {
      setSaveMessage('Please log in first.');
      return;
    }
  
    try {
      setSaveLoading(true);
      setSaveMessage(null);
  
      await axios.post(
        `${API_BASE_URL}/api/watchlist`,
        {
          ticker: stock.ticker,
          bookmarkColor,
        },
        {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        }
      );
  
      setSaveMessage('Saved to watchlist');
    } catch (e) {
      console.warn(e);
      setSaveMessage('Unable to save right now');
    } finally {
      setSaveLoading(false);
    }
  }

  useEffect(() => {
    fetchStock();
  }, [ticker]);

  if (loading) {
    return (
      <View style={styles.centerState}>
        <ActivityIndicator size="large" />
        <Text style={styles.stateTitle}>Loading {ticker}...</Text>
      </View>
    );
  }

  if (error || !stock) {
    return (
      <View style={styles.centerState}>
        <Text style={styles.stateTitle}>Stock details unavailable</Text>
        <Text style={styles.stateText}>{error || 'No stock data found.'}</Text>
        <Pressable style={[styles.saveButton, { backgroundColor: accentColorHex }]} onPress={fetchStock}>
          <Text style={styles.retryButtonText}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  const priceColor = stock.changePercent >= 0 ? '#047857' : '#b91c1c';

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.background }]}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.heroCard}>
        <Text style={styles.ticker}>{stock.ticker}</Text>
        <Text style={styles.companyName}>{stock.name}</Text>
        <Text style={styles.price}>${stock.price?.toFixed?.(2) ?? stock.price}</Text>
        <Text style={[styles.change, { color: priceColor }]}>
          {stock.changePercent >= 0 ? '+' : ''}
          {stock.changePercent?.toFixed?.(2) ?? stock.changePercent}%
        </Text>
      </View>

      <View style={[
    styles.sectionCard,
    {
      backgroundColor: theme.card,
      borderColor: theme.border,
    },
  ]}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>Save to watchlist</Text>
        <Text style={[styles.helperText, { color: theme.subtext }]}>Choose a bookmark color before saving.</Text>

        <View style={styles.colorRow}>
          {bookmarkColors.map((item) => (
            <Pressable
              key={item.key}
              style={[
                styles.colorDot,
                { backgroundColor: item.hex },
                bookmarkColor === item.key && styles.selectedColorDot,
              ]}
              onPress={() => setBookmarkColor(item.key)}
            />
          ))}
        </View>

        <Pressable
          style={[styles.saveButton, saveLoading && styles.explainButtonDisabled]}
          onPress={saveToWatchlist}
          disabled={saveLoading}
        >
          <Text style={styles.saveButtonText}>
            {saveLoading ? 'Saving...' : 'Add to watchlist'}
          </Text>
        </Pressable>

        {saveMessage ? <Text style={[styles.helperText, { color: theme.subtext }]}>{saveMessage}</Text> : null}
      </View>

      <View style={[
    styles.sectionCard,
    {
      backgroundColor: theme.card,
      borderColor: theme.border,
    },
  ]}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>Simple summary</Text>
        <Text style={styles.storyText}>{stock.story || 'No summary available yet.'}</Text>
      </View>

      <View style={[
    styles.sectionCard,
    {
      backgroundColor: theme.card,
      borderColor: theme.border,
    },
  ]}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>AI insights</Text>
        <Text style={[styles.helperText, { color: theme.subtext }]}>
          Educational only. This does not provide investment advice.
        </Text>

        <View style={styles.aiButtonRow}>
          <Pressable
            style={[[styles.saveButton, { backgroundColor: accentColorHex }], aiLoading && styles.explainButtonDisabled]}
            onPress={() => handleAiMode('takeaway')}
            disabled={aiLoading}
          >
            <Text style={styles.explainButtonText}>✨ AI takeaway</Text>
          </Pressable>

          <Pressable
            style={[styles.secondaryAiButton, aiLoading && styles.explainButtonDisabled]}
            onPress={() => handleAiMode('beginner')}
            disabled={aiLoading}
          >
            <Text style={styles.secondaryAiButtonText}>👶 Beginner view</Text>
          </Pressable>
        </View>

        {aiError ? <Text style={styles.errorText}>{aiError}</Text> : null}

        {aiExplanation ? (
          <View style={styles.aiCard}>
            <Text style={styles.aiText}>
              {aiExplanation.split('\n').map((line, index) => (
                <Text key={index}>
                  {line}
                  {'\n'}
                </Text>
              ))}
            </Text>
          </View>
        ) : (
          <Text style={[styles.helperText, { color: theme.subtext }]}>
            Choose one option to get a simple, non-advisory AI explanation.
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
        <Text style={[styles.sectionTitle, { color: theme.text }]}>Quick signals</Text>

        <View style={styles.signalRow}>
          <View style={styles.signalBox}>
            <Text style={styles.signalLabel}>Trend</Text>
            <Text
              style={[
                styles.signalValue,
                {
                  color:
                    stock.trend === 'strong'
                      ? '#16a34a'
                      : stock.trend === 'mixed'
                      ? '#eab308'
                      : '#ef4444',
                },
              ]}
            >
              {formatMomentum(stock.trend)}
            </Text>
          </View>

          <View style={styles.signalBox}>
            <Text style={styles.signalLabel}>Strength</Text>
            <Text
              style={[
                styles.signalValue,
                { color: getStrengthColor(stock.strength) },
              ]}
            >
              {formatStrength(stock.strength)}
            </Text>
          </View>
        </View>

        <View style={styles.signalRow}>
          <View style={styles.signalBox}>
            <Text style={styles.signalLabel}>Risk</Text>
            <Text
              style={[
                styles.signalValue,
                { color: getRiskColor(stock.risk) },
              ]}
            >
              {formatRisk(stock.risk)}
            </Text>
          </View>

          <View style={styles.signalBox}>
            <Text style={styles.signalLabel}>Momentum</Text>
            <Text
              style={[
                styles.signalValue,
                { color: getMomentumColor(stock.momentum) },
              ]}
            >
              {formatMomentum(stock.momentum)}
            </Text>
          </View>
        </View>
      </View>

      <View style={[
    styles.sectionCard,
    {
      backgroundColor: theme.card,
      borderColor: theme.border,
    },
  ]}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>Why it moved</Text>
        <Text style={styles.storyText}>
          {stock.whyMoved || 'No movement summary available yet.'}
        </Text>
      </View>

      <View style={[
    styles.sectionCard,
    {
      backgroundColor: theme.card,
      borderColor: theme.border,
    },
  ]}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>Industry context</Text>
        <Text style={styles.metaText}>Sector: {stock.sector}</Text>
        <Text style={styles.metaText}>Industry: {stock.industry}</Text>
      </View>

      <View style={[
    styles.sectionCard,
    {
      backgroundColor: theme.card,
      borderColor: theme.border,
    },
  ]}>
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Similar stocks</Text>
          <Pressable
            style={styles.smallRefreshButton}
            onPress={refreshSimilarStocks}
            disabled={similarLoading}
          >
            <Text style={styles.smallRefreshButtonText}>
              {similarLoading ? 'Loading...' : 'Refresh'}
            </Text>
          </Pressable>
        </View>

        {stock.similarStocks?.length ? (
          stock.similarStocks.map((item, index) => (
            <Pressable
              key={`${item.ticker}-${index}`}
              style={styles.listCard}
              onPress={() =>
                navigation.push('StockDetail', { ticker: item.ticker })
              }
            >
              <Text style={styles.listTicker}>{item.ticker}</Text>
              <Text style={styles.listReason}>{item.reason}</Text>
              <Text style={styles.tapHint}>Tap to open</Text>
            </Pressable>
          ))
        ) : (
          <Text style={styles.emptyText}>No similar stocks available yet.</Text>
        )}
      </View>

      <View style={[
    styles.sectionCard,
    {
      backgroundColor: theme.card,
      borderColor: theme.border,
    },
  ]}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>Latest news</Text>
        {stock.news?.length ? (
          stock.news.map((item, index) => (
            <View key={`${item.headline}-${index}`} style={styles.newsCard}>
              <Text style={styles.newsHeadline}>{item.headline}</Text>
              <Text style={styles.newsMeta}>{item.source}</Text>
            </View>
          ))
        ) : (
          <Text style={styles.emptyText}>No recent news available.</Text>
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
    color: '#fff',
    fontWeight: '600',
  },
  heroCard: {
    backgroundColor: '#111827',
    borderRadius: 22,
    padding: 20,
    marginBottom: 16,
  },
  ticker: {
    fontSize: 28,
    fontWeight: '800',
    color: '#fff',
  },
  companyName: {
    marginTop: 6,
    fontSize: 15,
    color: '#d1d5db',
  },
  price: {
    marginTop: 18,
    fontSize: 30,
    fontWeight: '800',
    color: '#fff',
  },
  change: {
    marginTop: 8,
    fontSize: 16,
    fontWeight: '700',
  },
  sectionCard: {
    backgroundColor: '#fff',
    borderRadius: 22,
    padding: 18,
    marginBottom: 16,
    borderColor: '#edf1f5',
    shadowColor: '#000',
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
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  storyText: {
    fontSize: 15,
    lineHeight: 23,
    color: '#374151',
    marginTop: 12,
  },
  explainButton: {
    flex: 1,
    
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: 'center',
  },
  explainButtonDisabled: {
    opacity: 0.7,
  },
  explainButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '800',
  },
  saveButton: {
    marginTop: 12,
    backgroundColor: '#111827',
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: 'center',
  },
  saveButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  colorRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
  },
  colorDot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  selectedColorDot: {
    borderColor: '#111827',
  },
  aiCard: {
    backgroundColor: '#f9fafb',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#edf1f5',
    width: '100%',
  },
  aiText: {
    fontSize: 15,
    lineHeight: 24,
    color: '#1f2937',
    flexWrap: 'wrap',
    marginBottom: 4,
  },
  helperText: {
    fontSize: 14,
    color: '#6b7280',
    lineHeight: 20,
    marginTop: 12,
  },
  errorText: {
    fontSize: 14,
    color: '#b91c1c',
    marginTop: 12,
    marginBottom: 10,
  },
  signalRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
  },
  signalBox: {
    flex: 1,
    backgroundColor: '#f9fafb',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#edf1f5',
  },
  signalLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6b7280',
    marginBottom: 8,
    textTransform: 'uppercase',
  },
  signalValue: {
    fontSize: 18,
    fontWeight: '800',
    color: '#111827',
  },
  metaText: {
    fontSize: 15,
    color: '#374151',
    marginTop: 12,
  },
  listCard: {
    backgroundColor: '#f9fafb',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#edf1f5',
  },
  listTicker: {
    fontSize: 17,
    fontWeight: '800',
    color: '#111827',
  },
  listReason: {
    marginTop: 6,
    fontSize: 14,
    color: '#6b7280',
  },
  tapHint: {
    marginTop: 8,
    fontSize: 12,
    fontWeight: '700',
    color: '#3730a3',
  },
  newsCard: {
    backgroundColor: '#f9fafb',
    borderRadius: 16,
    padding: 14,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#edf1f5',
  },
  newsHeadline: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
    lineHeight: 21,
  },
  newsMeta: {
    marginTop: 8,
    fontSize: 13,
    color: '#6b7280',
  },
  emptyText: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 12,
  },
  aiButtonRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
    marginBottom: 12,
  },
  secondaryAiButton: {
    flex: 1,
    backgroundColor: '#eef2ff',
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: 'center',
  },
  secondaryAiButtonText: {
    color: '#3730a3',
    fontSize: 15,
    fontWeight: '800',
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