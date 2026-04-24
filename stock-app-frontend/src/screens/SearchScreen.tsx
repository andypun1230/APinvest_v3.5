import { API_BASE_URL } from '../config';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import HelpIconButton from '../components/HelpIconButton';
import HelpModal from '../components/HelpModal';
import WhyItMattersCard, { WhyItMattersBlock } from '../components/WhyItMattersCard';
import { useAppSettings } from '../context/SettingsContext';
import { getHelpContent, HelpContentKey } from '../lib/helpContent';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import axios from 'axios';
import { UI } from '../styles/uiTokens';

type MarketIdea = {
  ticker: string;
  companyName: string;
  price?: number;
  changePercent?: number;
};

type MarketListResponse = {
  mostActive: MarketIdea[];
  biggestMovers: MarketIdea[];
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
  isCurated?: boolean;
  limitedData?: boolean;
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

function getSafeCompanyLabel(name: string | null | undefined, fallback: string) {
  const trimmed = name?.trim();
  if (!trimmed) {
    return fallback;
  }

  if (/[<>]/.test(trimmed) || /\bhref\s*=|\/wiki\//i.test(trimmed)) {
    return fallback;
  }

  return trimmed;
}

function formatIdeaChange(value?: number) {
  if (typeof value !== 'number') return null;
  return `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`;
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

function buildSearchThemeWhyBlock(
  item: SearchThemeResult,
  isTraditionalChinese: boolean
): WhyItMattersBlock | null {
  if (!item.name && !item.explanation) {
    return null;
  }

  if (isTraditionalChinese) {
    return {
      headline: `${item.name} 為什麼值得留意？`,
      whyItMatters:
        (hasCjk(item.explanation) ? item.explanation?.trim() : '') ||
        `${item.name} 反映一條清楚的市場主線。`,
      whyNow: `${item.name} 現在值得留意，因為它能幫你快速看清市場目前在關注什麼。`,
      whatToWatch: '先看這個主題內的代表股是否仍在受關注，以及熱度是否有擴散。',
      riskNote: '如果熱度只集中在少數股票，主題可能看起來比實際更強。',
    };
  }

  return {
    headline: `Why ${item.name} matters`,
    whyItMatters:
      (!hasCjk(item.explanation) ? item.explanation?.trim() : '') ||
      `${item.name} reflects a clear market idea.`,
    whyNow: `${item.name} sits inside ${item.sectorName}, so it can quickly show where attention is going.`,
    whatToWatch: `Watch whether ${item.industryGroups.slice(0, 2).join(' and ') || 'related groups'} stay in focus.`,
    riskNote: 'If interest is concentrated in only a few stocks, the theme can look stronger than it is.',
  };
}

function buildSearchSectorWhyBlock(
  item: SearchSectorResult,
  isTraditionalChinese: boolean
): WhyItMattersBlock | null {
  if (!item.name && !item.explanation) {
    return null;
  }

  if (isTraditionalChinese) {
    return {
      headline: `${item.name} 板塊為什麼重要？`,
      whyItMatters:
        (hasCjk(item.explanation) ? item.explanation?.trim() : '') ||
        `${item.name} 把相近業務的公司放在一起，方便你理解市場正在看哪一塊。`,
      whyNow: `${item.name} 連結 ${item.themeCount} 個主題和 ${item.stockCount} 隻股票，所以影響面較廣。`,
      whatToWatch: '可以先看板塊內不同主題是否一起轉強或轉弱，而不是只靠少數股票帶動。',
      riskNote: '若板塊只由少數大型股票帶動，整體氣氛可能看起來比實際更穩。',
    };
  }

  return {
    headline: `Why ${item.name} matters`,
    whyItMatters:
      (!hasCjk(item.explanation) ? item.explanation?.trim() : '') ||
      `${item.name} groups related businesses together, so it shows which part of the market is in focus.`,
    whyNow: `${item.name} connects ${item.themeCount} themes and ${item.stockCount} stocks, so its influence can spread across several ideas.`,
    whatToWatch: 'Watch whether multiple themes inside the sector are moving together.',
    riskNote: 'If a sector is being carried by only a few large names, it can look steadier than it is.',
  };
}

function buildSearchPreviewText(
  text: string | undefined,
  fallback: string,
  isTraditionalChinese: boolean
) {
  const preview = shortenPreview(text || '');
  if (
    preview &&
    ((isTraditionalChinese && hasCjk(preview)) || (!isTraditionalChinese && !hasCjk(preview)))
  ) {
    return preview;
  }

  return fallback;
}

function normalizeSearchTicker(value: string) {
  return String(value || '').trim().toUpperCase();
}

function isBetterSearchStockResult(
  candidate: SearchStockResult,
  current?: SearchStockResult
) {
  if (!current) {
    return true;
  }

  if (candidate.isCurated && !current.isCurated) {
    return true;
  }

  if (candidate.isCurated !== current.isCurated) {
    return false;
  }

  if (!candidate.limitedData && current.limitedData) {
    return true;
  }

  if (candidate.limitedData !== current.limitedData) {
    return false;
  }

  const candidateRichness =
    (candidate.themeNames?.length || 0) + (candidate.industryGroups?.length || 0);
  const currentRichness =
    (current.themeNames?.length || 0) + (current.industryGroups?.length || 0);

  return candidateRichness > currentRichness;
}

function dedupeSearchStockResults(items: SearchStockResult[]) {
  const byTicker = new Map<string, SearchStockResult>();

  items.forEach((item) => {
    const ticker = normalizeSearchTicker(item.ticker);
    if (!ticker) {
      return;
    }

    const normalizedItem = { ...item, ticker };
    const existing = byTicker.get(ticker);

    if (isBetterSearchStockResult(normalizedItem, existing)) {
      byTicker.set(ticker, normalizedItem);
    }
  });

  return Array.from(byTicker.values());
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
    mostActive: [],
    biggestMovers: [],
    failedSymbols: [],
    partial: false,
  });
  const [ideasLoading, setIdeasLoading] = useState(true);
  const [ideasLoaded, setIdeasLoaded] = useState(false);
  const [helpKey, setHelpKey] = useState<HelpContentKey | null>(null);

  const accentSoft = useMemo(() => `${accentColorHex}14`, [accentColorHex]);
  const accentBorder = useMemo(() => `${accentColorHex}33`, [accentColorHex]);
  const selectedHelpContent = useMemo(
    () => getHelpContent(helpKey, language),
    [helpKey, language]
  );

  const showIdeas = query.trim().length === 0;
  const dedupedStockResults = useMemo(
    () => dedupeSearchStockResults(results.stocks),
    [results.stocks]
  );

  useFocusEffect(
    useCallback(() => {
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
    }, [ideasLoaded, showIdeas])
  );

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
  }, [query, language]);

  function openStockDetail(
    ticker: string,
    options?: { isCurated?: boolean; limitedData?: boolean }
  ) {
    navigation.navigate('Home', {
      screen: 'StockDetail',
      params: { ticker, ...options },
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
    dedupedStockResults.length > 0 || results.themes.length > 0 || results.sectors.length > 0;

  const renderIdeaCard = (item: MarketIdea, sectionKey: string) => {
    const positive = (item.changePercent || 0) >= 0;
    const formattedChange = formatIdeaChange(item.changePercent);

    return (
      <Pressable
        key={`${sectionKey}-stock-${normalizeSearchTicker(item.ticker)}`}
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
          <Text style={[styles.ideaName, { color: theme.subtext }]}>
            {getSafeCompanyLabel(item.companyName, item.ticker)}
          </Text>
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
    const ticker = normalizeSearchTicker(item.ticker);
    const isLimitedFallback = item.limitedData === true || item.isCurated === false;
    const metaLine = item.themeNames.length
      ? `${item.sectorName} · ${item.themeNames.slice(0, 2).join(', ')}`
      : item.sectorName;
    const groupLine = item.industryGroups.length ? item.industryGroups.slice(0, 3).join(' · ') : '';

    return (
      <Pressable
        key={`result-stock-${ticker}`}
        style={[
          styles.resultCard,
          {
            backgroundColor: theme.card,
            borderColor: theme.border,
          },
        ]}
        onPress={() =>
          openStockDetail(ticker, {
            isCurated: item.isCurated,
            limitedData: item.limitedData,
          })
        }
      >
        <View style={styles.resultTopRow}>
          <View>
            <Text style={[styles.resultEyebrow, { color: accentColorHex }]}>
              {isTraditionalChinese ? '股票' : 'Stock'}
            </Text>
            <Text style={[styles.resultTitle, { color: theme.text }]}>{ticker}</Text>
          </View>
          <View style={[styles.typeBadge, { backgroundColor: accentSoft, borderColor: accentBorder }]}>
            <Text style={[styles.typeBadgeText, { color: accentColorHex }]}>
              {isTraditionalChinese ? '股票' : 'Stocks'}
            </Text>
          </View>
        </View>
        <Text style={[styles.resultPrimary, { color: theme.text }]}>
          {getSafeCompanyLabel(item.name, ticker)}
        </Text>
        {isLimitedFallback ? (
          <>
            <Text style={[styles.resultSecondary, { color: theme.subtext }]}>
              {isTraditionalChinese
                ? '暫未納入 APinvest 精選清單'
                : 'Not in APinvest’s curated list yet'}
            </Text>
            <Text style={[styles.resultTertiary, { color: theme.subtext }]}>
              {isTraditionalChinese
                ? '仍可查看基本股票資料。'
                : 'Basic stock data may still be available.'}
            </Text>
          </>
        ) : (
          <>
            {metaLine ? (
              <Text style={[styles.resultSecondary, { color: theme.subtext }]}>{metaLine}</Text>
            ) : null}
            {groupLine ? (
              <Text style={[styles.resultTertiary, { color: theme.subtext }]}>{groupLine}</Text>
            ) : null}
          </>
        )}
      </Pressable>
    );
  }

  function renderThemeCard(item: SearchThemeResult) {
    const whyBlock = buildSearchThemeWhyBlock(item, isTraditionalChinese);
    const previewText = buildSearchPreviewText(
      item.explanation,
      isTraditionalChinese
        ? '這個主題反映一條清楚的市場主線。'
        : 'This theme reflects a clear market trend.',
      isTraditionalChinese
    );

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
        <WhyItMattersCard
          block={whyBlock}
          previewTextOverride={previewText}
          compactInCard
          theme={theme}
          accentColorHex={accentColorHex}
          isTraditionalChinese={isTraditionalChinese}
        />
        <Text style={[styles.resultTertiary, { color: theme.subtext }]}>
          {item.industryGroups.join(' · ')}
        </Text>
      </Pressable>
    );
  }

  function renderSectorCard(item: SearchSectorResult) {
    const whyBlock = buildSearchSectorWhyBlock(item, isTraditionalChinese);
    const previewText = buildSearchPreviewText(
      item.explanation,
      isTraditionalChinese
        ? '這個板塊會影響多個相關主題。'
        : 'This sector shapes several related themes.',
      isTraditionalChinese
    );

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
        <WhyItMattersCard
          block={whyBlock}
          previewTextOverride={previewText}
          compactInCard
          theme={theme}
          accentColorHex={accentColorHex}
          isTraditionalChinese={isTraditionalChinese}
        />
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
              ? '搜尋股票、主題和板塊，或先看下方活躍股票。'
              : 'Search stocks, themes, and sectors, or start with the stocks below.'}
          </Text>

          {ideasLoading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color={accentColorHex} />
              <Text style={[styles.loadingText, { color: theme.subtext }]}>
                {isTraditionalChinese ? '正在載入搜尋靈感...' : 'Loading search ideas...'}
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
                <View style={styles.sectionTitleRow}>
                  <Text style={[styles.sectionTitle, { color: theme.text }]}>
                    {isTraditionalChinese ? '最活躍股票' : 'Most Active'}
                  </Text>
                  <HelpIconButton onPress={() => setHelpKey('searchMovers')} />
                </View>
                <Text style={[styles.sectionSubtitle, { color: theme.subtext }]}>
                  {isTraditionalChinese
                    ? '快速查看大家最常留意的熱門股票。'
                    : 'Quick stock names that are often in focus.'}
                </Text>
                {marketIdeas.mostActive.map((item) => renderIdeaCard(item, 'most-active'))}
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
                  {isTraditionalChinese ? '最大變動' : 'Biggest Movers'}
                </Text>
                <Text style={[styles.sectionSubtitle, { color: theme.subtext }]}>
                  {isTraditionalChinese
                    ? '快速查看今天波動較大的股票。'
                    : 'Stocks with the biggest moves in this quick list.'}
                </Text>
                {marketIdeas.biggestMovers.map((item) => renderIdeaCard(item, 'biggest-mover'))}
              </View>

              {marketIdeas.partial ? (
                <Text style={[styles.helperText, { color: theme.subtext }]}>
                  {isTraditionalChinese
                    ? '部分股票暫時未能載入，因此快照可能不完整。'
                    : 'Some stocks could not load, so this snapshot may be partial.'}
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
              {isTraditionalChinese
                ? '找不到相關股票。你可以嘗試輸入股票代號，例如 AAPL 或 TSLA。'
                : 'No matching stock found. Try searching by ticker, such as AAPL or TSLA.'}
            </Text>
          ) : null}

          {dedupedStockResults.length ? (
            <View style={styles.sectionBlock}>
              <Text style={[styles.searchSectionTitle, { color: theme.text }]}>
                {isTraditionalChinese ? '股票' : 'Stocks'}
              </Text>
              <Text style={[styles.searchSectionSubtitle, { color: theme.subtext }]}>
                {isTraditionalChinese ? '最相關的股票結果' : 'Most relevant stock matches'}
              </Text>
              {dedupedStockResults.map(renderStockCard)}
            </View>
          ) : null}

          {results.themes.length ? (
            <View style={styles.sectionBlock}>
              <Text style={[styles.searchSectionTitle, { color: theme.text }]}>
                {isTraditionalChinese ? '主題' : 'Themes'}
              </Text>
              <Text style={[styles.searchSectionSubtitle, { color: theme.subtext }]}>
                {isTraditionalChinese ? '最相關的主題結果' : 'Most relevant theme matches'}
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
                {isTraditionalChinese ? '最相關的板塊結果' : 'Most relevant sector matches'}
              </Text>
              {results.sectors.map(renderSectorCard)}
            </View>
          ) : null}
        </ScrollView>
      )}

      <HelpModal
        visible={!!helpKey}
        title={selectedHelpContent.title}
        description={selectedHelpContent.lines}
        onClose={() => setHelpKey(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: UI.screenPadding,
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
    borderRadius: UI.cardRadiusSm,
    marginBottom: 12,
    fontSize: 15,
  },
  helperText: {
    fontSize: UI.helperTextSize,
    marginBottom: 12,
    lineHeight: UI.helperTextLineHeight,
  },
  loadingBox: {
    alignItems: 'center',
    paddingVertical: 30,
  },
  loadingText: {
    marginTop: 10,
  },
  sectionCard: {
    borderRadius: UI.cardRadiusLg,
    padding: UI.cardPaddingSm,
    marginBottom: 16,
    borderWidth: 1,
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: '800',
    marginBottom: 6,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  sectionSubtitle: {
    fontSize: UI.sectionSubtitleSize,
    marginBottom: 12,
    lineHeight: UI.sectionSubtitleLineHeight,
  },
  ideaCard: {
    borderRadius: UI.cardRadiusSm,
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
    marginBottom: UI.sectionGap,
  },
  searchSectionTitle: {
    fontSize: UI.sectionTitleSize,
    fontWeight: '800',
  },
  searchSectionSubtitle: {
    marginTop: 4,
    marginBottom: 12,
    fontSize: UI.sectionSubtitleSize,
    lineHeight: UI.sectionSubtitleLineHeight,
  },
  resultCard: {
    padding: UI.cardPaddingSm,
    borderRadius: UI.cardRadiusMd,
    marginBottom: 12,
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
    borderRadius: UI.chipRadius,
    paddingHorizontal: UI.chipPaddingX,
    paddingVertical: UI.chipPaddingY,
    borderWidth: 1,
  },
  typeBadgeText: {
    fontSize: UI.chipTextSize,
    fontWeight: UI.chipTextWeight,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
});
