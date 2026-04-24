import { API_BASE_URL } from '../config';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useAppSettings } from '../context/SettingsContext';
import { useChatContext } from '../context/ChatContext';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Pressable,
  KeyboardAvoidingView,
  ActivityIndicator,
  Keyboard,
  Dimensions,
  Platform,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import axios from 'axios';

type ChatEntity = {
  type: 'stock' | 'theme' | 'sector';
  label: string;
  value: string;
  slug?: string;
};

type Message = {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  followUpSuggestions?: string[];
  entities?: ChatEntity[];
};

type ChatResponse = {
  text: string;
  followUpSuggestions?: string[];
  entities?: ChatEntity[];
};

type ChatRequestContext = {
  activeStock: string | null;
  activeTheme: string | null;
  activeSector: string | null;
  sourceScreen: string | null;
  lastMentionedStock?: string | null;
  lastMentionedTheme?: string | null;
  lastMentionedSector?: string | null;
};

type EntityGroup = {
  key: ChatEntity['type'];
  title: string;
  items: ChatEntity[];
};

type ChatMemoryState = {
  stock: string | null;
  theme: string | null;
  sector: string | null;
};

function getDefaultStarterPrompts(isTraditionalChinese: boolean) {
  return isTraditionalChinese
    ? [
        '今日市場發生什麼事？',
        '目前最強的板塊是什麼？',
        '請簡單解釋 AI 股票',
        '為什麼這隻股票在波動？',
        '給我一些新手投資小貼士',
      ]
    : [
        "What's happening in the market today?",
        'What are the strongest sectors?',
        'Explain AI stocks simply',
        'Why is this stock moving?',
        'Give me beginner investing tips',
      ];
}

function getEntityGroupOrder(isTraditionalChinese: boolean): Array<{ key: ChatEntity['type']; title: string }> {
  return isTraditionalChinese
    ? [
        { key: 'stock', title: '相關股票' },
        { key: 'theme', title: '相關主題' },
        { key: 'sector', title: '相關板塊' },
      ]
    : [
        { key: 'stock', title: 'Related stocks' },
        { key: 'theme', title: 'Related themes' },
        { key: 'sector', title: 'Related sectors' },
      ];
}

function buildStarterPrompts(context: ChatRequestContext, isTraditionalChinese: boolean) {
  if (context.activeStock) {
    return isTraditionalChinese
      ? ['請簡單解釋這隻股票', '為什麼它在波動？', '這裡有什麼風險？', '它屬於哪個板塊？', '顯示相關股票']
      : [
          'Explain this stock simply',
          'Why is it moving?',
          'What are the risks here?',
          'What sector is this in?',
          'Show related stocks',
        ];
  }

  if (context.activeTheme) {
    return isTraditionalChinese
      ? ['這個主題是什麼意思？', '請再簡單一點', '哪些股票屬於這個主題？', '這裡有什麼風險？', '這為什麼重要？']
      : [
          'What does this theme mean?',
          'Explain this simpler',
          'Which stocks fit this theme?',
          'What are the risks here?',
          'Why does this matter?',
        ];
  }

  if (context.activeSector) {
    return isTraditionalChinese
      ? ['這個板塊是什麼意思？', '這裡最強的主題是什麼？', '顯示相關股票', '這個板塊為什麼重要？', '請再簡單一點']
      : [
          'What does this sector mean?',
          'What are the strongest themes here?',
          'Show related stocks',
          'Why does this sector matter?',
          'Explain this simpler',
        ];
  }

  return getDefaultStarterPrompts(isTraditionalChinese);
}

function buildFallbackFollowUps(context: ChatRequestContext, isTraditionalChinese: boolean) {
  if (context.activeStock) {
    return isTraditionalChinese
      ? ['請再簡單一點', '有什麼風險？', '它屬於哪個板塊？', '顯示相關股票']
      : ['Explain this simpler', 'What are the risks?', 'What sector is this in?', 'Show related stocks'];
  }

  if (context.activeTheme) {
    return isTraditionalChinese
      ? ['請再簡單一點', '哪些股票屬於這個主題？', '有什麼風險？', '這為什麼重要？']
      : ['Explain this simpler', 'Which stocks fit this theme?', 'What are the risks?', 'Why does this matter?'];
  }

  if (context.activeSector) {
    return isTraditionalChinese
      ? ['請再簡單一點', '這裡有哪些重要主題？', '顯示相關股票', '這為什麼重要？']
      : ['Explain this simpler', 'Which themes matter here?', 'Show related stocks', 'Why does this matter?'];
  }

  return isTraditionalChinese
    ? ['請再簡單一點', '有什麼風險？', '這為什麼重要？', '顯示相關股票']
    : ['Explain this simpler', 'What are the risks?', 'Why does this matter?', 'Show related stocks'];
}

function buildContextLabel(context: ChatRequestContext, isTraditionalChinese: boolean) {
  if (context.activeStock) {
    return isTraditionalChinese ? `正在討論 ${context.activeStock}` : `Talking about ${context.activeStock}`;
  }

  if (context.activeTheme) {
    return isTraditionalChinese ? `主題：${context.activeTheme}` : `Theme: ${context.activeTheme}`;
  }

  if (context.activeSector) {
    return isTraditionalChinese ? `板塊：${context.activeSector}` : `Sector: ${context.activeSector}`;
  }

  return isTraditionalChinese ? '一般市場問題' : 'General market questions';
}

function dedupeTexts(items: string[], max = 4) {
  const seen = new Set<string>();
  const results: string[] = [];

  items.forEach((item) => {
    const trimmed = item.trim();
    const key = trimmed.toLowerCase();

    if (!trimmed || seen.has(key) || results.length >= max) {
      return;
    }

    seen.add(key);
    results.push(trimmed);
  });

  return results;
}

function buildFollowUpList(
  followUps: string[] | undefined,
  context: ChatRequestContext,
  isTraditionalChinese: boolean,
  max = 4
) {
  return dedupeTexts(
    [...(followUps || []), ...buildFallbackFollowUps(context, isTraditionalChinese)],
    max
  );
}

function groupEntitiesWithLanguage(entities: ChatEntity[], isTraditionalChinese: boolean) {
  const seen = new Set<string>();
  const grouped = new Map<ChatEntity['type'], ChatEntity[]>();

  entities.forEach((entity) => {
    const key = `${entity.type}:${entity.value.toLowerCase()}`;

    if (seen.has(key)) {
      return;
    }

    seen.add(key);
    grouped.set(entity.type, [...(grouped.get(entity.type) || []), entity]);
  });

  return getEntityGroupOrder(isTraditionalChinese)
    .map<EntityGroup>((group) => ({
      key: group.key,
      title: group.title,
      items: grouped.get(group.key) || [],
    }))
    .filter((group) => group.items.length > 0);
}

function getEntityTypeLabel(type: ChatEntity['type'], isTraditionalChinese: boolean) {
  if (type === 'stock') return isTraditionalChinese ? '股票' : 'Stock';
  if (type === 'theme') return isTraditionalChinese ? '主題' : 'Theme';
  return isTraditionalChinese ? '板塊' : 'Sector';
}

function isSameChatRequestContext(a: ChatRequestContext, b: ChatRequestContext) {
  return (
    a.activeStock === b.activeStock &&
    a.activeTheme === b.activeTheme &&
    a.activeSector === b.activeSector &&
    a.sourceScreen === b.sourceScreen
  );
}

function sanitizeDisplayedChatText(text: string) {
  return text.replace(/#+/g, '').replace(/\n{3,}/g, '\n\n').trim();
}

export default function ChatScreen({ route, navigation }: any) {
  const routeStock = route?.params?.stockTicker || null;
  const routeTheme = route?.params?.theme || null;
  const routeSector = route?.params?.sector || route?.params?.sectorName || null;
  const routeSourceScreen = route?.params?.sourceScreen || null;
  const routePrefill = route?.params?.prefill || null;

  const { theme, accentColorHex, language, isTraditionalChinese } = useAppSettings();
  const { chatContext, setChatContext, clearChatContext } = useChatContext();
  const insets = useSafeAreaInsets();
  const listRef = useRef<FlatList<Message>>(null);
  const inputRef = useRef<TextInput>(null);
  const composerBottomClearance = Math.max(insets.bottom, 8);
  const initialWindowHeightRef = useRef(Dimensions.get('window').height);

  const activeContext = useMemo<ChatRequestContext>(
    () => ({
      activeStock: routeStock || chatContext.activeStock,
      activeTheme: routeTheme || chatContext.activeTheme,
      activeSector: routeSector || chatContext.activeSector,
      sourceScreen: routeSourceScreen || chatContext.sourceScreen,
    }),
    [
      chatContext.activeSector,
      chatContext.activeStock,
      chatContext.activeTheme,
      chatContext.sourceScreen,
      routeSector,
      routeSourceScreen,
      routeStock,
      routeTheme,
    ]
  );

  const starterPrompts = useMemo(
    () => dedupeTexts(buildStarterPrompts(activeContext, isTraditionalChinese), 5),
    [activeContext, isTraditionalChinese]
  );
  const contextLabel = useMemo(
    () => buildContextLabel(activeContext, isTraditionalChinese),
    [activeContext, isTraditionalChinese]
  );

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [isHeaderCollapsed, setIsHeaderCollapsed] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [composerHeight, setComposerHeight] = useState(76);
  const [windowHeight, setWindowHeight] = useState(initialWindowHeightRef.current);
  const [lastContext, setLastContext] = useState<ChatMemoryState>({
    stock: null,
    theme: null,
    sector: null,
  });
  const hasConversation = messages.length > 0;
  const showCompactHeader = hasConversation || isHeaderCollapsed;
  const isKeyboardVisible = keyboardHeight > 0;
  const resizedBySystem = Math.max(0, initialWindowHeightRef.current - windowHeight);
  const composerBottomOffset =
    isKeyboardVisible
      ? Platform.OS === 'ios'
        ? Math.max(8, keyboardHeight - insets.bottom)
        : Math.max(8, keyboardHeight - resizedBySystem)
      : composerBottomClearance;

  useEffect(() => {
    if (!routeStock && !routeTheme && !routeSector && !routeSourceScreen) {
      return;
    }

    const nextContext = {
      activeStock: routeStock,
      activeTheme: routeTheme,
      activeSector: routeSector,
      sourceScreen: routeSourceScreen,
    };

    // Let route-driven context hydrate chat once, but do not rewrite identical values.
    if (isSameChatRequestContext(chatContext, nextContext)) {
      return;
    }

    setChatContext(nextContext);
  }, [
    chatContext.activeSector,
    chatContext.activeStock,
    chatContext.activeTheme,
    chatContext.sourceScreen,
    routeSector,
    routeSourceScreen,
    routeStock,
    routeTheme,
    setChatContext,
  ]);

  useEffect(() => {
    if (routePrefill) {
      setInput(routePrefill);
      inputRef.current?.focus();
    }
  }, [routePrefill]);

  useEffect(() => {
    const screenHeight = Dimensions.get('screen').height;
    const updateKeyboard = (nextHeight: number) => {
      const normalizedHeight = Math.max(0, nextHeight);
      setKeyboardHeight(normalizedHeight);
    };

    const onShow = (event: any) => {
      updateKeyboard(event?.endCoordinates?.height ?? 0);
    };

    const onHide = () => {
      updateKeyboard(0);
    };

    const onChangeFrame = (event: any) => {
      const screenY = event?.endCoordinates?.screenY;
      if (typeof screenY !== 'number') {
        return;
      }

      updateKeyboard(screenHeight - screenY);
    };

    const subscriptions = [
      Keyboard.addListener('keyboardWillShow', onShow),
      Keyboard.addListener('keyboardDidShow', onShow),
      Keyboard.addListener('keyboardWillHide', onHide),
      Keyboard.addListener('keyboardDidHide', onHide),
      Keyboard.addListener('keyboardWillChangeFrame', onChangeFrame),
      Keyboard.addListener('keyboardDidChangeFrame', onChangeFrame),
    ];

    return () => {
      subscriptions.forEach((subscription) => subscription.remove());
    };
  }, []);

  useEffect(() => {
    const subscription = Dimensions.addEventListener('change', ({ window }) => {
      setWindowHeight(window.height);
    });

    return () => {
      subscription.remove();
    };
  }, []);

  const scrollToBottom = () => {
    setTimeout(() => {
      listRef.current?.scrollToEnd({ animated: true });
    }, 100);
  };

  function handlePrefill(text: string) {
    setInput(text);
    inputRef.current?.focus();
  }

  const sendMessage = async () => {
    const question = input.trim();

    if (!question) {
      return;
    }

    const newMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      text: question,
    };

    const nextMessages = [...messages, newMessage];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);
    scrollToBottom();

    try {
      const res = await axios.post<ChatResponse>(`${API_BASE_URL}/api/ai/chat`, {
        question,
        language,
        history: nextMessages.map((message) => ({
          role: message.role,
          text: message.text,
        })),
        context: {
          ...activeContext,
          lastMentionedStock: lastContext.stock,
          lastMentionedTheme: lastContext.theme,
          lastMentionedSector: lastContext.sector,
        },
      });

      const nextEntities = Array.isArray(res.data.entities) ? res.data.entities : [];
      const lastMentionedStock =
        nextEntities.find((entity) => entity.type === 'stock')?.value || null;
      const lastMentionedTheme =
        nextEntities.find((entity) => entity.type === 'theme')?.value || null;
      const lastMentionedSector =
        nextEntities.find((entity) => entity.type === 'sector')?.value || null;

      if (lastMentionedStock || lastMentionedTheme || lastMentionedSector) {
        setLastContext((current) => ({
          stock: lastMentionedStock || current.stock,
          theme: lastMentionedTheme || current.theme,
          sector: lastMentionedSector || current.sector,
        }));
      }

      const reply: Message = {
        id: `${Date.now()}-assistant`,
        role: 'assistant',
        text: sanitizeDisplayedChatText(res.data.text || ''),
        followUpSuggestions: buildFollowUpList(
          res.data.followUpSuggestions,
          activeContext,
          isTraditionalChinese,
          4
        ),
        entities: nextEntities,
      };

      setMessages((prev) => [...prev, reply]);
      scrollToBottom();
    } catch (error) {
      console.warn(error);

      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-error`,
          role: 'assistant',
          text: isTraditionalChinese
            ? '抱歉，我暫時未能解釋這個問題。'
            : 'Sorry, I could not explain that right now.',
          followUpSuggestions: starterPrompts.slice(0, 4),
        },
      ]);
      scrollToBottom();
    } finally {
      setLoading(false);
    }
  };

  function clearChat() {
    setMessages([]);
    setInput('');
    setLastContext({
      stock: null,
      theme: null,
      sector: null,
    });
  }

  function handleClearTopic() {
    clearChatContext();
    setLastContext({
      stock: null,
      theme: null,
      sector: null,
    });
    setInput('');

    // Clear route-driven context too, otherwise the header repopulates from old params.
    navigation.setParams?.({
      stockTicker: null,
      theme: null,
      sector: null,
      sectorName: null,
      sourceScreen: null,
      prefill: null,
    });
  }

  function handleEntityPress(entity: ChatEntity) {
    if (entity.type === 'stock') {
      navigation.navigate('Home', {
        screen: 'StockDetail',
        params: { ticker: entity.value },
      });
      return;
    }

    if (entity.type === 'theme') {
      navigation.navigate('Home', {
        screen: 'ThemeDetail',
        params: { theme: entity.value },
      });
      return;
    }

    navigation.navigate('Home', {
      screen: 'SectorDetail',
      params: {
        sector: entity.slug || entity.value,
        sectorName: entity.label,
      },
    });
  }

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.background }]}
      edges={['top', 'left', 'right']}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        <View style={{ flex: 1 }}>
          <View
            style={[
              styles.headerShell,
              {
                backgroundColor: theme.background,
                borderBottomColor: hasConversation ? 'transparent' : theme.border,
                paddingTop: hasConversation ? 4 : 8,
                paddingBottom: hasConversation ? 6 : 12,
              },
            ]}
          >
            <View
              style={[
                showCompactHeader ? styles.compactHeaderCard : styles.heroCard,
                {
                  backgroundColor: theme.card,
                  borderColor: theme.border,
                  padding: showCompactHeader ? 12 : 18,
                },
              ]}
            >
              <View style={styles.heroTopRow}>
                <View style={styles.heroTopText}>
                  <Text style={[styles.eyebrow, { color: accentColorHex }]}>
                    {isTraditionalChinese ? 'APinvest 助手' : 'APinvest assistant'}
                  </Text>
                  <Text
                    style={[
                      styles.headerTitle,
                      {
                        color: theme.text,
                        marginTop: showCompactHeader ? 4 : 8,
                        fontSize: showCompactHeader ? 18 : 26,
                        lineHeight: showCompactHeader ? 24 : 32,
                      },
                    ]}
                  >
                    {showCompactHeader
                      ? isTraditionalChinese
                        ? '對話中'
                        : 'In conversation'
                      : isTraditionalChinese
                      ? '詢問股票、主題和市場問題'
                      : 'Ask about stocks, themes, and markets'}
                  </Text>
                </View>

                {hasConversation ? null : (
                  <Pressable
                    style={[
                      styles.collapseButton,
                      {
                        backgroundColor: theme.background,
                        borderColor: theme.border,
                      },
                    ]}
                    onPress={() => setIsHeaderCollapsed((current) => !current)}
                  >
                    <Text style={[styles.collapseButtonText, { color: theme.text }]}>
                      {isHeaderCollapsed
                        ? isTraditionalChinese
                          ? '展開'
                          : 'Expand'
                        : isTraditionalChinese
                        ? '收起'
                        : 'Collapse'}
                    </Text>
                  </Pressable>
                )}
              </View>

              {showCompactHeader ? null : (
                <Text style={[styles.headerSubtitle, { color: theme.subtext }]}>
                  {isTraditionalChinese
                    ? '用簡單方式幫助新手理解他們在應用程式中看到的內容。'
                    : 'Simple explanations to help beginners understand what they are seeing in the app.'}
                </Text>
              )}

              <View
                style={[
                  styles.contextBanner,
                  {
                    backgroundColor: theme.background,
                    borderColor: theme.border,
                    marginTop: showCompactHeader ? 8 : 14,
                  },
                ]}
              >
                <View style={styles.contextBannerTop}>
                  <View
                    style={[
                      styles.contextBadge,
                      { backgroundColor: `${accentColorHex}18`, borderColor: `${accentColorHex}30` },
                    ]}
                  >
                    <Text style={[styles.contextBadgeText, { color: accentColorHex }]}>
                      {contextLabel}
                    </Text>
                  </View>

                  {(activeContext.activeStock ||
                    activeContext.activeTheme ||
                    activeContext.activeSector) ? (
                    <Pressable
                      style={[
                        styles.clearTopicButton,
                        {
                          backgroundColor: theme.card,
                          borderColor: theme.border,
                          marginTop: 0,
                        },
                      ]}
                      onPress={handleClearTopic}
                    >
                      <Text style={[styles.clearTopicButtonText, { color: theme.text }]}>
                        {isTraditionalChinese ? '清除' : 'Clear'}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>

                {activeContext.sourceScreen ? (
                  <Text style={[styles.sourceText, { color: theme.subtext }]}>
                    {isTraditionalChinese ? `來自 ${activeContext.sourceScreen}` : `From ${activeContext.sourceScreen}`}
                  </Text>
                ) : null}
              </View>
            </View>
          </View>

          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item) => item.id}
            keyboardShouldPersistTaps="handled"
            removeClippedSubviews={false}
            onContentSizeChange={scrollToBottom}
            style={{ flex: 1 }}
            contentContainerStyle={[
              styles.listContent,
              {
                paddingBottom: (keyboardHeight > 0 ? 12 : composerBottomClearance) + 6,
                flexGrow: messages.length ? 0 : 1,
              },
            ]}
            ListEmptyComponent={
              <View
                style={[
                  styles.emptyStateCard,
                  {
                    backgroundColor: theme.card,
                    borderColor: theme.border,
                  },
                ]}
              >
                <Text style={[styles.emptyStateTitle, { color: theme.text }]}>
                  {isTraditionalChinese ? '詢問股票、主題和市場問題' : 'Ask about stocks, themes, and markets'}
                </Text>
                <Text style={[styles.emptyStateSubtitle, { color: theme.subtext }]}>
                  {isTraditionalChinese
                    ? '先從一個簡單問題開始，或點按下面其中一個建議。'
                    : 'Start with a simple question or tap one of the ideas below.'}
                </Text>

                <View style={styles.promptWrap}>
                  {starterPrompts.map((prompt, index) => (
                    <Pressable
                      key={`${index}-${prompt}`}
                      style={[
                        styles.promptChip,
                        {
                          backgroundColor: theme.background,
                          borderColor: theme.border,
                        },
                      ]}
                      onPress={() => handlePrefill(prompt)}
                    >
                      <Text style={[styles.promptChipText, { color: accentColorHex }]}>
                        {prompt}
                      </Text>
                    </Pressable>
                  ))}
                </View>

                <Text style={[styles.emptyStateNote, { color: theme.subtext }]}>
                  {isTraditionalChinese
                    ? '僅供教學用途。APinvest 會解釋背景和風險，不提供買賣決定。'
                    : 'Educational only. APinvest explains context and risks, not buy or sell decisions.'}
                </Text>
              </View>
            }
            renderItem={({ item }) => (
              <View style={styles.messageBlock}>
                <View
                  style={[
                    styles.messageContainer,
                    item.role === 'user'
                      ? [styles.userMsg, { backgroundColor: accentColorHex }]
                      : [
                          styles.assistantMsg,
                          {
                            backgroundColor: theme.card,
                            borderColor: theme.border,
                          },
                        ],
                  ]}
                >
                  <Text
                    style={[
                      styles.messageText,
                      {
                        color: item.role === 'user' ? '#ffffff' : theme.text,
                        lineHeight: item.role === 'assistant' ? 24 : 23,
                      },
                    ]}
                  >
                    {item.text}
                  </Text>
                </View>

                {item.role === 'assistant' && item.entities?.length
                  ? groupEntitiesWithLanguage(item.entities, isTraditionalChinese).map((group) => (
                      <View key={`${item.id}-${group.key}`} style={styles.responseSection}>
                        <Text style={[styles.responseSectionTitle, { color: theme.subtext }]}>
                          {group.title}
                        </Text>
                        <View style={styles.inlineChipRow}>
                          {group.items.map((entity) => {
                            const isStock = entity.type === 'stock';
                            const isTheme = entity.type === 'theme';
                            const chipBackground = isStock
                              ? `${accentColorHex}14`
                              : isTheme
                                ? theme.card
                                : theme.background;
                            const chipBorder = isStock
                              ? `${accentColorHex}35`
                              : isTheme
                                ? theme.border
                                : `${accentColorHex}25`;

                            return (
                              <Pressable
                                key={`${item.id}-${entity.type}-${entity.value}`}
                                style={[
                                  styles.entityChip,
                                  {
                                    backgroundColor: chipBackground,
                                    borderColor: chipBorder,
                                  },
                                ]}
                                onPress={() => handleEntityPress(entity)}
                              >
                                <Text
                                  style={[
                                    styles.entityChipType,
                                    { color: isStock ? accentColorHex : theme.subtext },
                                  ]}
                                >
                                  {getEntityTypeLabel(entity.type, isTraditionalChinese)}
                                </Text>
                                <Text style={[styles.entityChipText, { color: theme.text }]}>
                                  {entity.label}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>
                    ))
                  : null}

                {item.role === 'assistant' && item.followUpSuggestions?.length ? (
                  <View style={styles.responseSection}>
                      <Text style={[styles.responseSectionTitle, { color: theme.subtext }]}>
                        {isTraditionalChinese ? '繼續了解' : 'Keep learning'}
                      </Text>
                    <View style={styles.inlineChipRow}>
                      {dedupeTexts(item.followUpSuggestions, 4).map((suggestion) => (
                        <Pressable
                          key={`${item.id}-${suggestion}`}
                          style={[
                            styles.followUpChip,
                            {
                              backgroundColor: `${accentColorHex}12`,
                              borderColor: `${accentColorHex}28`,
                            },
                          ]}
                          onPress={() => handlePrefill(suggestion)}
                        >
                          <Text style={[styles.followUpChipText, { color: theme.text }]}>
                            {suggestion}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                ) : null}
              </View>
            )}
            ListFooterComponent={
              loading ? (
                <View style={styles.loadingRow}>
                  <ActivityIndicator size="small" color={accentColorHex} />
                  <Text style={[styles.loadingText, { color: theme.subtext }]}>
                    {isTraditionalChinese
                      ? 'APinvest 正在整理簡單解釋...'
                      : 'APinvest is preparing a simple explanation...'}
                  </Text>
                </View>
              ) : null
            }
          />

          <View
            style={[
              styles.inputRow,
              {
                backgroundColor: theme.card,
                marginBottom: keyboardHeight > 0 ? 8 : composerBottomClearance,
                marginHorizontal: 10,
                marginTop: 4,
                paddingBottom: 6,
                borderRadius: 18,
              },
            ]}
          >
            <TextInput
              ref={inputRef}
              style={[
                styles.input,
                {
                  backgroundColor: theme.background,
                  borderColor: theme.border,
                  color: theme.text,
                },
              ]}
              value={input}
              onChangeText={setInput}
              placeholder={
                isTraditionalChinese
                  ? '請 APinvest 解釋一隻股票、一個板塊或市場變動...'
                  : 'Ask APinvest to explain a stock, sector, or market move...'
              }
              placeholderTextColor={theme.subtext}
              multiline
            />
            <TouchableOpacity
              style={[styles.sendButton, { backgroundColor: accentColorHex }]}
              onPress={sendMessage}
            >
              <Text style={styles.sendButtonText}>{isTraditionalChinese ? '發問' : 'Ask'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerShell: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  heroCard: {
    borderWidth: 1,
    borderRadius: 22,
    padding: 18,
  },
  compactHeaderCard: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 12,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  heroTopText: {
    flex: 1,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  headerTitle: {
    marginTop: 8,
    fontSize: 26,
    fontWeight: '800',
    lineHeight: 32,
  },
  headerSubtitle: {
    marginTop: 8,
    fontSize: 14,
    lineHeight: 21,
  },
  contextRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
  },
  contextBanner: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
  },
  contextBannerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  contextBadge: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  contextBadgeText: {
    fontSize: 13,
    fontWeight: '700',
  },
  sourceText: {
    fontSize: 13,
    fontWeight: '600',
  },
  collapseButton: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  collapseButtonText: {
    fontSize: 12,
    fontWeight: '800',
  },
  clearTopicButton: {
    alignSelf: 'flex-start',
    marginTop: 12,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  clearTopicButtonText: {
    fontSize: 13,
    fontWeight: '700',
  },
  listContent: {
    paddingHorizontal: 12,
    paddingTop: 10,
  },
  emptyStateCard: {
    borderWidth: 1,
    borderRadius: 22,
    padding: 20,
    marginTop: 12,
  },
  emptyStateTitle: {
    fontSize: 22,
    fontWeight: '800',
    lineHeight: 28,
  },
  emptyStateSubtitle: {
    marginTop: 10,
    fontSize: 14,
    lineHeight: 21,
  },
  emptyStateNote: {
    marginTop: 16,
    fontSize: 13,
    lineHeight: 19,
  },
  promptWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 18,
  },
  promptChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 15,
    paddingVertical: 11,
  },
  promptChipText: {
    fontSize: 13,
    fontWeight: '700',
  },
  messageBlock: {
    marginBottom: 2,
  },
  messageContainer: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 16,
    marginBottom: 8,
  },
  userMsg: {
    alignSelf: 'flex-end',
    maxWidth: '88%',
  },
  assistantMsg: {
    alignSelf: 'stretch',
    width: '100%',
    borderWidth: 1,
  },
  messageText: {
    fontSize: 15,
    lineHeight: 23,
  },
  inlineChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
    marginBottom: 12,
  },
  responseSection: {
    marginTop: -2,
    marginBottom: 4,
  },
  responseSectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 4,
    marginLeft: 2,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  entityChip: {
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 9,
    minWidth: 92,
  },
  entityChipType: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  entityChipText: {
    marginTop: 3,
    fontSize: 13,
    fontWeight: '700',
  },
  followUpChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  followUpChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 10,
  },
  loadingText: {
    marginLeft: 8,
    fontSize: 13,
  },
  inputRow: {
    flexDirection: 'row',
    paddingHorizontal: 10,
    paddingTop: 6,
    alignItems: 'flex-end',
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 108,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 9,
    marginRight: 8,
    fontSize: 15,
  },
  sendButton: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 16,
  },
  sendButtonText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 14,
  },
});
