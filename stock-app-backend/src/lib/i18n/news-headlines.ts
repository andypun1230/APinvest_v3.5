import { createHash } from 'crypto';
import { getOrCreateCachedData } from '../api/dataCache';
import openai from '../openai';
import { AppLanguage, isTraditionalChinese, normalizeAppLanguage } from './app-language';

export type DisplayNewsHeadline = {
  headline: string;
  originalHeadline?: string;
  translated?: boolean;
  source: string;
  url: string;
  datetime: number | string | null;
};

type RawNewsHeadline = {
  headline: string;
  source: string;
  url: string;
  datetime: number | string | null;
};

const HEADLINE_TRANSLATION_TTL_MS = 1000 * 60 * 60 * 24 * 30;

function hasCjk(text?: string | null) {
  return /[\u3400-\u9fff]/.test(text || '');
}

function sanitizeHeadline(text: string) {
  return text.replace(/\s+/g, ' ').trim();
}

function buildTranslationCacheKey(headline: string, language: AppLanguage) {
  const hash = createHash('sha1').update(`${language}:${headline}`).digest('hex');
  return `news-headline-translation:${language}:${hash}`;
}

async function translateHeadlineToTraditionalChinese(headline: string) {
  const cleanHeadline = sanitizeHeadline(headline);

  if (!cleanHeadline || hasCjk(cleanHeadline)) {
    return cleanHeadline;
  }

  const cacheKey = buildTranslationCacheKey(cleanHeadline, '繁體中文');

  return getOrCreateCachedData(cacheKey, HEADLINE_TRANSLATION_TTL_MS, async () => {
    try {
      const response = await openai.chat.completions.create({
        model: 'gpt-4-turbo',
        messages: [
          {
            role: 'system',
            content:
              'Translate the user-provided news headline into Traditional Chinese for a Hong Kong or Taiwan reader. Keep company names, tickers, and product names accurate. Keep it concise like a real news headline. Return only the translated headline text with no explanation.',
          },
          {
            role: 'user',
            content: cleanHeadline,
          },
        ],
        max_tokens: 80,
      });

      const translated = sanitizeHeadline(response.choices?.[0]?.message?.content || '');
      return translated || cleanHeadline;
    } catch (error) {
      console.error('Headline translation error:', error);
      return cleanHeadline;
    }
  });
}

export async function buildDisplayNewsHeadlines(
  items: RawNewsHeadline[],
  language?: string | null
): Promise<DisplayNewsHeadline[]> {
  const normalizedLanguage = normalizeAppLanguage(language);

  if (!items.length) {
    return [];
  }

  if (!isTraditionalChinese(normalizedLanguage)) {
    return items.map((item) => ({
      headline: sanitizeHeadline(item.headline),
      source: item.source,
      url: item.url,
      datetime: item.datetime ?? null,
      translated: false,
    }));
  }

  return Promise.all(
    items.map(async (item) => {
      const originalHeadline = sanitizeHeadline(item.headline);

      if (!originalHeadline) {
        return {
          headline: '',
          source: item.source,
          url: item.url,
          datetime: item.datetime ?? null,
          translated: false,
        };
      }

      if (hasCjk(originalHeadline)) {
        return {
          headline: originalHeadline,
          source: item.source,
          url: item.url,
          datetime: item.datetime ?? null,
          translated: false,
        };
      }

      const translatedHeadline = await translateHeadlineToTraditionalChinese(originalHeadline);
      const translated = Boolean(translatedHeadline && translatedHeadline !== originalHeadline);

      return {
        headline: translatedHeadline || originalHeadline,
        originalHeadline: translated ? originalHeadline : undefined,
        translated,
        source: item.source,
        url: item.url,
        datetime: item.datetime ?? null,
      };
    })
  );
}
