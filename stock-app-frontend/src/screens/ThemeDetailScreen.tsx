import { API_BASE_URL } from '../config';
import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  Pressable,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import axios from 'axios';
import HelpModal from '../components/HelpModal';
import WhyItMattersCard, { WhyItMattersBlock } from '../components/WhyItMattersCard';
import { useAppSettings } from '../context/SettingsContext';
import { useFocusEffect } from '@react-navigation/native';
import { useChatContext } from '../context/ChatContext';
import { getHelpContent, HelpContentKey } from '../lib/helpContent';

type ThemeDetailResponse = {
  theme: string;
  stocks: string[];
  industryGroups: string[];
  explanation?: string;
  whyItMattersBlock?: WhyItMattersBlock;
};

export default function ThemeDetailScreen({ route, navigation }: any) {
  const { theme } = route.params;
  const insets = useSafeAreaInsets();
  const { theme: appTheme, accentColorHex, settings, language, isTraditionalChinese } = useAppSettings();
  const { setChatContext } = useChatContext();
  const [data, setData] = useState<ThemeDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [helpKey, setHelpKey] = useState<HelpContentKey | null>(null);
  const selectedHelpContent = getHelpContent(helpKey, language);

  async function fetchThemeData() {
    try {
      setLoading(true);
      const res = await axios.get<ThemeDetailResponse>(
        `${API_BASE_URL}/api/themes/${encodeURIComponent(theme)}`,
        {
          params: { language },
        }
      );
      setData(res.data);
    } catch (e) {
      console.warn(e);
      setData(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchThemeData();
  }, [theme, language]);

  useFocusEffect(
    useCallback(() => {
      setChatContext({
        activeStock: null,
        activeTheme: theme,
        activeSector: null,
        sourceScreen: 'Theme Detail',
      });
    }, [setChatContext, theme])
  );

  function openChatForTheme(
    prefill: string = isTraditionalChinese ? '請簡單解釋這個主題' : 'Explain this theme simply'
  ) {
    navigation.getParent()?.navigate('Chat', {
      theme,
      sourceScreen: 'Theme Detail',
      prefill,
    });
  }

  if (loading) {
    return (
      <View
        style={[
          styles.centerState,
          {
            backgroundColor: appTheme.background,
            paddingTop: 18,
            paddingBottom: Math.max(insets.bottom, 20),
          },
        ]}
      >
        <ActivityIndicator size="large" />
        <Text style={[styles.stateText, { color: appTheme.subtext }]}>
          {isTraditionalChinese ? '正在載入主題詳情...' : 'Loading theme details...'}
        </Text>
      </View>
    );
  }

  const insetCardColor = settings.darkMode ? appTheme.background : '#f9fafb';
  const accentSoft = `${accentColorHex}18`;
  const accentBorder = `${accentColorHex}35`;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: appTheme.background }]}
      contentContainerStyle={[
        styles.contentContainer,
        { paddingBottom: Math.max(insets.bottom, 20) + 28 },
      ]}
    >
      <View
        style={[
          styles.heroCard,
          { backgroundColor: appTheme.card, borderColor: appTheme.border },
        ]}
      >
        <Text style={[styles.themeTitle, { color: appTheme.text }]}>{data?.theme || theme}</Text>
        <Text style={[styles.themeSubtitle, { color: appTheme.subtext }]}>
          {isTraditionalChinese
            ? '與這個主題相關的股票和行業分類'
            : 'Stocks and related groups connected to this theme'}
        </Text>
        {data?.explanation ? (
          <Text style={[styles.themeExplanation, { color: appTheme.text }]}>
            {data.explanation}
          </Text>
        ) : null}
        <Pressable
          style={[
            styles.askApinvestButton,
            { backgroundColor: accentSoft, borderColor: accentBorder },
          ]}
          onPress={() => openChatForTheme()}
        >
          <Text style={[styles.askApinvestButtonText, { color: accentColorHex }]}>
            {isTraditionalChinese ? '向 APinvest 詢問這個主題' : 'Ask APinvest about this theme'}
          </Text>
        </Pressable>
        <View style={styles.askPromptRow}>
          {[
            isTraditionalChinese ? '請簡單解釋這個主題' : 'Explain this theme simply',
            isTraditionalChinese ? '這裡有什麼風險？' : 'What are the risks here?',
            isTraditionalChinese ? '哪些股票屬於這個主題？' : 'Which stocks fit this theme?',
          ].map((question, index) => (
            <Pressable
              key={`${index}-${question}`}
              style={[
                styles.askPromptChip,
                { backgroundColor: insetCardColor, borderColor: appTheme.border },
              ]}
              onPress={() => openChatForTheme(question)}
            >
              <Text style={[styles.askPromptChipText, { color: appTheme.text }]}>
                {question}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <WhyItMattersCard
        block={data?.whyItMattersBlock}
        theme={appTheme}
        accentColorHex={accentColorHex}
        isTraditionalChinese={isTraditionalChinese}
        onPressHelp={() => setHelpKey('whyItMatters')}
      />

      <View
        style={[
          styles.sectionCard,
          { backgroundColor: appTheme.card, borderColor: appTheme.border },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: appTheme.text }]}>
          {isTraditionalChinese ? '相關股票' : 'Related stocks'}
        </Text>
        {data?.stocks?.length ? (
          data.stocks.map((ticker) => (
            <Pressable
              key={ticker}
              style={[
                styles.stockCard,
                { backgroundColor: insetCardColor, borderColor: appTheme.border },
              ]}
              onPress={() => navigation.navigate('StockDetail', { ticker })}
            >
              <Text style={[styles.stockTicker, { color: appTheme.text }]}>{ticker}</Text>
              <Text style={[styles.stockHint, { color: accentColorHex }]}>
                {isTraditionalChinese ? '按此開啟股票詳情' : 'Tap to open stock details'}
              </Text>
            </Pressable>
          ))
        ) : (
          <Text style={[styles.emptyText, { color: appTheme.subtext }]}>
            {isTraditionalChinese ? '找不到屬於這個主題的股票。' : 'No stocks found for this theme.'}
          </Text>
        )}
      </View>

      <View
        style={[
          styles.sectionCard,
          { backgroundColor: appTheme.card, borderColor: appTheme.border },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: appTheme.text }]}>
          {isTraditionalChinese ? '相關行業分類' : 'Related industry groups'}
        </Text>
        <View style={styles.chipWrap}>
          {data?.industryGroups?.length ? (
            data.industryGroups.map((group, index) => (
              <View
                key={`${group}-${index}`}
                style={[
                  styles.groupChip,
                  { backgroundColor: accentSoft, borderColor: accentBorder },
                ]}
              >
                <Text style={[styles.groupChipText, { color: accentColorHex }]}>{group}</Text>
              </View>
            ))
          ) : (
            <Text style={[styles.emptyText, { color: appTheme.subtext }]}>
              {isTraditionalChinese ? '找不到相關行業分類。' : 'No industry groups found.'}
            </Text>
          )}
        </View>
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
  themeTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#fff',
    textTransform: 'capitalize',
  },
  themeSubtitle: {
    marginTop: 8,
    fontSize: 14,
    color: '#d1d5db',
  },
  themeExplanation: {
    marginTop: 10,
    fontSize: 13,
    lineHeight: 20,
    color: '#e5e7eb',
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
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  groupChip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
  },
  groupChipText: {
    color: '#374151',
    fontWeight: '700',
    fontSize: 13,
  },
  emptyText: {
    color: '#6b7280',
  },
});
