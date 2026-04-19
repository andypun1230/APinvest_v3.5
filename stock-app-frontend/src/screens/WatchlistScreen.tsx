import { API_BASE_URL } from '../config';
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import axios from 'axios';
import DraggableFlatList, {
  RenderItemParams,
} from 'react-native-draggable-flatlist';
import { useAuth } from '../context/AuthContext';
import { useAppSettings } from '../context/SettingsContext';

type WatchlistItem = {
  id: string;
  user_id: string;
  ticker: string;
  bookmark_color: string;
  created_at: string;
  sort_order?: number;
};

type QuoteItem = {
  ticker: string;
  price: number;
  changePercent: number;
};

const bookmarkColors = [
  { key: 'blue', hex: '#2563eb' },
  { key: 'green', hex: '#16a34a' },
  { key: 'yellow', hex: '#eab308' },
  { key: 'red', hex: '#ef4444' },
  { key: 'purple', hex: '#7c3aed' },
];

export default function WatchlistScreen({ navigation }: any) {
  const { user, session } = useAuth();
  const { theme, accentColorHex } = useAppSettings();
  const USER_ID = user?.id;

  const [items, setItems] = useState<WatchlistItem[]>([]);
  const [quotes, setQuotes] = useState<Record<string, QuoteItem>>({});
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const [newTicker, setNewTicker] = useState('');
  const [selectedColor, setSelectedColor] = useState('blue');
  const [message, setMessage] = useState<string | null>(null);

  const [openColorPickerFor, setOpenColorPickerFor] = useState<string | null>(null);

  async function fetchQuotesForItems(watchlistItems: WatchlistItem[]) {
    if (!watchlistItems.length) {
      setQuotes({});
      return;
    }

    try {
      const tickers = watchlistItems.map((item) => item.ticker).join(',');

      const res = await axios.get<QuoteItem[]>(`${API_BASE_URL}/api/stocks/quotes`, {
        params: { tickers },
      });

      const quoteMap: Record<string, QuoteItem> = {};
      for (const item of res.data || []) {
        quoteMap[item.ticker] = item;
      }

      setQuotes(quoteMap);
    } catch (e) {
      console.warn(e);
      setQuotes({});
    }
  }

  async function fetchWatchlist() {
    if (!USER_ID || !session?.access_token) {
      setItems([]);
      setQuotes({});
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setMessage(null);

      const res = await axios.get<WatchlistItem[]>(`${API_BASE_URL}/api/watchlist`, {
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      const watchlistItems = Array.isArray(res.data) ? res.data : [];
      setItems(watchlistItems);
      await fetchQuotesForItems(watchlistItems);
    } catch (e) {
      console.warn(e);
      setMessage('Unable to load watchlist right now.');
    } finally {
      setLoading(false);
    }
  }

  async function saveOrder(updatedItems: WatchlistItem[]) {
    if (!session?.access_token) return;

    try {
      await axios.post(
        `${API_BASE_URL}/api/watchlist/reorder`,
        {
          items: updatedItems.map((item, index) => ({
            ticker: item.ticker,
            sortOrder: index,
          })),
        },
        {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        }
      );
    } catch (e) {
      console.warn(e);
      setMessage('Unable to save watchlist order right now.');
    }
  }

  async function addTickerToWatchlist() {
    if (!USER_ID || !session?.access_token) return;

    const normalizedTicker = newTicker.trim().toUpperCase();

    if (!normalizedTicker) {
      setMessage('Please enter a ticker.');
      return;
    }

    try {
      setActionLoading('add');
      setMessage(null);

      const searchRes = await axios.get(`${API_BASE_URL}/api/stocks/search`, {
        params: { q: normalizedTicker },
      });

      const results = Array.isArray(searchRes.data) ? searchRes.data : [];

      const exactMatch = results.find(
        (item: any) => item?.ticker?.toUpperCase() === normalizedTicker
      );

      if (!exactMatch) {
        setMessage('Ticker not found. Please enter a valid stock ticker.');
        return;
      }

      await axios.post(
        `${API_BASE_URL}/api/watchlist`,
        {
          ticker: normalizedTicker,
          bookmarkColor: selectedColor,
        },
        {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        }
      );

      setNewTicker('');
      setMessage('Stock saved to watchlist.');
      await fetchWatchlist();
    } catch (e) {
      console.warn(e);
      setMessage('Unable to validate or save stock right now.');
    } finally {
      setActionLoading(null);
    }
  }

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

      setMessage(`${ticker} removed from watchlist.`);
      await fetchWatchlist();
    } catch (e) {
      console.warn(e);
      setMessage('Unable to remove stock right now.');
    } finally {
      setActionLoading(null);
    }
  }

  async function updateBookmarkColor(ticker: string, bookmarkColor: string) {
    if (!USER_ID || !session?.access_token) return;

    try {
      setActionLoading(`color-${ticker}`);
      setMessage(null);

      await axios.patch(
        `${API_BASE_URL}/api/watchlist/${ticker}`,
        {
          bookmarkColor,
        },
        {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        }
      );

      setOpenColorPickerFor(null);
      setMessage(`${ticker} bookmark color updated.`);
      await fetchWatchlist();
    } catch (e) {
      console.warn(e);
      setMessage('Unable to update bookmark color right now.');
    } finally {
      setActionLoading(null);
    }
  }

  useEffect(() => {
    fetchWatchlist();
  }, [USER_ID]);

  const getBookmarkHex = (colorKey: string) => {
    return bookmarkColors.find((c) => c.key === colorKey)?.hex || '#2563eb';
  };

  const renderItem = ({ item, drag, isActive }: RenderItemParams<WatchlistItem>) => {
    const quote = quotes[item.ticker];
    const isPositive = (quote?.changePercent || 0) >= 0;

    return (
      <View style={styles.watchlistItemWrap}>
        <Pressable
          style={[
            styles.watchlistCard,
            {
              backgroundColor: theme.background,
              borderColor: theme.border,
              opacity: isActive ? 0.9 : 1,
            },
          ]}
          onLongPress={drag}
          delayLongPress={150}
          onPress={() =>
            navigation.navigate('Home', {
              screen: 'StockDetail',
              params: { ticker: item.ticker },
            })
          }
        >
          <View style={styles.watchlistTopRow}>
            <View style={styles.tickerBlock}>
              <Pressable
                style={[
                  styles.bookmarkIndicator,
                  { backgroundColor: getBookmarkHex(item.bookmark_color) },
                ]}
                onPress={(e) => {
                  e.stopPropagation();
                  setOpenColorPickerFor((prev) =>
                    prev === item.ticker ? null : item.ticker
                  );
                }}
              />
              <View>
                <Text style={[styles.watchlistTicker, { color: theme.text }]}>
                  {item.ticker}
                </Text>
                <Text style={[styles.tapHint, { color: theme.subtext }]}>
                  Tap card to open · Long press to reorder
                </Text>
              </View>
            </View>

            <View style={styles.rightSideBlock}>
              <View style={styles.quoteBlock}>
                <Text style={[styles.priceText, { color: theme.text }]}>
                  {quote ? `$${quote.price.toFixed(2)}` : '--'}
                </Text>
                <Text
                  style={[
                    styles.changeText,
                    { color: isPositive ? '#16a34a' : '#ef4444' },
                  ]}
                >
                  {quote
                    ? `${isPositive ? '+' : ''}${quote.changePercent.toFixed(2)}%`
                    : '--'}
                </Text>
              </View>

              <Pressable
                style={styles.removeButton}
                onPress={(e) => {
                  e.stopPropagation();
                  removeTicker(item.ticker);
                }}
                disabled={actionLoading === `remove-${item.ticker}`}
              >
                <Text style={styles.removeButtonText}>
                  {actionLoading === `remove-${item.ticker}` ? 'Removing...' : 'Remove'}
                </Text>
              </Pressable>
            </View>
          </View>
        </Pressable>

        {openColorPickerFor === item.ticker ? (
          <View
            style={[
              styles.popupColorRow,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}
          >
            {bookmarkColors.map((color) => (
              <Pressable
                key={`${item.ticker}-${color.key}`}
                style={[
                  styles.smallColorDot,
                  { backgroundColor: color.hex },
                  item.bookmark_color === color.key && styles.selectedSmallColorDot,
                ]}
                onPress={() => updateBookmarkColor(item.ticker, color.key)}
                disabled={actionLoading === `color-${item.ticker}`}
              />
            ))}
          </View>
        ) : null}
      </View>
    );
  };

  if (loading) {
    return (
      <View style={[styles.centerState, { backgroundColor: theme.background }]}>
        <ActivityIndicator size="large" color={accentColorHex} />
        <Text style={[styles.stateTitle, { color: theme.text }]}>
          Loading watchlist...
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <DraggableFlatList
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        onDragEnd={({ data }) => {
          setItems(data);
          saveOrder(data);
        }}
        ListHeaderComponent={
          <View style={styles.contentContainer}>
            <View
              style={[
                styles.headerCard,
                { backgroundColor: theme.card, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.headerTitle, { color: theme.text }]}>Watchlist</Text>
              <Text style={[styles.headerSubtitle, { color: theme.subtext }]}>
                Save stocks, organize them by color, and return later.
              </Text>
            </View>

            <View
              style={[
                styles.sectionCard,
                { backgroundColor: theme.card, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.sectionTitle, { color: theme.text }]}>
                Add stock manually
              </Text>
              <Text style={[styles.helperText, { color: theme.subtext }]}>
                Enter a stock ticker and choose a bookmark color.
              </Text>

              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: theme.card,
                    borderColor: theme.border,
                    color: theme.text,
                  },
                ]}
                value={newTicker}
                onChangeText={setNewTicker}
                placeholder="Enter a valid ticker, e.g. NVDA"
                placeholderTextColor={theme.subtext}
                autoCapitalize="characters"
              />

              <View style={styles.colorRow}>
                {bookmarkColors.map((item) => (
                  <Pressable
                    key={item.key}
                    style={[
                      styles.colorDot,
                      { backgroundColor: item.hex },
                      selectedColor === item.key && styles.selectedColorDot,
                    ]}
                    onPress={() => setSelectedColor(item.key)}
                  />
                ))}
              </View>

              <Pressable
                style={[
                  styles.addButton,
                  { backgroundColor: accentColorHex },
                  actionLoading === 'add' && styles.buttonDisabled,
                ]}
                onPress={addTickerToWatchlist}
                disabled={actionLoading === 'add'}
              >
                <Text style={styles.addButtonText}>
                  {actionLoading === 'add' ? 'Saving...' : 'Add to watchlist'}
                </Text>
              </Pressable>

              {message ? (
                <Text style={[styles.messageText, { color: theme.subtext }]}>
                  {message}
                </Text>
              ) : null}
            </View>

            <View
              style={[
                styles.sectionCard,
                { backgroundColor: theme.card, borderColor: theme.border },
              ]}
            >
              <View style={styles.sectionHeaderRow}>
                <Text style={[styles.sectionTitle, { color: theme.text }]}>
                  Saved stocks
                </Text>
                <Pressable
                  style={[
                    styles.refreshButton,
                    { backgroundColor: theme.background, borderColor: theme.border },
                  ]}
                  onPress={fetchWatchlist}
                >
                  <Text
                    style={[styles.refreshButtonText, { color: accentColorHex }]}
                  >
                    Refresh
                  </Text>
                </Pressable>
              </View>

              {items.length === 0 ? (
                <Text style={[styles.emptyText, { color: theme.subtext }]}>
                  No saved stocks yet.
                </Text>
              ) : null}
            </View>
          </View>
        }
        ListFooterComponent={<View style={{ height: 24 }} />}
        contentContainerStyle={{ paddingBottom: 28 }}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  contentContainer: {
    padding: 18,
    paddingBottom: 0,
  },
  centerState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stateTitle: {
    marginTop: 12,
    fontSize: 18,
    fontWeight: '700',
  },
  headerCard: {
    borderRadius: 22,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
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
  sectionCard: {
    borderRadius: 22,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '800',
  },
  helperText: {
    marginTop: 8,
    fontSize: 14,
    lineHeight: 20,
  },
  input: {
    marginTop: 12,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  colorRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 14,
    marginBottom: 14,
  },
  colorDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  selectedColorDot: {
    borderColor: '#111827',
  },
  addButton: {
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: 'center',
  },
  addButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  messageText: {
    marginTop: 12,
    fontSize: 14,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  refreshButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  refreshButtonText: {
    fontSize: 13,
    fontWeight: '800',
  },
  emptyText: {
    fontSize: 14,
    marginTop: 12,
  },
  watchlistItemWrap: {
    paddingHorizontal: 18,
    marginBottom: 12,
  },
  watchlistCard: {
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
  },
  watchlistTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  tickerBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  bookmarkIndicator: {
    width: 12,
    height: 40,
    borderRadius: 999,
    marginRight: 12,
  },
  watchlistTicker: {
    fontSize: 18,
    fontWeight: '800',
  },
  tapHint: {
    marginTop: 4,
    fontSize: 13,
  },
  rightSideBlock: {
    alignItems: 'flex-end',
    gap: 8,
  },
  quoteBlock: {
    alignItems: 'flex-end',
  },
  priceText: {
    fontSize: 15,
    fontWeight: '800',
  },
  changeText: {
    marginTop: 4,
    fontSize: 13,
    fontWeight: '700',
  },
  removeButton: {
    backgroundColor: '#fee2e2',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  removeButtonText: {
    color: '#b91c1c',
    fontSize: 13,
    fontWeight: '800',
  },
  popupColorRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
    marginLeft: 18,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  smallColorDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  selectedSmallColorDot: {
    borderColor: '#111827',
  },
});