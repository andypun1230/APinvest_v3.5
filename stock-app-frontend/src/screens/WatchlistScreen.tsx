import { API_BASE_URL } from '../config';
import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  FlatList,
} from 'react-native';
import axios from 'axios';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { useAppSettings } from '../context/SettingsContext';
import { Ionicons } from '@expo/vector-icons';

type WatchlistItem = {
  id: string;
  user_id: string;
  ticker: string;
  bookmark_color: string;
  created_at: string;
  sort_order?: number | null;
  company_name?: string | null;
  tag?: string | null;
  sector_name?: string | null;
};

type QuoteItem = {
  ticker: string;
  price: number;
  changePercent: number;
};

type WatchlistRowProps = {
  item: WatchlistItem;
  quote?: QuoteItem;
  theme: any;
  accentColorHex: string;
  isTraditionalChinese: boolean;
  quoteLoading: boolean;
  removeLoading: boolean;
  collapsed: boolean;
  isColorPickerOpen: boolean;
  onOpen: (ticker: string) => void;
  onRemove: (ticker: string) => void;
  onToggleColorPicker: (ticker: string) => void;
  onSelectBookmarkColor: (ticker: string, nextColor: string, currentColor: string) => void;
};

const bookmarkColors = [
  { key: 'blue', hex: '#2563eb' },
  { key: 'green', hex: '#16a34a' },
  { key: 'yellow', hex: '#eab308' },
  { key: 'red', hex: '#ef4444' },
  { key: 'purple', hex: '#7c3aed' },
];

function getBookmarkHex(colorKey: string) {
  return bookmarkColors.find((item) => item.key === colorKey)?.hex || '#2563eb';
}

function getTrendLabel(changePercent?: number, isTraditionalChinese = false) {
  if (typeof changePercent !== 'number' || Number.isNaN(changePercent)) {
    return null;
  }

  if (changePercent >= 1.5) return isTraditionalChinese ? '偏強' : 'Strong';
  if (changePercent <= -1) return isTraditionalChinese ? '偏弱' : 'Weak';
  return isTraditionalChinese ? '中性' : 'Neutral';
}

function formatPrice(value?: number) {
  if (typeof value !== 'number' || value <= 0 || Number.isNaN(value)) {
    return '--';
  }

  return `$${value.toFixed(2)}`;
}

function formatChange(value?: number) {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return '--';
  }

  const prefix = value > 0 ? '+' : '';
  return `${prefix}${value.toFixed(2)}%`;
}

const WatchlistRow = memo(function WatchlistRow({
  item,
  quote,
  theme,
  accentColorHex,
  isTraditionalChinese,
  quoteLoading,
  removeLoading,
  collapsed,
  isColorPickerOpen,
  onOpen,
  onRemove,
  onToggleColorPicker,
  onSelectBookmarkColor,
}: WatchlistRowProps) {
  const hasQuote = typeof quote?.price === 'number' && quote.price > 0;
  const isPositive = typeof quote?.changePercent === 'number' ? quote.changePercent >= 0 : null;
  const trendLabel = getTrendLabel(quote?.changePercent, isTraditionalChinese);
  const pillBackground =
    isPositive === null ? theme.background : isPositive ? '#dcfce7' : '#fee2e2';
  const pillTextColor =
    isPositive === null ? theme.subtext : isPositive ? '#166534' : '#b91c1c';

  return (
    <View style={styles.rowWrap}>
      <Pressable
        style={[
          styles.rowCard,
          {
            backgroundColor: theme.card,
            borderColor: theme.border,
          },
        ]}
        onPress={() => onOpen(item.ticker)}
      >
        <Pressable
          style={[
            styles.bookmarkButton,
            { backgroundColor: `${getBookmarkHex(item.bookmark_color || 'blue')}22` },
          ]}
          onPress={(event) => {
            event.stopPropagation();
            onToggleColorPicker(item.ticker);
          }}
        >
          <Ionicons
            name="bookmark"
            size={16}
            color={getBookmarkHex(item.bookmark_color || 'blue')}
          />
        </Pressable>

        <View style={styles.rowBody}>
          <View style={styles.rowTop}>
            <View style={styles.identityBlock}>
              <Text style={[styles.tickerText, { color: theme.text }]}>{item.ticker}</Text>
              {collapsed ? null : (
                <Text
                  style={[styles.companyText, { color: theme.subtext }]}
                  numberOfLines={1}
                >
                  {item.company_name || item.ticker}
                </Text>
              )}
            </View>

            <View style={styles.priceBlock}>
              <Text style={[styles.priceText, { color: theme.text }]}>
                {quoteLoading && !quote
                  ? isTraditionalChinese
                    ? '載入中...'
                    : 'Loading...'
                  : formatPrice(quote?.price)}
              </Text>
              <Text
                style={[
                  styles.changeText,
                  {
                    color:
                      isPositive === null ? theme.subtext : isPositive ? '#16a34a' : '#ef4444',
                  },
                ]}
              >
                {quoteLoading && !quote
                  ? isTraditionalChinese
                    ? '檢查變動中...'
                    : 'Checking move...'
                  : formatChange(quote?.changePercent)}
              </Text>
            </View>
          </View>

          {collapsed ? null : (
            <View style={styles.rowBottom}>
              <View style={styles.metaWrap}>
                {item.tag ? (
                  <View
                    style={[
                      styles.tagPill,
                      { backgroundColor: `${accentColorHex}14`, borderColor: `${accentColorHex}28` },
                    ]}
                  >
                    <Text style={[styles.tagText, { color: accentColorHex }]}>{item.tag}</Text>
                  </View>
                ) : null}

                {trendLabel ? (
                  <View style={[styles.trendPill, { backgroundColor: pillBackground }]}>
                    <Text style={[styles.trendText, { color: pillTextColor }]}>{trendLabel}</Text>
                  </View>
                ) : null}

                {!hasQuote && !quoteLoading ? (
                  <Text style={[styles.unavailableText, { color: theme.subtext }]}>
                    {isTraditionalChinese ? '暫無報價' : 'Quote unavailable'}
                  </Text>
                ) : null}
              </View>

              <Pressable
                style={[
                  styles.removeButton,
                  {
                    backgroundColor: theme.background,
                    borderColor: theme.border,
                  },
                ]}
                onPress={() => onRemove(item.ticker)}
                disabled={removeLoading}
              >
                <Text style={[styles.removeButtonText, { color: theme.text }]}>
                  {removeLoading
                    ? isTraditionalChinese
                      ? '移除中...'
                      : 'Removing...'
                    : isTraditionalChinese
                    ? '移除'
                    : 'Remove'}
                </Text>
              </Pressable>
            </View>
          )}
        </View>
      </Pressable>

      {isColorPickerOpen ? (
        <View
          style={[
            styles.colorPickerRow,
            {
              backgroundColor: theme.card,
              borderColor: theme.border,
            },
          ]}
        >
          {bookmarkColors.map((color) => {
            const isSelected = (item.bookmark_color || 'blue') === color.key;

            return (
              <Pressable
                key={`${item.ticker}-${color.key}`}
                style={[
                  styles.colorDot,
                  { backgroundColor: color.hex },
                  isSelected && styles.selectedColorDot,
                ]}
                onPress={() => onSelectBookmarkColor(item.ticker, color.key, item.bookmark_color || 'blue')}
              />
            );
          })}
        </View>
      ) : null}
    </View>
  );
});

function LoadingRow({ theme }: { theme: any }) {
  return (
    <View
      style={[
        styles.rowCard,
        styles.loadingRowCard,
        { backgroundColor: theme.card, borderColor: theme.border },
      ]}
    >
      <View style={[styles.bookmarkButton, { backgroundColor: theme.border }]} />
      <View style={styles.rowBody}>
        <View style={styles.rowTop}>
          <View style={styles.identityBlock}>
            <View style={[styles.skeletonLine, { backgroundColor: theme.border, width: 74 }]} />
            <View
              style={[
                styles.skeletonLine,
                { backgroundColor: theme.border, width: 148, marginTop: 10 },
              ]}
            />
          </View>
          <View style={styles.priceBlock}>
            <View style={[styles.skeletonLine, { backgroundColor: theme.border, width: 72 }]} />
            <View
              style={[
                styles.skeletonLine,
                { backgroundColor: theme.border, width: 56, marginTop: 10 },
              ]}
            />
          </View>
        </View>

        <View style={styles.rowBottom}>
          <View style={styles.metaWrap}>
            <View
              style={[
                styles.skeletonPill,
                { backgroundColor: theme.border, width: 92 },
              ]}
            />
            <View
              style={[
                styles.skeletonPill,
                { backgroundColor: theme.border, width: 74 },
              ]}
            />
          </View>
        </View>
      </View>
    </View>
  );
}

export default function WatchlistScreen({ navigation }: any) {
  const { user, session } = useAuth();
  const { theme, accentColorHex, isTraditionalChinese } = useAppSettings();
  const insets = useSafeAreaInsets();
  const USER_ID = user?.id;

  const [items, setItems] = useState<WatchlistItem[]>([]);
  const [quotes, setQuotes] = useState<Record<string, QuoteItem>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [quotesLoading, setQuotesLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);
  const [collapsedRows, setCollapsedRows] = useState(false);
  const [openColorPickerTicker, setOpenColorPickerTicker] = useState<string | null>(null);
  const [activeColorFilter, setActiveColorFilter] = useState<'all' | 'red' | 'blue' | 'yellow' | 'green' | 'purple'>('all');

  const loadingRows = useMemo(() => Array.from({ length: 4 }, (_, index) => index), []);

  const fetchQuotesForItems = useCallback(async (watchlistItems: WatchlistItem[]) => {
    if (!watchlistItems.length) {
      setQuotes({});
      setQuotesLoading(false);
      return;
    }

    try {
      setQuotesLoading(true);
      const tickers = watchlistItems.map((item) => item.ticker).join(',');

      const res = await axios.get<QuoteItem[]>(`${API_BASE_URL}/api/stocks/quotes`, {
        params: { tickers },
      });

      const quoteMap: Record<string, QuoteItem> = {};
      for (const item of res.data || []) {
        if (item?.ticker) {
          quoteMap[item.ticker] = item;
        }
      }

      setQuotes(quoteMap);
      setLastUpdatedAt(new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }));
    } catch (error) {
      console.warn(error);
      setQuotes({});
      setMessage((current) => current || 'Some live prices are unavailable right now.');
    } finally {
      setQuotesLoading(false);
    }
  }, []);

  const fetchWatchlist = useCallback(
    async (options?: { refresh?: boolean }) => {
      if (!USER_ID || !session?.access_token) {
        setItems([]);
        setQuotes({});
        setLoading(false);
        setRefreshing(false);
        return;
      }

      try {
        if (options?.refresh) {
          setRefreshing(true);
        } else {
          setLoading(true);
        }

        setMessage(null);

        const res = await axios.get<WatchlistItem[]>(`${API_BASE_URL}/api/watchlist`, {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        });

        const watchlistItems = Array.isArray(res.data) ? res.data : [];
        setItems(watchlistItems);
        setOpenColorPickerTicker(null);
        await fetchQuotesForItems(watchlistItems);
      } catch (error) {
        console.warn(error);
        setMessage('Unable to load your watchlist right now.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [USER_ID, fetchQuotesForItems, session?.access_token]
  );

  async function removeTicker(ticker: string) {
    if (!USER_ID || !session?.access_token) return;

    try {
      setActionLoading(`remove-${ticker}`);
      setMessage(null);

      await axios.delete(`${API_BASE_URL}/api/watchlist/${ticker}`, {
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      setItems((current) => current.filter((item) => item.ticker !== ticker));
      setQuotes((current) => {
        const next = { ...current };
        delete next[ticker];
        return next;
      });
      setMessage(`${ticker} removed from watchlist.`);
    } catch (error) {
      console.warn(error);
      setMessage('Unable to remove stock right now.');
    } finally {
      setActionLoading(null);
    }
  }

  async function selectBookmarkColor(
    ticker: string,
    nextColor: string,
    currentColor: string
  ) {
    if (!USER_ID || !session?.access_token) return;

    try {
      setActionLoading(`color-${ticker}`);
      setItems((current) =>
        current.map((item) =>
          item.ticker === ticker ? { ...item, bookmark_color: nextColor } : item
        )
      );

      await axios.patch(
        `${API_BASE_URL}/api/watchlist/${ticker}`,
        { bookmarkColor: nextColor },
        {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        }
      );

      setOpenColorPickerTicker(null);
    } catch (error) {
      console.warn(error);
      setItems((current) =>
        current.map((item) =>
          item.ticker === ticker ? { ...item, bookmark_color: currentColor } : item
        )
      );
      setMessage('Unable to update bookmark color right now.');
    } finally {
      setActionLoading(null);
    }
  }

  useEffect(() => {
    fetchWatchlist();
  }, [fetchWatchlist]);

  const openStock = useCallback(
    (ticker: string) => {
      navigation.navigate('Home', {
        screen: 'StockDetail',
        params: { ticker },
      });
    },
    [navigation]
  );

  const filteredItems = useMemo(() => {
    if (activeColorFilter === 'all') {
      return items;
    }

    return items.filter((item) => (item.bookmark_color || 'blue') === activeColorFilter);
  }, [activeColorFilter, items]);

  const renderItem = useCallback(
    ({ item }: { item: WatchlistItem }) => (
      <WatchlistRow
        item={item}
        quote={quotes[item.ticker]}
        theme={theme}
        accentColorHex={accentColorHex}
        isTraditionalChinese={isTraditionalChinese}
        quoteLoading={quotesLoading}
        removeLoading={
          actionLoading === `remove-${item.ticker}` || actionLoading === `color-${item.ticker}`
        }
        collapsed={collapsedRows}
        isColorPickerOpen={openColorPickerTicker === item.ticker}
        onOpen={openStock}
        onRemove={removeTicker}
        onToggleColorPicker={(ticker) =>
          setOpenColorPickerTicker((current) => (current === ticker ? null : ticker))
        }
        onSelectBookmarkColor={selectBookmarkColor}
      />
    ),
    [
      accentColorHex,
      actionLoading,
      collapsedRows,
      isTraditionalChinese,
      openColorPickerTicker,
      openStock,
      quotes,
      quotesLoading,
      theme,
    ]
  );

  if (loading) {
    return (
      <View
        style={[
          styles.container,
          {
            backgroundColor: theme.background,
            paddingTop: Math.max(insets.top, 18),
          },
        ]}
      >
        <View style={styles.screenPadding}>
          <View
            style={[
              styles.headerCard,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.headerTitle, { color: theme.text }]}>
              {isTraditionalChinese ? '自選股' : 'Watchlist'}
            </Text>
            <Text style={[styles.headerSubtitle, { color: theme.subtext }]}>
              {isTraditionalChinese
                ? '把你儲存的股票想法集中在同一個地方。'
                : 'Your saved stock ideas in one simple place.'}
            </Text>
          </View>

          {loadingRows.map((row) => (
            <LoadingRow key={row} theme={theme} />
          ))}

          <View style={styles.centerHint}>
            <ActivityIndicator size="small" color={accentColorHex} />
            <Text style={[styles.centerHintText, { color: theme.subtext }]}>
              {isTraditionalChinese ? '正在載入已儲存股票...' : 'Loading saved stocks...'}
            </Text>
          </View>
        </View>
      </View>
    );
  }

  const header = (
    <View style={[styles.screenPadding, { paddingTop: Math.max(insets.top, 18) }]}>
      <View
        style={[
          styles.headerCard,
          { backgroundColor: theme.card, borderColor: theme.border },
        ]}
      >
        <View style={styles.headerTopRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.headerTitle, { color: theme.text }]}>
              {isTraditionalChinese ? '自選股' : 'Watchlist'}
            </Text>
            <Text style={[styles.headerSubtitle, { color: theme.subtext }]}>
              {isTraditionalChinese
                ? '方便重看和理解的已儲存股票想法。'
                : 'Saved stock ideas that are easy to revisit and explain.'}
            </Text>
          </View>

          <Pressable
            style={[
              styles.refreshButton,
              { backgroundColor: theme.background, borderColor: theme.border },
            ]}
            onPress={() => fetchWatchlist({ refresh: true })}
          >
            <Text style={[styles.refreshButtonText, { color: accentColorHex }]}>
              {isTraditionalChinese ? '重新整理' : 'Refresh'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.headerMetaRow}>
          <Text style={[styles.headerMetaText, { color: theme.subtext }]}>
            {filteredItems.length} {isTraditionalChinese ? '隻已顯示股票' : `shown ${filteredItems.length === 1 ? 'stock' : 'stocks'}`}
          </Text>
          {lastUpdatedAt ? (
            <Text style={[styles.headerMetaText, { color: theme.subtext }]}>
              Updated {lastUpdatedAt}
            </Text>
          ) : null}
        </View>

        <View style={styles.filterRow}>
          {[
            { key: 'all', label: isTraditionalChinese ? '全部' : 'All' },
            { key: 'red', label: isTraditionalChinese ? '紅色' : 'Red' },
            { key: 'blue', label: isTraditionalChinese ? '藍色' : 'Blue' },
            { key: 'yellow', label: isTraditionalChinese ? '黃色' : 'Yellow' },
            { key: 'green', label: isTraditionalChinese ? '綠色' : 'Green' },
            { key: 'purple', label: isTraditionalChinese ? '紫色' : 'Purple' },
          ].map((filter) => {
            const isActive = activeColorFilter === filter.key;

            return (
              <Pressable
                key={filter.key}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: isActive ? `${accentColorHex}16` : theme.background,
                    borderColor: isActive ? `${accentColorHex}38` : theme.border,
                  },
                ]}
                onPress={() => setActiveColorFilter(filter.key as typeof activeColorFilter)}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    { color: isActive ? accentColorHex : theme.text },
                  ]}
                >
                  {filter.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.headerActionsRow}>
          <Pressable
            style={[
              styles.headerToggleButton,
              { backgroundColor: theme.background, borderColor: theme.border },
            ]}
            onPress={() => setCollapsedRows((current) => !current)}
          >
            <Text style={[styles.headerToggleButtonText, { color: theme.text }]}>
              {collapsedRows
                ? isTraditionalChinese
                  ? '展開已儲存股票'
                  : 'Expand saved stocks'
                : isTraditionalChinese
                ? '收起已儲存股票'
                : 'Collapse saved stocks'}
            </Text>
          </Pressable>
        </View>

        {message ? <Text style={[styles.messageText, { color: theme.subtext }]}>{message}</Text> : null}
      </View>
    </View>
  );

  if (!items.length) {
    return (
      <View
        style={[
          styles.container,
          {
            backgroundColor: theme.background,
            paddingTop: Math.max(insets.top, 18),
            paddingBottom: Math.max(insets.bottom, 20),
          },
        ]}
      >
        {header}
        <View style={styles.screenPadding}>
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.emptyTitle, { color: theme.text }]}>
              {isTraditionalChinese ? '尚未儲存股票' : 'No stocks saved yet'}
            </Text>
            <Text style={[styles.emptySubtitle, { color: theme.subtext }]}>
              {isTraditionalChinese
                ? '可從搜尋、發掘或股票詳情頁儲存股票，建立自己的想法清單。'
                : 'Start saving stocks from Search, Discover, or a stock detail page to build your own idea list.'}
            </Text>

            <View style={styles.emptyActions}>
              <Pressable
                style={[
                  styles.primaryAction,
                  { backgroundColor: accentColorHex },
                ]}
                onPress={() => navigation.navigate('Search')}
              >
                <Text style={styles.primaryActionText}>
                  {isTraditionalChinese ? '搜尋股票' : 'Search stocks'}
                </Text>
              </Pressable>

              <Pressable
                style={[
                  styles.secondaryAction,
                  { backgroundColor: theme.background, borderColor: theme.border },
                ]}
                onPress={() => navigation.navigate('Discover')}
              >
                <Text style={[styles.secondaryActionText, { color: theme.text }]}>
                  {isTraditionalChinese ? '探索主題' : 'Explore themes'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <FlatList
        data={filteredItems}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        onRefresh={() => fetchWatchlist({ refresh: true })}
        refreshing={refreshing}
        ListHeaderComponent={header}
        ListFooterComponent={<View style={{ height: Math.max(insets.bottom, 20) + 18 }} />}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 20) + 10 }}
        showsVerticalScrollIndicator={false}
        removeClippedSubviews={false}
        ListEmptyComponent={
          <View style={styles.screenPadding}>
            <View
              style={[
                styles.emptyFilterCard,
                { backgroundColor: theme.card, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.emptyFilterTitle, { color: theme.text }]}>
                {isTraditionalChinese ? '這個顏色沒有股票' : 'No stocks in this color'}
              </Text>
              <Text style={[styles.emptyFilterSubtitle, { color: theme.subtext }]}>
                {isTraditionalChinese
                  ? '請嘗試其他書籤篩選，或更改股票的書籤顏色。'
                  : 'Try a different bookmark filter or change a stock’s bookmark color.'}
              </Text>
            </View>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  screenPadding: {
    paddingHorizontal: 18,
  },
  headerCard: {
    borderRadius: 22,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
  },
  headerSubtitle: {
    marginTop: 8,
    fontSize: 14,
    lineHeight: 21,
  },
  headerMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 14,
  },
  headerActionsRow: {
    marginTop: 14,
  },
  headerMetaText: {
    fontSize: 13,
    fontWeight: '600',
  },
  headerToggleButton: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  headerToggleButtonText: {
    fontSize: 13,
    fontWeight: '800',
  },
  refreshButton: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  refreshButtonText: {
    fontSize: 13,
    fontWeight: '800',
  },
  messageText: {
    marginTop: 12,
    fontSize: 13,
    lineHeight: 19,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
  },
  filterChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '800',
  },
  rowWrap: {
    marginBottom: 12,
  },
  rowCard: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 18,
    marginHorizontal: 18,
    padding: 14,
  },
  loadingRowCard: {
    minHeight: 112,
  },
  bookmarkButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
    marginLeft: 2,
    marginRight: 12,
  },
  colorPickerRow: {
    flexDirection: 'row',
    gap: 10,
    marginHorizontal: 18,
    marginTop: -2,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderRadius: 16,
  },
  colorDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  selectedColorDot: {
    borderColor: '#0f172a',
    transform: [{ scale: 1.05 }],
  },
  rowBody: {
    flex: 1,
  },
  rowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  identityBlock: {
    flex: 1,
    minWidth: 0,
  },
  priceBlock: {
    alignItems: 'flex-end',
    minWidth: 88,
  },
  tickerText: {
    fontSize: 20,
    fontWeight: '800',
  },
  companyText: {
    marginTop: 4,
    fontSize: 13,
    lineHeight: 18,
  },
  priceText: {
    fontSize: 18,
    fontWeight: '800',
  },
  changeText: {
    marginTop: 5,
    fontSize: 13,
    fontWeight: '700',
  },
  rowBottom: {
    marginTop: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  metaWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    flex: 1,
  },
  tagPill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  tagText: {
    fontSize: 12,
    fontWeight: '800',
  },
  trendPill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  trendText: {
    fontSize: 12,
    fontWeight: '800',
  },
  unavailableText: {
    fontSize: 12,
    fontWeight: '600',
    paddingVertical: 6,
  },
  removeButton: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  removeButtonText: {
    fontSize: 12,
    fontWeight: '800',
  },
  centerHint: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  centerHintText: {
    marginLeft: 8,
    fontSize: 13,
  },
  skeletonLine: {
    height: 12,
    borderRadius: 999,
  },
  skeletonPill: {
    height: 30,
    borderRadius: 999,
  },
  emptyCard: {
    borderRadius: 22,
    padding: 22,
    borderWidth: 1,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: '800',
  },
  emptySubtitle: {
    marginTop: 10,
    fontSize: 14,
    lineHeight: 21,
  },
  emptyActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 20,
  },
  primaryAction: {
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  primaryActionText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
  },
  secondaryAction: {
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderWidth: 1,
  },
  secondaryActionText: {
    fontSize: 14,
    fontWeight: '800',
  },
  emptyFilterCard: {
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
  },
  emptyFilterTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  emptyFilterSubtitle: {
    marginTop: 8,
    fontSize: 14,
    lineHeight: 21,
  },
});
