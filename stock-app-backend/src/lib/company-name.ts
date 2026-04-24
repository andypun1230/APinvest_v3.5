// backend bug-fix helper
// Keep company names plain-text and safe for frontend display.

const HTML_ENTITY_MAP: Record<string, string> = {
  '&amp;': '&',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&nbsp;': ' ',
  '&lt;': '<',
  '&gt;': '>',
};

function decodeHtmlEntities(value: string) {
  return value
    .replace(/&(amp|quot|#39|apos|nbsp|lt|gt);/gi, (entity) => {
      return HTML_ENTITY_MAP[entity.toLowerCase()] || entity;
    })
    .replace(/&#(\d+);/g, (_, code) => {
      const parsed = Number(code);
      return Number.isFinite(parsed) ? String.fromCharCode(parsed) : '';
    });
}

function cleanPlainName(value: string) {
  return decodeHtmlEntities(value)
    .replace(/<[^>]*>/g, ' ')
    .replace(/^['"`]+|['"`]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function humanizeWikiSlug(slug: string) {
  const decoded = decodeURIComponent(slug)
    .replace(/_/g, ' ')
    .replace(/,\s*-/g, ', ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return cleanPlainName(decoded);
}

export function sanitizeCompanyName(rawName?: string | null, fallback?: string | null) {
  const fallbackValue = fallback?.trim() || null;
  const original = rawName?.trim();

  if (!original) {
    return fallbackValue;
  }

  const anchorTextMatch = original.match(/<a\b[^>]*>(.*?)<\/a>/i);
  if (anchorTextMatch?.[1]) {
    const cleanedAnchorText = cleanPlainName(anchorTextMatch[1]);
    if (cleanedAnchorText) {
      return cleanedAnchorText;
    }
  }

  const wikiHrefMatch = original.match(/\/wiki\/([^"' >]+)/i);
  if (wikiHrefMatch?.[1]) {
    const wikiName = humanizeWikiSlug(wikiHrefMatch[1]);
    if (wikiName) {
      return wikiName;
    }
  }

  const cleaned = cleanPlainName(original);

  if (!cleaned) {
    return fallbackValue;
  }

  if (/[<>]/.test(cleaned) || /\bhref\s*=|\/wiki\//i.test(cleaned)) {
    return fallbackValue || null;
  }

  return cleaned;
}
