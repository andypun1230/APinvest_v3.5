export type AppLanguage = 'English' | '繁體中文';

export function normalizeAppLanguage(value?: string | null): AppLanguage {
  if (value === '繁體中文' || value === 'Chinese' || value === 'zh-HK' || value === 'zh-TW') {
    return '繁體中文';
  }

  return 'English';
}

export function isTraditionalChinese(value?: string | null) {
  return normalizeAppLanguage(value) === '繁體中文';
}

export function getAiLanguageInstruction(value?: string | null) {
  return isTraditionalChinese(value)
    ? 'Respond in Traditional Chinese. Use natural Hong Kong or Taiwan style Traditional Chinese. Keep any stock tickers in English.'
    : 'Respond in English.';
}
