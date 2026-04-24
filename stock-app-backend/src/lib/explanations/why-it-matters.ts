import { isTraditionalChinese } from '../i18n/app-language';
import {
  buildSectorAreaDescription,
  buildStockWhyItMattersLine,
  buildThemeIdeaDescription,
} from './detail-copy';

export type WhyItMattersBlock = {
  headline: string;
  whyItMatters: string;
  whyNow: string;
  whatToWatch: string;
  riskNote: string;
};

type StockWhyItMattersInput = {
  name?: string | null;
  sector?: string | null;
  industry?: string | null;
  story?: string | null;
  whyMoved?: string | null;
  trend?: string | null;
  momentum?: string | null;
  risk?: number | null;
  themeNames?: string[] | null;
  industryGroups?: string[] | null;
};

type ThemeWhyItMattersInput = {
  theme: string;
  sectorName?: string | null;
  industryGroups?: string[] | null;
  stocks?: string[] | null;
  explanation?: string | null;
};

type SectorWhyItMattersInput = {
  sector: string;
  industryGroups?: string[] | null;
  themes?: Array<{ name: string }> | null;
  stocks?: string[] | null;
  explanation?: string | null;
};

function firstSentence(text?: string | null) {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (!clean) {
    return '';
  }

  const match = clean.match(/^(.+?[.!?。！？])(?:\s|$)/);
  return match ? match[1].trim() : clean;
}

function hasCjk(text?: string | null) {
  return /[\u3400-\u9fff]/.test(text || '');
}

function localizedSentence(text: string, language?: string | null) {
  if (!text) {
    return '';
  }

  if (isTraditionalChinese(language) && !hasCjk(text)) {
    return '';
  }

  if (!isTraditionalChinese(language) && hasCjk(text)) {
    return '';
  }

  return text;
}

function listSummary(items: string[] = [], language?: string | null, max = 2) {
  const picked = items.filter(Boolean).slice(0, max);
  if (!picked.length) {
    return isTraditionalChinese(language) ? '相關部分' : 'related areas';
  }

  return picked.join(isTraditionalChinese(language) ? '、' : ', ');
}

function stockRiskLabel(risk?: number | null, language?: string | null) {
  if ((risk || 0) >= 3) {
    return isTraditionalChinese(language) ? '波動通常較大' : 'moves can be more volatile';
  }

  if ((risk || 0) >= 2) {
    return isTraditionalChinese(language) ? '情緒變化值得留意' : 'sentiment shifts are worth watching';
  }

  return isTraditionalChinese(language) ? '節奏通常較穩定' : 'the pace is usually steadier';
}

export function buildStockWhyItMatters(
  summary: StockWhyItMattersInput,
  language?: string | null
): WhyItMattersBlock {
  const name = summary.name || 'This stock';
  const sector = summary.sector || (isTraditionalChinese(language) ? '相關板塊' : 'its sector');
  const industry =
    summary.industry || (isTraditionalChinese(language) ? '相關行業' : 'its industry');
  const moveLine = firstSentence(summary.whyMoved);
  const trendText =
    summary.trend === 'strong'
      ? isTraditionalChinese(language)
        ? '整體趨勢仍偏強'
        : 'the broader trend is still firm'
      : summary.trend === 'weak'
      ? isTraditionalChinese(language)
        ? '整體趨勢仍偏弱'
        : 'the broader trend is still soft'
      : isTraditionalChinese(language)
      ? '整體趨勢仍在整理'
      : 'the broader trend is still mixed';
  const momentumText =
    summary.momentum === 'strong'
      ? isTraditionalChinese(language)
        ? '短線動能偏強'
        : 'short-term momentum is strong'
      : summary.momentum === 'weak'
      ? isTraditionalChinese(language)
        ? '短線動能偏弱'
        : 'short-term momentum is weak'
      : isTraditionalChinese(language)
      ? '短線動能參差'
      : 'short-term momentum is mixed';

  if (isTraditionalChinese(language)) {
    return {
      headline: `${name} 的重點是什麼？`,
      whyItMatters: buildStockWhyItMattersLine(
        {
          name,
          sector,
          industry,
          themeNames: summary.themeNames || [],
          industryGroups: summary.industryGroups || [],
        },
        language
      ),
      whyNow: localizedSentence(moveLine, language) || `${trendText}，而且 ${momentumText}。`,
      whatToWatch: `留意公司消息、同業表現，以及同板塊股票是否一起移動。`,
      riskNote: `${name} 的主要風險是 ${stockRiskLabel(summary.risk, language)}，所以不能只看一天走勢。`,
    };
  }

  return {
    headline: `Why ${name} stands out`,
    whyItMatters: buildStockWhyItMattersLine(
      {
        name,
        sector,
        industry,
        themeNames: summary.themeNames || [],
        industryGroups: summary.industryGroups || [],
      },
      language
    ),
    whyNow: localizedSentence(moveLine, language) || `${trendText}, and ${momentumText}.`,
    whatToWatch: `Watch company updates, peer performance, and whether more stocks in ${sector} are moving the same way.`,
    riskNote: `${name}'s main risk is that ${stockRiskLabel(summary.risk, language)}, so one day should not be the full story.`,
  };
}

export function buildThemeWhyItMatters(
  themePayload: ThemeWhyItMattersInput,
  language?: string | null
): WhyItMattersBlock {
  const groupSummary = listSummary(themePayload.industryGroups || [], language, 3);
  const stockSummary = listSummary(themePayload.stocks || [], language, 3);
  const sectorName = themePayload.sectorName || (isTraditionalChinese(language) ? '相關板塊' : 'its sector');
  const ideaDescription =
    localizedSentence(firstSentence(themePayload.explanation), language) ||
    buildThemeIdeaDescription(
      themePayload.theme,
      sectorName,
      themePayload.industryGroups || [],
      language
    );

  if (isTraditionalChinese(language)) {
    return {
      headline: `${themePayload.theme} 有什麼值得留意？`,
      whyItMatters: ideaDescription,
      whyNow: `${themePayload.theme} 值得留意，因為代表股如 ${stockSummary} 可以很快反映這條主線是否仍有延續。`,
      whatToWatch: `留意 ${groupSummary} 是否一起有表現，而不是只靠少數熱門股票撐住。`,
      riskNote: `主題很熱門時，也可能只是少數龍頭在帶動，所以要看熱度是否夠廣。`,
    };
  }

  return {
    headline: `Why ${themePayload.theme} matters`,
    whyItMatters: ideaDescription,
    whyNow: `It matters now because names like ${stockSummary} can quickly show whether this idea is still gaining traction inside ${sectorName}.`,
    whatToWatch: `Watch whether ${groupSummary} are participating together instead of leaving the move to only a few popular names.`,
    riskNote: `A hot theme can look stronger than it is when only a few large names are doing the lifting.`,
  };
}

export function buildSectorWhyItMatters(
  sectorPayload: SectorWhyItMattersInput,
  language?: string | null
): WhyItMattersBlock {
  const groups = listSummary(sectorPayload.industryGroups || [], language, 3);
  const themeNames = listSummary(
    (sectorPayload.themes || []).map((item) => item.name),
    language,
    3
  );
  const stockSummary = listSummary(sectorPayload.stocks || [], language, 3);
  const areaDescription =
    localizedSentence(firstSentence(sectorPayload.explanation), language) ||
    buildSectorAreaDescription(
      sectorPayload.sector,
      sectorPayload.industryGroups || [],
      language
    );

  if (isTraditionalChinese(language)) {
    return {
      headline: `${sectorPayload.sector} 板塊有什麼意思？`,
      whyItMatters: areaDescription,
      whyNow: `這個板塊值得留意，因為 ${themeNames} 的表現常會透露資金是否正在往同一方向集中。`,
      whatToWatch: `留意 ${groups} 是否一起轉強或轉弱，不要只看單一股票。`,
      riskNote: `板塊表現有時會被少數大型股票拉動，所以也要看參與面是否夠廣。`,
    };
  }

  return {
    headline: `Why ${sectorPayload.sector} matters`,
    whyItMatters: areaDescription,
    whyNow: `It matters now because themes like ${themeNames} can show whether leadership inside the sector is broadening or narrowing.`,
    whatToWatch: `Watch whether ${groups} are moving together, not just one stock such as ${stockSummary}.`,
    riskNote: `Sector strength can be skewed by a few large names, so it helps to check whether leadership is broad.`,
  };
}
