import { API_BASE_URL } from '../config';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import HelpIconButton from '../components/HelpIconButton';
import HelpModal from '../components/HelpModal';
import { useAppSettings } from '../context/SettingsContext';
import { getHelpContent, HelpContentKey } from '../lib/helpContent';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Pressable,
  Linking,
  Image,
  InteractionManager,
} from 'react-native';
import axios from 'axios';
import MiniStockChart, { ChartPoint, StockChartRange } from '../components/MiniStockChart';
import WhyItMattersCard, { WhyItMattersBlock } from '../components/WhyItMattersCard';
import { useAuth } from '../context/AuthContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { useChatContext } from '../context/ChatContext';
import { UI } from '../styles/uiTokens';

type SimilarStock = {
  ticker: string;
  reason: string;
};

type NewsItem = {
  headline: string;
  originalHeadline?: string;
  translated?: boolean;
  source: string;
  datetime: number | string | null;
  url: string;
};

type StockChartResponse = {
  ticker: string;
  range: StockChartRange;
  points: ChartPoint[];
  partial?: boolean;
};

type StockSummary = {
  ticker: string;
  name: string;
  logoUrl?: string;
  price: number;
  changePercent: number;
  dailyChangePercent: number;
  monthlyChangePercent: number | null;
  yearlyChangePercent: number | null;
  sector: string;
  industry: string;
  companyDescription?: string;
  quickTakeaway?: string;
  trend: string;
  strength: number;
  risk: number;
  momentum: string;
  whyItMattersBlock?: WhyItMattersBlock;
  isCurated?: boolean;
  limitedData?: boolean;
  partial?: boolean;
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
  const routeLimitedHint = route.params?.limitedData === true || route.params?.isCurated === false;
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
  const [whyMovedLoading, setWhyMovedLoading] = useState(false);
  const [newsLoading, setNewsLoading] = useState(false);
  const [whyMovedText, setWhyMovedText] = useState('');
  const [similarStocks, setSimilarStocks] = useState<SimilarStock[]>([]);
  const [newsItems, setNewsItems] = useState<NewsItem[]>([]);
  const [deferredStarted, setDeferredStarted] = useState(false);
  const [selectedChartRange, setSelectedChartRange] = useState<StockChartRange>('1M');
  const [chartData, setChartData] = useState<ChartPoint[]>([]);
  const [chartLoading, setChartLoading] = useState(false);

  const [bookmarkColor, setBookmarkColor] = useState('blue');
  const [saveLoading, setSaveLoading] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [helpKey, setHelpKey] = useState<HelpContentKey | null>(null);

  function formatStrength(value: number) {
    if (isTraditionalChinese) {
      if (value >= 4) return '偏強';
      if (value >= 2) return '中等';
      return '偏弱';
    }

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
    if (isTraditionalChinese) {
      if (value >= 3) return '偏高';
      if (value >= 2) return '中等';
      return '偏低';
    }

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
    if (!value) {
      return isTraditionalChinese ? '未明' : 'Unknown';
    }

    if (isTraditionalChinese) {
      if (value === 'strong') return '偏強';
      if (value === 'mixed') return '參差';
      if (value === 'weak') return '偏弱';
    }

    return value.charAt(0).toUpperCase() + value.slice(1);
  }

  function formatPublishedAt(value: number | string | null) {
    if (!value) {
      return isTraditionalChinese ? '時間未明' : 'Time unavailable';
    }

    const date =
      typeof value === 'number'
        ? new Date(value * 1000)
        : new Date(/^\d+$/.test(value) ? Number(value) * 1000 : value);

    if (Number.isNaN(date.getTime())) {
      return isTraditionalChinese ? '時間未明' : 'Time unavailable';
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

  async function fetchChartData(range: StockChartRange, signal?: AbortSignal) {
    try {
      setChartLoading(true);

      const res = await axios.get<StockChartResponse>(
        `${API_BASE_URL}/api/stocks/${ticker}/chart`,
        {
          params: { range },
          signal,
        }
      );

      setChartData(Array.isArray(res.data?.points) ? res.data.points : []);
    } catch (err) {
      if (signal?.aborted) {
        return;
      }
      console.warn('Unable to load chart data:', err);
      setChartData([]);
    } finally {
      if (!signal?.aborted) {
        setChartLoading(false);
      }
    }
  }

  function openChatForStock(prefill?: string) {
    const nextPrefill =
      prefill ||
      (isTraditionalChinese ? '用簡單方式解釋這隻股票' : 'Explain this stock in simple terms');
    const sourceScreenLabel = isTraditionalChinese ? '股票詳情' : 'Stock Detail';

    navigation.getParent()?.navigate('Chat', {
      stockTicker: stock?.ticker || ticker,
      sourceScreen: sourceScreenLabel,
      prefill: nextPrefill,
    });
  }

  async function fetchStock(signal?: AbortSignal) {
    try {
      setLoading(true);
      setError(null);
      setAiExplanation('');
      setAiError(null);
      setWhyMovedText('');
      setSimilarStocks([]);
      setNewsItems([]);
      setDeferredStarted(false);
      setSimilarLoading(false);
      setWhyMovedLoading(false);
      setNewsLoading(false);

      const res = await axios.get<StockSummary>(`${API_BASE_URL}/api/stocks/${ticker}/basic`, {
        params: { language },
        signal,
      });
      setStock(res.data);
    } catch (err) {
      if (signal?.aborted) {
        return;
      }
      console.warn(err);
      setError(
        isTraditionalChinese
          ? '暫時無法載入股票詳情。'
          : 'Unable to load stock details right now.'
      );
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }

  async function fetchWhyMoved(signal?: AbortSignal) {
    try {
      setWhyMovedLoading(true);

      const res = await axios.get<{ text?: string }>(
        `${API_BASE_URL}/api/stocks/${ticker}/why-moved`,
        {
          params: { language },
          signal,
        }
      );

      setWhyMovedText(res.data?.text || '');
    } catch (err) {
      if (signal?.aborted) {
        return;
      }
      console.warn('Unable to load why-moved summary:', err);
      setWhyMovedText('');
    } finally {
      if (!signal?.aborted) {
        setWhyMovedLoading(false);
      }
    }
  }

  async function fetchNews(signal?: AbortSignal) {
    try {
      setNewsLoading(true);

      const res = await axios.get<NewsItem[]>(`${API_BASE_URL}/api/stocks/${ticker}/news`, {
        params: { language },
        signal,
      });

      setNewsItems(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      if (signal?.aborted) {
        return;
      }
      console.warn('Unable to load stock news:', err);
      setNewsItems([]);
    } finally {
      if (!signal?.aborted) {
        setNewsLoading(false);
      }
    }
  }

  async function fetchSimilarStocks(signal?: AbortSignal, exclude: string[] = []) {
    try {
      setSimilarLoading(true);

      const res = await axios.get(`${API_BASE_URL}/api/stocks/${ticker}/similar`, {
        params: { exclude: exclude.join(',') },
        signal,
      });

      setSimilarStocks(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      if (signal?.aborted) {
        return;
      }
      console.warn('Unable to load similar stocks:', err);
      setSimilarStocks([]);
    } finally {
      if (!signal?.aborted) {
        setSimilarLoading(false);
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

      setAiExplanation(
        res.data?.text ||
          (isTraditionalChinese ? '暫時未有 AI 解釋。' : 'No AI explanation available.')
      );
    } catch (err) {
      console.warn(err);
      setAiError(
        isTraditionalChinese
          ? '暫時無法產生 AI 內容。'
          : 'Unable to generate AI text right now.'
      );
    } finally {
      setAiLoading(false);
    }
  }

  async function refreshSimilarStocks() {
    if (!stock) return;

    try {
      await fetchSimilarStocks(undefined, similarStocks.map((item) => item.ticker));
    } catch (e) {
      console.warn(e);
    }
  }

  async function saveToWatchlist() {
    if (!stock) return;
  
    if (!USER_ID || !session?.access_token) {
      setSaveMessage(isTraditionalChinese ? '請先登入。' : 'Please log in first.');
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
  
      setSaveMessage(isTraditionalChinese ? '已儲存到自選股。' : 'Saved to watchlist');
    } catch (e) {
      console.warn(e);
      setSaveMessage(isTraditionalChinese ? '暫時無法儲存。' : 'Unable to save right now');
    } finally {
      setSaveLoading(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    fetchStock(controller.signal);
    return () => controller.abort();
  }, [ticker, language]);

  useEffect(() => {
    const controller = new AbortController();
    fetchChartData(selectedChartRange, controller.signal);
    return () => controller.abort();
  }, [selectedChartRange, ticker]);

  useEffect(() => {
    if (loading || !stock?.ticker) {
      return;
    }

    const controller = new AbortController();
    setDeferredStarted(true);

    const interactionTask = InteractionManager.runAfterInteractions(() => {
      fetchWhyMoved(controller.signal);
      fetchNews(controller.signal);
      if (!routeLimitedHint && !stock?.limitedData && stock?.isCurated !== false) {
        fetchSimilarStocks(controller.signal);
      }
    });

    return () => {
      controller.abort();
      interactionTask.cancel();
    };
  }, [loading, stock?.ticker, stock?.limitedData, stock?.isCurated, routeLimitedHint, language]);

  useFocusEffect(
    useCallback(() => {
      setChatContext({
        activeStock: String(ticker || '').toUpperCase(),
        activeTheme: null,
        activeSector: null,
        sourceScreen: isTraditionalChinese ? '股票詳情' : 'Stock Detail',
      });
    }, [isTraditionalChinese, setChatContext, ticker])
  );

  const companyDescription = useMemo(
    () =>
      stock?.companyDescription ||
      (isTraditionalChinese
        ? '主要從事特定商業或服務業務。'
        : 'Operates a specific commercial or service business.'),
    [stock?.companyDescription, isTraditionalChinese]
  );
  const quickTakeaway = useMemo(
    () =>
      stock?.quickTakeaway ||
      (isTraditionalChinese
        ? '目前走勢較平衡，仍要看後續是否有更清楚方向。'
        : 'The setup looks balanced for now, and it still needs a clearer next move.'),
    [stock?.quickTakeaway, isTraditionalChinese]
  );
  const selectedHelpContent = useMemo(
    () => getHelpContent(helpKey, language),
    [helpKey, language]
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
  const isLimitedStock = routeLimitedHint || stock.limitedData === true || stock.isCurated === false;
  const normalizedSector = String(stock.sector || '').trim().toLowerCase();
  const normalizedIndustry = String(stock.industry || '').trim().toLowerCase();
  const hasKnownIndustryContext =
    Boolean(normalizedSector && !['unknown', '未知'].includes(normalizedSector)) ||
    Boolean(normalizedIndustry && !['unknown', '未知'].includes(normalizedIndustry));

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
        <View style={styles.companyNameRow}>
          <Text style={[styles.companyName, { color: theme.subtext }]}>{stock.name}</Text>
          {stock.logoUrl ? (
            <Image
              source={{ uri: stock.logoUrl }}
              style={[styles.companyLogo, { backgroundColor: insetCardColor, borderColor: theme.border }]}
              resizeMode="contain"
            />
          ) : (
            <View
              style={[
                styles.companyLogoFallback,
                { backgroundColor: insetCardColor, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.companyLogoFallbackText, { color: theme.text }]}>
                {stock.ticker.charAt(0)}
              </Text>
            </View>
          )}
        </View>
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
            isTraditionalChinese ? '這隻股票有什麼風險？' : 'What are the risks of this stock?',
            isTraditionalChinese ? '這隻股票為什麼在波動？' : 'Why is this stock moving?',
          ].map((question, index) => (
            <Pressable
              key={`${index}-${question}`}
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

      <MiniStockChart
        points={chartData}
        selectedRange={selectedChartRange}
        loading={chartLoading}
        onSelectRange={setSelectedChartRange}
        theme={theme}
        accentColorHex={accentColorHex}
        isTraditionalChinese={isTraditionalChinese}
      />

      {isLimitedStock ? (
        <View
          style={[
            styles.limitedDataNotice,
            { backgroundColor: accentSoft, borderColor: accentBorder },
          ]}
        >
          <Text style={[styles.limitedDataNoticeText, { color: theme.text }]}>
            {isTraditionalChinese
              ? '可用資料有限。此股票暫未納入 APinvest 精選主題清單。'
              : 'Limited data available. This stock is not part of APinvest’s curated theme list yet.'}
          </Text>
        </View>
      ) : null}

      <View
        style={[
          styles.sectionCard,
          {
            backgroundColor: surfaceCardColor,
            borderColor: theme.border,
          },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          {isTraditionalChinese ? '這間公司是做什麼的' : 'What this company does'}
        </Text>
        <Text style={[styles.storyText, { color: theme.text }]}>
          {companyDescription}
        </Text>
      </View>

      <View
        style={[
          styles.sectionCard,
          {
            backgroundColor: surfaceCardColor,
            borderColor: theme.border,
          },
        ]}
      >
        <View style={styles.sectionTitleRow}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            {isTraditionalChinese ? '快速重點' : 'Quick takeaway'}
          </Text>
          <HelpIconButton onPress={() => setHelpKey('quickTakeaway')} />
        </View>
        <Text style={[styles.storyText, { color: theme.text }]}>
          {quickTakeaway}
        </Text>
      </View>

      {!isLimitedStock ? (
        <WhyItMattersCard
          block={stock.whyItMattersBlock}
          theme={theme}
          accentColorHex={accentColorHex}
          isTraditionalChinese={isTraditionalChinese}
          onPressHelp={() => setHelpKey('whyItMatters')}
        />
      ) : null}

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
        <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('whyItMoved')}</Text>
        {whyMovedLoading ? (
          <Text style={[styles.helperText, { color: theme.subtext }]}>
            {isTraditionalChinese ? '正在載入近期變動原因...' : 'Loading recent move summary...'}
          </Text>
        ) : (
          <Text style={[styles.storyText, { color: theme.text }]}>
            {whyMovedText ||
              (isTraditionalChinese
                ? '暫時未有近期變動原因。'
                : 'No recent move summary yet.')}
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
        <View style={styles.sectionTitleRow}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('quickSignals')}</Text>
          <HelpIconButton onPress={() => setHelpKey('quickSignals')} />
        </View>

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
        <View style={styles.sectionTitleRow}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('aiInsights')}</Text>
          <HelpIconButton onPress={() => setHelpKey('aiInsights')} />
        </View>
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

      {hasKnownIndustryContext ? (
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
      ) : null}

      {deferredStarted && !isLimitedStock ? (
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

          {similarLoading && !similarStocks.length ? (
            <Text style={[styles.helperText, { color: theme.subtext }]}>
              {isTraditionalChinese ? '正在載入相似股票...' : 'Loading similar stocks...'}
            </Text>
          ) : similarStocks.length ? (
            similarStocks.map((item) => (
              <Pressable
                key={item.ticker}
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
      ) : null}

      {deferredStarted ? (
        <View style={[
      styles.sectionCard,
      {
        backgroundColor: surfaceCardColor,
        borderColor: theme.border,
      },
    ]}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('latestNews')}</Text>
          {newsLoading && !newsItems.length ? (
            <Text style={[styles.helperText, { color: theme.subtext }]}>
              {isTraditionalChinese ? '正在載入最新消息...' : 'Loading latest news...'}
            </Text>
          ) : newsItems.length ? (
            newsItems.map((item, index) => (
              <Pressable
                key={`${item.headline}-${item.source}-${String(item.datetime ?? index)}`}
                style={({ pressed }) => [
                  styles.newsCard,
                  { backgroundColor: insetCardColor, borderColor: theme.border },
                  pressed && styles.newsCardPressed,
                ]}
                onPress={() => handleOpenHeadline(item.url)}
              >
                <Text style={[styles.newsHeadline, { color: theme.text }]}>{item.headline}</Text>
                {item.translated && item.originalHeadline ? (
                  <Text style={[styles.newsOriginalHeadline, { color: theme.subtext }]}>
                    {item.originalHeadline}
                  </Text>
                ) : null}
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
      ) : null}

      <HelpModal
        visible={!!helpKey}
        title={selectedHelpContent.title}
        description={selectedHelpContent.lines}
        onClose={() => setHelpKey(null)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f4f7fb',
  },
  contentContainer: {
    padding: UI.screenPadding,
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
    borderRadius: UI.cardRadiusSm,
    
  },
  retryButtonText: {
    color: '#fff',
    fontWeight: '600',
  },
  heroCard: {
    backgroundColor: '#111827',
    borderRadius: UI.cardRadiusLg,
    padding: UI.cardPaddingLg,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#1f2937',
  },
  ticker: {
    fontSize: 28,
    fontWeight: '800',
    color: '#fff',
  },
  companyNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  companyLogo: {
    width: 68,
    height: 68,
    borderRadius: 18,
    borderWidth: 1,
  },
  companyLogoFallback: {
    width: 68,
    height: 68,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  companyLogoFallbackText: {
    fontSize: 26,
    fontWeight: '800',
  },
  companyName: {
    fontSize: 15,
    color: '#d1d5db',
    flexShrink: 1,
    paddingRight: 10,
  },
  price: {
    marginTop: 10,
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
    borderRadius: UI.cardRadiusSm,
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
    borderRadius: UI.chipRadius,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  askPromptChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  performanceCard: {
    flex: 1,
    borderRadius: UI.cardRadiusSm,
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
  limitedDataNotice: {
    borderWidth: 1,
    borderRadius: UI.cardRadiusMd,
    paddingHorizontal: UI.cardPaddingSm,
    paddingVertical: 12,
    marginBottom: UI.sectionGap - 2,
  },
  limitedDataNoticeText: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '700',
  },
  sectionCard: {
    backgroundColor: '#fff',
    borderRadius: UI.cardRadiusLg,
    paddingHorizontal: UI.cardPaddingMd,
    paddingVertical: UI.cardPaddingMd + 4,
    marginBottom: UI.sectionGap - 2,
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
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  storyText: {
    fontSize: 15,
    lineHeight: 24,
    color: '#374151',
    marginTop: 12,
    flexShrink: 1,
    width: '100%',
  },
  explainButton: {
    flex: 1,
    
    paddingVertical: 14,
    borderRadius: UI.cardRadiusSm,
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
    borderRadius: UI.cardRadiusSm,
    alignItems: 'center',
  },
  aiPrimaryButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: UI.cardRadiusSm,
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
    borderRadius: UI.cardRadiusSm,
    padding: UI.cardPaddingSm,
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
    borderRadius: UI.cardRadiusSm,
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
    borderRadius: UI.cardRadiusSm,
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
    borderRadius: UI.cardRadiusSm,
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
  newsOriginalHeadline: {
    marginTop: 6,
    fontSize: 12,
    lineHeight: 18,
    color: '#6b7280',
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
    borderRadius: UI.cardRadiusSm,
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
    borderRadius: UI.smallButtonRadius,
    borderWidth: 1,
  },
  smallRefreshButtonText: {
    color: '#3730a3',
    fontSize: 13,
    fontWeight: '800',
  },
});
