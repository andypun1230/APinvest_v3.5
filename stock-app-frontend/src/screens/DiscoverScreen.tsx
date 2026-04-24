import { API_BASE_URL } from '../config';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import HelpIconButton from '../components/HelpIconButton';
import HelpModal from '../components/HelpModal';
import WhyItMattersCard, { WhyItMattersBlock } from '../components/WhyItMattersCard';
import { useAppSettings } from '../context/SettingsContext';
import { getHelpContent, HelpContentKey } from '../lib/helpContent';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import axios from 'axios';
import { UI } from '../styles/uiTokens';

type DiscoverThemeCard = {
  name: string;
  slug: string;
  sectorName: string;
  sectorSlug: string;
  industryGroups: string[];
  leaders: string[];
  stockCount: number;
  averageChangePercent: number;
  breadthPercent: number;
  score: number;
  explanation: string;
};

type DiscoverCategoryGroup = {
  name: string;
  themes: DiscoverThemeCard[];
};

type DiscoverDashboardResponse = {
  topThemes: DiscoverThemeCard[];
  trendingNow: DiscoverThemeCard[];
  beginnerPicks: DiscoverThemeCard[];
  categories: DiscoverCategoryGroup[];
  partial?: boolean;
  updatedAt?: string;
};

type DiscoverThemeTone = 'top' | 'trending' | 'beginner';

const AUTO_SCROLL_STEP_PX = 0.9;
const AUTO_SCROLL_INTERVAL_MS = 40;
const AUTO_SCROLL_RESUME_DELAY_MS = 2800;

function formatSignedPercent(value: number) {
  return `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`;
}

function buildDiscoverWhyItMattersBlock(
  themeItem: DiscoverThemeCard,
  isTraditionalChinese: boolean
): WhyItMattersBlock | null {
  const explanation = themeItem.explanation?.trim();
  const leaders = themeItem.leaders?.filter(Boolean) || [];
  const industryGroups = themeItem.industryGroups?.filter(Boolean) || [];
  const leaderSummary = leaders.slice(0, 3).join(', ');
  const groupSummary = industryGroups
    .slice(0, 2)
    .join(isTraditionalChinese ? '、' : ' and ');

  if (!themeItem.name && !explanation) {
    return null;
  }

  if (isTraditionalChinese) {
    return {
      headline: `${themeItem.name} 為什麼值得留意？`,
      whyItMatters:
        (hasCjk(explanation) ? explanation : '') ||
        `${themeItem.name} 把同一個市場概念放在一起，方便你快速理解。`,
      whyNow:
        themeItem.averageChangePercent >= 0
          ? `這個主題最近偏強，平均變動約為 ${formatSignedPercent(themeItem.averageChangePercent)}。`
          : `這個主題最近波動較大，平均變動約為 ${formatSignedPercent(themeItem.averageChangePercent)}。`,
      whatToWatch: `先看代表股是否仍在帶動，再看是否有更多相關股票一起跟上。`,
      riskNote:
        themeItem.breadthPercent >= 60
          ? '即使參與面較廣，熱度也可能很快降溫。'
          : '如果只靠少數股票帶動，主題可能看起來比實際更強。',
    };
  }

  return {
    headline: `Why ${themeItem.name} matters`,
    whyItMatters:
      (!hasCjk(explanation) ? explanation : '') ||
      `${themeItem.name} groups one market idea in a simple way.`,
    whyNow:
      themeItem.averageChangePercent >= 0
        ? `This theme has stayed strong lately, with an average move of ${formatSignedPercent(themeItem.averageChangePercent)}.`
        : `This theme has been moving around more lately, with an average move of ${formatSignedPercent(themeItem.averageChangePercent)}.`,
    whatToWatch: `Start with ${leaderSummary || themeItem.name}, then see whether ${groupSummary || 'related groups'} are moving too.`,
    riskNote:
      themeItem.breadthPercent >= 60
        ? 'Even broad participation can cool off quickly.'
        : 'If only a few stocks are carrying it, the theme can look stronger than it is.',
  };
}

function trimSentence(text: string) {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) {
    return '';
  }

  const match = clean.match(/^(.+?[.!?。！？])(?:\s|$)/);
  return (match ? match[1] : clean).trim();
}

function shortenPreview(text: string, maxLength = 80) {
  const clean = trimSentence(text);
  if (!clean) {
    return '';
  }

  if (clean.length <= maxLength) {
    return clean;
  }

  const shortened = clean.slice(0, maxLength).trim();
  const lastSpace = shortened.lastIndexOf(' ');
  if (lastSpace > 36) {
    return `${shortened.slice(0, lastSpace).trim()}...`;
  }

  return `${shortened}...`;
}

function hasCjk(text?: string) {
  return /[\u3400-\u9fff]/.test(text || '');
}

function classifyDiscoverTheme(
  themeItem: DiscoverThemeCard,
  tone: DiscoverThemeTone,
  isTraditionalChinese: boolean
) {
  const joined = [
    themeItem.name,
    themeItem.sectorName,
    ...(themeItem.industryGroups || []),
  ]
    .join(' ')
    .toLowerCase();

  let styleLabel: string | null = null;

  if (
    /(ai|cloud|cyber|software|chip|semi|memory|platform|e-commerce|digital|biotech)/.test(
      joined
    )
  ) {
    styleLabel = isTraditionalChinese ? '成長型' : 'Growth';
  } else if (
    /(food|beverage|household|defensive|pharmaceutical|medical|utilities|reit|stable)/.test(
      joined
    )
  ) {
    styleLabel = isTraditionalChinese ? '防守型' : 'Defensive';
  } else if (
    /(travel|energy|oil|gas|infrastructure|transport|aerospace|industrial|bank|consumer discretionary|automobile)/.test(
      joined
    )
  ) {
    styleLabel = isTraditionalChinese ? '週期型' : 'Cyclical';
  }

  const beginnerFriendly =
    tone === 'beginner' ||
    /(big tech|food|beverage|banks|e-commerce|pharmaceutical|cloud|ai)/.test(joined);

  const badges = [styleLabel, beginnerFriendly ? (isTraditionalChinese ? '新手友好' : 'Beginner-friendly') : null]
    .filter(Boolean)
    .slice(0, 2) as string[];

  return {
    styleLabel,
    beginnerFriendly,
    badges,
  };
}

function buildDiscoverPreviewText(
  themeItem: DiscoverThemeCard,
  tone: DiscoverThemeTone,
  isTraditionalChinese: boolean
) {
  const firstLeader = themeItem.leaders?.find(Boolean);

  if (tone === 'top') {
    return isTraditionalChinese
      ? `${themeItem.name} 由 ${firstLeader || '領先股票'} 帶動，整體表現較廣。`
      : `${themeItem.name} is led by ${firstLeader || 'key names'} with broad strength.`;
  }

  if (tone === 'trending') {
    return isTraditionalChinese
      ? `${themeItem.name} 最近升溫較快，短線關注正在增加。`
      : `${themeItem.name} is heating up and drawing fresh attention.`;
  }

  const explanationPreview = shortenPreview(themeItem.explanation || '');
  if (
    explanationPreview &&
    ((isTraditionalChinese && hasCjk(explanationPreview)) ||
      (!isTraditionalChinese && !hasCjk(explanationPreview)))
  ) {
    return explanationPreview;
  }

  return isTraditionalChinese
    ? `${themeItem.name} 較易理解，適合作為起步主題。`
    : `${themeItem.name} is easier to understand as a starting theme.`;
}

function useAutoHorizontalScroll(enabled: boolean) {
  const scrollRef = useRef<ScrollView | null>(null);
  const metricsRef = useRef({
    contentWidth: 0,
    containerWidth: 0,
    offsetX: 0,
    paused: false,
    reachedEnd: false,
  });
  const resumeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearResumeTimeout = useCallback(() => {
    if (resumeTimeoutRef.current) {
      clearTimeout(resumeTimeoutRef.current);
      resumeTimeoutRef.current = null;
    }
  }, []);

  const scheduleResume = useCallback(() => {
    clearResumeTimeout();
    resumeTimeoutRef.current = setTimeout(() => {
      const metrics = metricsRef.current;
      const maxOffset = Math.max(0, metrics.contentWidth - metrics.containerWidth);

      if (maxOffset > 0 && metrics.offsetX < maxOffset - 1) {
        metrics.paused = false;
        metrics.reachedEnd = false;
      }
    }, AUTO_SCROLL_RESUME_DELAY_MS);
  }, [clearResumeTimeout]);

  const pauseForInteraction = useCallback(() => {
    const metrics = metricsRef.current;
    metrics.paused = true;
    scheduleResume();
  }, [scheduleResume]);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const interval = setInterval(() => {
      const metrics = metricsRef.current;
      const maxOffset = Math.max(0, metrics.contentWidth - metrics.containerWidth);

      if (
        metrics.paused ||
        metrics.reachedEnd ||
        maxOffset <= 0 ||
        !scrollRef.current
      ) {
        return;
      }

      const nextOffset = Math.min(metrics.offsetX + AUTO_SCROLL_STEP_PX, maxOffset);
      metrics.offsetX = nextOffset;
      scrollRef.current.scrollTo({ x: nextOffset, animated: false });

      if (nextOffset >= maxOffset - 1) {
        metrics.reachedEnd = true;
        metrics.paused = true;
        clearResumeTimeout();
      }
    }, AUTO_SCROLL_INTERVAL_MS);

    return () => {
      clearInterval(interval);
      clearResumeTimeout();
    };
  }, [clearResumeTimeout, enabled]);

  const handleContentSizeChange = useCallback((width: number) => {
    const metrics = metricsRef.current;
    metrics.contentWidth = width;
    metrics.reachedEnd = false;
  }, []);

  const handleLayout = useCallback((event: any) => {
    const metrics = metricsRef.current;
    metrics.containerWidth = event.nativeEvent.layout.width;
    metrics.reachedEnd = false;
  }, []);

  const handleScroll = useCallback((event: any) => {
    metricsRef.current.offsetX = event.nativeEvent.contentOffset.x;
  }, []);

  const handleTouchStart = useCallback(() => {
    pauseForInteraction();
  }, [pauseForInteraction]);

  const handleScrollBeginDrag = useCallback(() => {
    pauseForInteraction();
  }, [pauseForInteraction]);

  const handleScrollEndDrag = useCallback(() => {
    scheduleResume();
  }, [scheduleResume]);

  const handleMomentumScrollEnd = useCallback(() => {
    scheduleResume();
  }, [scheduleResume]);

  return {
    scrollRef,
    handleContentSizeChange,
    handleLayout,
    handleScroll,
    handleTouchStart,
    handleScrollBeginDrag,
    handleScrollEndDrag,
    handleMomentumScrollEnd,
  };
}

export default function DiscoverScreen({ navigation }: any) {
  const { theme, accentColorHex, isTraditionalChinese, language } = useAppSettings();
  const insets = useSafeAreaInsets();
  const [dashboard, setDashboard] = useState<DiscoverDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedCategories, setExpandedCategories] = useState<string[]>(['Technology']);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [helpKey, setHelpKey] = useState<HelpContentKey | null>(null);
  const topThemesAutoScroll = useAutoHorizontalScroll(Boolean(dashboard?.topThemes?.length));
  const trendingAutoScroll = useAutoHorizontalScroll(Boolean(dashboard?.trendingNow?.length));
  const beginnerAutoScroll = useAutoHorizontalScroll(Boolean(dashboard?.beginnerPicks?.length));

  const accentSoft = useMemo(() => `${accentColorHex}14`, [accentColorHex]);
  const accentBorder = useMemo(() => `${accentColorHex}30`, [accentColorHex]);
  const selectedHelpContent = useMemo(
    () => getHelpContent(helpKey, language),
    [helpKey, language]
  );

  async function fetchDashboard(isRefreshing = false, signal?: AbortSignal) {
    try {
      if (isRefreshing) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError(null);
      const res = await axios.get<DiscoverDashboardResponse>(`${API_BASE_URL}/api/discover/dashboard`, {
        signal,
        params: { language },
      });
      setDashboard(res.data);
    } catch (fetchError) {
      if (signal?.aborted) {
        return;
      }
      console.warn(fetchError);
      setError(isTraditionalChinese ? '暫時無法載入發掘頁面。' : 'Unable to load Discover right now.');
      setDashboard(null);
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }

  useEffect(() => {
    setHasLoaded(false);
  }, [isTraditionalChinese, language]);

  useFocusEffect(
    useCallback(() => {
      if (hasLoaded) {
        return;
      }

      const controller = new AbortController();
      fetchDashboard(false, controller.signal).finally(() => {
        if (!controller.signal.aborted) {
          setHasLoaded(true);
        }
      });

      return () => controller.abort();
    }, [hasLoaded, language, isTraditionalChinese])
  );

  function openTheme(themeName: string) {
    navigation.navigate('Home', {
      screen: 'ThemeDetail',
      params: { theme: themeName },
    });
  }

  function toggleCategory(categoryName: string) {
    setExpandedCategories((current) =>
      current.includes(categoryName)
        ? current.filter((item) => item !== categoryName)
        : [...current, categoryName]
    );
  }

  function renderThemeCard(themeItem: DiscoverThemeCard, tone: DiscoverThemeTone) {
    const positive = themeItem.averageChangePercent >= 0;
    const performanceColor = positive ? '#15803d' : '#b91c1c';
    const toneBackground =
      tone === 'top' ? accentSoft : tone === 'trending' ? '#fef3c7' : '#e0f2fe';
    const whyItMattersBlock = buildDiscoverWhyItMattersBlock(themeItem, isTraditionalChinese);
    const classification = classifyDiscoverTheme(themeItem, tone, isTraditionalChinese);
    const leadersText = themeItem.leaders.slice(0, 2).join(', ');

    return (
      <Pressable
        key={`${tone}-${themeItem.slug}`}
        style={({ pressed }) => [
          styles.themeCard,
          {
            backgroundColor: theme.card,
            borderColor: theme.border,
          },
          pressed && styles.cardPressed,
        ]}
        onPress={() => openTheme(themeItem.name)}
      >
        <View style={styles.themeCardTopRow}>
          <View style={[styles.themeTag, { backgroundColor: toneBackground }]}>
            <Text style={[styles.themeTagText, { color: accentColorHex }]}>
              {tone === 'top'
                ? isTraditionalChinese
                  ? '熱門主題'
                  : 'Top Theme'
                : tone === 'trending'
                ? isTraditionalChinese
                  ? '最新走勢'
                  : 'Trending'
                : isTraditionalChinese
                ? '新手精選'
                : 'Beginner Pick'}
            </Text>
          </View>
          <Ionicons name="arrow-forward" size={16} color={theme.subtext} />
        </View>

        <Text style={[styles.themeCardTitle, { color: theme.text }]}>{themeItem.name}</Text>
        <Text style={[styles.themeCardSector, { color: theme.subtext }]}>{themeItem.sectorName}</Text>
        {classification.badges.length ? (
          <View style={styles.badgeRow}>
            {classification.badges.map((badge, index) => (
              <View
                key={`${themeItem.slug}-${badge}-${index}`}
                style={[
                  styles.metaBadge,
                  {
                    backgroundColor:
                      badge === (isTraditionalChinese ? '新手友好' : 'Beginner-friendly')
                        ? `${accentColorHex}12`
                        : theme.background,
                    borderColor:
                      badge === (isTraditionalChinese ? '新手友好' : 'Beginner-friendly')
                        ? `${accentColorHex}2e`
                        : theme.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.metaBadgeText,
                    {
                      color:
                        badge === (isTraditionalChinese ? '新手友好' : 'Beginner-friendly')
                          ? accentColorHex
                          : theme.subtext,
                    },
                  ]}
                >
                  {badge}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
        <WhyItMattersCard
          block={whyItMattersBlock}
          previewTextOverride={buildDiscoverPreviewText(themeItem, tone, isTraditionalChinese)}
          compactInCard
          theme={theme}
          accentColorHex={accentColorHex}
          isTraditionalChinese={isTraditionalChinese}
        />
        <Text style={[styles.themeCardIndustryGroups, { color: theme.subtext }]}>
          {tone === 'top'
            ? isTraditionalChinese
              ? `領先股票：${leadersText || themeItem.name}`
              : `Leaders: ${leadersText || themeItem.name}`
            : tone === 'trending'
            ? isTraditionalChinese
              ? `關注重點：${themeItem.industryGroups.slice(0, 2).join(' · ')}`
              : `Focus: ${themeItem.industryGroups.slice(0, 2).join(' · ')}`
            : isTraditionalChinese
            ? `從這裡開始：${leadersText || themeItem.name}`
            : `Start here: ${leadersText || themeItem.name}`}
        </Text>

        <View style={styles.themeStatRow}>
          <Text style={[styles.themeStatLabel, { color: theme.subtext }]}>
            {tone === 'beginner'
              ? isTraditionalChinese
                ? '較容易作為起步主題'
                : 'Easier starting point'
              : `${themeItem.stockCount} ${isTraditionalChinese ? '隻股票' : 'stocks'}`}
          </Text>
          <Text style={[styles.themeStatValue, { color: performanceColor }]}>
            {formatSignedPercent(themeItem.averageChangePercent)}
          </Text>
        </View>

        <View style={styles.themeStatRow}>
          <Text style={[styles.themeStatLabel, { color: theme.subtext }]}>
            {isTraditionalChinese
              ? `參與面 ${themeItem.breadthPercent.toFixed(0)}%`
              : `Breadth ${themeItem.breadthPercent.toFixed(0)}%`}
          </Text>
          <Text style={[styles.themeStatLabel, { color: theme.text }]}>
            {isTraditionalChinese
              ? `龍頭股 ${themeItem.leaders.slice(0, 2).join(', ')}`
              : `Leaders ${themeItem.leaders.slice(0, 2).join(', ')}`}
          </Text>
        </View>
      </Pressable>
    );
  }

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
        <ActivityIndicator size="large" color={accentColorHex} />
        <Text style={[styles.stateTitle, { color: theme.text }]}>
          {isTraditionalChinese ? '正在載入發掘頁面...' : 'Loading Discover...'}
        </Text>
        <Text style={[styles.stateText, { color: theme.subtext }]}>
          {isTraditionalChinese
            ? '正在整理本次的主題排名、分類和新手精選。'
            : 'Ranking themes, categories, and beginner picks for this session.'}
        </Text>
      </View>
    );
  }

  if (error || !dashboard) {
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
        <Text style={[styles.stateTitle, { color: theme.text }]}>
          {isTraditionalChinese ? '暫時無法載入發掘頁面' : 'Discover unavailable'}
        </Text>
        <Text style={[styles.stateText, { color: theme.subtext }]}>
          {error || (isTraditionalChinese ? '目前沒有可用的發掘資料。' : 'No Discover data is available right now.')}
        </Text>
        <Pressable
          style={[styles.retryButton, { backgroundColor: accentColorHex }]}
          onPress={() => fetchDashboard()}
        >
          <Text style={styles.retryButtonText}>{isTraditionalChinese ? '再試一次' : 'Try again'}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.background }]}
      contentContainerStyle={[
        styles.contentContainer,
        {
          paddingTop: Math.max(insets.top, 18),
          paddingBottom: Math.max(insets.bottom, 20) + 28,
        },
      ]}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => fetchDashboard(true)} />
      }
      showsVerticalScrollIndicator={false}
    >
      <View
        style={[
          styles.heroCard,
          {
            backgroundColor: theme.card,
            borderColor: accentBorder,
          },
        ]}
      >
        <Text style={[styles.eyebrow, { color: accentColorHex }]}>
          {isTraditionalChinese ? '發掘' : 'Discover'}
        </Text>
        <Text style={[styles.headerTitle, { color: theme.text }]}>
          {isTraditionalChinese ? '不只看代號，也看主題' : 'Explore themes, not just tickers'}
        </Text>
        <Text style={[styles.headerSubtitle, { color: theme.subtext }]}>
          {isTraditionalChinese
            ? '查看最強主題、最近升溫的方向、大分類，以及新手起步點。'
            : 'See the strongest themes, recent pickups, broad categories, and beginner starting points.'}
        </Text>
      </View>

      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleRow}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            {isTraditionalChinese ? '熱門主題' : 'Top Themes'}
          </Text>
          <HelpIconButton onPress={() => setHelpKey('topThemes')} />
        </View>
        <Text style={[styles.sectionSubtitle, { color: theme.subtext }]}>
          {isTraditionalChinese
            ? '這裡聚焦整體最強、領先最清楚的主題。'
            : 'These are the strongest overall themes, with clear leadership.'}
        </Text>
      </View>

      <ScrollView
        ref={topThemesAutoScroll.scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.horizontalRow}
        onContentSizeChange={topThemesAutoScroll.handleContentSizeChange}
        onLayout={topThemesAutoScroll.handleLayout}
        onScroll={topThemesAutoScroll.handleScroll}
        onTouchStart={topThemesAutoScroll.handleTouchStart}
        onScrollBeginDrag={topThemesAutoScroll.handleScrollBeginDrag}
        onScrollEndDrag={topThemesAutoScroll.handleScrollEndDrag}
        onMomentumScrollEnd={topThemesAutoScroll.handleMomentumScrollEnd}
        scrollEventThrottle={16}
      >
        {dashboard.topThemes.slice(0, 6).map((themeItem) => renderThemeCard(themeItem, 'top'))}
      </ScrollView>

      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          {isTraditionalChinese ? '最新走勢' : 'Trending Now'}
        </Text>
        <Text style={[styles.sectionSubtitle, { color: theme.subtext }]}>
          {isTraditionalChinese
            ? '這裡看的是最近升溫較快、關注度正在提高的主題。'
            : 'These themes are heating up and drawing fresh attention.'}
        </Text>
      </View>

      <ScrollView
        ref={trendingAutoScroll.scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.horizontalRow}
        onContentSizeChange={trendingAutoScroll.handleContentSizeChange}
        onLayout={trendingAutoScroll.handleLayout}
        onScroll={trendingAutoScroll.handleScroll}
        onTouchStart={trendingAutoScroll.handleTouchStart}
        onScrollBeginDrag={trendingAutoScroll.handleScrollBeginDrag}
        onScrollEndDrag={trendingAutoScroll.handleScrollEndDrag}
        onMomentumScrollEnd={trendingAutoScroll.handleMomentumScrollEnd}
        scrollEventThrottle={16}
      >
        {dashboard.trendingNow.slice(0, 5).map((themeItem) => renderThemeCard(themeItem, 'trending'))}
      </ScrollView>

      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleRow}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            {isTraditionalChinese ? '新手精選' : 'Beginner Picks'}
          </Text>
          <HelpIconButton onPress={() => setHelpKey('beginnerPicks')} />
        </View>
        <Text style={[styles.sectionSubtitle, { color: theme.subtext }]}>
          {isTraditionalChinese
            ? '從這裡開始會更容易，因為這些主題較熟悉，也較容易理解。'
            : 'Start here: these themes are more familiar and easier to understand.'}
        </Text>
      </View>

      <ScrollView
        ref={beginnerAutoScroll.scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.horizontalRow}
        onContentSizeChange={beginnerAutoScroll.handleContentSizeChange}
        onLayout={beginnerAutoScroll.handleLayout}
        onScroll={beginnerAutoScroll.handleScroll}
        onTouchStart={beginnerAutoScroll.handleTouchStart}
        onScrollBeginDrag={beginnerAutoScroll.handleScrollBeginDrag}
        onScrollEndDrag={beginnerAutoScroll.handleScrollEndDrag}
        onMomentumScrollEnd={beginnerAutoScroll.handleMomentumScrollEnd}
        scrollEventThrottle={16}
      >
        {dashboard.beginnerPicks.map((themeItem) => (
          <Pressable
            key={`beginner-${themeItem.slug}`}
            style={({ pressed }) => [
              styles.beginnerCard,
              styles.beginnerCardHorizontal,
              {
                backgroundColor: theme.card,
                borderColor: theme.border,
              },
              pressed && styles.cardPressed,
            ]}
            onPress={() => openTheme(themeItem.name)}
          >
            <View style={styles.beginnerTopRow}>
              <View>
                <Text style={[styles.beginnerTitle, { color: theme.text }]}>{themeItem.name}</Text>
                <Text style={[styles.beginnerSector, { color: theme.subtext }]}>
                  {themeItem.sectorName}
                </Text>
              </View>
              <View style={styles.beginnerCueWrap}>
                <Ionicons name="school-outline" size={18} color={accentColorHex} />
                <Text style={[styles.beginnerCueText, { color: accentColorHex }]}>
                  {isTraditionalChinese ? '從這裡開始' : 'Start here'}
                </Text>
              </View>
            </View>
            <WhyItMattersCard
              block={buildDiscoverWhyItMattersBlock(themeItem, isTraditionalChinese)}
              previewTextOverride={buildDiscoverPreviewText(themeItem, 'beginner', isTraditionalChinese)}
              compactInCard
              theme={theme}
              accentColorHex={accentColorHex}
              isTraditionalChinese={isTraditionalChinese}
            />
            <Text style={[styles.beginnerMeta, { color: theme.subtext }]}>
              {isTraditionalChinese ? '較熟悉的股票：' : 'Recognizable stocks: '}
              {themeItem.leaders.join(', ')}
            </Text>
          </Pressable>
        ))}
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
          <View style={styles.sectionTitleRow}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>
              {isTraditionalChinese ? '按分類探索' : 'Explore By Category'}
            </Text>
            <HelpIconButton onPress={() => setHelpKey('discoverCategories')} />
          </View>
          <Text style={[styles.sectionSubtitle, { color: theme.subtext }]}>
            {isTraditionalChinese
              ? '用較容易理解的大分類來整理主題，不只看排名。'
              : 'Browse themes by broad category, not just by ranking.'}
          </Text>
        </View>

        {dashboard.categories.map((category) => {
          const isExpanded = expandedCategories.includes(category.name);

          return (
            <View
              key={category.name}
              style={[
                styles.categoryCard,
                {
                  backgroundColor: theme.background,
                  borderColor: theme.border,
                },
              ]}
            >
              <Pressable
                style={styles.categoryHeader}
                onPress={() => toggleCategory(category.name)}
              >
                <View>
                  <Text style={[styles.categoryTitle, { color: theme.text }]}>{category.name}</Text>
                  <Text style={[styles.categoryMeta, { color: theme.subtext }]}>
                    {category.themes.length} {isTraditionalChinese ? '個相關主題' : 'related themes'}
                  </Text>
                </View>
                <Ionicons
                  name={isExpanded ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color={theme.subtext}
                />
              </Pressable>

              {isExpanded ? (
                <View style={styles.categoryThemeList}>
                  {category.themes.map((themeItem) => (
                    <Pressable
                      key={`${category.name}-${themeItem.slug}`}
                      style={({ pressed }) => [
                        styles.categoryThemeRow,
                        {
                          borderBottomColor: theme.border,
                        },
                        pressed && styles.cardPressed,
                      ]}
                      onPress={() => openTheme(themeItem.name)}
                    >
                      <View style={styles.categoryThemeCopy}>
                        <Text style={[styles.categoryThemeTitle, { color: theme.text }]}>
                          {themeItem.name}
                        </Text>
                        <Text style={[styles.categoryThemeMeta, { color: theme.subtext }]}>
                          {themeItem.industryGroups.slice(0, 2).join(' · ')}
                        </Text>
                      </View>
                      <Ionicons name="arrow-forward" size={16} color={theme.subtext} />
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </View>
          );
        })}
      </View>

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
  heroCard: {
    borderWidth: 1,
    borderRadius: UI.heroRadius,
    padding: UI.cardPaddingLg + 2,
    marginBottom: 24,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  headerTitle: {
    marginTop: 10,
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '800',
  },
  headerSubtitle: {
    marginTop: 10,
    fontSize: 14,
    lineHeight: 21,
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
  horizontalRow: {
    gap: 12,
    paddingBottom: 6,
    paddingRight: 6,
    marginBottom: 18,
  },
  themeCard: {
    width: 250,
    borderRadius: UI.cardRadiusLg,
    borderWidth: 1,
    padding: UI.cardPaddingMd,
  },
  themeCardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  themeTag: {
    borderRadius: UI.chipRadius,
    paddingHorizontal: UI.chipPaddingX,
    paddingVertical: UI.chipPaddingY,
  },
  themeTagText: {
    fontSize: UI.chipTextSize,
    fontWeight: UI.chipTextWeight,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  themeCardTitle: {
    marginTop: 16,
    fontSize: 20,
    fontWeight: '800',
  },
  themeCardSector: {
    marginTop: 4,
    fontSize: 13,
    fontWeight: '600',
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  metaBadge: {
    borderRadius: UI.chipRadius,
    borderWidth: 1,
    paddingHorizontal: UI.chipPaddingX,
    paddingVertical: 5,
  },
  metaBadgeText: {
    fontSize: UI.chipTextSize,
    fontWeight: UI.chipTextWeight,
  },
  themeCardIndustryGroups: {
    marginTop: 10,
    fontSize: 12,
    lineHeight: 18,
  },
  themeStatRow: {
    marginTop: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  themeStatLabel: {
    fontSize: 12,
    lineHeight: 18,
  },
  themeStatValue: {
    fontSize: 13,
    fontWeight: '800',
  },
  categoryCard: {
    borderRadius: UI.cardRadiusMd,
    borderWidth: 1,
    padding: UI.cardPaddingSm,
    marginBottom: 12,
  },
  categoryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  categoryTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  categoryMeta: {
    marginTop: 4,
    fontSize: 13,
  },
  categoryThemeList: {
    marginTop: 14,
  },
  categoryThemeRow: {
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
  },
  categoryThemeCopy: {
    flex: 1,
    paddingRight: 12,
  },
  categoryThemeTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  categoryThemeMeta: {
    marginTop: 4,
    fontSize: 12,
    lineHeight: 18,
  },
  beginnerCard: {
    borderRadius: UI.cardRadiusLg,
    borderWidth: 1,
    padding: UI.cardPaddingMd,
    marginBottom: 12,
  },
  beginnerCardHorizontal: {
    width: 300,
    marginBottom: 0,
  },
  beginnerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  beginnerCueWrap: {
    alignItems: 'center',
    gap: 4,
  },
  beginnerCueText: {
    fontSize: 11,
    fontWeight: '800',
  },
  beginnerTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  beginnerSector: {
    marginTop: 4,
    fontSize: 13,
    fontWeight: '600',
  },
  beginnerMeta: {
    marginTop: 10,
    fontSize: 12,
    lineHeight: 18,
  },
  cardPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.99 }],
  },
});
