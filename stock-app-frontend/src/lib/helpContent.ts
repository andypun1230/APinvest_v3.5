export type HelpContentKey =
  | 'marketOverview'
  | 'quickTakeaway'
  | 'whyItMatters'
  | 'quickSignals'
  | 'aiInsights'
  | 'topThemes'
  | 'sectors'
  | 'watchlistInsights'
  | 'searchMovers'
  | 'beginnerPicks'
  | 'discoverCategories'
  | 'exploreCategories';

type HelpEntry = {
  en: {
    title: string;
    lines: string[];
  };
  zh: {
    title: string;
    lines: string[];
  };
};

export const helpContent: Record<HelpContentKey, HelpEntry> = {
  marketOverview: {
    en: {
      title: 'Market Overview',
      lines: [
        'Shows how the overall market is performing today.',
        'Use it to quickly understand market direction.',
        'Focus on trends, not exact numbers.',
      ],
    },
    zh: {
      title: '市場概覽',
      lines: [
        '顯示整體市場今日的表現。',
        '幫助你快速了解市場方向。',
        '重點是趨勢，而不是精確數字。',
      ],
    },
  },
  quickTakeaway: {
    en: {
      title: 'Quick Takeaway',
      lines: [
        'This gives a simple read on the stock right now.',
        'It combines trend, momentum, and risk into one short idea.',
        'Use it as a snapshot, not a prediction.',
      ],
    },
    zh: {
      title: '快速重點',
      lines: [
        '這裡用一句話總結這隻股票目前的狀態。',
        '它會把趨勢、動能和風險放在一起看。',
        '重點是快速理解，不是預測。',
      ],
    },
  },
  whyItMatters: {
    en: {
      title: 'Why This Matters',
      lines: [
        'This explains the bigger reason a stock, theme, or sector matters.',
        'It helps beginners connect what they see to the wider market.',
        'Think of it as context, not advice.',
      ],
    },
    zh: {
      title: '為何這很重要',
      lines: [
        '這裡解釋一隻股票、主題或板塊為何值得關注。',
        '幫助新手把眼前資訊連到更大的市場背景。',
        '它提供的是背景脈絡，不是投資建議。',
      ],
    },
  },
  quickSignals: {
    en: {
      title: 'Quick Signals',
      lines: [
        'These are simple indicators for trend, strength, risk, and momentum.',
        'They help you scan a stock faster.',
        'Use them as clues, not as a full conclusion.',
      ],
    },
    zh: {
      title: '快速訊號',
      lines: [
        '這裡用簡單指標顯示趨勢、強度、風險和動能。',
        '幫助你更快看懂一隻股票的狀態。',
        '它們只是提示，不代表完整結論。',
      ],
    },
  },
  aiInsights: {
    en: {
      title: 'AI Insights',
      lines: [
        'This section explains the stock in simple language.',
        'Use it to understand the story, not as a buy or sell signal.',
        'AI responses may be incomplete, so always do your own research.',
      ],
    },
    zh: {
      title: 'AI 分析',
      lines: [
        '這裡會用簡單語言解釋股票。',
        '適合用來理解背景，不是買賣訊號。',
        'AI 回答可能不完整，投資前請自行研究。',
      ],
    },
  },
  topThemes: {
    en: {
      title: 'Top Themes',
      lines: [
        'These are the strongest ideas showing the clearest leadership.',
        'A theme groups companies around one shared business idea.',
        'This helps beginners study the market by story, not just by ticker.',
      ],
    },
    zh: {
      title: '熱門主題',
      lines: [
        '這裡是目前整體最強、領先較清楚的市場主題。',
        '一個主題會把同一條商業主線的公司放在一起。',
        '新手可以先從故事和方向理解市場，而不只看代號。',
      ],
    },
  },
  sectors: {
    en: {
      title: 'Sectors',
      lines: [
        'A sector groups businesses from the same part of the economy.',
        'This helps you see where strength or weakness is concentrated.',
        'It is useful for spotting broader leadership.',
      ],
    },
    zh: {
      title: '板塊',
      lines: [
        '板塊會把同一經濟領域的公司放在一起。',
        '幫助你看清強弱是集中在哪些地方。',
        '這對理解更廣的市場領漲方向很有用。',
      ],
    },
  },
  watchlistInsights: {
    en: {
      title: 'Based on Your Watchlist',
      lines: [
        'This section highlights what stands out inside your saved stocks.',
        'It shows the strongest, weakest, and biggest moves today.',
        'Use it as a quick check-in before digging deeper.',
      ],
    },
    zh: {
      title: '根據你的觀察清單',
      lines: [
        '這裡會從你已儲存的股票中找出值得留意的重點。',
        '會顯示今天最強、最弱和波動最大的股票。',
        '可先快速查看，再決定是否深入研究。',
      ],
    },
  },
  searchMovers: {
    en: {
      title: 'Search Movers',
      lines: [
        'These are quick market ideas shown before you start searching.',
        'They give a simple snapshot of what is moving right now.',
        'Use them as a starting point for exploration.',
      ],
    },
    zh: {
      title: '搜尋靈感',
      lines: [
        '這些是你開始搜尋前可先參考的市場靈感。',
        '它們快速顯示目前哪些方向正在移動。',
        '可把它們當成進一步探索的起點。',
      ],
    },
  },
  beginnerPicks: {
    en: {
      title: 'Beginner Picks',
      lines: [
        'These themes are easier starting points for new investors.',
        'They are usually more familiar or simpler to understand.',
        'Use them to learn how themes connect to real companies.',
      ],
    },
    zh: {
      title: '新手精選',
      lines: [
        '這些主題較適合作為新手的起點。',
        '通常更熟悉，也較容易理解。',
        '可用來學習主題如何連到真實公司。',
      ],
    },
  },
  discoverCategories: {
    en: {
      title: 'Explore By Category',
      lines: [
        'This groups themes into broader buckets.',
        'It helps you browse the market in a more organized way.',
        'Use it when you want to explore beyond the top-ranked ideas.',
      ],
    },
    zh: {
      title: '按分類探索',
      lines: [
        '這裡把不同主題整理成較大的分類。',
        '幫助你更有條理地探索市場。',
        '如果你想看更多方向，而不只看排名，就可以先看這裡。',
      ],
    },
  },
  exploreCategories: {
    en: {
      title: 'Explore By Category',
      lines: [
        'This groups themes into broader buckets.',
        'It helps you browse the market in a more organized way.',
        'Use it when you want to explore beyond the top-ranked ideas.',
      ],
    },
    zh: {
      title: '按分類探索',
      lines: [
        '這裡把不同主題整理成較大的分類。',
        '幫助你更有條理地探索市場。',
        '如果你想看更多方向，而不只看排名，就可以先看這裡。',
      ],
    },
  },
};

const fallbackHelp = {
  en: {
    title: 'Help',
    lines: ['This section gives simple context to help you understand what you are seeing.'],
  },
  zh: {
    title: '說明',
    lines: ['這個區塊會用簡單方式解釋你正在看到的內容。'],
  },
};

export function getHelpContent(key: HelpContentKey | null | undefined, language?: string | null) {
  const locale = language === '繁體中文' ? 'zh' : 'en';
  const entry = key ? helpContent[key] : null;
  return entry ? entry[locale] : fallbackHelp[locale];
}
