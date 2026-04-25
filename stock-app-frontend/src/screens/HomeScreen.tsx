import { API_BASE_URL } from '../config';
import React, { useEffect, useMemo, useState } from 'react';
import HelpIconButton from '../components/HelpIconButton';
import HelpModal from '../components/HelpModal';
import WhyItMattersCard, { WhyItMattersBlock } from '../components/WhyItMattersCard';
import { useAppSettings } from '../context/SettingsContext';
import { getHelpContent, HelpContentKey } from '../lib/helpContent';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import axios from 'axios';
import { UI } from '../styles/uiTokens';

type IndexMovement = {
  name: string;
  ticker: string;
  price: number;
  changePercent: number;
  inverseColor?: boolean;
};

type SectorRanking = {
  name: string;
  score: number;
  changePercent: number;
  breadthPercent: number;
  industryGroups: string[];
  leaders: string[];
  stockCount: number;
};

type ThemeRanking = {
  name: string;
  score: number;
  changePercent: number;
  breadthPercent: number;
  industryGroups: string[];
  leaders: string[];
  stockCount: number;
};

type NewsHeadline = {
  headline: string;
  originalHeadline?: string;
  translated?: boolean;
  source: string;
  url: string;
  datetime: number | string | null;
};

type MarketSummaryResponse = {
  marketPulse: string;
  indexMovements: IndexMovement[];
  partial?: boolean;
  updatedAt?: string;
};

type RankingResponse<T> = {
  items: T[];
  partial?: boolean;
  updatedAt?: string;
};

type NewsResponse = {
  items: NewsHeadline[];
  partial?: boolean;
  updatedAt?: string;
};

const whatsNewV36 = {
  en: [
    'Fixed iOS login page freeze',
    'Fixed iOS Discover tab glitching',
  ],
  zh: [
    '修正 iOS 登入頁面卡住問題',
    '修正 iOS 探索頁觸控和滑動異常',
  ],
};

const whatsNewV35 = {
  en: [
    'Clearer stock explanations',
    'New Search: Most Active & Movers',
    'Faster loading across the app',
    'Watchlist notes + smoother refresh',
    'Bigger, easier-to-read Chat',
    'Better Discover insights',
    'New help buttons for each section',
    'Notifications Center added',
  ],
  zh: [
    '更清晰的股票解釋',
    '全新搜尋：最活躍 & 最大變動',
    '整體載入速度更快',
    '觀察清單支援筆記＋更順暢更新',
    '聊天畫面更大、更易閱讀',
    '探索頁內容更清晰',
    '新增各區塊說明按鈕',
    '新增通知中心',
  ],
};

function formatSignedPercent(value: number) {
  const fixed = value.toFixed(2);
  return `${value >= 0 ? '+' : ''}${fixed}%`;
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

function buildMarketWhyBlock(
  marketSummary: MarketSummaryResponse | null,
  sectorRankings: SectorRanking[],
  topThemes: ThemeRanking[],
  isTraditionalChinese: boolean
): WhyItMattersBlock | null {
  if (!marketSummary && !sectorRankings.length && !topThemes.length) {
    return null;
  }

  const topSector = sectorRankings?.[0];
  const topTheme = topThemes?.[0];
  const marketPulse = marketSummary?.marketPulse || 'Cautious';

  if (isTraditionalChinese) {
    const pulseHeadline =
      marketPulse === 'Safe'
        ? '市場今天較願意承擔風險'
        : marketPulse === 'Bad'
        ? '市場今天偏向保守'
        : '市場今天保持審慎';

    return {
      headline: pulseHeadline,
      whyItMatters: topSector
        ? `${topSector.name} 是今天的領先方向，常會帶動整體氣氛。`
        : '今天先看板塊強弱和動能變化。',
      whyNow: topTheme
        ? `${topTheme.name} 正在吸引注意，所以資金流向更值得看。`
        : '市場現在正看板塊強弱和動能。',
      whatToWatch: topSector
        ? `留意 ${topSector.name} 是否續強，以及其他板塊會否跟上。`
        : '留意是否有更多板塊一起轉強或轉弱。',
      riskNote:
        marketPulse === 'Bad'
          ? '如果只靠少數方向撐市，市況可能比看起來更弱。'
          : '若焦點只集中在少數熱門方向，短線波動仍可能加大。',
    };
  }

  const pulseHeadline =
    marketPulse === 'Safe'
      ? 'Risk appetite looks healthier today'
      : marketPulse === 'Bad'
      ? 'The market looks more defensive today'
      : 'The market is staying cautious today';

  return {
    headline: pulseHeadline,
    whyItMatters: topSector
      ? `${topSector.name} is leading today, and sector strength often shapes the broader mood.`
      : 'Sector strength and momentum are setting the tone today.',
    whyNow: topTheme
      ? `${topTheme.name} is getting attention now, so leadership matters more.`
      : 'The market is focused on sector strength and momentum.',
    whatToWatch: topSector
      ? `Watch whether ${topSector.name} keeps leading and whether other sectors join in.`
      : 'Watch whether more parts of the market start moving together.',
    riskNote:
      marketPulse === 'Bad'
        ? 'If only a few areas are holding up, the market can look steadier than it is.'
        : 'If attention stays crowded in only a few hot areas, short-term moves can get choppy.',
  };
}

export default function HomeScreen({ navigation }: any) {
  const [marketSummary, setMarketSummary] = useState<MarketSummaryResponse | null>(null);
  const [sectorRankings, setSectorRankings] = useState<SectorRanking[]>([]);
  const [topThemes, setTopThemes] = useState<ThemeRanking[]>([]);
  const [newsHeadlines, setNewsHeadlines] = useState<NewsHeadline[]>([]);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [rankingsLoading, setRankingsLoading] = useState(false);
  const [newsLoading, setNewsLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [rankingsError, setRankingsError] = useState<string | null>(null);
  const [newsError, setNewsError] = useState<string | null>(null);
  const [helpKey, setHelpKey] = useState<HelpContentKey | null>(null);
  const [notificationsVisible, setNotificationsVisible] = useState(false);
  const [disclaimerVisible, setDisclaimerVisible] = useState(false);
  const { theme, accentColorHex, settings, language, isTraditionalChinese, t } = useAppSettings();
  const insets = useSafeAreaInsets();

  const accentSoft = useMemo(() => `${accentColorHex}14`, [accentColorHex]);
  const accentBorder = useMemo(() => `${accentColorHex}2A`, [accentColorHex]);
  const pulseTone = useMemo(() => {
    switch (marketSummary?.marketPulse) {
      case 'Safe':
        return {
          label: isTraditionalChinese ? '安全' : 'Safe',
          backgroundColor: '#ecfdf3',
          borderColor: '#86efac',
          badgeColor: '#166534',
          badgeBackground: '#dcfce7',
          subtitle:
            isTraditionalChinese
              ? '今日風險偏好較健康，廣度較穩，波動也較溫和。'
              : 'Risk appetite looks healthy today, with steadier breadth and calmer moves.',
        };
      case 'Bad':
        return {
          label: isTraditionalChinese ? '偏弱' : 'Bad',
          backgroundColor: '#fef2f2',
          borderColor: '#fca5a5',
          badgeColor: '#991b1b',
          badgeBackground: '#fee2e2',
          subtitle:
            isTraditionalChinese
              ? '今日市況偏弱，選股要更審慎。'
              : 'Conditions look weak today, so it helps to stay selective.',
        };
      default:
        return {
          label: isTraditionalChinese ? '審慎' : 'Cautious',
          backgroundColor: '#fefce8',
          borderColor: '#fde68a',
          badgeColor: '#a16207',
          badgeBackground: '#fef3c7',
          subtitle:
            isTraditionalChinese
              ? '今日市場偏審慎，因此領漲方向和廣度更重要。'
              : 'The market is acting cautiously today, so leadership and breadth matter more.',
        };
    }
  }, [isTraditionalChinese, marketSummary?.marketPulse]);
  const headerSurface = useMemo(
    () => ({
      backgroundColor: settings.darkMode ? theme.card : pulseTone.backgroundColor,
      borderColor: settings.darkMode ? theme.border : pulseTone.borderColor,
      iconBackgroundColor: settings.darkMode ? theme.background : '#ffffffaa',
      iconBorderColor: settings.darkMode ? theme.border : pulseTone.borderColor,
    }),
    [pulseTone.backgroundColor, pulseTone.borderColor, settings.darkMode, theme.background, theme.border, theme.card]
  );
  const marketWhyBlock = useMemo(
    () => buildMarketWhyBlock(marketSummary, sectorRankings, topThemes, isTraditionalChinese),
    [marketSummary, sectorRankings, topThemes, isTraditionalChinese]
  );
  const marketWhyPreview = useMemo(
    () =>
      isTraditionalChinese
        ? '市場現在正看板塊強弱和動能。'
        : 'The market is focused on sector strength and momentum.',
    [isTraditionalChinese]
  );
  const selectedHelpContent = useMemo(
    () => getHelpContent(helpKey, language),
    [helpKey, language]
  );

  async function fetchMarketSummary(signal?: AbortSignal) {
    try {
      setSummaryLoading(true);
      setSummaryError(null);
      const res = await axios.get<MarketSummaryResponse>(`${API_BASE_URL}/api/stocks/market-summary`, {
        signal,
      });
      setMarketSummary(res.data);
    } catch (err) {
      if (signal?.aborted) {
        return;
      }
      console.warn(err);
      setSummaryError(isTraditionalChinese ? '暫時無法載入市場概覽。' : 'Unable to load market summary right now.');
    } finally {
      if (!signal?.aborted) {
        setSummaryLoading(false);
      }
    }
  }

  async function fetchRankings(signal?: AbortSignal) {
    try {
      setRankingsLoading(true);
      setRankingsError(null);
      const [sectorRes, themeRes] = await Promise.all([
        axios.get<RankingResponse<SectorRanking>>(`${API_BASE_URL}/api/stocks/top-sectors`, {
          signal,
        }),
        axios.get<RankingResponse<ThemeRanking>>(`${API_BASE_URL}/api/stocks/theme-rankings`, {
          signal,
        }),
      ]);

      setSectorRankings(Array.isArray(sectorRes.data?.items) ? sectorRes.data.items.slice(0, 5) : []);
      setTopThemes(Array.isArray(themeRes.data?.items) ? themeRes.data.items.slice(0, 5) : []);
    } catch (err) {
      if (signal?.aborted) {
        return;
      }
      console.warn(err);
      setRankingsError(isTraditionalChinese ? '暫時無法載入板塊和主題。' : 'Unable to load sectors and themes right now.');
    } finally {
      if (!signal?.aborted) {
        setRankingsLoading(false);
      }
    }
  }

  async function fetchHomeNews(signal?: AbortSignal) {
    try {
      setNewsLoading(true);
      setNewsError(null);
      const res = await axios.get<NewsResponse>(`${API_BASE_URL}/api/stocks/home-news`, {
        params: { language },
        signal,
      });
      setNewsHeadlines(Array.isArray(res.data?.items) ? res.data.items : []);
    } catch (err) {
      if (signal?.aborted) {
        return;
      }
      console.warn(err);
      setNewsError(isTraditionalChinese ? '暫時無法載入新聞標題。' : 'Unable to load headlines right now.');
    } finally {
      if (!signal?.aborted) {
        setNewsLoading(false);
      }
    }
  }

  async function fetchHomeData(isRefreshing = false, signal?: AbortSignal) {
    if (isRefreshing) {
      setRefreshing(true);
    }

    await fetchMarketSummary(signal);
    if (signal?.aborted) {
      return;
    }

    await fetchRankings(signal);
    if (signal?.aborted) {
      return;
    }

    await fetchHomeNews(signal);

    if (!signal?.aborted && isRefreshing) {
      setRefreshing(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    fetchHomeData(false, controller.signal);
    return () => controller.abort();
  }, [language]);

  function openTab(tabName: 'Search' | 'Discover' | 'Chat') {
    navigation.getParent()?.navigate(tabName);
  }

  function handleOpenTheme(themeName: string) {
    navigation.navigate('ThemeDetail', { theme: themeName });
  }

  function handleOpenSector(sectorName: string) {
    navigation.navigate('SectorDetail', {
      sector: sectorName,
      sectorName,
    });
  }

  function handleOpenProfile() {
    navigation.navigate('Profile');
  }

  function handleOpenSettings() {
    navigation.navigate('Settings');
  }

  function handleOpenNotifications() {
    setNotificationsVisible(true);
  }

  function handleOpenDisclaimer() {
    setDisclaimerVisible(true);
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

  return (
    <>
    <ScrollView
      style={[styles.container, { backgroundColor: theme.background }]}
      contentContainerStyle={[
        styles.contentContainer,
        {
          paddingTop: Math.max(insets.top, 18) + 6,
          paddingBottom: Math.max(insets.bottom, 20) + 28,
        },
      ]}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => fetchHomeData(true)} />
      }
      showsVerticalScrollIndicator={false}
    >
      <View
        style={[
          styles.headerShell,
          {
            backgroundColor: headerSurface.backgroundColor,
            borderColor: headerSurface.borderColor,
          },
        ]}
      >
        <View style={styles.headerRow}>
          <View style={styles.headerMeta}>
            <Text style={[styles.headerEyebrow, { color: pulseTone.badgeColor }]}>
              {t('home')}
            </Text>
            <View
              style={[
                styles.headerPulseBadge,
                { backgroundColor: pulseTone.badgeBackground },
              ]}
            >
              <Text style={[styles.headerPulseBadgeText, { color: pulseTone.badgeColor }]}>
                {pulseTone.label}
              </Text>
            </View>
          </View>

          <View style={styles.headerActions}>
            <Pressable
              style={[
                styles.headerIconButton,
                {
                  backgroundColor: headerSurface.iconBackgroundColor,
                  borderColor: headerSurface.iconBorderColor,
                },
              ]}
              onPress={handleOpenNotifications}
            >
              <Ionicons name="notifications-outline" size={20} color={theme.text} />
            </Pressable>
            <Pressable
              style={[
                styles.headerIconButton,
                {
                  backgroundColor: headerSurface.iconBackgroundColor,
                  borderColor: headerSurface.iconBorderColor,
                },
              ]}
              onPress={handleOpenDisclaimer}
            >
              <Ionicons name="alert-circle-outline" size={20} color={theme.text} />
            </Pressable>
            <Pressable
              style={[
                styles.headerIconButton,
                {
                  backgroundColor: headerSurface.iconBackgroundColor,
                  borderColor: headerSurface.iconBorderColor,
                },
              ]}
              onPress={handleOpenSettings}
            >
              <Ionicons name="settings-outline" size={20} color={theme.text} />
            </Pressable>
            <Pressable
              style={[
                styles.headerIconButton,
                {
                  backgroundColor: headerSurface.iconBackgroundColor,
                  borderColor: headerSurface.iconBorderColor,
                },
              ]}
              onPress={handleOpenProfile}
            >
              <Ionicons name="person-circle-outline" size={22} color={theme.text} />
            </Pressable>
          </View>
        </View>

        <View style={styles.headerCopy}>
            <Text style={[styles.headerTitle, { color: theme.text }]}>
              {isTraditionalChinese ? '今日市場發生什麼事？' : 'What is going on today?'}
          </Text>
          <Text style={[styles.headerSubtitle, { color: theme.subtext }]}>
            {pulseTone.subtitle}
          </Text>
        </View>
      </View>

      {marketWhyBlock ? (
        <WhyItMattersCard
          block={marketWhyBlock}
          titleOverride={isTraditionalChinese ? '為何今天重要' : 'Why today matters'}
          previewTextOverride={marketWhyPreview}
          sectionLabelsOverride={{
            whyItMatters: isTraditionalChinese ? '為何今天重要' : 'Why today matters',
            whyNow: isTraditionalChinese ? '為何是現在' : 'Why now',
            whatToWatch: isTraditionalChinese ? '可以觀察什麼' : 'What to watch',
            riskNote: isTraditionalChinese ? '主要風險' : 'Main risk',
            close: isTraditionalChinese ? '關閉' : 'Close',
          }}
          theme={theme}
          accentColorHex={accentColorHex}
          isTraditionalChinese={isTraditionalChinese}
        />
      ) : (
        <View
          style={[
            styles.loadingCard,
            {
              backgroundColor: theme.card,
              borderColor: theme.border,
            },
          ]}
        >
          <Text style={[styles.loadingCardTitle, { color: theme.text }]}>
            {isTraditionalChinese ? '為何今天重要' : 'Why today matters'}
          </Text>
          <Text style={[styles.loadingCardText, { color: theme.subtext }]}>
            {summaryLoading
              ? isTraditionalChinese
                ? '正在準備今日市場畫面...'
                : 'Preparing today’s market view...'
              : summaryError || (isTraditionalChinese ? '暫時未能提供今天重點。' : 'Today’s market context is unavailable right now.')}
          </Text>
        </View>
      )}

      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleRow}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            {isTraditionalChinese ? '市場概覽' : 'Market overview'}
          </Text>
          <HelpIconButton onPress={() => setHelpKey('marketOverview')} />
        </View>
        <Text style={[styles.sectionSubtitle, { color: theme.subtext }]}>
          {isTraditionalChinese
            ? '三大指數加上 VIX，一眼看清大市方向。'
            : 'Three major indices plus VIX, shown in quick cards.'}
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.horizontalCardRow}
      >
        {marketSummary?.indexMovements?.length ? marketSummary.indexMovements.map((item) => {
          const positive = item.inverseColor ? item.changePercent <= 0 : item.changePercent >= 0;
          const toneColor = positive ? '#15803d' : '#b91c1c';
          const cardTint = positive ? '#dcfce7' : '#fee2e2';

          return (
            <View
              key={item.ticker}
              style={[
                styles.indexCard,
                {
                  backgroundColor: theme.card,
                  borderColor: theme.border,
                },
              ]}
            >
              <View
                style={[
                  styles.indexTrendIcon,
                  { backgroundColor: cardTint },
                ]}
              >
                <Ionicons
                  name={item.changePercent >= 0 ? 'arrow-up' : 'arrow-down'}
                  size={16}
                  color={toneColor}
                />
              </View>
              <Text style={[styles.indexName, { color: theme.text }]}>{item.name}</Text>
              <Text style={[styles.indexTicker, { color: theme.subtext }]}>{item.ticker}</Text>
              <Text style={[styles.indexPrice, { color: theme.text }]}>
                {item.price ? item.price.toFixed(2) : '0.00'}
              </Text>
              <Text style={[styles.indexChange, { color: toneColor }]}>
                {formatSignedPercent(item.changePercent)}
              </Text>
            </View>
          );
        }) : Array.from({ length: 4 }, (_, index) => (
          <View
            key={`summary-placeholder-${index}`}
            style={[
              styles.indexCard,
              styles.placeholderCard,
              {
                backgroundColor: theme.card,
                borderColor: theme.border,
              },
            ]}
          >
            <View style={[styles.placeholderLine, { backgroundColor: theme.border, width: 60 }]} />
            <View style={[styles.placeholderLine, { backgroundColor: theme.border, width: 46, marginTop: 8 }]} />
            <View style={[styles.placeholderLine, { backgroundColor: theme.border, width: 74, marginTop: 18 }]} />
            <View style={[styles.placeholderLine, { backgroundColor: theme.border, width: 56, marginTop: 8 }]} />
          </View>
        ))}
      </ScrollView>
      {summaryError && !marketSummary ? (
        <Text style={[styles.sectionStatusText, { color: theme.subtext }]}>
          {summaryError}
        </Text>
      ) : null}

      <View
        style={[
          styles.sectionCard,
          {
            backgroundColor: theme.card,
            borderColor: theme.border,
          },
        ]}
      >
        <View style={styles.sectionHeaderCompact}>
          <View style={styles.sectionTitleRow}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>
              {isTraditionalChinese ? '今日熱門板塊' : 'Top sectors today'}
            </Text>
            <HelpIconButton onPress={() => setHelpKey('sectors')} />
          </View>
          <Text style={[styles.sectionSubtitle, { color: theme.subtext }]}>
            {isTraditionalChinese
              ? '按整體表現、廣度和領先股排序。'
              : 'Ranked by overall performance, breadth, and leaders.'}
          </Text>
        </View>

        {sectorRankings.length ? sectorRankings.map((sector, index) => {
          const positive = sector.changePercent >= 0;

          return (
            <Pressable
              key={`${sector.name}-${index}`}
              style={({ pressed }) => [
                styles.sectorRow,
                {
                  borderBottomColor:
                    index === sectorRankings.length - 1
                      ? 'transparent'
                      : theme.border,
                },
                pressed && styles.cardPressed,
              ]}
              onPress={() => handleOpenSector(sector.name)}
            >
              <View style={styles.sectorRankBlock}>
                <View style={[styles.rankBadge, { backgroundColor: accentSoft }]}>
                  <Text style={[styles.rankBadgeText, { color: accentColorHex }]}>
                    {index + 1}
                  </Text>
                </View>
              </View>

              <View style={styles.sectorBody}>
                <View style={styles.sectorTopLine}>
                  <Text style={[styles.sectorName, { color: theme.text }]}>{sector.name}</Text>
                  <View style={styles.sectorTopLineRight}>
                    <Text
                      style={[
                      styles.sectorChange,
                      { color: positive ? '#15803d' : '#b91c1c' },
                      ]}
                    >
                      {formatSignedPercent(sector.changePercent)}
                    </Text>
                    <Ionicons name="chevron-forward" size={16} color={theme.subtext} />
                  </View>
                </View>
                <Text style={[styles.sectorMeta, { color: theme.subtext }]}>
                  {isTraditionalChinese ? '領先股票 ' : 'Leaders '}
                  {sector.leaders.join(', ')}
                </Text>
              </View>
            </Pressable>
          );
        }) : rankingsLoading ? (
          Array.from({ length: 3 }, (_, index) => (
            <View
              key={`sector-placeholder-${index}`}
              style={[
                styles.sectorRow,
                {
                  borderBottomColor: index === 2 ? 'transparent' : theme.border,
                },
              ]}
            >
              <View style={styles.sectorRankBlock}>
                <View style={[styles.rankBadge, { backgroundColor: theme.border }]} />
              </View>
              <View style={styles.sectorBody}>
                <View style={[styles.placeholderLine, { backgroundColor: theme.border, width: 120 }]} />
                <View style={[styles.placeholderLine, { backgroundColor: theme.border, width: 180, marginTop: 10 }]} />
              </View>
            </View>
          ))
        ) : (
          <Text style={[styles.emptySectionText, { color: theme.subtext }]}>
            {rankingsError ||
              (isTraditionalChinese ? '目前沒有板塊資料。' : 'No sector data right now.')}
          </Text>
        )}
      </View>

      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleRow}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            {isTraditionalChinese ? '熱門主題' : 'Top themes'}
          </Text>
          <HelpIconButton onPress={() => setHelpKey('topThemes')} />
        </View>
        <Text style={[styles.sectionSubtitle, { color: theme.subtext }]}>
          {isTraditionalChinese
            ? '經過篩選、避免過度重疊且較適合新手理解的主題。'
            : 'Beginner-friendly themes filtered to avoid heavy overlap.'}
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.horizontalCardRow}
      >
        {topThemes.length ? topThemes.map((themeItem, index) => {
          const positive = themeItem.changePercent >= 0;

          return (
            <Pressable
              key={`${themeItem.name}-${index}`}
              style={({ pressed }) => [
                styles.themeCard,
                {
                  backgroundColor: theme.card,
                  borderColor: theme.border,
                },
                pressed && styles.cardPressed,
              ]}
              onPress={() => handleOpenTheme(themeItem.name)}
            >
              <View style={styles.themeCardTopRow}>
                <Text style={[styles.themeCardTitle, { color: theme.text }]}>
                  {themeItem.name}
                </Text>
                <Ionicons name="arrow-forward" size={16} color={theme.subtext} />
              </View>
              <Text
                style={[
                  styles.themeCardChange,
                  { color: positive ? '#15803d' : '#b91c1c' },
                ]}
              >
                {formatSignedPercent(themeItem.changePercent)}
              </Text>
              <Text style={[styles.themeCardLeaders, { color: theme.text }]}>
                {isTraditionalChinese ? '領先股票：' : 'Leaders: '}
                {themeItem.leaders.join(', ')}
              </Text>
            </Pressable>
          );
        }) : rankingsLoading ? (
          Array.from({ length: 3 }, (_, index) => (
            <View
              key={`theme-placeholder-${index}`}
              style={[
                styles.themeCard,
                styles.placeholderCard,
                {
                  backgroundColor: theme.card,
                  borderColor: theme.border,
                },
              ]}
            >
              <View style={[styles.placeholderLine, { backgroundColor: theme.border, width: 120 }]} />
              <View style={[styles.placeholderLine, { backgroundColor: theme.border, width: 72, marginTop: 12 }]} />
              <View style={[styles.placeholderLine, { backgroundColor: theme.border, width: 170, marginTop: 22 }]} />
            </View>
          ))
        ) : (
          <View
            style={[
              styles.themeCard,
              styles.placeholderCard,
              {
                backgroundColor: theme.card,
                borderColor: theme.border,
              },
            ]}
          >
            <Text style={[styles.emptySectionText, { color: theme.subtext }]}>
              {rankingsError ||
                (isTraditionalChinese ? '目前沒有主題資料。' : 'No theme data right now.')}
            </Text>
          </View>
        )}
      </ScrollView>

      <View
        style={[
          styles.sectionCard,
          {
            backgroundColor: theme.card,
            borderColor: theme.border,
          },
        ]}
      >
        <View style={styles.sectionHeaderCompact}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            {isTraditionalChinese ? '新聞標題' : 'News headlines'}
          </Text>
          <Text style={[styles.sectionSubtitle, { color: theme.subtext }]}>
            {isTraditionalChinese
              ? '提供每日市場背景的快速新聞標題。'
              : 'Quick market headlines for daily context.'}
          </Text>
        </View>

        {newsHeadlines.length > 0 ? (
          newsHeadlines.map((item, index) => (
            <Pressable
              key={`${item.headline}-${item.source}-${String(item.datetime ?? index)}`}
              style={({ pressed }) => [
                styles.newsHeadlineCard,
                {
                  backgroundColor: theme.background,
                  borderColor: theme.border,
                },
                pressed && styles.cardPressed,
              ]}
              onPress={() => handleOpenHeadline(item.url)}
            >
              <Text style={[styles.newsHeadlineText, { color: theme.text }]}>
                {item.headline}
              </Text>
              <Text style={[styles.newsSourceText, { color: accentColorHex }]}>{item.source}</Text>
              <Text style={[styles.newsPublishedText, { color: theme.subtext }]}>
                {formatPublishedAt(item.datetime)}
              </Text>
            </Pressable>
          ))
        ) : newsLoading ? (
          Array.from({ length: 3 }, (_, index) => (
            <View
              key={`news-placeholder-${index}`}
              style={[
                styles.newsHeadlineCard,
                styles.placeholderCard,
                {
                  backgroundColor: theme.background,
                  borderColor: theme.border,
                },
              ]}
            >
              <View style={[styles.placeholderLine, { backgroundColor: theme.border, width: '92%' }]} />
              <View style={[styles.placeholderLine, { backgroundColor: theme.border, width: '50%', marginTop: 12 }]} />
              <View style={[styles.placeholderLine, { backgroundColor: theme.border, width: '36%', marginTop: 12 }]} />
            </View>
          ))
        ) : (
          <Text style={[styles.emptySectionText, { color: theme.subtext }]}>
            {newsError ||
              (isTraditionalChinese ? '目前沒有市場新聞。' : 'No market headlines right now.')}
          </Text>
        )}
      </View>

      <View
        style={[
          styles.sectionCard,
          {
            backgroundColor: theme.card,
            borderColor: theme.border,
          },
        ]}
      >
        <View style={styles.sectionHeaderCompact}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            {isTraditionalChinese ? '快速操作' : 'Quick actions'}
          </Text>
          <Text style={[styles.sectionSubtitle, { color: theme.subtext }]}>
            {isTraditionalChinese
              ? '從主頁直接進入大家最常用的功能。'
              : 'Jump directly into the parts of the app people use most from Home.'}
          </Text>
        </View>

        <Pressable
          style={({ pressed }) => [
            styles.actionButton,
            { backgroundColor: accentSoft, borderColor: accentBorder },
            pressed && styles.cardPressed,
          ]}
          onPress={() => openTab('Search')}
        >
          <Text style={[styles.actionButtonText, { color: theme.text }]}>
            {isTraditionalChinese ? '🔍 搜尋股票' : '🔍 Search Stock'}
          </Text>
        </Pressable>

        <Pressable
          style={({ pressed }) => [
            styles.actionButton,
            { backgroundColor: accentSoft, borderColor: accentBorder },
            pressed && styles.cardPressed,
          ]}
          onPress={() => openTab('Discover')}
        >
          <Text style={[styles.actionButtonText, { color: theme.text }]}>
            {isTraditionalChinese ? '📊 探索板塊' : '📊 Explore Sectors'}
          </Text>
        </Pressable>

        <Pressable
          style={({ pressed }) => [
            styles.actionButton,
            { backgroundColor: accentSoft, borderColor: accentBorder },
            pressed && styles.cardPressed,
          ]}
          onPress={() => openTab('Chat')}
        >
          <Text style={[styles.actionButtonText, { color: theme.text }]}>
            {isTraditionalChinese ? '💬 詢問 AI' : '💬 Ask AI'}
          </Text>
        </Pressable>
      </View>

      <HelpModal
        visible={!!helpKey}
        title={selectedHelpContent.title}
        description={selectedHelpContent.lines}
        onClose={() => setHelpKey(null)}
      />
    </ScrollView>

    <Modal
      visible={notificationsVisible}
      transparent
      animationType="fade"
      onRequestClose={() => setNotificationsVisible(false)}
    >
      <Pressable
        style={styles.notificationBackdrop}
        onPress={() => setNotificationsVisible(false)}
      >
        <Pressable
          style={[
            styles.notificationModalCard,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
          onPress={(event) => event.stopPropagation()}
        >
          <View style={styles.notificationHeaderRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.notificationTitle, { color: theme.text }]}>
                {t('notifications')}
              </Text>
              <Text style={[styles.notificationSectionLabel, { color: theme.subtext }]}>
                {isTraditionalChinese ? '應用程式更新' : 'App updates'}
              </Text>
            </View>

            <Pressable
              style={[
                styles.notificationCloseButton,
                { backgroundColor: theme.background, borderColor: theme.border },
              ]}
              onPress={() => setNotificationsVisible(false)}
            >
              <Ionicons name="close" size={18} color={theme.text} />
            </Pressable>
          </View>

          <View
            style={[
              styles.notificationUpdateCard,
              { backgroundColor: theme.background, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.notificationUpdateTitle, { color: theme.text }]}>
              {isTraditionalChinese ? 'v3.6 最新更新' : 'What’s New in v3.6'}
            </Text>

            <View style={styles.notificationUpdateList}>
              {(isTraditionalChinese ? whatsNewV36.zh : whatsNewV36.en).map((item, index) => (
                <View key={`${index}-${item}`} style={styles.notificationUpdateRow}>
                  <View style={[styles.notificationBullet, { backgroundColor: accentColorHex }]} />
                  <Text style={[styles.notificationUpdateText, { color: theme.subtext }]}>
                    {item}
                  </Text>
                </View>
              ))}
            </View>
          </View>

          <View
            style={[
              styles.notificationUpdateCard,
              { backgroundColor: theme.background, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.notificationUpdateTitle, { color: theme.text }]}>
              {isTraditionalChinese ? 'v3.5 最新更新' : 'What’s New in v3.5'}
            </Text>

            <View style={styles.notificationUpdateList}>
              {(isTraditionalChinese ? whatsNewV35.zh : whatsNewV35.en).map((item, index) => (
                <View key={`v35-${index}-${item}`} style={styles.notificationUpdateRow}>
                  <View style={[styles.notificationBullet, { backgroundColor: accentColorHex }]} />
                  <Text style={[styles.notificationUpdateText, { color: theme.subtext }]}>
                    {item}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>

    <Modal
      visible={disclaimerVisible}
      transparent
      animationType="fade"
      onRequestClose={() => setDisclaimerVisible(false)}
    >
      <Pressable
        style={styles.notificationBackdrop}
        onPress={() => setDisclaimerVisible(false)}
      >
        <Pressable
          style={[
            styles.notificationModalCard,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
          onPress={(event) => event.stopPropagation()}
        >
          <View style={styles.notificationHeaderRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.notificationTitle, { color: theme.text }]}>
                {isTraditionalChinese ? '免責聲明' : 'Disclaimer'}
              </Text>
            </View>

            <Pressable
              style={[
                styles.notificationCloseButton,
                { backgroundColor: theme.background, borderColor: theme.border },
              ]}
              onPress={() => setDisclaimerVisible(false)}
            >
              <Ionicons name="close" size={18} color={theme.text} />
            </Pressable>
          </View>

          <Text style={[styles.disclaimerText, { color: theme.subtext }]}>
            {isTraditionalChinese
              ? '本應用程式為新手設計，僅供教育用途，並不提供任何投資建議或買賣訊號。所有數據可能存在延遲或不準確情況，並不保證即時或完整。過往表現並不代表未來結果。請在投資前自行進行研究。'
              : 'This app is designed for beginners and is for educational purposes only. It does not provide trading advice or buy/sell signals. Data may be delayed or inaccurate and is not guaranteed to be up to date. Past performance does not indicate future results. Please conduct your own research before making any investment decisions.'}
          </Text>
        </Pressable>
      </Pressable>
    </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: UI.screenPadding,
  },
  centerState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  stateTitle: {
    marginTop: 16,
    fontSize: 22,
    fontWeight: '800',
  },
  stateText: {
    marginTop: 8,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  retryButton: {
    marginTop: UI.sectionGap,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: UI.cardRadiusSm,
  },
  retryButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  headerShell: {
    borderWidth: 1,
    borderRadius: UI.heroRadius,
    padding: UI.cardPaddingLg,
    marginBottom: 24,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  headerMeta: {
    flex: 1,
    minWidth: 0,
  },
  headerCopy: {
    marginTop: 12,
    minWidth: 0,
  },
  headerEyebrow: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  headerPulseBadge: {
    alignSelf: 'flex-start',
    marginTop: 10,
    paddingHorizontal: UI.chipPaddingX,
    paddingVertical: UI.chipPaddingY,
    borderRadius: UI.chipRadius,
  },
  headerPulseBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  headerTitle: {
    marginTop: 10,
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '800',
  },
  headerSubtitle: {
    marginTop: 10,
    fontSize: 14,
    lineHeight: 21,
  },
  headerActions: {
    flexDirection: 'row',
    flexShrink: 0,
    gap: 10,
  },
  headerIconButton: {
    width: 44,
    height: 44,
    borderRadius: UI.cardRadiusSm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeader: {
    marginBottom: UI.sectionHeaderGap,
  },
  sectionHeaderCompact: {
    marginBottom: UI.sectionHeaderCompactGap,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: UI.sectionTitleSize,
    fontWeight: '800',
  },
  sectionSubtitle: {
    marginTop: 4,
    fontSize: UI.sectionSubtitleSize,
    lineHeight: UI.sectionSubtitleLineHeight,
  },
  sectionCard: {
    borderRadius: UI.modalRadius,
    borderWidth: 1,
    padding: UI.cardPaddingMd,
    marginBottom: UI.sectionGap,
  },
  loadingCard: {
    borderRadius: UI.cardRadiusMd,
    borderWidth: 1,
    padding: UI.cardPaddingMd,
    marginBottom: UI.sectionGap,
  },
  loadingCardTitle: {
    fontSize: UI.sectionTitleSize,
    fontWeight: '800',
  },
  loadingCardText: {
    marginTop: 8,
    fontSize: UI.helperTextSize,
    lineHeight: UI.helperTextLineHeight,
  },
  sectionStatusText: {
    marginTop: -8,
    marginBottom: UI.sectionGap,
    fontSize: UI.helperTextSize,
    lineHeight: UI.helperTextLineHeight,
  },
  horizontalCardRow: {
    paddingBottom: 6,
    paddingRight: 6,
    gap: 12,
  },
  placeholderCard: {
    overflow: 'hidden',
  },
  placeholderLine: {
    height: 12,
    borderRadius: 999,
  },
  indexCard: {
    width: 172,
    borderRadius: UI.cardRadiusLg,
    borderWidth: 1,
    padding: UI.cardPaddingMd,
    marginBottom: UI.sectionGap,
  },
  indexTrendIcon: {
    width: 30,
    height: 30,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  indexName: {
    fontSize: 18,
    fontWeight: '800',
    lineHeight: 22,
  },
  indexTicker: {
    marginTop: 4,
    fontSize: 12,
    fontWeight: '600',
  },
  indexPrice: {
    marginTop: 18,
    fontSize: 24,
    fontWeight: '800',
  },
  indexChange: {
    marginTop: 6,
    fontSize: 14,
    fontWeight: '700',
  },
  sectorRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  sectorRankBlock: {
    width: 50,
    alignItems: 'flex-start',
  },
  rankBadge: {
    minWidth: 34,
    height: 34,
    borderRadius: UI.smallButtonRadius,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankBadgeText: {
    fontSize: 14,
    fontWeight: '800',
  },
  sectorBody: {
    flex: 1,
  },
  sectorTopLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  sectorTopLineRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectorName: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
  },
  sectorChange: {
    fontSize: 14,
    fontWeight: '800',
  },
  sectorMeta: {
    marginTop: 6,
    fontSize: 13,
    lineHeight: 18,
  },
  sectorGroups: {
    marginTop: 6,
    fontSize: 13,
    lineHeight: 18,
  },
  themeCard: {
    width: 220,
    borderRadius: UI.cardRadiusLg,
    borderWidth: 1,
    padding: UI.cardPaddingMd,
    marginBottom: UI.sectionGap,
  },
  themeCardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  themeCardTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '800',
  },
  themeCardChange: {
    marginTop: 18,
    fontSize: 24,
    fontWeight: '800',
  },
  themeCardMeta: {
    marginTop: 8,
    fontSize: 13,
    lineHeight: 18,
  },
  themeCardGroups: {
    marginTop: 8,
    fontSize: 13,
    lineHeight: 18,
  },
  themeCardLeaders: {
    marginTop: 10,
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
  },
  newsHeadlineCard: {
    borderRadius: UI.cardRadiusMd,
    padding: UI.cardPaddingSm,
    marginBottom: 12,
    borderWidth: 1,
  },
  newsHeadlineText: {
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 22,
  },
  newsSourceText: {
    marginTop: 10,
    fontSize: 13,
    fontWeight: '700',
  },
  newsPublishedText: {
    marginTop: 6,
    fontSize: 12,
  },
  emptySectionText: {
    fontSize: 14,
    lineHeight: 20,
  },
  actionButton: {
    borderRadius: UI.cardRadiusMd,
    borderWidth: 1,
    paddingVertical: 15,
    paddingHorizontal: UI.cardPaddingSm,
    marginBottom: 12,
  },
  actionButtonText: {
    fontSize: 16,
    fontWeight: '700',
  },
  cardPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.99 }],
  },
  notificationBackdrop: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.42)',
    paddingHorizontal: UI.screenPadding,
  },
  notificationModalCard: {
    borderWidth: 1,
    borderRadius: UI.modalRadius,
    padding: UI.cardPaddingLg,
  },
  notificationHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  notificationTitle: {
    fontSize: 22,
    fontWeight: '800',
  },
  notificationSectionLabel: {
    marginTop: 4,
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  notificationCloseButton: {
    width: 34,
    height: 34,
    borderRadius: UI.smallButtonRadius,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notificationUpdateCard: {
    marginTop: 16,
    borderWidth: 1,
    borderRadius: UI.cardRadiusMd,
    padding: UI.cardPaddingMd,
  },
  notificationUpdateTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  notificationUpdateList: {
    marginTop: 12,
    gap: 8,
  },
  notificationUpdateRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
  },
  notificationBullet: {
    width: 6,
    height: 6,
    borderRadius: 999,
    marginTop: 7,
  },
  notificationUpdateText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  disclaimerText: {
    marginTop: 16,
    fontSize: 14,
    lineHeight: 21,
    fontWeight: '600',
  },
});
