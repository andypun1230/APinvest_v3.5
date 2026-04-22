import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

export type ChatAppContextState = {
  activeStock: string | null;
  activeTheme: string | null;
  activeSector: string | null;
  sourceScreen: string | null;
};

type ChatContextValue = {
  chatContext: ChatAppContextState;
  setChatContext: (next: Partial<ChatAppContextState>) => void;
  clearChatContext: () => void;
};

const DEFAULT_CHAT_CONTEXT: ChatAppContextState = {
  activeStock: null,
  activeTheme: null,
  activeSector: null,
  sourceScreen: null,
};

const ChatContext = createContext<ChatContextValue | undefined>(undefined);

function isSameChatContext(a: ChatAppContextState, b: ChatAppContextState) {
  return (
    a.activeStock === b.activeStock &&
    a.activeTheme === b.activeTheme &&
    a.activeSector === b.activeSector &&
    a.sourceScreen === b.sourceScreen
  );
}

export function ChatProvider({ children }: { children: React.ReactNode }) {
  const [chatContext, setChatContextState] =
    useState<ChatAppContextState>(DEFAULT_CHAT_CONTEXT);

  const setChatContext = useCallback((next: Partial<ChatAppContextState>) => {
    setChatContextState((current) => {
      const resolvedNext: ChatAppContextState = {
        ...current,
        ...next,
      };

      // Avoid update loops when focused screens write the same chat context again.
      if (isSameChatContext(current, resolvedNext)) {
        return current;
      }

      return resolvedNext;
    });
  }, []);

  const clearChatContext = useCallback(() => {
    setChatContextState((current) => {
      if (isSameChatContext(current, DEFAULT_CHAT_CONTEXT)) {
        return current;
      }

      return DEFAULT_CHAT_CONTEXT;
    });
  }, []);

  const value = useMemo(
    () => ({
      chatContext,
      setChatContext,
      clearChatContext,
    }),
    [chatContext, clearChatContext, setChatContext]
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export function useChatContext() {
  const context = useContext(ChatContext);

  if (!context) {
    throw new Error('useChatContext must be used inside ChatProvider');
  }

  return context;
}
