import { API_BASE_URL } from '../config';
import React, { useEffect, useMemo, useState } from 'react';
import { useAppSettings } from '../context/SettingsContext';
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import axios from 'axios';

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

function formatSignedPercent(value: number) {
  return `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`;
}

export default function DiscoverScreen({ navigation }: any) {
  const { theme, accentColorHex, isTraditionalChinese, language } = useAppSettings();
  const insets = useSafeAreaInsets();
  const [dashboard, setDashboard] = useState<DiscoverDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedCategories, setExpandedCategories] = useState<string[]>(['Technology']);

  const accentSoft = useMemo(() => `${accentColorHex}14`, [accentColorHex]);
  const accentBorder = useMemo(() => `${accentColorHex}30`, [accentColorHex]);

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
    const controller = new AbortController();
    fetchDashboard(false, controller.signal);
    return () => controller.abort();
  }, [isTraditionalChinese, language]);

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

  function renderThemeCard(themeItem: DiscoverThemeCard, tone: 'top' | 'trending' | 'beginner') {
    const positive = themeItem.averageChangePercent >= 0;
    const performanceColor = positive ? '#15803d' : '#b91c1c';
    const toneBackground =
      tone === 'top' ? accentSoft : tone === 'trending' ? '#fef3c7' : '#e0f2fe';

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
        <Text style={[styles.themeCardExplanation, { color: theme.text }]}>
          {themeItem.explanation}
        </Text>
        <Text style={[styles.themeCardIndustryGroups, { color: theme.subtext }]}>
          {themeItem.industryGroups.join(' · ')}
        </Text>

        <View style={styles.themeStatRow}>
          <Text style={[styles.themeStatLabel, { color: theme.subtext }]}>
            {themeItem.stockCount} stocks
          </Text>
          <Text style={[styles.themeStatValue, { color: performanceColor }]}>
            {formatSignedPercent(themeItem.averageChangePercent)}
          </Text>
        </View>

        <View style={styles.themeStatRow}>
          <Text style={[styles.themeStatLabel, { color: theme.subtext }]}>
            Breadth {themeItem.breadthPercent.toFixed(0)}%
          </Text>
          <Text style={[styles.themeStatLabel, { color: theme.text }]}>
            Leaders {themeItem.leaders.slice(0, 2).join(', ')}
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
            ? '查看整體最強的投資主線、正在升溫的主題、可瀏覽的大分類，以及一些適合新手的起步方向。'
            : 'See the strongest overall ideas, the themes gaining momentum, broad categories to browse, and a few curated starting points for beginners.'}
        </Text>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          {isTraditionalChinese ? '熱門主題' : 'Top Themes'}
        </Text>
        <Text style={[styles.sectionSubtitle, { color: theme.subtext }]}>
          {isTraditionalChinese
            ? '根據近期表現、市場廣度、領先股票和輕度編輯加權得出的整體最強主題。'
            : 'Strongest overall themes based on recent stock performance, breadth, leaders, and a light editorial boost.'}
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.horizontalRow}
      >
        {dashboard.topThemes.slice(0, 6).map((themeItem) => renderThemeCard(themeItem, 'top'))}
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
            {isTraditionalChinese ? '按分類探索' : 'Explore By Category'}
          </Text>
          <Text style={[styles.sectionSubtitle, { color: theme.subtext }]}>
            {isTraditionalChinese
              ? '以穩定且適合新手的分類整理完整主題列表，而不是只按排名顯示。'
              : 'Stable, beginner-friendly categories that organize the full theme list rather than ranking it.'}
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
                          {themeItem.industryGroups.join(' · ')}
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

      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          {isTraditionalChinese ? '最新走勢' : 'Trending Now'}
        </Text>
        <Text style={[styles.sectionSubtitle, { color: theme.subtext }]}>
          {isTraditionalChinese
            ? '近期升溫最快、波動較不尋常且短期動能較強的主題。'
            : 'Themes with the strongest recent pickup, unusual movement, and short-term momentum.'}
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.horizontalRow}
      >
        {dashboard.trendingNow.slice(0, 5).map((themeItem) => renderThemeCard(themeItem, 'trending'))}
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
            {isTraditionalChinese ? '新手精選' : 'Beginner Picks'}
          </Text>
          <Text style={[styles.sectionSubtitle, { color: theme.subtext }]}>
            {isTraditionalChinese
              ? '這些精選主題較廣泛、較容易理解，也較適合作為學習起點。'
              : 'Curated themes that are broad, recognizable, and easier to use as learning starting points.'}
          </Text>
        </View>

        {dashboard.beginnerPicks.map((themeItem) => (
          <Pressable
            key={`beginner-${themeItem.slug}`}
            style={({ pressed }) => [
              styles.beginnerCard,
              {
                backgroundColor: theme.background,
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
              <Ionicons name="school-outline" size={20} color={accentColorHex} />
            </View>

            <Text style={[styles.beginnerExplanation, { color: theme.text }]}>
              {themeItem.explanation}
            </Text>
            <Text style={[styles.beginnerMeta, { color: theme.subtext }]}>
              {isTraditionalChinese ? '較熟悉的股票：' : 'Recognizable stocks: '}
              {themeItem.leaders.join(', ')}
            </Text>
          </Pressable>
        ))}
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
  heroCard: {
    borderWidth: 1,
    borderRadius: 28,
    padding: 22,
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
    lineHeight: 19,
  },
  sectionCard: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 18,
    marginBottom: 18,
  },
  horizontalRow: {
    gap: 12,
    paddingBottom: 6,
    paddingRight: 6,
    marginBottom: 18,
  },
  themeCard: {
    width: 250,
    borderRadius: 22,
    borderWidth: 1,
    padding: 18,
  },
  themeCardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  themeTag: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  themeTagText: {
    fontSize: 11,
    fontWeight: '800',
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
  themeCardExplanation: {
    marginTop: 12,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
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
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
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
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    marginBottom: 12,
  },
  beginnerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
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
  beginnerExplanation: {
    marginTop: 12,
    fontSize: 14,
    lineHeight: 21,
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
