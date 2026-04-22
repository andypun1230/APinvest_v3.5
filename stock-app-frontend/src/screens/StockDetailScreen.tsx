import { API_BASE_URL } from '../config';
import React, { useCallback, useEffect, useState } from 'react';
import { useAppSettings } from '../context/SettingsContext';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Pressable,
  Linking,
} from 'react-native';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { useChatContext } from '../context/ChatContext';

type SimilarStock = {
  ticker: string;
  reason: string;
};

type NewsItem = {
  headline: string;
  source: string;
  datetime: number | string | null;
  url: string;
};

type StockSummary = {
  ticker: string;
  name: string;
  price: number;
  changePercent: number;
  dailyChangePercent: number;
  monthlyChangePercent: number | null;
  yearlyChangePercent: number | null;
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
  const { theme, accentColorHex, settings, language, t, isTraditionalChinese } = useAppSettings();
  const insets = useSafeAreaInsets();
  const { setChatContext } = useChatContext();

  const [stock, setStock] = useState<StockSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [aiExplanation, setAiExplanation] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const [similarLoading, setSimilarLoading] = useState(false);
  const [isSummaryExpanded, setIsSummaryExpanded] = useState(true);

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

  function formatPublishedAt(value: number | string | null) {
    if (!value) {
      return 'Publish time unavailable';
    }

    const date =
      typeof value === 'number'
        ? new Date(value * 1000)
        : new Date(/^\d+$/.test(value) ? Number(value) * 1000 : value);

    if (Number.isNaN(date.getTime())) {
      return 'Publish time unavailable';
    }

    return date.toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  }

  function formatPerformancePercent(value: number | null | undefined) {
    if (typeof value !== 'number' || Number.isNaN(value)) {
      return 'N/A';
    }

    return `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`;
  }

  function getPerformanceColor(value: number | null | undefined) {
    if (typeof value !== 'number' || Number.isNaN(value)) {
      return '#94a3b8';
    }

    if (value > 0) return '#16a34a';
    if (value < 0) return '#ef4444';
    return '#eab308';
  }

  async function handleOpenHeadline(url: string) {
    if (!url) {
      return;
    }

    try {
      await Linking.openURL(url);
    } catch (err) {
      console.warn('Unable to open news link', err);
    }
  }

  function openChatForStock(prefill: string = 'Explain this stock simply') {
    navigation.getParent()?.navigate('Chat', {
      stockTicker: stock?.ticker || ticker,
      sourceScreen: 'Stock Detail',
      prefill,
    });
  }

  async function fetchStock(signal?: AbortSignal) {
    try {
      setLoading(true);
      setError(null);

      const res = await axios.get<StockSummary>(`${API_BASE_URL}/api/stocks/${ticker}`, {
        params: { language },
        signal,
      });
      setStock(res.data);
    } catch (err) {
      if (signal?.aborted) {
        return;
      }
      console.warn(err);
      setError('Unable to load stock details right now.');
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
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
        language,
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
    setIsSummaryExpanded(true);
    const controller = new AbortController();
    fetchStock(controller.signal);
    return () => controller.abort();
  }, [ticker]);

  useFocusEffect(
    useCallback(() => {
      setChatContext({
        activeStock: String(ticker || '').toUpperCase(),
        activeTheme: null,
        activeSector: null,
        sourceScreen: 'Stock Detail',
      });
    }, [setChatContext, ticker])
  );

  if (loading) {
    return (
      <View
        style={[
          styles.centerState,
          {
            backgroundColor: theme.background,
            paddingTop: Math.max(insets.top, 20),
            paddingBottom: Math.max(insets.bottom, 24),
          },
        ]}
      >
        <ActivityIndicator size="large" />
        <Text style={[styles.stateTitle, { color: theme.text }]}>
          {isTraditionalChinese ? `正在載入 ${ticker}...` : `Loading ${ticker}...`}
        </Text>
      </View>
    );
  }

  if (error || !stock) {
    return (
      <View
        style={[
          styles.centerState,
          {
            backgroundColor: theme.background,
            paddingTop: Math.max(insets.top, 20),
            paddingBottom: Math.max(insets.bottom, 24),
          },
        ]}
      >
        <Text style={[styles.stateTitle, { color: theme.text }]}>{t('stockDetailsUnavailable')}</Text>
        <Text style={[styles.stateText, { color: theme.subtext }]}>
          {error || (isTraditionalChinese ? '找不到股票資料。' : 'No stock data found.')}
        </Text>
        <Pressable
          style={[styles.saveButton, { backgroundColor: accentColorHex }]}
          onPress={() => fetchStock()}
        >
          <Text style={styles.retryButtonText}>{t('tryAgain')}</Text>
        </Pressable>
      </View>
    );
  }

  const accentSoft = `${accentColorHex}18`;
  const accentBorder = `${accentColorHex}35`;
  const surfaceCardColor = theme.card;
  const insetCardColor = settings.darkMode ? theme.background : '#f9fafb';
  const priceColor = stock.changePercent >= 0 ? '#047857' : '#b91c1c';

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.background }]}
      contentContainerStyle={[
        styles.contentContainer,
        {
          paddingTop: Math.max(insets.top, 16),
          paddingBottom: Math.max(insets.bottom, 20) + 28,
        },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <View
        style={[
          styles.heroCard,
          { backgroundColor: surfaceCardColor, borderColor: theme.border },
        ]}
      >
        <Text style={[styles.ticker, { color: theme.text }]}>{stock.ticker}</Text>
        <Text style={[styles.companyName, { color: theme.subtext }]}>{stock.name}</Text>
        <Text style={[styles.price, { color: theme.text }]}>
          ${stock.price?.toFixed?.(2) ?? stock.price}
        </Text>
        <Text style={[styles.change, { color: priceColor }]}>
          {stock.changePercent >= 0 ? '+' : ''}
          {stock.changePercent?.toFixed?.(2) ?? stock.changePercent}%
        </Text>
        <View style={styles.performanceRow}>
          <View
            style={[
              styles.performanceCard,
              { backgroundColor: insetCardColor, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.performanceLabel, { color: theme.subtext }]}>
              {isTraditionalChinese ? '日' : 'Daily'}
            </Text>
            <Text
              style={[
                styles.performanceValue,
                { color: getPerformanceColor(stock.dailyChangePercent) },
              ]}
            >
              {formatPerformancePercent(stock.dailyChangePercent)}
            </Text>
          </View>
          <View
            style={[
              styles.performanceCard,
              { backgroundColor: insetCardColor, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.performanceLabel, { color: theme.subtext }]}>
              {isTraditionalChinese ? '月' : 'Monthly'}
            </Text>
            <Text
              style={[
                styles.performanceValue,
                { color: getPerformanceColor(stock.monthlyChangePercent) },
              ]}
            >
              {formatPerformancePercent(stock.monthlyChangePercent)}
            </Text>
          </View>
          <View
            style={[
              styles.performanceCard,
              { backgroundColor: insetCardColor, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.performanceLabel, { color: theme.subtext }]}>
              {isTraditionalChinese ? '年' : 'Yearly'}
            </Text>
            <Text
              style={[
                styles.performanceValue,
                { color: getPerformanceColor(stock.yearlyChangePercent) },
              ]}
            >
              {formatPerformancePercent(stock.yearlyChangePercent)}
            </Text>
          </View>
        </View>
        <Pressable
          style={[
            styles.askApinvestButton,
            { backgroundColor: accentSoft, borderColor: accentBorder },
          ]}
          onPress={() => openChatForStock()}
        >
          <Text style={[styles.askApinvestButtonText, { color: accentColorHex }]}>
            {isTraditionalChinese ? '向 APinvest 詢問這隻股票' : 'Ask APinvest about this stock'}
          </Text>
        </Pressable>
        <View style={styles.askPromptRow}>
          {[
            'What are the risks of this stock?',
            'Why is this stock moving?',
          ].map((question) => (
            <Pressable
              key={question}
              style={[
                styles.askPromptChip,
                { backgroundColor: insetCardColor, borderColor: theme.border },
              ]}
              onPress={() => openChatForStock(question)}
            >
              <Text style={[styles.askPromptChipText, { color: theme.text }]}>
                {question}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={[
    styles.sectionCard,
    {
      backgroundColor: surfaceCardColor,
      borderColor: theme.border,
    },
  ]}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('saveToWatchlist')}</Text>
        <Text style={[styles.helperText, { color: theme.subtext }]}>{t('chooseBookmarkColor')}</Text>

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
          style={[
            styles.saveButton,
            { backgroundColor: accentColorHex },
            saveLoading && styles.explainButtonDisabled,
          ]}
          onPress={saveToWatchlist}
          disabled={saveLoading}
        >
          <Text style={styles.saveButtonText}>
            {saveLoading ? t('saving') : t('addToWatchlist')}
          </Text>
        </Pressable>

        {saveMessage ? <Text style={[styles.helperText, { color: theme.subtext }]}>{saveMessage}</Text> : null}
      </View>

      <View style={[
    styles.sectionCard,
    {
      backgroundColor: surfaceCardColor,
      borderColor: theme.border,
    },
  ]}>
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('simpleSummary')}</Text>
          <Pressable
            style={[
              styles.smallRefreshButton,
              { backgroundColor: accentSoft, borderColor: accentBorder },
            ]}
            onPress={() => setIsSummaryExpanded((current) => !current)}
          >
            <Text style={[styles.smallRefreshButtonText, { color: accentColorHex }]}>
              {isSummaryExpanded
                ? isTraditionalChinese
                  ? '收起'
                  : 'Collapse'
                : isTraditionalChinese
                ? '展開'
                : 'Expand'}
            </Text>
          </Pressable>
        </View>
        <Text
          style={[styles.storyText, { color: theme.text }]}
          numberOfLines={isSummaryExpanded ? undefined : 4}
        >
          {stock.story || (isTraditionalChinese ? '暫時未有摘要。' : 'No summary available yet.')}
        </Text>
      </View>

      <View style={[
    styles.sectionCard,
    {
      backgroundColor: surfaceCardColor,
      borderColor: theme.border,
    },
  ]}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('aiInsights')}</Text>
        <Text style={[styles.helperText, { color: theme.subtext }]}>
          {t('educationalOnly')}
        </Text>

        <View style={styles.aiButtonRow}>
          <Pressable
            style={[
              styles.aiPrimaryButton,
              { backgroundColor: accentColorHex },
              aiLoading && styles.explainButtonDisabled,
            ]}
            onPress={() => handleAiMode('takeaway')}
            disabled={aiLoading}
          >
            <Text style={styles.explainButtonText}>✨ {t('aiTakeaway')}</Text>
          </Pressable>

          <Pressable
            style={[
              styles.secondaryAiButton,
              {
                backgroundColor: accentSoft,
                borderColor: accentBorder,
              },
              aiLoading && styles.explainButtonDisabled,
            ]}
            onPress={() => handleAiMode('beginner')}
            disabled={aiLoading}
          >
            <Text style={[styles.secondaryAiButtonText, { color: accentColorHex }]}>
              👶 {t('beginnerView')}
            </Text>
          </Pressable>
        </View>

        {aiError ? <Text style={styles.errorText}>{aiError}</Text> : null}

        {aiExplanation ? (
          <View
            style={[
              styles.aiCard,
              { backgroundColor: insetCardColor, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.aiText, { color: theme.text }]}>{aiExplanation}</Text>
          </View>
        ) : (
          <Text style={[styles.helperText, { color: theme.subtext }]}>
            {t('chooseAiOption')}
          </Text>
        )}
      </View>

      <View style={[
    styles.sectionCard,
    {
      backgroundColor: surfaceCardColor,
      borderColor: theme.border,
    },
  ]}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('quickSignals')}</Text>

        <View style={styles.signalRow}>
          <View
            style={[
              styles.signalBox,
              { backgroundColor: insetCardColor, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.signalLabel, { color: theme.subtext }]}>{t('trend')}</Text>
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

          <View
            style={[
              styles.signalBox,
              { backgroundColor: insetCardColor, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.signalLabel, { color: theme.subtext }]}>{t('strength')}</Text>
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
          <View
            style={[
              styles.signalBox,
              { backgroundColor: insetCardColor, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.signalLabel, { color: theme.subtext }]}>{t('risk')}</Text>
            <Text
              style={[
                styles.signalValue,
                { color: getRiskColor(stock.risk) },
              ]}
            >
              {formatRisk(stock.risk)}
            </Text>
          </View>

          <View
            style={[
              styles.signalBox,
              { backgroundColor: insetCardColor, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.signalLabel, { color: theme.subtext }]}>{t('momentum')}</Text>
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
      backgroundColor: surfaceCardColor,
      borderColor: theme.border,
    },
  ]}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('whyItMoved')}</Text>
        <Text style={[styles.storyText, { color: theme.text }]}>
          {stock.whyMoved ||
            (isTraditionalChinese
              ? '暫時未有股價變動摘要。'
              : 'No movement summary available yet.')}
        </Text>
      </View>

      <View style={[
    styles.sectionCard,
    {
      backgroundColor: surfaceCardColor,
      borderColor: theme.border,
    },
  ]}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('industryContext')}</Text>
        <Text style={[styles.metaText, { color: theme.text }]}>{t('sector')}: {stock.sector}</Text>
        <Text style={[styles.metaText, { color: theme.text }]}>{t('industry')}: {stock.industry}</Text>
      </View>

      <View style={[
    styles.sectionCard,
    {
      backgroundColor: surfaceCardColor,
      borderColor: theme.border,
    },
  ]}>
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('similarStocks')}</Text>
          <Pressable
            style={[
              styles.smallRefreshButton,
              { backgroundColor: accentSoft, borderColor: accentBorder },
            ]}
            onPress={refreshSimilarStocks}
            disabled={similarLoading}
          >
            <Text style={[styles.smallRefreshButtonText, { color: accentColorHex }]}>
              {similarLoading ? t('loading') : t('refresh')}
            </Text>
          </Pressable>
        </View>

        {stock.similarStocks?.length ? (
          stock.similarStocks.map((item, index) => (
            <Pressable
              key={`${item.ticker}-${index}`}
              style={[
                styles.listCard,
                { backgroundColor: insetCardColor, borderColor: theme.border },
              ]}
              onPress={() =>
                navigation.push('StockDetail', { ticker: item.ticker })
              }
            >
              <Text style={[styles.listTicker, { color: theme.text }]}>{item.ticker}</Text>
              <Text style={[styles.listReason, { color: theme.subtext }]}>{item.reason}</Text>
              <Text style={[styles.tapHint, { color: accentColorHex }]}>{t('tapToOpen')}</Text>
            </Pressable>
          ))
        ) : (
          <Text style={[styles.emptyText, { color: theme.subtext }]}>
            {t('noSimilarStocksYet')}
          </Text>
        )}
      </View>

      <View style={[
    styles.sectionCard,
    {
      backgroundColor: surfaceCardColor,
      borderColor: theme.border,
    },
  ]}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('latestNews')}</Text>
        {stock.news?.length ? (
          stock.news.map((item, index) => (
            <Pressable
              key={`${item.headline}-${index}`}
              style={({ pressed }) => [
                styles.newsCard,
                { backgroundColor: insetCardColor, borderColor: theme.border },
                pressed && styles.newsCardPressed,
              ]}
              onPress={() => handleOpenHeadline(item.url)}
            >
              <Text style={[styles.newsHeadline, { color: theme.text }]}>{item.headline}</Text>
              <Text style={[styles.newsSource, { color: accentColorHex }]}>{item.source}</Text>
              <Text style={[styles.newsPublished, { color: theme.subtext }]}>
                {formatPublishedAt(item.datetime)}
              </Text>
            </Pressable>
          ))
        ) : (
          <Text style={[styles.emptyText, { color: theme.subtext }]}>{t('noRecentNews')}</Text>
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
    borderWidth: 1,
    borderColor: '#1f2937',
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
  performanceRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  askApinvestButton: {
    marginTop: 14,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  askApinvestButtonText: {
    fontSize: 13,
    fontWeight: '800',
  },
  askPromptRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  askPromptChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  askPromptChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  performanceCard: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderWidth: 1,
  },
  performanceLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#9ca3af',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  performanceValue: {
    marginTop: 8,
    fontSize: 16,
    fontWeight: '800',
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
  aiPrimaryButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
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
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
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
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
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
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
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
    borderRadius: 16,
    padding: 14,
    marginTop: 12,
    borderWidth: 1,
  },
  newsCardPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.99 }],
  },
  newsHeadline: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
    lineHeight: 21,
  },
  newsSource: {
    marginTop: 8,
    fontSize: 13,
    fontWeight: '700',
    color: '#2563eb',
  },
  newsPublished: {
    marginTop: 6,
    fontSize: 12,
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
    alignItems: 'stretch',
  },
  secondaryAiButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  secondaryAiButtonText: {
    color: '#3730a3',
    fontSize: 15,
    fontWeight: '800',
  },
  smallRefreshButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  smallRefreshButtonText: {
    color: '#3730a3',
    fontSize: 13,
    fontWeight: '800',
  },
});
