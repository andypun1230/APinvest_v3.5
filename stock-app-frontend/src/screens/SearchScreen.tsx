import { API_BASE_URL } from '../config';
import React, { useEffect, useMemo, useState } from 'react';
import { useAppSettings } from '../context/SettingsContext';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import axios from 'axios';

type MarketIdea = {
  ticker: string;
  name: string;
  price?: number;
  changePercent?: number;
};

type MarketListResponse = {
  marketOverview: MarketIdea[];
  sectorQuotes: MarketIdea[];
  failedSymbols: string[];
  partial: boolean;
};

type SearchStockResult = {
  type: 'stock';
  ticker: string;
  name: string;
  sectorName: string;
  themeNames: string[];
  industryGroups: string[];
};

type SearchThemeResult = {
  type: 'theme';
  name: string;
  slug: string;
  sectorName: string;
  industryGroups: string[];
  explanation: string;
};

type SearchSectorResult = {
  type: 'sector';
  name: string;
  slug: string;
  themeCount: number;
  stockCount: number;
  explanation: string;
};

type SearchResponse = {
  stocks: SearchStockResult[];
  themes: SearchThemeResult[];
  sectors: SearchSectorResult[];
};

function formatIdeaChange(value?: number) {
  if (typeof value !== 'number') return null;
  return `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`;
}

export default function SearchScreen({ navigation }: any) {
  const { theme, accentColorHex, language, isTraditionalChinese } = useAppSettings();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResponse>({
    stocks: [],
    themes: [],
    sectors: [],
  });
  const [loading, setLoading] = useState(false);
  const [marketIdeas, setMarketIdeas] = useState<MarketListResponse>({
    marketOverview: [],
    sectorQuotes: [],
    failedSymbols: [],
    partial: false,
  });
  const [ideasLoading, setIdeasLoading] = useState(true);
  const [ideasLoaded, setIdeasLoaded] = useState(false);

  const accentSoft = useMemo(() => `${accentColorHex}14`, [accentColorHex]);
  const accentBorder = useMemo(() => `${accentColorHex}33`, [accentColorHex]);

  const showIdeas = query.trim().length === 0;

  useEffect(() => {
    if (!showIdeas || ideasLoaded) {
      if (!showIdeas) {
        setIdeasLoading(false);
      }
      return;
    }

    const controller = new AbortController();
    const timeout = setTimeout(async () => {
      try {
        setIdeasLoading(true);
        const res = await axios.get<MarketListResponse>(`${API_BASE_URL}/api/stocks/market-list`, {
          signal: controller.signal,
        });
        setMarketIdeas(res.data);
        setIdeasLoaded(true);
      } catch (error: any) {
        if (controller.signal.aborted) {
          return;
        }
        console.warn('Failed to load market ideas:', error);
      } finally {
        if (!controller.signal.aborted) {
          setIdeasLoading(false);
        }
      }
    }, 250);

    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [ideasLoaded, showIdeas]);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => {
      const trimmedQuery = query.trim();

      if (!trimmedQuery) {
        setResults({
          stocks: [],
          themes: [],
          sectors: [],
        });
        setLoading(false);
        return;
      }

      async function search() {
        try {
          setLoading(true);
          const res = await axios.get<SearchResponse>(`${API_BASE_URL}/api/search`, {
            params: { q: trimmedQuery, language },
            signal: controller.signal,
          });
          setResults(
            res.data || {
              stocks: [],
              themes: [],
              sectors: [],
            }
          );
        } catch (error) {
          if (controller.signal.aborted) {
            return;
          }
          console.warn('Search failed:', error);
          setResults({
            stocks: [],
            themes: [],
            sectors: [],
          });
        } finally {
          if (!controller.signal.aborted) {
            setLoading(false);
          }
        }
      }

      search();
    }, 400);

    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [query]);

  function openStockDetail(ticker: string) {
    navigation.navigate('Home', {
      screen: 'StockDetail',
      params: { ticker },
    });
  }

  function openThemeDetail(themeName: string) {
    navigation.navigate('Home', {
      screen: 'ThemeDetail',
      params: { theme: themeName },
    });
  }

  function openSectorDetail(sectorSlug: string, sectorName: string) {
    navigation.navigate('Home', {
      screen: 'SectorDetail',
      params: {
        sector: sectorSlug,
        sectorName,
      },
    });
  }

  const hasSearchResults =
    results.stocks.length > 0 || results.themes.length > 0 || results.sectors.length > 0;

  const renderIdeaCard = (item: MarketIdea) => {
    const positive = (item.changePercent || 0) >= 0;
    const formattedChange = formatIdeaChange(item.changePercent);

    return (
      <Pressable
        key={item.ticker}
        style={[
          styles.ideaCard,
          {
            backgroundColor: theme.background,
            borderColor: theme.border,
          },
        ]}
        onPress={() => openStockDetail(item.ticker)}
      >
        <View>
          <Text style={[styles.ideaTicker, { color: theme.text }]}>{item.ticker}</Text>
          <Text style={[styles.ideaName, { color: theme.subtext }]}>{item.name}</Text>
        </View>

        <View style={styles.ideaRight}>
          {typeof item.price === 'number' ? (
            <Text style={[styles.ideaPrice, { color: theme.text }]}>${item.price.toFixed(2)}</Text>
          ) : null}
          {formattedChange ? (
            <Text
              style={[
                styles.ideaChange,
                { color: positive ? '#16a34a' : '#ef4444' },
              ]}
            >
              {formattedChange}
            </Text>
          ) : null}
        </View>
      </Pressable>
    );
  };

  function renderStockCard(item: SearchStockResult) {
    const metaLine = item.themeNames.length
      ? `${item.sectorName} · ${item.themeNames.slice(0, 2).join(', ')}`
      : item.sectorName;
    const groupLine = item.industryGroups.length ? item.industryGroups.slice(0, 3).join(' · ') : '';

    return (
      <Pressable
        key={`stock-${item.ticker}`}
        style={[
          styles.resultCard,
          {
            backgroundColor: theme.card,
            borderColor: theme.border,
          },
        ]}
        onPress={() => openStockDetail(item.ticker)}
      >
        <View style={styles.resultTopRow}>
          <View>
            <Text style={[styles.resultEyebrow, { color: accentColorHex }]}>
              {isTraditionalChinese ? '股票' : 'Stock'}
            </Text>
            <Text style={[styles.resultTitle, { color: theme.text }]}>{item.ticker}</Text>
          </View>
          <View style={[styles.typeBadge, { backgroundColor: accentSoft, borderColor: accentBorder }]}>
            <Text style={[styles.typeBadgeText, { color: accentColorHex }]}>
              {isTraditionalChinese ? '股票' : 'Stocks'}
            </Text>
          </View>
        </View>
        <Text style={[styles.resultPrimary, { color: theme.text }]}>{item.name}</Text>
        <Text style={[styles.resultSecondary, { color: theme.subtext }]}>{metaLine}</Text>
        {groupLine ? (
          <Text style={[styles.resultTertiary, { color: theme.subtext }]}>{groupLine}</Text>
        ) : null}
      </Pressable>
    );
  }

  function renderThemeCard(item: SearchThemeResult) {
    return (
      <Pressable
        key={`theme-${item.slug}`}
        style={[
          styles.resultCard,
          {
            backgroundColor: theme.card,
            borderColor: theme.border,
          },
        ]}
        onPress={() => openThemeDetail(item.name)}
      >
        <View style={styles.resultTopRow}>
          <View>
            <Text style={[styles.resultEyebrow, { color: accentColorHex }]}>
              {isTraditionalChinese ? '主題' : 'Theme'}
            </Text>
            <Text style={[styles.resultTitle, { color: theme.text }]}>{item.name}</Text>
          </View>
          <View style={[styles.typeBadge, { backgroundColor: accentSoft, borderColor: accentBorder }]}>
            <Text style={[styles.typeBadgeText, { color: accentColorHex }]}>
              {isTraditionalChinese ? '主題' : 'Themes'}
            </Text>
          </View>
        </View>
        <Text style={[styles.resultSecondary, { color: theme.subtext }]}>{item.sectorName}</Text>
        <Text style={[styles.resultPrimary, { color: theme.text }]}>{item.explanation}</Text>
        <Text style={[styles.resultTertiary, { color: theme.subtext }]}>
          {item.industryGroups.join(' · ')}
        </Text>
      </Pressable>
    );
  }

  function renderSectorCard(item: SearchSectorResult) {
    return (
      <Pressable
        key={`sector-${item.slug}`}
        style={[
          styles.resultCard,
          {
            backgroundColor: theme.card,
            borderColor: theme.border,
          },
        ]}
        onPress={() => openSectorDetail(item.slug, item.name)}
      >
        <View style={styles.resultTopRow}>
          <View>
            <Text style={[styles.resultEyebrow, { color: accentColorHex }]}>
              {isTraditionalChinese ? '板塊' : 'Sector'}
            </Text>
            <Text style={[styles.resultTitle, { color: theme.text }]}>{item.name}</Text>
          </View>
          <View style={[styles.typeBadge, { backgroundColor: accentSoft, borderColor: accentBorder }]}>
            <Text style={[styles.typeBadgeText, { color: accentColorHex }]}>
              {isTraditionalChinese ? '板塊' : 'Sectors'}
            </Text>
          </View>
        </View>
        <Text style={[styles.resultPrimary, { color: theme.text }]}>{item.explanation}</Text>
        <Text style={[styles.resultTertiary, { color: theme.subtext }]}>
          {item.themeCount} {isTraditionalChinese ? '個主題' : 'themes'} · {item.stockCount}{' '}
          {isTraditionalChinese ? '隻股票' : 'stocks'}
        </Text>
      </Pressable>
    );
  }

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.background,
          paddingTop: Math.max(insets.top, 16),
        },
      ]}
    >
      <Text style={[styles.title, { color: theme.text }]}>
        {isTraditionalChinese ? '搜尋' : 'Search'}
      </Text>
      <TextInput
        placeholder={
          isTraditionalChinese
            ? '搜尋股票代號、公司、板塊、主題或關鍵字'
            : 'Search ticker, company, sector, theme, or keyword'
        }
        placeholderTextColor={theme.subtext}
        value={query}
        onChangeText={setQuery}
        style={[
          styles.input,
          {
            backgroundColor: theme.card,
            borderColor: theme.border,
            color: theme.text,
          },
        ]}
      />

      {showIdeas ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 20) + 28 },
          ]}
        >
          <Text style={[styles.helperText, { color: theme.subtext }]}>
            {isTraditionalChinese
              ? '搜尋股票、主題和板塊，或先瀏覽下方市場靈感。'
              : 'Search across stocks, themes, and sectors, or browse market ideas below.'}
          </Text>

          {ideasLoading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color={accentColorHex} />
              <Text style={[styles.loadingText, { color: theme.subtext }]}>
                {isTraditionalChinese ? '正在載入市場靈感...' : 'Loading market ideas...'}
              </Text>
            </View>
          ) : (
            <>
              <View
                style={[
                  styles.sectionCard,
                  {
                    backgroundColor: theme.card,
                    borderColor: theme.border,
                  },
                ]}
              >
                <Text style={[styles.sectionTitle, { color: theme.text }]}>
                  {isTraditionalChinese ? '市場概覽' : 'Market overview'}
                </Text>
                <Text style={[styles.sectionSubtitle, { color: theme.subtext }]}>
                  {isTraditionalChinese
                    ? '主要市場基準的精簡初始快照'
                    : 'A small first-load snapshot of the major market benchmarks'}
                </Text>
                {marketIdeas.marketOverview.map(renderIdeaCard)}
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
                <Text style={[styles.sectionTitle, { color: theme.text }]}>
                  {isTraditionalChinese ? '熱門板塊' : 'Top sectors'}
                </Text>
                <Text style={[styles.sectionSubtitle, { color: theme.subtext }]}>
                  {isTraditionalChinese
                    ? '如果路由仍有時間預算，會在市場概覽後載入板塊 ETF'
                    : 'Sector ETFs loaded after the market overview if the route has time budget left'}
                </Text>
                {marketIdeas.sectorQuotes.map(renderIdeaCard)}
              </View>

              {marketIdeas.partial ? (
                <Text style={[styles.helperText, { color: theme.subtext }]}>
                  {isTraditionalChinese
                    ? '部分代號已略過或逾時，因此此快照可能不完整。'
                    : 'Some symbols were skipped or timed out, so this snapshot may be partial.'}
                </Text>
              ) : null}
            </>
          )}
        </ScrollView>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 20) + 28 }}
        >
          {loading ? (
            <Text style={[styles.helperText, { color: theme.subtext }]}>
              {isTraditionalChinese ? '搜尋中...' : 'Searching...'}
            </Text>
          ) : null}

          {!loading && !hasSearchResults ? (
            <Text style={[styles.helperText, { color: theme.subtext }]}>
              {isTraditionalChinese ? '找不到結果。' : 'No results found.'}
            </Text>
          ) : null}

          {results.stocks.length ? (
            <View style={styles.sectionBlock}>
              <Text style={[styles.searchSectionTitle, { color: theme.text }]}>
                {isTraditionalChinese ? '股票' : 'Stocks'}
              </Text>
              <Text style={[styles.searchSectionSubtitle, { color: theme.subtext }]}>
                {isTraditionalChinese ? '最相關的 3 至 5 隻股票' : 'Top 3 to 5 matching stocks'}
              </Text>
              {results.stocks.map(renderStockCard)}
            </View>
          ) : null}

          {results.themes.length ? (
            <View style={styles.sectionBlock}>
              <Text style={[styles.searchSectionTitle, { color: theme.text }]}>
                {isTraditionalChinese ? '主題' : 'Themes'}
              </Text>
              <Text style={[styles.searchSectionSubtitle, { color: theme.subtext }]}>
                {isTraditionalChinese ? '最相關的 2 至 3 個主題' : 'Top 2 to 3 matching themes'}
              </Text>
              {results.themes.map(renderThemeCard)}
            </View>
          ) : null}

          {results.sectors.length ? (
            <View style={styles.sectionBlock}>
              <Text style={[styles.searchSectionTitle, { color: theme.text }]}>
                {isTraditionalChinese ? '板塊' : 'Sectors'}
              </Text>
              <Text style={[styles.searchSectionSubtitle, { color: theme.subtext }]}>
                {isTraditionalChinese ? '最相關的 1 至 2 個板塊' : 'Top 1 to 2 matching sectors'}
              </Text>
              {results.sectors.map(renderSectorCard)}
            </View>
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
  },
  scrollContent: {},
  title: {
    fontSize: 26,
    fontWeight: '800',
    marginBottom: 12,
  },
  input: {
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    marginBottom: 12,
    fontSize: 15,
  },
  helperText: {
    fontSize: 14,
    marginBottom: 12,
    lineHeight: 20,
  },
  loadingBox: {
    alignItems: 'center',
    paddingVertical: 30,
  },
  loadingText: {
    marginTop: 10,
  },
  sectionCard: {
    borderRadius: 20,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 6,
  },
  sectionSubtitle: {
    fontSize: 13,
    marginBottom: 12,
  },
  ideaCard: {
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  ideaTicker: {
    fontSize: 17,
    fontWeight: '800',
  },
  ideaName: {
    marginTop: 4,
    fontSize: 13,
    maxWidth: 180,
  },
  ideaRight: {
    alignItems: 'flex-end',
  },
  ideaPrice: {
    fontSize: 14,
    fontWeight: '700',
  },
  ideaChange: {
    marginTop: 4,
    fontSize: 13,
    fontWeight: '700',
  },
  sectionBlock: {
    marginBottom: 18,
  },
  searchSectionTitle: {
    fontSize: 20,
    fontWeight: '800',
  },
  searchSectionSubtitle: {
    marginTop: 4,
    marginBottom: 12,
    fontSize: 13,
  },
  resultCard: {
    padding: 16,
    borderRadius: 18,
    marginBottom: 10,
    borderWidth: 1,
  },
  resultTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  resultEyebrow: {
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  resultTitle: {
    marginTop: 6,
    fontSize: 20,
    fontWeight: '800',
  },
  resultPrimary: {
    marginTop: 10,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '600',
  },
  resultSecondary: {
    marginTop: 6,
    fontSize: 13,
    lineHeight: 19,
  },
  resultTertiary: {
    marginTop: 8,
    fontSize: 12,
    lineHeight: 18,
  },
  typeBadge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
  },
  typeBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
});
