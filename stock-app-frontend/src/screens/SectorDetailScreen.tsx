import { API_BASE_URL } from '../config';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import axios from 'axios';
import HelpModal from '../components/HelpModal';
import WhyItMattersCard, { WhyItMattersBlock } from '../components/WhyItMattersCard';
import { useAppSettings } from '../context/SettingsContext';
import { useFocusEffect } from '@react-navigation/native';
import { useChatContext } from '../context/ChatContext';
import { getHelpContent, HelpContentKey } from '../lib/helpContent';

type SectorTheme = {
  name: string;
  slug: string;
  industryGroups: string[];
  stockCount: number;
  explanation: string;
};

type SectorDetailResponse = {
  sector: string;
  slug: string;
  explanation: string;
  industryGroups: string[];
  themes: SectorTheme[];
  stocks: string[];
  whyItMattersBlock?: WhyItMattersBlock;
};

export default function SectorDetailScreen({ route, navigation }: any) {
  const { sector, sectorName } = route.params;
  const insets = useSafeAreaInsets();
  const { theme, accentColorHex, settings, language, isTraditionalChinese } = useAppSettings();
  const { setChatContext } = useChatContext();
  const [data, setData] = useState<SectorDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [helpKey, setHelpKey] = useState<HelpContentKey | null>(null);
  const selectedHelpContent = getHelpContent(helpKey, language);

  useEffect(() => {
    async function fetchSectorData() {
      try {
        setLoading(true);
        const res = await axios.get<SectorDetailResponse>(
          `${API_BASE_URL}/api/sectors/${encodeURIComponent(sector)}`,
          {
            params: { language },
          }
        );
        setData(res.data);
      } catch (error) {
        console.warn(error);
        setData(null);
      } finally {
        setLoading(false);
      }
    }

    fetchSectorData();
  }, [sector, language]);

  useFocusEffect(
    useCallback(() => {
      setChatContext({
        activeStock: null,
        activeTheme: null,
        activeSector: sectorName || sector,
        sourceScreen: 'Sector Detail',
      });
    }, [sector, sectorName, setChatContext])
  );

  function openChatForSector(
    prefill: string = isTraditionalChinese ? '請簡單解釋這個板塊' : 'Explain this sector simply'
  ) {
    navigation.getParent()?.navigate('Chat', {
      sector,
      sectorName: sectorName || data?.sector || sector,
      sourceScreen: 'Sector Detail',
      prefill,
    });
  }

  if (loading) {
    return (
      <View
        style={[
          styles.centerState,
          {
            backgroundColor: theme.background,
            paddingTop: 18,
            paddingBottom: Math.max(insets.bottom, 20),
          },
        ]}
      >
        <ActivityIndicator size="large" />
        <Text style={[styles.stateText, { color: theme.subtext }]}>
          {isTraditionalChinese ? '正在載入板塊詳情...' : 'Loading sector details...'}
        </Text>
      </View>
    );
  }

  const insetCardColor = settings.darkMode ? theme.background : '#f9fafb';
  const accentSoft = `${accentColorHex}18`;
  const accentBorder = `${accentColorHex}35`;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.background }]}
      contentContainerStyle={[
        styles.contentContainer,
        { paddingBottom: Math.max(insets.bottom, 20) + 28 },
      ]}
    >
      <View
        style={[
          styles.heroCard,
          { backgroundColor: theme.card, borderColor: theme.border },
        ]}
      >
        <Text style={[styles.sectorTitle, { color: theme.text }]}>
          {data?.sector || sectorName || sector}
        </Text>
        <Text style={[styles.heroText, { color: theme.text }]}>
          {data?.explanation ||
            (isTraditionalChinese
              ? '與這個板塊相關的主題和股票。'
              : 'Themes and stocks connected to this sector.')}
        </Text>
        {data?.industryGroups?.length ? (
          <Text style={[styles.heroMeta, { color: theme.subtext }]}>
            {data.industryGroups.join(' · ')}
          </Text>
        ) : null}
        <Pressable
          style={[
            styles.askApinvestButton,
            { backgroundColor: accentSoft, borderColor: accentBorder },
          ]}
          onPress={() => openChatForSector()}
        >
          <Text style={[styles.askApinvestButtonText, { color: accentColorHex }]}>
            {isTraditionalChinese ? '向 APinvest 詢問這個板塊' : 'Ask APinvest about this sector'}
          </Text>
        </Pressable>
        <View style={styles.askPromptRow}>
          {[
            isTraditionalChinese ? '這個板塊為什麼偏強或偏弱？' : 'Why is this sector strong or weak?',
            isTraditionalChinese ? '這個板塊由什麼因素帶動？' : 'What drives this sector?',
          ].map((question, index) => (
            <Pressable
              key={`${index}-${question}`}
              style={[
                styles.askPromptChip,
                { backgroundColor: insetCardColor, borderColor: theme.border },
              ]}
              onPress={() => openChatForSector(question)}
            >
              <Text style={[styles.askPromptChipText, { color: theme.text }]}>
                {question}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <WhyItMattersCard
        block={data?.whyItMattersBlock}
        theme={theme}
        accentColorHex={accentColorHex}
        isTraditionalChinese={isTraditionalChinese}
        onPressHelp={() => setHelpKey('whyItMatters')}
      />

      <View
        style={[
          styles.sectionCard,
          { backgroundColor: theme.card, borderColor: theme.border },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          {isTraditionalChinese ? '主題' : 'Themes'}
        </Text>
        {data?.themes?.length ? (
          data.themes.map((themeItem) => (
            <Pressable
              key={themeItem.slug}
              style={[
                styles.itemCard,
                { backgroundColor: insetCardColor, borderColor: theme.border },
              ]}
              onPress={() => navigation.navigate('ThemeDetail', { theme: themeItem.name })}
            >
              <Text style={[styles.itemTitle, { color: theme.text }]}>{themeItem.name}</Text>
              <Text style={[styles.itemText, { color: theme.text }]}>{themeItem.explanation}</Text>
              <Text style={[styles.itemMeta, { color: theme.subtext }]}>
                {themeItem.stockCount} {isTraditionalChinese ? '隻股票' : 'stocks'} · {themeItem.industryGroups.join(' · ')}
              </Text>
            </Pressable>
          ))
        ) : (
          <Text style={[styles.emptyText, { color: theme.subtext }]}>
            {isTraditionalChinese ? '找不到屬於這個板塊的主題。' : 'No themes found for this sector.'}
          </Text>
        )}
      </View>

      <View
        style={[
          styles.sectionCard,
          { backgroundColor: theme.card, borderColor: theme.border },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          {isTraditionalChinese ? '股票' : 'Stocks'}
        </Text>
        {data?.stocks?.length ? (
          data.stocks.map((ticker) => (
            <Pressable
              key={ticker}
              style={[
                styles.stockCard,
                { backgroundColor: insetCardColor, borderColor: theme.border },
              ]}
              onPress={() => navigation.navigate('StockDetail', { ticker })}
            >
              <Text style={[styles.stockTicker, { color: theme.text }]}>{ticker}</Text>
              <Text style={[styles.stockHint, { color: accentColorHex }]}>
                {isTraditionalChinese ? '按此開啟股票詳情' : 'Tap to open stock details'}
              </Text>
            </Pressable>
          ))
        ) : (
          <Text style={[styles.emptyText, { color: theme.subtext }]}>
            {isTraditionalChinese ? '找不到屬於這個板塊的股票。' : 'No stocks found for this sector.'}
          </Text>
        )}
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
    backgroundColor: '#f4f7fb',
  },
  contentContainer: {
    padding: 18,
  },
  centerState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f4f7fb',
  },
  stateText: {
    marginTop: 12,
    color: '#6b7280',
  },
  heroCard: {
    borderRadius: 22,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
  },
  sectorTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#fff',
  },
  heroText: {
    marginTop: 8,
    fontSize: 14,
    lineHeight: 21,
    color: '#d1d5db',
  },
  heroMeta: {
    marginTop: 10,
    fontSize: 12,
    lineHeight: 18,
    color: '#9ca3af',
  },
  askApinvestButton: {
    marginTop: 14,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  askApinvestButtonText: {
    fontSize: 13,
    fontWeight: '800',
  },
  askPromptRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  askPromptChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  askPromptChipText: {
    fontSize: 12,
    fontWeight: '700',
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
    color: '#111827',
    marginBottom: 12,
  },
  itemCard: {
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
  },
  itemTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#111827',
  },
  itemText: {
    marginTop: 6,
    fontSize: 13,
    lineHeight: 20,
    color: '#374151',
  },
  itemMeta: {
    marginTop: 8,
    fontSize: 12,
    lineHeight: 18,
    color: '#6b7280',
  },
  stockCard: {
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
  },
  stockTicker: {
    fontSize: 17,
    fontWeight: '800',
    color: '#111827',
  },
  stockHint: {
    marginTop: 6,
    fontSize: 13,
    color: '#6b7280',
  },
  emptyText: {
    color: '#6b7280',
  },
});
