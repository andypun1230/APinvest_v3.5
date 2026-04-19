import { API_BASE_URL } from '../config';
import React, { useEffect, useState } from 'react';
import { useAppSettings } from '../context/SettingsContext';
import {
  View,
  TextInput,
  FlatList,
  Text,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import axios from 'axios';

type SearchResult = {
  ticker: string;
  name: string;
  type?: string;
};

type MarketIdea = {
  ticker: string;
  name: string;
  price?: number;
  changePercent?: number;
};

type MarketListResponse = {
  topGainers: MarketIdea[];
  mostActive: MarketIdea[];
};

export default function SearchScreen({ navigation }: any) {
  const { theme, accentColorHex } = useAppSettings();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);

  const [marketIdeas, setMarketIdeas] = useState<MarketListResponse>({
    topGainers: [],
    mostActive: [],
  });
  const [ideasLoading, setIdeasLoading] = useState(true);

  useEffect(() => {
    async function fetchMarketIdeas() {
      try {
        setIdeasLoading(true);
        const res = await axios.get<MarketListResponse>(
          `${API_BASE_URL}/api/stocks/market-list`
        );
        setMarketIdeas(res.data);
      } catch (e) {
        console.warn('Failed to load market ideas:', e);
      } finally {
        setIdeasLoading(false);
      }
    }

    fetchMarketIdeas();
  }, []);

  useEffect(() => {
    const timeout = setTimeout(() => {
      if (query.trim().length === 0) {
        setResults([]);
        return;
      }

      async function search() {
        try {
          setLoading(true);
          const res = await axios.get<SearchResult[]>(
            `${API_BASE_URL}/api/stocks/search`,
            { params: { q: query } }
          );
          setResults(res.data || []);
        } catch (e) {
          console.warn('Search failed:', e);
          setResults([]);
        } finally {
          setLoading(false);
        }
      }

      search();
    }, 300);

    return () => clearTimeout(timeout);
  }, [query]);

  const renderIdeaCard = (item: MarketIdea) => {
    const positive = (item.changePercent || 0) >= 0;

    return (
      <Pressable
        key={item.ticker}
        style={styles.ideaCard}
        onPress={() => navigation.navigate('StockDetail', { ticker: item.ticker })}
      >
        <View>
          <Text style={styles.ideaTicker}>{item.ticker}</Text>
          <Text style={styles.ideaName}>{item.name}</Text>
        </View>

        <View style={styles.ideaRight}>
          {typeof item.price === 'number' ? (
            <Text style={styles.ideaPrice}>${item.price.toFixed(2)}</Text>
          ) : null}
          {typeof item.changePercent === 'number' ? (
            <Text
              style={[
                styles.ideaChange,
                { color: positive ? '#16a34a' : '#ef4444' },
              ]}
            >
              {positive ? '+' : ''}
              {item.changePercent.toFixed(2)}%
            </Text>
          ) : null}
        </View>
      </Pressable>
    );
  };

  const showIdeas = query.trim().length === 0;

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <Text style={styles.title}>Search</Text>
      <TextInput
        placeholder="Search stock (e.g. NVDA)"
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
          contentContainerStyle={styles.scrollContent}
        >
          <Text style={[styles.helperText, { color: theme.subtext }]}>
            Explore market ideas before searching a ticker.
          </Text>

          {ideasLoading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" />
              <Text style={styles.loadingText}>Loading market ideas...</Text>
            </View>
          ) : (
            <>
              <View style={[
    styles.sectionCard,
    {
      backgroundColor: theme.card,
      borderColor: theme.border,
    },
  ]}>
                <Text style={[styles.sectionTitle, { color: theme.text }]}>Top gainers</Text>
                <Text style={styles.sectionSubtitle}>
                  Stocks with the strongest session gains
                </Text>
                {marketIdeas.topGainers.map(renderIdeaCard)}
              </View>

              <View style={[
    styles.sectionCard,
    {
      backgroundColor: theme.card,
      borderColor: theme.border,
    },
  ]}>
                <Text style={[styles.sectionTitle, { color: theme.text }]}>Most active</Text>
                <Text style={styles.sectionSubtitle}>
                  Stocks with the busiest recent session activity
                </Text>
                {marketIdeas.mostActive.map(renderIdeaCard)}
              </View>
            </>
          )}
        </ScrollView>
      ) : (
        <>
          {loading && <Text style={[styles.helperText, { color: theme.subtext }]}>Searching...</Text>}

          {!loading && query.trim().length > 0 && results.length === 0 && (
            <Text style={[styles.helperText, { color: theme.subtext }]}>No results found.</Text>
          )}

          <FlatList
            data={results}
            keyExtractor={(item) => item.ticker}
            renderItem={({ item }) => (
              <Pressable
                style={styles.resultCard}
                onPress={() => navigation.navigate('StockDetail', { ticker: item.ticker })}
              >
                <Text style={styles.resultTicker}>{item.ticker}</Text>
                <Text style={styles.resultName}>{item.name}</Text>
              </Pressable>
            )}
            keyboardShouldPersistTaps="handled"
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    backgroundColor: '#f4f7fb',
  },
  scrollContent: {
    paddingBottom: 20,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: '#111827',
    marginBottom: 12,
  },
  input: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 14,
    marginBottom: 12,
  },
  helperText: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 12,
  },
  loadingBox: {
    alignItems: 'center',
    paddingVertical: 30,
  },
  loadingText: {
    marginTop: 10,
    color: '#6b7280',
  },
  sectionCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#edf1f5',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#111827',
    marginBottom: 6,
  },
  sectionSubtitle: {
    fontSize: 13,
    color: '#6b7280',
    marginBottom: 12,
  },
  ideaCard: {
    backgroundColor: '#f9fafb',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#edf1f5',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  ideaTicker: {
    fontSize: 17,
    fontWeight: '800',
    color: '#111827',
  },
  ideaName: {
    marginTop: 4,
    fontSize: 13,
    color: '#6b7280',
    maxWidth: 180,
  },
  ideaRight: {
    alignItems: 'flex-end',
  },
  ideaPrice: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
  },
  ideaChange: {
    marginTop: 4,
    fontSize: 13,
    fontWeight: '700',
  },
  resultCard: {
    backgroundColor: '#ffffff',
    padding: 16,
    borderRadius: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#edf1f5',
  },
  resultTicker: {
    fontSize: 18,
    fontWeight: '800',
    color: '#111827',
  },
  resultName: {
    marginTop: 6,
    fontSize: 14,
    color: '#6b7280',
  },
});