import { isTraditionalChinese } from '../i18n/app-language';

type Language = string | null | undefined;

type StockDescriptionInput = {
  ticker?: string | null;
  name?: string | null;
  sector?: string | null;
  industry?: string | null;
  themeNames?: string[] | null;
  industryGroups?: string[] | null;
};

type QuickTakeawayInput = {
  trend?: string | null;
  momentum?: string | null;
  strength?: number | null;
  risk?: number | null;
  changePercent?: number | null;
};

type RankedThemeInput = {
  themeName: string;
  sectorName: string;
  leaders: string[];
  industryGroups: string[];
};

function normalizeJoined(values: Array<string | null | undefined>) {
  return values
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
    .replace(/[^a-z0-9\s&-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function includesAny(text: string, patterns: string[]) {
  return patterns.some((pattern) => text.includes(pattern));
}

function groupSummary(groups: string[] = [], language?: Language, max = 2) {
  const picked = groups.filter(Boolean).slice(0, max);
  if (!picked.length) {
    return isTraditionalChinese(language) ? '相關業務' : 'related businesses';
  }

  return picked.join(isTraditionalChinese(language) ? '、' : ' and ');
}

const COMPANY_DESCRIPTION_OVERRIDES: Record<
  string,
  { en: string; zh: string }
> = {
  AAPL: {
    en: 'Makes consumer devices and earns recurring revenue from software and services.',
    zh: '生產消費電子產品，並從軟件和服務取得持續收入。',
  },
  AMZN: {
    en: 'Runs a large e-commerce business and a major cloud computing platform.',
    zh: '經營大型網上零售業務，也提供主要雲端運算服務。',
  },
  AVGO: {
    en: 'Designs chips and infrastructure software used in networking, data centers, and enterprise systems.',
    zh: '設計用於網絡、數據中心和企業系統的晶片與基建軟件。',
  },
  GOOGL: {
    en: 'Runs search, advertising, cloud, and other internet services through Google.',
    zh: '透過 Google 經營搜尋、廣告、雲端和其他網絡服務。',
  },
  GOOG: {
    en: 'Runs search, advertising, cloud, and other internet services through Google.',
    zh: '透過 Google 經營搜尋、廣告、雲端和其他網絡服務。',
  },
  JPM: {
    en: 'Provides banking, lending, markets, and wealth management services.',
    zh: '提供銀行、貸款、市場和財富管理服務。',
  },
  META: {
    en: 'Runs social media and digital advertising platforms used by billions of people.',
    zh: '經營社交媒體和數碼廣告平台，服務全球大量用戶。',
  },
  MSFT: {
    en: 'Sells software, cloud infrastructure, and workplace productivity tools.',
    zh: '銷售軟件、雲端基建和工作效率工具。',
  },
  NFLX: {
    en: 'Runs a subscription streaming platform for films, TV shows, and digital entertainment.',
    zh: '經營以訂閱為主的串流平台，提供電影、劇集和數碼娛樂內容。',
  },
  NVDA: {
    en: 'Designs chips and computing systems used in AI, gaming, and data centers.',
    zh: '設計用於人工智能、遊戲和數據中心的晶片與運算系統。',
  },
  PEP: {
    en: 'Sells global snack and beverage brands through retail and distribution networks.',
    zh: '透過零售和分銷網絡銷售全球零食與飲品品牌。',
  },
  TSLA: {
    en: 'Makes electric vehicles, batteries, and related energy technology.',
    zh: '生產電動車、電池和相關能源技術產品。',
  },
};

function buildTemplateDescription(joined: string, language?: Language) {
  if (includesAny(joined, ['stream', 'media', 'video', 'entertainment'])) {
    return isTraditionalChinese(language)
      ? '經營電影、劇集或其他數碼娛樂內容平台。'
      : 'Runs a platform for films, TV shows, or other digital entertainment.';
  }

  if (includesAny(joined, ['semiconductor', 'chip', 'ai infrastructure', 'memory'])) {
    return isTraditionalChinese(language)
      ? '設計、生產或供應用於電子、運算和人工智能的晶片。'
      : 'Designs, makes, or supplies chips used in electronics, computing, and AI.';
  }

  if (includesAny(joined, ['cyber', 'security'])) {
    return isTraditionalChinese(language)
      ? '提供保護網絡、裝置、身份或數據的安全產品與服務。'
      : 'Provides products and services that help protect networks, devices, identities, or data.';
  }

  if (includesAny(joined, ['cloud', 'software', 'saas', 'enterprise'])) {
    return isTraditionalChinese(language)
      ? '提供企業使用的軟件、雲端工具或數碼服務。'
      : 'Provides software, cloud tools, or digital services used by businesses.';
  }

  if (includesAny(joined, ['bank', 'financial', 'payment', 'fintech'])) {
    return isTraditionalChinese(language)
      ? '提供銀行、支付、貸款或其他金融服務。'
      : 'Provides banking, payment, lending, or other financial services.';
  }

  if (includesAny(joined, ['pharma', 'drug', 'biotech', 'healthcare', 'medical'])) {
    return isTraditionalChinese(language)
      ? '開發、製造或銷售藥物、醫療設備或其他健康相關產品。'
      : 'Develops, makes, or sells medicines, medical devices, or other health-related products.';
  }

  if (includesAny(joined, ['food', 'beverage', 'staples', 'household', 'consumer staples'])) {
    return isTraditionalChinese(language)
      ? '銷售日常食品、飲品、家居用品或其他必需消費品。'
      : 'Sells everyday food, drinks, household goods, or other essential consumer products.';
  }

  if (includesAny(joined, ['e commerce', 'e-commerce', 'retail', 'platform'])) {
    return isTraditionalChinese(language)
      ? '透過網上平台或零售渠道銷售商品與服務。'
      : 'Sells goods and services through online platforms or retail channels.';
  }

  if (includesAny(joined, ['electric vehicle', 'ev', 'battery', 'automobile', 'automotive'])) {
    return isTraditionalChinese(language)
      ? '生產汽車、電池或相關交通技術產品。'
      : 'Makes vehicles, batteries, or related transportation technology products.';
  }

  if (includesAny(joined, ['industrial', 'automation', 'robot', 'construction', 'machinery', 'tool'])) {
    return isTraditionalChinese(language)
      ? '製造工業設備、工具或自動化系統，供工廠和基建使用。'
      : 'Makes industrial equipment, tools, or automation systems used in factories and infrastructure.';
  }

  if (includesAny(joined, ['energy', 'oil', 'gas', 'utility', 'power'])) {
    return isTraditionalChinese(language)
      ? '生產、輸送或支援電力、燃料和其他能源供應。'
      : 'Produces, transports, or supports electricity, fuel, and other energy supply.';
  }

  if (includesAny(joined, ['reit', 'real estate', 'property'])) {
    return isTraditionalChinese(language)
      ? '持有、管理或經營可帶來租金收入的房地產資產。'
      : 'Owns, manages, or operates property that generates rental income.';
  }

  if (includesAny(joined, ['travel', 'airline', 'hotel', 'hospitality', 'transport'])) {
    return isTraditionalChinese(language)
      ? '提供旅遊、運輸、住宿或相關出行服務。'
      : 'Provides travel, transportation, lodging, or related mobility services.';
  }

  if (includesAny(joined, ['social media', 'advertising', 'communication'])) {
    return isTraditionalChinese(language)
      ? '經營網上平台，主要透過流量、廣告或用戶服務賺錢。'
      : 'Runs online platforms that earn revenue mainly from traffic, advertising, or user services.';
  }

  return '';
}

export function buildCompanyDescription(input: StockDescriptionInput, language?: Language) {
  const ticker = input.ticker?.toUpperCase() || '';
  const override = COMPANY_DESCRIPTION_OVERRIDES[ticker];

  if (override) {
    return isTraditionalChinese(language) ? override.zh : override.en;
  }

  const joined = normalizeJoined([
    input.name,
    input.sector,
    input.industry,
    ...(input.themeNames || []),
    ...(input.industryGroups || []),
  ]);

  const templated = buildTemplateDescription(joined, language);
  if (templated) {
    return templated;
  }

  if (input.industry && input.sector) {
    return isTraditionalChinese(language)
      ? `主要從事 ${input.sector} 板塊中的 ${input.industry} 業務。`
      : `Primarily operates in the ${input.industry} part of ${input.sector}.`;
  }

  if (input.industry) {
    return isTraditionalChinese(language)
      ? `主要從事 ${input.industry} 相關業務。`
      : `Primarily operates in ${input.industry}.`;
  }

  if (input.sector) {
    return isTraditionalChinese(language)
      ? `主要從事 ${input.sector} 相關業務。`
      : `Primarily operates in ${input.sector}.`;
  }

  return isTraditionalChinese(language)
    ? '主要從事特定商業或服務業務。'
    : 'Operates a specific commercial or service business.';
}

export function buildQuickTakeaway(input: QuickTakeawayInput, language?: Language) {
  const trend = input.trend || 'mixed';
  const momentum = input.momentum || 'mixed';
  const strength = input.strength || 1;
  const risk = input.risk || 2;
  const move = typeof input.changePercent === 'number' ? input.changePercent : 0;

  if (trend === 'strong' && momentum === 'strong') {
    if (risk >= 3) {
      return isTraditionalChinese(language)
        ? '動能很強，但風險仍然偏高。'
        : 'Momentum is strong, but risk is still high.';
    }

    if (strength >= 4) {
      return isTraditionalChinese(language)
        ? '趨勢和動能都偏強，買盤仍在主導。'
        : 'Trend and momentum are both strong, and buyers still have control.';
    }

    return isTraditionalChinese(language)
      ? '走勢仍偏強，而且短線動能仍在。'
      : 'The trend is still firm, and short-term momentum is holding up.';
  }

  if (trend === 'strong' && momentum === 'mixed') {
    return isTraditionalChinese(language)
      ? risk >= 3
        ? '大方向仍偏強，但信心不算穩。'
        : '趨勢仍穩，但短線動能沒有之前那麼齊。'
      : risk >= 3
      ? 'The broader trend is still positive, but conviction looks less stable.'
      : 'The trend is steady, though momentum is less decisive than before.';
  }

  if (trend === 'mixed' && momentum === 'strong') {
    return isTraditionalChinese(language)
      ? risk >= 3
        ? '近期力量有改善，但風險仍高。'
        : '近期力量正在改善，但趨勢仍未完全確立。'
      : risk >= 3
      ? 'Recent strength is improving, but risk is still elevated.'
      : 'Recent strength is improving, but the broader trend is not fully settled.';
  }

  if (trend === 'weak' && momentum === 'strong') {
    return isTraditionalChinese(language)
      ? '短線有反彈跡象，但大方向仍偏弱。'
      : 'There is a bounce attempt, but the broader trend is still weak.';
  }

  if (trend === 'weak' && momentum === 'weak') {
    return isTraditionalChinese(language)
      ? risk >= 3
        ? '走勢偏弱，而且下行風險仍高。'
        : '買盤仍未重新掌控局面。'
      : risk >= 3
      ? 'The setup is weak, and downside risk is still elevated.'
      : 'The setup is still soft, and buyers have not regained control.';
  }

  if (strength >= 4 && Math.abs(move) >= 2) {
    return isTraditionalChinese(language)
      ? '最近走勢有力度，但參與面仍要再確認。'
      : 'Recent strength is real, but conviction is not broad yet.';
  }

  if (risk >= 3) {
    return isTraditionalChinese(language)
      ? '目前走勢偏中性，但風險仍值得留意。'
      : 'The setup is mixed, but risk is still worth watching.';
  }

  return isTraditionalChinese(language)
    ? '目前走勢較平衡，仍要看後續是否有更清楚方向。'
    : 'The setup looks balanced for now, and it still needs a clearer next move.';
}

export function buildStockWhyItMattersLine(input: StockDescriptionInput, language?: Language) {
  const theme = input.themeNames?.find(Boolean);
  const groups = groupSummary(input.industryGroups || [], language, 2);

  if (theme) {
    return isTraditionalChinese(language)
      ? `${input.name || '這隻股票'} 能幫你從真實公司角度理解 ${theme} 這條主線。`
      : `${input.name || 'This stock'} gives beginners a concrete way to follow the ${theme} theme.`;
  }

  if (input.industry && input.sector) {
    return isTraditionalChinese(language)
      ? `${input.name || '這隻股票'} 能幫你理解 ${input.sector} 板塊中的 ${input.industry} 現在有沒有影響力。`
      : `${input.name || 'This stock'} helps you see how ${input.industry} is shaping ${input.sector} right now.`;
  }

  return isTraditionalChinese(language)
    ? `${input.name || '這隻股票'} 能幫你觀察 ${groups} 這類業務目前在市場中的角色。`
    : `${input.name || 'This stock'} helps you follow how ${groups} fit into the market right now.`;
}

export function buildThemeIdeaDescription(
  themeName: string,
  sectorName: string,
  industryGroups: string[],
  language?: Language
) {
  const joined = normalizeJoined([themeName, sectorName, ...industryGroups]);

  if (includesAny(joined, ['ai infrastructure', 'ai chip', 'ai chips', 'data center', 'networking'])) {
    return isTraditionalChinese(language)
      ? '這個主題聚焦支撐人工智能運作的基礎設施，例如晶片、伺服器、網絡和數據中心設備。'
      : 'This theme covers the infrastructure behind AI, such as chips, servers, networking, and data-center equipment.';
  }

  if (includesAny(joined, ['cybersecurity', 'security'])) {
    return isTraditionalChinese(language)
      ? '這個主題聚焦幫助企業保護網絡、裝置、身份和數據的公司。'
      : 'This theme covers companies that help businesses protect networks, devices, identities, and data.';
  }

  if (includesAny(joined, ['semiconductor', 'chip', 'memory'])) {
    return isTraditionalChinese(language)
      ? '這個主題聚焦設計、製造或支援晶片的公司，晶片是電子產品和運算系統的核心。'
      : 'This theme covers companies that design, make, or support chips, which sit at the center of electronics and computing.';
  }

  if (includesAny(joined, ['cloud', 'software', 'saas'])) {
    return isTraditionalChinese(language)
      ? '這個主題聚焦提供雲端運算、企業軟件或網上服務的公司。'
      : 'This theme covers companies that provide cloud computing, enterprise software, or online services.';
  }

  if (includesAny(joined, ['e commerce', 'e-commerce', 'online retail'])) {
    return isTraditionalChinese(language)
      ? '這個主題聚焦網上購物平台，以及支援數碼零售的公司。'
      : 'This theme covers online shopping platforms and the companies that support digital retail.';
  }

  if (includesAny(joined, ['social media', 'digital advertising', 'communication services'])) {
    return isTraditionalChinese(language)
      ? '這個主題聚焦靠流量、內容和廣告變現的網絡平台公司。'
      : 'This theme covers internet platforms that monetize user attention, content, and digital advertising.';
  }

  if (includesAny(joined, ['pharma', 'pharmaceutical', 'biotech'])) {
    return isTraditionalChinese(language)
      ? '這個主題聚焦開發、測試和銷售藥物或生物科技療法的公司。'
      : 'This theme covers companies that develop, test, and sell medicines or biotech treatments.';
  }

  if (includesAny(joined, ['bank', 'financial'])) {
    return isTraditionalChinese(language)
      ? '這個主題聚焦銀行和金融公司，它們透過存款、貸款、支付和資本市場服務賺錢。'
      : 'This theme covers banks and financial firms that make money from deposits, lending, payments, and market services.';
  }

  if (includesAny(joined, ['food', 'beverage', 'staples'])) {
    return isTraditionalChinese(language)
      ? '這個主題聚焦銷售日常食品、飲品和其他基本消費品的公司。'
      : 'This theme covers companies that sell everyday food, drinks, and other basic consumer goods.';
  }

  if (includesAny(joined, ['electric vehicle', 'ev', 'battery', 'auto'])) {
    return isTraditionalChinese(language)
      ? '這個主題聚焦電動車、電池、充電設備和相關供應鏈公司。'
      : 'This theme covers electric vehicles, batteries, charging equipment, and related supply-chain companies.';
  }

  if (includesAny(joined, ['defense', 'aerospace'])) {
    return isTraditionalChinese(language)
      ? '這個主題聚焦製造飛機、國防系統和相關設備的公司。'
      : 'This theme covers companies that make aircraft, defense systems, and related equipment.';
  }

  if (includesAny(joined, ['reit', 'real estate', 'property'])) {
    return isTraditionalChinese(language)
      ? '這個主題聚焦持有、管理或經營房地產資產並收取租金的公司。'
      : 'This theme covers companies that own, manage, or operate property and collect rental income.';
  }

  if (includesAny(joined, ['robot', 'automation'])) {
    return isTraditionalChinese(language)
      ? '這個主題聚焦利用機器、自動化設備或軟件提升效率的公司。'
      : 'This theme covers companies that use machines, automation equipment, or software to improve efficiency.';
  }

  return isTraditionalChinese(language)
    ? `這個主題聚焦做 ${groupSummary(industryGroups, language)} 的公司，重點是它們背後的共同商業主線。`
    : `This theme groups companies involved in ${groupSummary(industryGroups, language)}, so beginners can follow one clear business idea.`;
}

export function buildSectorAreaDescription(
  sectorName: string,
  industryGroups: string[],
  language?: Language
) {
  const joined = normalizeJoined([sectorName, ...industryGroups]);

  if (includesAny(joined, ['technology'])) {
    return isTraditionalChinese(language)
      ? '這個板塊代表提供軟件、硬件、晶片和數碼基建的公司。'
      : 'This sector covers companies that provide software, hardware, chips, and digital infrastructure.';
  }

  if (includesAny(joined, ['healthcare'])) {
    return isTraditionalChinese(language)
      ? '這個板塊代表藥物、醫療設備和其他健康相關服務公司。'
      : 'This sector covers companies tied to medicines, medical devices, and other health-related services.';
  }

  if (includesAny(joined, ['financial'])) {
    return isTraditionalChinese(language)
      ? '這個板塊代表銀行、保險、支付和其他金融服務公司。'
      : 'This sector covers banks, insurers, payment firms, and other financial-service companies.';
  }

  if (includesAny(joined, ['consumer staples'])) {
    return isTraditionalChinese(language)
      ? '這個板塊代表銷售日常必需品的公司，例如食品、飲品和家居用品。'
      : 'This sector covers companies selling everyday essentials such as food, drinks, and household products.';
  }

  if (includesAny(joined, ['consumer discretionary'])) {
    return isTraditionalChinese(language)
      ? '這個板塊代表較依賴消費意願的公司，例如零售、汽車和旅遊。'
      : 'This sector covers companies tied more to optional consumer spending, such as retail, autos, and travel.';
  }

  if (includesAny(joined, ['industrials', 'industrial'])) {
    return isTraditionalChinese(language)
      ? '這個板塊代表製造、運輸、基建和工業設備相關公司。'
      : 'This sector covers companies tied to manufacturing, transport, infrastructure, and industrial equipment.';
  }

  if (includesAny(joined, ['energy'])) {
    return isTraditionalChinese(language)
      ? '這個板塊代表石油、天然氣、電力和其他能源供應相關公司。'
      : 'This sector covers companies tied to oil, gas, power, and other forms of energy supply.';
  }

  if (includesAny(joined, ['real estate', 'reit'])) {
    return isTraditionalChinese(language)
      ? '這個板塊代表持有、管理或開發房地產資產的公司。'
      : 'This sector covers companies that own, manage, or develop property assets.';
  }

  if (includesAny(joined, ['communication'])) {
    return isTraditionalChinese(language)
      ? '這個板塊代表媒體、電訊和網絡平台等傳播相關公司。'
      : 'This sector covers media, telecom, and internet platform companies tied to communication.';
  }

  if (includesAny(joined, ['utilities'])) {
    return isTraditionalChinese(language)
      ? '這個板塊代表提供電力、燃氣、水務等基本公用服務的公司。'
      : 'This sector covers companies providing essential utility services such as electricity, gas, or water.';
  }

  return isTraditionalChinese(language)
    ? `這個板塊代表做 ${groupSummary(industryGroups, language)} 等相關業務的公司。`
    : `This sector covers companies involved in areas such as ${groupSummary(industryGroups, language)}.`;
}

export function buildRankedThemeExplanation(input: RankedThemeInput, language?: Language) {
  const idea = buildThemeIdeaDescription(
    input.themeName,
    input.sectorName,
    input.industryGroups,
    language
  );
  const leaders = input.leaders.filter(Boolean).slice(0, 2);

  if (!leaders.length) {
    return idea;
  }

  return isTraditionalChinese(language)
    ? `${idea.replace(/。$/, '')}，近期可先留意 ${leaders.join('、')} 這些代表股。`
    : `${idea.replace(/\.$/, '')}. Recently, names like ${leaders.join(' and ')} have been useful leaders to watch.`;
}
