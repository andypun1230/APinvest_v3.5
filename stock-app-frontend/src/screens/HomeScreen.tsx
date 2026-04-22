import { API_BASE_URL } from '../config';
import React, { useEffect, useMemo, useState } from 'react';
import { useAppSettings } from '../context/SettingsContext';
import {
  ActivityIndicator,
  Alert,
  Linking,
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
  source: string;
  url: string;
  datetime: number | string | null;
};

type Overview = {
  marketPulse: string;
  indexMovements: IndexMovement[];
  sectorRankings: SectorRanking[];
  topThemes: ThemeRanking[];
  newsHeadlines: NewsHeadline[];
  partial?: boolean;
  updatedAt?: string;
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

export default function HomeScreen({ navigation }: any) {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { theme, accentColorHex, settings, isTraditionalChinese, t } = useAppSettings();
  const insets = useSafeAreaInsets();

  const accentSoft = useMemo(() => `${accentColorHex}14`, [accentColorHex]);
  const accentBorder = useMemo(() => `${accentColorHex}2A`, [accentColorHex]);
  const pulseTone = useMemo(() => {
    switch (overview?.marketPulse) {
      case 'Safe':
        return {
          label: isTraditionalChinese ? '安全' : 'Safe',
          backgroundColor: '#ecfdf3',
          borderColor: '#86efac',
          badgeColor: '#166534',
          badgeBackground: '#dcfce7',
          subtitle:
            isTraditionalChinese
              ? '今日市場風險偏好較健康，廣度較穩定，波動亦較溫和。'
              : 'Risk appetite looks healthy today, with steadier breadth and calmer volatility.',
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
              ? '今日市況偏弱，宜更審慎挑選標的並控制風險。'
              : 'Conditions look weak today, so it may help to stay selective and keep risk tighter.',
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
              ? '今日市場偏向審慎，因此領漲方向和市場廣度比平常更重要。'
              : 'The market is acting cautiously today, so leadership and breadth matter more than usual.',
        };
    }
  }, [isTraditionalChinese, overview?.marketPulse]);
  const headerSurface = useMemo(
    () => ({
      backgroundColor: settings.darkMode ? theme.card : pulseTone.backgroundColor,
      borderColor: settings.darkMode ? theme.border : pulseTone.borderColor,
      iconBackgroundColor: settings.darkMode ? theme.background : '#ffffffaa',
      iconBorderColor: settings.darkMode ? theme.border : pulseTone.borderColor,
    }),
    [pulseTone.backgroundColor, pulseTone.borderColor, settings.darkMode, theme.background, theme.border, theme.card]
  );

  async function fetchHomeData(isRefreshing = false, signal?: AbortSignal) {
    try {
      if (isRefreshing) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError(null);
      const res = await axios.get<Overview>(`${API_BASE_URL}/api/stocks/market-overview`, {
        signal,
      });
      setOverview(res.data);
    } catch (err) {
      if (signal?.aborted) {
        return;
      }
      console.warn(err);
      setError('Unable to load the home screen right now. Please try again.');
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    fetchHomeData(false, controller.signal);
    return () => controller.abort();
  }, []);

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

  function handleOpenNotifications() {
    Alert.alert(t('notifications'), t('notificationCenterSoon'));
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
          {isTraditionalChinese ? '正在載入主頁...' : 'Loading Home...'}
        </Text>
        <Text style={[styles.stateText, { color: theme.subtext }]}>
          {isTraditionalChinese
            ? '正在取得今日市場概覽、板塊、主題和新聞。'
            : 'Pulling today&apos;s market overview, sectors, themes, and headlines.'}
        </Text>
      </View>
    );
  }

  if (error || !overview) {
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
          {isTraditionalChinese ? '暫時無法載入主頁' : 'Home screen unavailable'}
        </Text>
        <Text style={[styles.stateText, { color: theme.subtext }]}>
          {error || (isTraditionalChinese ? '暫時未有資料。' : 'No data available yet.')}
        </Text>
        <Pressable
          style={[styles.retryButton, { backgroundColor: accentColorHex }]}
          onPress={() => fetchHomeData()}
        >
          <Text style={styles.retryButtonText}>{t('tryAgain')}</Text>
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

      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          {isTraditionalChinese ? '市場概覽' : 'Market overview'}
        </Text>
        <Text style={[styles.sectionSubtitle, { color: theme.subtext }]}>
          {isTraditionalChinese
            ? '三大指數加上 VIX，以快速卡片方式顯示。'
            : 'Three major indices plus VIX, shown as quick read cards.'}
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.horizontalCardRow}
      >
        {overview.indexMovements.map((item) => {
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
        })}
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
            {isTraditionalChinese ? '今日熱門板塊' : 'Top sectors today'}
          </Text>
          <Text style={[styles.sectionSubtitle, { color: theme.subtext }]}>
            {isTraditionalChinese
              ? '按精選股票組合的表現、市場廣度、領先股票和穩定性排序。'
              : 'Ranked from curated baskets using performance, breadth, leaders, and stability.'}
          </Text>
        </View>

        {overview.sectorRankings.slice(0, 5).map((sector, index) => {
          const positive = sector.changePercent >= 0;

          return (
            <Pressable
              key={sector.name}
              style={({ pressed }) => [
                styles.sectorRow,
                {
                  borderBottomColor:
                    index === overview.sectorRankings.slice(0, 5).length - 1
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
        })}
      </View>

      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          {isTraditionalChinese ? '熱門主題' : 'Top themes'}
        </Text>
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
        {overview.topThemes.map((themeItem) => {
          const positive = themeItem.changePercent >= 0;

          return (
            <Pressable
              key={themeItem.name}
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
        })}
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

        {overview.newsHeadlines.length > 0 ? (
          overview.newsHeadlines.map((item, index) => (
            <Pressable
              key={`${item.headline}-${index}`}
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
        ) : (
          <Text style={[styles.emptySectionText, { color: theme.subtext }]}>
            {isTraditionalChinese ? '目前沒有可用的市場新聞標題。' : 'No market headlines available right now.'}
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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: 18,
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
    marginTop: 18,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 14,
  },
  retryButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  headerShell: {
    borderWidth: 1,
    borderRadius: 28,
    padding: 20,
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
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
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
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeader: {
    marginBottom: 12,
  },
  sectionHeaderCompact: {
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '800',
  },
  sectionSubtitle: {
    marginTop: 4,
    fontSize: 13,
    lineHeight: 18,
  },
  sectionCard: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 18,
    marginBottom: 18,
  },
  horizontalCardRow: {
    paddingBottom: 6,
    paddingRight: 6,
    gap: 12,
  },
  indexCard: {
    width: 172,
    borderRadius: 22,
    borderWidth: 1,
    padding: 18,
    marginBottom: 18,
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
    borderRadius: 12,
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
    borderRadius: 22,
    borderWidth: 1,
    padding: 18,
    marginBottom: 18,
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
    borderRadius: 18,
    padding: 16,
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
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: 16,
    paddingHorizontal: 16,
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
});
