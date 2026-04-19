import { API_BASE_URL } from '../config';
import React, { useRef, useState } from 'react';
import { useAppSettings } from '../context/SettingsContext';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import axios from 'axios';

type Message = {
  id: string;
  role: 'user' | 'assistant';
  text: string;
};

const suggestedPrompts = [
  'What does this stock do?',
  'Why is this stock important?',
  'Explain semiconductors simply',
  'Compare SPY vs QQQ',
  'What should a beginner understand first?',
];

export default function ChatScreen({ route }: any) {
  const stockTicker = route?.params?.stockTicker || null;
  const routeTheme = route?.params?.theme || null;
  const { theme, accentColorHex } = useAppSettings();

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPrompts, setShowPrompts] = useState(true);

  const listRef = useRef<FlatList<Message>>(null);

  const contextText = stockTicker
    ? `Current topic: ${stockTicker}`
    : routeTheme
    ? `Current topic: ${routeTheme}`
    : 'Current topic: General stock and market questions';

  const scrollToBottom = () => {
    setTimeout(() => {
      listRef.current?.scrollToEnd({ animated: true });
    }, 100);
  };

  const sendMessage = async (customText?: string) => {
    const question = (customText ?? input).trim();
    if (!question) return;

    const newMsg: Message = {
      id: Date.now().toString(),
      role: 'user',
      text: question,
    };

    const nextMessages = [...messages, newMsg];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);
    scrollToBottom();

    try {
      const res = await axios.post(`${API_BASE_URL}/api/ai/chat`, {
        question,
        stockTicker,
        theme: routeTheme,
        history: nextMessages.map((m) => ({
          role: m.role,
          text: m.text,
        })),
      });

      const reply: Message = {
        id: `${Date.now()}-ai`,
        role: 'assistant',
        text: res.data.text,
      };

      setMessages((prev) => [...prev, reply]);
      scrollToBottom();
    } catch (e) {
      console.warn(e);

      const errorReply: Message = {
        id: `${Date.now()}-error`,
        role: 'assistant',
        text: 'Sorry, I could not answer that right now.',
      };

      setMessages((prev) => [...prev, errorReply]);
      scrollToBottom();
    } finally {
      setLoading(false);
    }
  };

  const clearChat = () => {
    setMessages([]);
    setInput('');
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.background }]}
      edges={['top', 'left', 'right']}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        <View style={{ flex: 1 }}>
          <View
            style={[
              styles.topPanel,
              {
                backgroundColor: theme.background,
                borderColor: theme.border,
              },
            ]}
          >
            <View
              style={[
                styles.contextCard,
                {
                  backgroundColor: theme.card,
                  borderColor: theme.border,
                },
              ]}
            >
              <Text style={[styles.contextTitle, { color: theme.text }]}>Chat</Text>
              <Text style={[styles.contextText, { color: theme.text }]}>
                {contextText}
              </Text>
              <Text style={[styles.disclaimerText, { color: theme.subtext }]}>
                Educational only. No investment advice.
              </Text>
            </View>

            <View style={styles.topActionRow}>
              <Pressable
                style={[
                  styles.togglePromptsButton,
                  {
                    backgroundColor: accentColorHex,
                    borderColor: accentColorHex,
                  },
                ]}
                onPress={() => setShowPrompts((prev) => !prev)}
              >
                <Text style={[styles.togglePromptsButtonText, { color: '#ffffff' }]}>
                  {showPrompts ? 'Hide prompts' : 'Show prompts'}
                </Text>
              </Pressable>

              <Pressable
                style={[
                  styles.clearButton,
                  {
                    backgroundColor: theme.card,
                    borderColor: theme.border,
                  },
                ]}
                onPress={clearChat}
              >
                <Text style={styles.clearButtonText}>Clear chat</Text>
              </Pressable>
            </View>

            {showPrompts ? (
              <>
                <Text style={[styles.promptSectionTitle, { color: theme.text }]}>
                  Try asking
                </Text>
                <View style={styles.promptWrap}>
                  {suggestedPrompts.map((prompt) => (
                    <Pressable
                      key={prompt}
                      style={[
                        styles.promptChip,
                        {
                          backgroundColor: theme.card,
                          borderColor: theme.border,
                        },
                      ]}
                      onPress={() => sendMessage(prompt)}
                    >
                      <Text
                        style={[styles.promptChipText, { color: accentColorHex }]}
                      >
                        {prompt}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </>
            ) : null}
          </View>

          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            removeClippedSubviews={false}
            onContentSizeChange={scrollToBottom}
            renderItem={({ item }) => (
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
                {item.role === 'assistant' ? (
                  <Text style={[styles.messageText, { color: theme.text }]}>
                    {item.text.split('\n').map((line, index) => (
                      <Text key={index}>
                        {line}
                        {'\n'}
                      </Text>
                    ))}
                  </Text>
                ) : (
                  <Text style={[styles.messageText, styles.userMessageText]}>
                    {item.text}
                  </Text>
                )}
              </View>
            )}
            ListFooterComponent={
              loading ? (
                <View style={styles.loadingRow}>
                  <ActivityIndicator size="small" color={accentColorHex} />
                  <Text style={[styles.loadingText, { color: theme.subtext }]}>
                    Thinking...
                  </Text>
                </View>
              ) : null
            }
            style={{ flex: 1 }}
          />

          <View
            style={[
              styles.inputRow,
              {
                backgroundColor: theme.card,
                borderColor: theme.border,
              },
            ]}
          >
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: theme.card,
                  borderColor: theme.border,
                  color: theme.text,
                },
              ]}
              value={input}
              onChangeText={setInput}
              placeholder="Ask a stock or market question..."
              placeholderTextColor={theme.subtext}
              multiline
            />
            <TouchableOpacity
              style={[styles.sendButton, { backgroundColor: accentColorHex }]}
              onPress={() => sendMessage()}
            >
              <Text style={styles.sendButtonText}>Send</Text>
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

  topPanel: {
    padding: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
  },

  contextCard: {
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    marginBottom: 14,
  },

  contextTitle: {
    fontSize: 24,
    fontWeight: '800',
  },

  contextText: {
    marginTop: 8,
    fontSize: 15,
    lineHeight: 22,
  },

  disclaimerText: {
    marginTop: 10,
    fontSize: 13,
  },

  topActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    gap: 10,
  },

  togglePromptsButton: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },

  togglePromptsButtonText: {
    fontSize: 13,
    fontWeight: '800',
  },

  clearButton: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },

  clearButtonText: {
    color: '#b91c1c',
    fontSize: 13,
    fontWeight: '800',
  },

  promptSectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 10,
  },

  promptWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },

  promptChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },

  promptChipText: {
    fontSize: 13,
    fontWeight: '700',
  },

  listContent: {
    padding: 16,
    paddingBottom: 16,
    flexGrow: 1,
  },

  messageContainer: {
    padding: 14,
    borderRadius: 16,
    marginBottom: 10,
  },

  userMsg: {
    alignSelf: 'flex-end',
    maxWidth: '85%',
  },

  assistantMsg: {
    alignSelf: 'stretch',
    width: '100%',
    borderWidth: 1,
  },

  messageText: {
    fontSize: 15,
    lineHeight: 23,
    flexShrink: 1,
  },

  userMessageText: {
    color: '#ffffff',
  },

  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 8,
  },

  loadingText: {
    marginLeft: 8,
  },

  inputRow: {
    flexDirection: 'row',
    padding: 12,
    borderTopWidth: 1,
    alignItems: 'flex-end',
  },

  input: {
    flex: 1,
    minHeight: 46,
    maxHeight: 120,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginRight: 8,
  },

  sendButton: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
  },

  sendButtonText: {
    color: '#ffffff',
    fontWeight: '800',
  },
});