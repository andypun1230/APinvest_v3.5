import { API_BASE_URL } from '../config';
import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import HelpIconButton from '../components/HelpIconButton';
import HelpModal from '../components/HelpModal';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  FlatList,
  Modal,
  TextInput,
} from 'react-native';
import axios from 'axios';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { useAppSettings } from '../context/SettingsContext';
import { getHelpContent, HelpContentKey } from '../lib/helpContent';
import { Ionicons } from '@expo/vector-icons';
import { UI } from '../styles/uiTokens';

type WatchlistItem = {
  id: string;
  user_id: string;
  ticker: string;
  bookmark_color: string;
  created_at: string;
  sort_order?: number | null;
  company_name?: string | null;
  tag?: string | null;
  tags?: string[] | null;
  sector_name?: string | null;
  note?: string | null;
};

type QuoteItem = {
  ticker: string;
  price: number | null;
  changePercent: number | null;
  stale?: boolean;
  error?: string;
};

const WATCHLIST_REFRESH_COOLDOWN_MS = 45_000;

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
  isTagEditorOpen: boolean;
  noteActionLoading: boolean;
  onOpen: (ticker: string) => void;
  onRemove: (ticker: string) => void;
  onToggleColorPicker: (ticker: string) => void;
  onToggleTagEditor: (ticker: string) => void;
  onOpenNoteEditor: (item: WatchlistItem) => void;
  onSelectBookmarkColor: (ticker: string, nextColor: string, currentColor: string) => void;
  onToggleTag: (ticker: string, tag: string, currentTags: string[]) => void;
};

const bookmarkColors = [
  { key: 'blue', hex: '#2563eb' },
  { key: 'green', hex: '#16a34a' },
  { key: 'yellow', hex: '#eab308' },
  { key: 'red', hex: '#ef4444' },
  { key: 'purple', hex: '#7c3aed' },
];

const presetTags = [
  { key: 'AI', zh: 'AI' },
  { key: 'Swing', zh: '波段' },
  { key: 'Long-term', zh: '長線' },
  { key: 'Watch', zh: '觀察' },
];

type WatchlistInsight = {
  key: string;
  label: string;
  ticker: string;
  changePercent: number;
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

function getBookmarkHex(colorKey: string) {
  return bookmarkColors.find((item) => item.key === colorKey)?.hex || '#2563eb';
}

function getTrendLabel(changePercent?: number | null, isTraditionalChinese = false) {
  if (typeof changePercent !== 'number' || Number.isNaN(changePercent)) {
    return null;
  }

  if (changePercent >= 1.5) return isTraditionalChinese ? '偏強' : 'Strong';
  if (changePercent <= -1) return isTraditionalChinese ? '偏弱' : 'Weak';
  return isTraditionalChinese ? '中性' : 'Neutral';
}

function formatPrice(value?: number | null) {
  if (typeof value !== 'number' || value <= 0 || Number.isNaN(value)) {
    return '--';
  }

  return `$${value.toFixed(2)}`;
}

function formatChange(value?: number | null) {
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
  isTagEditorOpen,
  noteActionLoading,
  onOpen,
  onRemove,
  onToggleColorPicker,
  onToggleTagEditor,
  onOpenNoteEditor,
  onSelectBookmarkColor,
  onToggleTag,
}: WatchlistRowProps) {
  const hasQuote = typeof quote?.price === 'number' && quote.price > 0;
  const isPositive = typeof quote?.changePercent === 'number' ? quote.changePercent >= 0 : null;
  const trendLabel = getTrendLabel(quote?.changePercent, isTraditionalChinese);
  const isUpdatingQuote =
    (quoteLoading && !quote) ||
    typeof quote?.price !== 'number' ||
    Number.isNaN(quote.price);
  const isDelayedQuote = quote?.stale === true && !isUpdatingQuote;
  const userTags = Array.isArray(item.tags) ? item.tags : [];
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
                  {getSafeCompanyLabel(item.company_name, item.ticker)}
                </Text>
              )}
            </View>

            <View style={styles.priceBlock}>
              <Text style={[styles.priceText, { color: theme.text }]}>
                {formatPrice(quote?.price)}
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
                {formatChange(quote?.changePercent)}
              </Text>
              {isUpdatingQuote ? (
                <Text style={[styles.delayedText, { color: theme.subtext }]}>
                  {isTraditionalChinese ? '更新中...' : 'Updating...'}
                </Text>
              ) : isDelayedQuote ? (
                <Text style={[styles.delayedText, { color: theme.subtext }]}>
                  {isTraditionalChinese ? '延遲' : 'Delayed'}
                </Text>
              ) : null}
            </View>
          </View>

          {collapsed ? null : (
            <View style={styles.rowBottom}>
              <View style={styles.metaWrap}>
                {item.tag ? (
                  <View
                    style={[
                      styles.metaPill,
                      { backgroundColor: `${accentColorHex}14`, borderColor: `${accentColorHex}28` },
                    ]}
                  >
                    <Text style={[styles.metaPillText, { color: accentColorHex }]}>{item.tag}</Text>
                  </View>
                ) : null}

                {userTags.map((tag) => (
                  <View
                    key={`${item.ticker}-${tag}`}
                    style={[
                      styles.metaPill,
                      { backgroundColor: theme.background, borderColor: theme.border },
                    ]}
                  >
                    <Text style={[styles.metaPillText, { color: theme.text }]}>{tag}</Text>
                  </View>
                ))}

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
            </View>
          )}

          {!collapsed && item.note ? (
            <Text
              style={[styles.noteText, { color: theme.subtext }]}
              numberOfLines={2}
            >
              {item.note}
            </Text>
          ) : null}

          {collapsed ? null : (
            <View style={[styles.rowActions, { borderTopColor: theme.border }]}>
              <Pressable
                style={[
                  styles.secondaryRowButton,
                  {
                    backgroundColor: settingsLikeSurface(theme),
                    borderColor: theme.border,
                  },
                ]}
                onPress={() => onOpenNoteEditor(item)}
                disabled={removeLoading || noteActionLoading}
              >
                <Text style={[styles.secondaryRowButtonText, { color: theme.text }]}>
                  {noteActionLoading
                    ? isTraditionalChinese
                      ? '儲存中...'
                      : 'Saving...'
                    : item.note
                    ? isTraditionalChinese
                      ? '註記'
                      : 'Note'
                    : isTraditionalChinese
                    ? '加入註記'
                    : 'Add note'}
                </Text>
              </Pressable>

              <Pressable
                style={[
                  styles.secondaryRowButton,
                  {
                    backgroundColor: settingsLikeSurface(theme),
                    borderColor: theme.border,
                  },
                ]}
                onPress={() => onToggleTagEditor(item.ticker)}
                disabled={removeLoading}
              >
                <Text style={[styles.secondaryRowButtonText, { color: theme.text }]}>
                  {isTraditionalChinese ? '標籤' : 'Tags'}
                </Text>
              </Pressable>

              <Pressable
                style={[
                  styles.removeButton,
                  {
                    backgroundColor: settingsLikeSurface(theme),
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

      {isTagEditorOpen ? (
        <View
          style={[
            styles.tagEditorRow,
            {
              backgroundColor: theme.card,
              borderColor: theme.border,
            },
          ]}
        >
          <Text style={[styles.tagEditorTitle, { color: theme.subtext }]}>
            {isTraditionalChinese ? '選擇標籤' : 'Choose tags'}
          </Text>
          <View style={styles.tagEditorWrap}>
            {presetTags.map((tag) => {
              const isSelected = userTags.includes(tag.key);

              return (
                <Pressable
                  key={`${item.ticker}-${tag.key}`}
                  style={[
                    styles.tagEditorChip,
                    {
                      backgroundColor: isSelected ? `${accentColorHex}16` : theme.background,
                      borderColor: isSelected ? `${accentColorHex}34` : theme.border,
                    },
                  ]}
                  onPress={() => onToggleTag(item.ticker, tag.key, userTags)}
                >
                  <Text
                    style={[
                      styles.tagEditorChipText,
                      { color: isSelected ? accentColorHex : theme.text },
                    ]}
                  >
                    {isTraditionalChinese ? tag.zh : tag.key}
                  </Text>
                </Pressable>
              );
            })}
          </View>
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
  const [openTagEditorTicker, setOpenTagEditorTicker] = useState<string | null>(null);
  const [editingNoteTicker, setEditingNoteTicker] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [activeColorFilter, setActiveColorFilter] = useState<'all' | 'red' | 'blue' | 'yellow' | 'green' | 'purple'>('all');
  const [hasLoaded, setHasLoaded] = useState(false);
  const [helpKey, setHelpKey] = useState<HelpContentKey | null>(null);
  const [lastQuoteRefreshAt, setLastQuoteRefreshAt] = useState(0);

  const loadingRows = useMemo(() => Array.from({ length: 4 }, (_, index) => index), []);
  const selectedHelpContent = useMemo(
    () => getHelpContent(helpKey, isTraditionalChinese ? '繁體中文' : 'English'),
    [helpKey, isTraditionalChinese]
  );

  const refreshCooldownMessage = isTraditionalChinese
    ? '價格稍後會更新，請稍等片刻。'
    : 'Prices update shortly. Please wait a moment.';

  const fetchQuotesForItems = useCallback(async (
    watchlistItems: WatchlistItem[],
    options?: { manualRefresh?: boolean }
  ) => {
    if (!watchlistItems.length) {
      setQuotes({});
      setQuotesLoading(false);
      return;
    }

    if (
      options?.manualRefresh &&
      lastQuoteRefreshAt > 0 &&
      Date.now() - lastQuoteRefreshAt < WATCHLIST_REFRESH_COOLDOWN_MS
    ) {
      setMessage(refreshCooldownMessage);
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
      setLastQuoteRefreshAt(Date.now());
      setLastUpdatedAt(new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }));
    } catch (error) {
      console.warn(error);
      setQuotes({});
      setMessage((current) =>
        current || (isTraditionalChinese ? '部分即時價格暫時未能提供。' : 'Some live prices are unavailable.')
      );
    } finally {
      setQuotesLoading(false);
    }
  }, [isTraditionalChinese, lastQuoteRefreshAt, refreshCooldownMessage]);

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
        setOpenTagEditorTicker(null);
        setEditingNoteTicker(null);
        setLoading(false);
        setRefreshing(false);
        void fetchQuotesForItems(watchlistItems, { manualRefresh: options?.refresh });
      } catch (error) {
        console.warn(error);
        setMessage(isTraditionalChinese ? '暫時無法載入觀察清單。' : 'Unable to load your watchlist.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [USER_ID, fetchQuotesForItems, session?.access_token]
  );

  const handleRefresh = useCallback(() => {
    if (
      lastQuoteRefreshAt > 0 &&
      Date.now() - lastQuoteRefreshAt < WATCHLIST_REFRESH_COOLDOWN_MS
    ) {
      setMessage(refreshCooldownMessage);
      return;
    }

    fetchWatchlist({ refresh: true });
  }, [fetchWatchlist, lastQuoteRefreshAt, refreshCooldownMessage]);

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
      setOpenTagEditorTicker((current) => (current === ticker ? null : current));
      setEditingNoteTicker((current) => (current === ticker ? null : current));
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
      setMessage(isTraditionalChinese ? '暫時無法更新書籤顏色。' : 'Unable to update bookmark color.');
    } finally {
      setActionLoading(null);
    }
  }

  async function togglePresetTag(ticker: string, nextTag: string, currentTags: string[]) {
    if (!USER_ID || !session?.access_token) return;

    const nextTags = currentTags.includes(nextTag)
      ? currentTags.filter((tag) => tag !== nextTag)
      : [...currentTags, nextTag];

    try {
      setActionLoading(`tag-${ticker}`);
      setItems((current) =>
        current.map((item) => (item.ticker === ticker ? { ...item, tags: nextTags } : item))
      );

      await axios.patch(
        `${API_BASE_URL}/api/watchlist/${ticker}`,
        { tags: nextTags },
        {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        }
      );
    } catch (error) {
      console.warn(error);
      setItems((current) =>
        current.map((item) => (item.ticker === ticker ? { ...item, tags: currentTags } : item))
      );
      setMessage(isTraditionalChinese ? '暫時無法更新標籤。' : 'Unable to update tags right now.');
    } finally {
      setActionLoading(null);
    }
  }

  const openNoteEditor = useCallback((item: WatchlistItem) => {
    setOpenColorPickerTicker(null);
    setOpenTagEditorTicker(null);
    setEditingNoteTicker(item.ticker);
    setNoteDraft(item.note || '');
  }, []);

  function closeNoteEditor() {
    setEditingNoteTicker(null);
    setNoteDraft('');
  }

  async function saveNoteForTicker() {
    if (!USER_ID || !session?.access_token || !editingNoteTicker) return;

    const ticker = editingNoteTicker;
    const previousNote = items.find((item) => item.ticker === ticker)?.note || null;
    const nextNote = noteDraft.trim() ? noteDraft.trim().slice(0, 220) : null;

    try {
      setActionLoading(`note-${ticker}`);
      setItems((current) =>
        current.map((item) => (item.ticker === ticker ? { ...item, note: nextNote } : item))
      );

      await axios.patch(
        `${API_BASE_URL}/api/watchlist/${ticker}`,
        { note: nextNote },
        {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        }
      );

      closeNoteEditor();
    } catch (error) {
      console.warn(error);
      setItems((current) =>
        current.map((item) => (item.ticker === ticker ? { ...item, note: previousNote } : item))
      );
      setMessage(isTraditionalChinese ? '暫時無法儲存註記。' : 'Unable to save note right now.');
    } finally {
      setActionLoading(null);
    }
  }

  async function removeNoteForTicker() {
    if (!USER_ID || !session?.access_token || !editingNoteTicker) return;

    const ticker = editingNoteTicker;
    const previousNote = items.find((item) => item.ticker === ticker)?.note || null;

    try {
      setActionLoading(`note-${ticker}`);
      setItems((current) =>
        current.map((item) => (item.ticker === ticker ? { ...item, note: null } : item))
      );

      await axios.patch(
        `${API_BASE_URL}/api/watchlist/${ticker}`,
        { note: null },
        {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        }
      );

      closeNoteEditor();
    } catch (error) {
      console.warn(error);
      setItems((current) =>
        current.map((item) => (item.ticker === ticker ? { ...item, note: previousNote } : item))
      );
      setMessage(isTraditionalChinese ? '暫時無法移除註記。' : 'Unable to remove note right now.');
    } finally {
      setActionLoading(null);
    }
  }

  useEffect(() => {
    setHasLoaded(false);
  }, [USER_ID, session?.access_token]);

  useFocusEffect(
    useCallback(() => {
      if (hasLoaded) {
        return;
      }

      let isActive = true;

      fetchWatchlist().finally(() => {
        if (isActive) {
          setHasLoaded(true);
        }
      });

      return () => {
        isActive = false;
      };
    }, [fetchWatchlist, hasLoaded])
  );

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

  const pendingQuoteCount = useMemo(
    () =>
      filteredItems.filter((item) => {
        const quote = quotes[item.ticker];
        return (
          !quote ||
          typeof quote.price !== 'number' ||
          Number.isNaN(quote.price)
        );
      }).length,
    [filteredItems, quotes]
  );

  const watchlistInsights = useMemo(() => {
    const insightPool = filteredItems
      .map((item) => {
        const changePercent = quotes[item.ticker]?.changePercent;

        return typeof changePercent === 'number' && !Number.isNaN(changePercent)
          ? { item, changePercent }
          : null;
      })
      .filter((entry): entry is { item: WatchlistItem; changePercent: number } =>
        Boolean(entry)
      );

    if (insightPool.length < 2) {
      return [] as WatchlistInsight[];
    }

    const strongest = insightPool.reduce((best, current) =>
      current.changePercent > best.changePercent ? current : best
    );
    const weakest = insightPool.reduce((best, current) =>
      current.changePercent < best.changePercent ? current : best
    );
    const notable = insightPool.reduce((best, current) =>
      Math.abs(current.changePercent) > Math.abs(best.changePercent) ? current : best
    );

    return [
      {
        key: `strongest-${strongest.item.ticker}`,
        label: isTraditionalChinese ? '今日最強' : 'Strongest today',
        ticker: strongest.item.ticker,
        changePercent: strongest.changePercent,
      },
      {
        key: `weakest-${weakest.item.ticker}`,
        label: isTraditionalChinese ? '今日最弱' : 'Weakest today',
        ticker: weakest.item.ticker,
        changePercent: weakest.changePercent,
      },
      {
        key: `notable-${notable.item.ticker}`,
        label: isTraditionalChinese ? '明顯變動' : 'Notable move',
        ticker: notable.item.ticker,
        changePercent: notable.changePercent,
      },
    ];
  }, [filteredItems, isTraditionalChinese, quotes]);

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
          actionLoading === `remove-${item.ticker}` ||
          actionLoading === `color-${item.ticker}` ||
          actionLoading === `tag-${item.ticker}` ||
          actionLoading === `note-${item.ticker}`
        }
        noteActionLoading={actionLoading === `note-${item.ticker}`}
        collapsed={collapsedRows}
        isColorPickerOpen={openColorPickerTicker === item.ticker}
        isTagEditorOpen={openTagEditorTicker === item.ticker}
        onOpen={openStock}
        onRemove={removeTicker}
        onOpenNoteEditor={openNoteEditor}
        onToggleColorPicker={(ticker) => {
          closeNoteEditor();
          setOpenTagEditorTicker(null);
          setOpenColorPickerTicker((current) => (current === ticker ? null : ticker));
        }}
        onToggleTagEditor={(ticker) => {
          closeNoteEditor();
          setOpenColorPickerTicker(null);
          setOpenTagEditorTicker((current) => (current === ticker ? null : ticker));
        }}
        onSelectBookmarkColor={selectBookmarkColor}
        onToggleTag={togglePresetTag}
      />
    ),
    [
      accentColorHex,
      actionLoading,
      collapsedRows,
      isTraditionalChinese,
      openColorPickerTicker,
      openTagEditorTicker,
      openStock,
      quotes,
      quotesLoading,
      removeTicker,
      selectBookmarkColor,
      theme,
      togglePresetTag,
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
                ? '把你存下的股票想法放在一起。'
                : 'Keep your saved stock ideas in one place.'}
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
                ? '把你存下的股票想法集中起來，方便回看。'
                : 'Saved stock ideas that are easy to revisit.'}
            </Text>
          </View>

          <Pressable
            style={[
              styles.refreshButton,
              { backgroundColor: settingsLikeSurface(theme), borderColor: theme.border },
            ]}
            onPress={handleRefresh}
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
              {isTraditionalChinese ? `最近更新 ${lastUpdatedAt}` : `Updated ${lastUpdatedAt}`}
            </Text>
          ) : null}
        </View>

        {pendingQuoteCount > 0 ? (
          <Text style={[styles.quoteStatusText, { color: theme.subtext }]}>
            {isTraditionalChinese
              ? '部分價格正在背景更新。'
              : 'Some prices are updating in the background.'}
          </Text>
        ) : null}

        {watchlistInsights.length ? (
          <View
            style={[
              styles.insightsCard,
              { backgroundColor: theme.background, borderColor: theme.border },
            ]}
          >
            <View style={styles.insightsTitleRow}>
              <Text style={[styles.insightsTitle, { color: theme.text }]}>
                {isTraditionalChinese ? '根據你的觀察清單' : 'Based on your watchlist'}
              </Text>
              <HelpIconButton onPress={() => setHelpKey('watchlistInsights')} />
            </View>

            {watchlistInsights.map((insight, index) => {
              const positive = insight.changePercent >= 0;

              return (
                <Pressable
                  key={insight.key}
                  style={({ pressed }) => [
                    styles.insightRow,
                    {
                      borderBottomColor:
                        index === watchlistInsights.length - 1 ? 'transparent' : theme.border,
                    },
                    pressed && styles.cardPressed,
                  ]}
                  onPress={() => openStock(insight.ticker)}
                >
                  <Text style={[styles.insightLabel, { color: theme.subtext }]}>
                    {insight.label}
                  </Text>
                  <View style={styles.insightRight}>
                    <Text style={[styles.insightTicker, { color: theme.text }]}>{insight.ticker}</Text>
                    <Text
                      style={[
                        styles.insightChange,
                        { color: positive ? '#16a34a' : '#ef4444' },
                      ]}
                    >
                      {formatChange(insight.changePercent)}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        ) : null}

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
              { backgroundColor: settingsLikeSurface(theme), borderColor: theme.border },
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
                ? '可從搜尋、發掘頁或股票詳情頁開始儲存股票。'
                : 'Save stocks from Search, Discover, or a stock detail page.'}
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
        onRefresh={handleRefresh}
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
                  ? '試試其他顏色，或先更改股票的書籤顏色。'
                  : 'Try another color, or change a stock’s bookmark.'}
              </Text>
            </View>
          </View>
        }
      />

      <HelpModal
        visible={!!helpKey}
        title={selectedHelpContent.title}
        description={selectedHelpContent.lines}
        onClose={() => setHelpKey(null)}
      />

      <Modal
        visible={!!editingNoteTicker}
        transparent
        animationType="fade"
        onRequestClose={closeNoteEditor}
      >
        <Pressable style={styles.modalBackdrop} onPress={closeNoteEditor}>
          <Pressable
            style={[
              styles.noteModalCard,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}
            onPress={(event) => event.stopPropagation()}
          >
            <Text style={[styles.noteModalTitle, { color: theme.text }]}>
              {items.find((item) => item.ticker === editingNoteTicker)?.note
                ? isTraditionalChinese
                  ? '編輯註記'
                  : 'Edit note'
                : isTraditionalChinese
                ? '加入註記'
                : 'Add note'}
            </Text>
            <Text style={[styles.noteModalHelper, { color: theme.subtext }]}>
              {isTraditionalChinese ? '我為何儲存這隻股票' : 'Why I saved this'}
            </Text>

            <TextInput
              value={noteDraft}
              onChangeText={setNoteDraft}
              placeholder={isTraditionalChinese ? '例如：AI 領導者、等待財報、長線觀察' : 'For example: AI leader, waiting for earnings, long-term hold'}
              placeholderTextColor={theme.subtext}
              multiline
              maxLength={220}
              style={[
                styles.noteInput,
                {
                  backgroundColor: theme.background,
                  borderColor: theme.border,
                  color: theme.text,
                },
              ]}
              textAlignVertical="top"
            />

            <View style={styles.noteModalFooter}>
              <Pressable
                style={[
                  styles.modalSecondaryButton,
                  { backgroundColor: settingsLikeSurface(theme), borderColor: theme.border },
                ]}
                onPress={closeNoteEditor}
              >
                <Text style={[styles.modalSecondaryButtonText, { color: theme.text }]}>
                  {isTraditionalChinese ? '取消' : 'Cancel'}
                </Text>
              </Pressable>

              <Pressable
                style={[styles.modalPrimaryButton, { backgroundColor: accentColorHex }]}
                onPress={saveNoteForTicker}
              >
                <Text style={styles.modalPrimaryButtonText}>
                  {isTraditionalChinese ? '儲存註記' : 'Save note'}
                </Text>
              </Pressable>
            </View>

            {items.find((item) => item.ticker === editingNoteTicker)?.note ? (
              <Pressable style={styles.noteRemoveAction} onPress={removeNoteForTicker}>
                <Text style={[styles.noteRemoveActionText, { color: theme.subtext }]}>
                  {isTraditionalChinese ? '移除註記' : 'Remove note'}
                </Text>
              </Pressable>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function settingsLikeSurface(theme: any) {
  return theme.background;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  screenPadding: {
    paddingHorizontal: UI.screenPadding,
  },
  headerCard: {
    borderRadius: UI.cardRadiusLg,
    padding: UI.cardPaddingLg,
    marginBottom: 14,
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
    gap: 10,
    marginTop: 12,
  },
  headerActionsRow: {
    marginTop: 12,
  },
  headerMetaText: {
    fontSize: 12,
    fontWeight: '600',
  },
  quoteStatusText: {
    marginTop: 8,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '600',
  },
  insightsCard: {
    marginTop: 12,
    borderWidth: 1,
    borderRadius: UI.cardRadiusMd,
    paddingHorizontal: 13,
    paddingVertical: 4,
  },
  insightsTitle: {
    fontSize: 14,
    fontWeight: '800',
    marginTop: 7,
    marginBottom: 4,
  },
  insightsTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  insightRow: {
    minHeight: 40,
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  insightLabel: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
  },
  insightRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  insightTicker: {
    fontSize: 12,
    fontWeight: '800',
  },
  insightChange: {
    fontSize: 12,
    fontWeight: '800',
  },
  headerToggleButton: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: UI.smallButtonRadius,
    paddingHorizontal: UI.smallButtonPaddingX,
    paddingVertical: UI.smallButtonPaddingY,
  },
  headerToggleButtonText: {
    fontSize: UI.smallButtonTextSize,
    fontWeight: UI.smallButtonTextWeight,
  },
  refreshButton: {
    borderWidth: 1,
    borderRadius: UI.smallButtonRadius,
    paddingHorizontal: UI.smallButtonPaddingX,
    paddingVertical: UI.smallButtonPaddingY,
  },
  refreshButtonText: {
    fontSize: UI.smallButtonTextSize,
    fontWeight: UI.smallButtonTextWeight,
  },
  messageText: {
    marginTop: 10,
    fontSize: 12,
    lineHeight: 18,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
  },
  filterChip: {
    borderWidth: 1,
    borderRadius: UI.chipRadius,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: UI.chipTextWeight,
  },
  rowWrap: {
    marginBottom: 10,
  },
  cardPressed: {
    opacity: 0.88,
  },
  rowCard: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: UI.cardRadiusMd,
    marginHorizontal: UI.screenPadding,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  loadingRowCard: {
    minHeight: 104,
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
    marginHorizontal: UI.screenPadding,
    marginTop: -2,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderRadius: UI.cardRadiusSm,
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
    gap: 10,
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
    fontSize: 19,
    fontWeight: '800',
  },
  companyText: {
    marginTop: 3,
    fontSize: 12,
    lineHeight: 17,
  },
  priceText: {
    fontSize: 17,
    fontWeight: '800',
  },
  changeText: {
    marginTop: 4,
    fontSize: 12,
    fontWeight: '700',
  },
  delayedText: {
    marginTop: 3,
    fontSize: 10,
    fontWeight: '700',
  },
  rowBottom: {
    marginTop: 10,
  },
  rowActions: {
    marginTop: 10,
    paddingTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  metaWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    flex: 1,
  },
  metaPill: {
    borderWidth: 1,
    borderRadius: UI.chipRadius,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  metaPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  trendPill: {
    borderRadius: UI.chipRadius,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  trendText: {
    fontSize: 11,
    fontWeight: '700',
  },
  unavailableText: {
    fontSize: 11,
    fontWeight: '600',
    paddingVertical: 5,
  },
  noteText: {
    marginTop: 8,
    fontSize: 11,
    lineHeight: 16,
  },
  removeButton: {
    borderWidth: 1,
    borderRadius: UI.smallButtonRadius,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  secondaryRowButton: {
    borderWidth: 1,
    borderRadius: UI.smallButtonRadius,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  secondaryRowButtonText: {
    fontSize: 11,
    fontWeight: '700',
  },
  removeButtonText: {
    fontSize: 11,
    fontWeight: '700',
  },
  tagEditorRow: {
    marginHorizontal: UI.screenPadding,
    marginTop: -2,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderRadius: UI.cardRadiusSm,
  },
  tagEditorTitle: {
    fontSize: 11,
    fontWeight: '700',
  },
  tagEditorWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  tagEditorChip: {
    borderWidth: 1,
    borderRadius: UI.chipRadius,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  tagEditorChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  centerHint: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  centerHintText: {
    marginLeft: 8,
    fontSize: 12,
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
    borderRadius: UI.cardRadiusLg,
    padding: UI.cardPaddingLg + 2,
    borderWidth: 1,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: '800',
  },
  emptySubtitle: {
    marginTop: 8,
    fontSize: 13,
    lineHeight: 20,
  },
  emptyActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 20,
  },
  primaryAction: {
    borderRadius: UI.cardRadiusSm,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  primaryActionText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
  },
  secondaryAction: {
    borderRadius: UI.cardRadiusSm,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderWidth: 1,
  },
  secondaryActionText: {
    fontSize: 14,
    fontWeight: '800',
  },
  emptyFilterCard: {
    borderRadius: UI.cardRadiusMd,
    padding: UI.cardPaddingMd,
    borderWidth: 1,
  },
  emptyFilterTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  emptyFilterSubtitle: {
    marginTop: 8,
    fontSize: 13,
    lineHeight: 20,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.34)',
    justifyContent: 'center',
    paddingHorizontal: UI.screenPadding,
  },
  noteModalCard: {
    borderWidth: 1,
    borderRadius: UI.modalRadius,
    padding: UI.cardPaddingLg,
  },
  noteModalTitle: {
    fontSize: 20,
    fontWeight: '800',
  },
  noteModalHelper: {
    marginTop: 6,
    fontSize: 13,
    lineHeight: 19,
  },
  noteInput: {
    marginTop: 14,
    minHeight: 110,
    borderWidth: 1,
    borderRadius: UI.cardRadiusSm,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    lineHeight: 20,
  },
  noteModalFooter: {
    marginTop: 16,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  modalSecondaryButton: {
    borderWidth: 1,
    borderRadius: UI.smallButtonRadius,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  modalSecondaryButtonText: {
    fontSize: 13,
    fontWeight: '800',
  },
  modalPrimaryButton: {
    borderRadius: UI.smallButtonRadius,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  modalPrimaryButtonText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  noteRemoveAction: {
    marginTop: 14,
    alignSelf: 'flex-start',
  },
  noteRemoveActionText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
