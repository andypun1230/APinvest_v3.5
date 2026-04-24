import { NextResponse } from 'next/server';
import openai from '../../../../lib/openai';
import { appChatPrompt } from '../../../../prompts';
import { CURATED_SECTORS } from '../../../../data/discover-taxonomy';
import { sanitizeAiText } from '../../../../lib/ai/sanitize-ai-text';
import {
  getAiLanguageInstruction,
  isTraditionalChinese,
  normalizeAppLanguage,
} from '../../../../lib/i18n/app-language';

type ChatHistoryItem = {
  role?: string;
  text?: string;
};

type ChatContextPayload = {
  activeStock?: string | null;
  activeTheme?: string | null;
  activeSector?: string | null;
  sourceScreen?: string | null;
  lastMentionedStock?: string | null;
  lastMentionedTheme?: string | null;
  lastMentionedSector?: string | null;
};

type ChatEntity = {
  type: 'stock' | 'theme' | 'sector';
  label: string;
  value: string;
  slug?: string;
};

const CURATED_THEME_ENTRIES = CURATED_SECTORS.flatMap((sector) =>
  sector.themes.map((theme) => ({
    label: theme.name,
    value: theme.name,
    slug: theme.slug,
  }))
);

const CURATED_SECTOR_ENTRIES = CURATED_SECTORS.map((sector) => ({
  label: sector.name,
  value: sector.name,
  slug: sector.slug,
}));

const CURATED_TICKERS = Array.from(
  new Set(
    CURATED_SECTORS.flatMap((sector) =>
      sector.themes.flatMap((theme) => theme.stocks.map((stock) => stock.ticker))
    )
  )
);

function buildContextBlock(context: ChatContextPayload) {
  const lines: string[] = [];

  if (context.activeStock) {
    lines.push(`Active stock: ${context.activeStock}`);
  }

  if (context.activeTheme) {
    lines.push(`Active theme: ${context.activeTheme}`);
  }

  if (context.activeSector) {
    lines.push(`Active sector: ${context.activeSector}`);
  }

  if (context.sourceScreen) {
    lines.push(`Source screen: ${context.sourceScreen}`);
  }

  if (context.lastMentionedStock) {
    lines.push(`Last mentioned stock: ${context.lastMentionedStock}`);
  }

  if (context.lastMentionedTheme) {
    lines.push(`Last mentioned theme: ${context.lastMentionedTheme}`);
  }

  if (context.lastMentionedSector) {
    lines.push(`Last mentioned sector: ${context.lastMentionedSector}`);
  }

  return lines.length ? `\n\nAPinvest context:\n${lines.join('\n')}` : '';
}

function buildFollowUpSuggestions(
  context: ChatContextPayload,
  question: string,
  language: string
) {
  const normalizedQuestion = question.toLowerCase();
  const zh = isTraditionalChinese(language);

  if (context.activeStock) {
    return zh
      ? ['請再簡單一點', '有什麼風險？', '它屬於哪個板塊？', '顯示相關股票']
      : [
          'Explain this simpler',
          'What are the risks?',
          'What sector is this in?',
          'Show related stocks',
        ];
  }

  if (context.activeTheme) {
    return zh
      ? ['請再簡單一點', '哪些股票屬於這個主題？', '有什麼風險？', '這為什麼重要？']
      : [
          'Explain this simpler',
          'Which stocks fit this theme?',
          'What are the risks?',
          'Why does this matter?',
        ];
  }

  if (context.activeSector) {
    return zh
      ? ['請再簡單一點', '這裡有哪些重要主題？', '顯示相關股票', '這為什麼重要？']
      : [
          'Explain this simpler',
          'Which themes matter here?',
          'Show related stocks',
          'Why does this matter?',
        ];
  }

  if (normalizedQuestion.includes('market')) {
    return zh
      ? ['請再簡單一點', '目前最強的板塊是什麼？', '這為什麼重要？', '有什麼風險？']
      : [
          'Explain this simpler',
          'What are the strongest sectors?',
          'Why does this matter?',
          'What are the risks?',
        ];
  }

  return zh
    ? ['請再簡單一點', '顯示相關股票', '有什麼風險？', '這為什麼重要？']
    : [
        'Explain this simpler',
        'Show related stocks',
        'What are the risks?',
        'Why does this matter?',
      ];
}

function sanitizeChatText(text: string, language: string) {
  const fallback = isTraditionalChinese(language)
    ? '暫時未能產生回應。'
    : 'No response generated.';

  return sanitizeAiText(text, fallback);
}

function findMentionedEntities(text: string, context: ChatContextPayload) {
  const entities: ChatEntity[] = [];
  const lowerText = text.toLowerCase();

  const pushEntity = (entity: ChatEntity) => {
    if (entities.some((item) => item.type === entity.type && item.value === entity.value)) {
      return;
    }

    entities.push(entity);
  };

  if (context.activeStock) {
    pushEntity({
      type: 'stock',
      label: context.activeStock,
      value: context.activeStock,
    });
  }

  if (context.activeTheme) {
    const themeMatch = CURATED_THEME_ENTRIES.find((item) => item.value === context.activeTheme);

    pushEntity({
      type: 'theme',
      label: context.activeTheme,
      value: context.activeTheme,
      slug: themeMatch?.slug,
    });
  }

  if (context.activeSector) {
    const sectorMatch = CURATED_SECTOR_ENTRIES.find((item) => item.value === context.activeSector);

    pushEntity({
      type: 'sector',
      label: context.activeSector,
      value: context.activeSector,
      slug: sectorMatch?.slug,
    });
  }

  CURATED_SECTOR_ENTRIES.forEach((sector) => {
    if (lowerText.includes(sector.label.toLowerCase())) {
      pushEntity({
        type: 'sector',
        label: sector.label,
        value: sector.value,
        slug: sector.slug,
      });
    }
  });

  CURATED_THEME_ENTRIES.forEach((theme) => {
    if (lowerText.includes(theme.label.toLowerCase())) {
      pushEntity({
        type: 'theme',
        label: theme.label,
        value: theme.value,
        slug: theme.slug,
      });
    }
  });

  const tickerMatches = text.match(/\b[A-Z]{1,5}(?:\.[A-Z])?\b/g) || [];
  tickerMatches.forEach((ticker) => {
    if (CURATED_TICKERS.includes(ticker)) {
      pushEntity({
        type: 'stock',
        label: ticker,
        value: ticker,
      });
    }
  });

  return entities.slice(0, 6);
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const question = String(body?.question || '').trim();
    const history = Array.isArray(body?.history) ? (body.history as ChatHistoryItem[]) : [];
    const context = (body?.context || {}) as ChatContextPayload;
    const language = normalizeAppLanguage(body?.language);

    if (!question) {
      return NextResponse.json({ error: 'Missing question' }, { status: 400 });
    }

    const messages: { role: 'system' | 'user' | 'assistant'; content: string }[] = [
      {
        role: 'system',
        content: `${appChatPrompt.trim()}\n\nLanguage:\n- ${getAiLanguageInstruction(language)}`,
      },
    ];

    history.slice(-6).forEach((message) => {
      if (
        (message.role === 'user' || message.role === 'assistant') &&
        typeof message.text === 'string' &&
        message.text.trim()
      ) {
        messages.push({
          role: message.role,
          content: message.text.trim(),
        });
      }
    });

    messages.push({
      role: 'user',
      content: `${question}${buildContextBlock(context)}`,
    });

    const response = await openai.responses.create({
      model: 'gpt-4o-mini',
      input: messages.map((message) => ({
        role: message.role,
        content: message.content,
      })),
      max_output_tokens: 320,
    });

    const text = sanitizeChatText(response.output_text || '', language);
    const followUpSuggestions = buildFollowUpSuggestions(context, question, language);
    const entities = findMentionedEntities(text, context);

    return NextResponse.json({
      text,
      followUpSuggestions,
      entities,
    });
  } catch (error: any) {
    console.error('CHAT ERROR FULL:', error);

    return NextResponse.json(
      { error: error?.message || 'Unknown error' },
      { status: 500 }
    );
  }
}
