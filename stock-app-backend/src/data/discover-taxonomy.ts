export type CuratedSectorStock = {
  ticker: string;
  industryGroups: string[];
};

export type CuratedTheme = {
  slug: string;
  name: string;
  industryGroups: string[];
  stocks: CuratedSectorStock[];
};

export type CuratedSector = {
  slug: string;
  name: string;
  industryGroups: string[];
  themes: CuratedTheme[];
};

function uniqueGroups(themes: CuratedTheme[]) {
  return Array.from(
    new Set(themes.flatMap((theme) => theme.industryGroups))
  );
}

const INFORMATION_TECHNOLOGY_THEMES: CuratedTheme[] = [
  {
    slug: 'ai-cloud',
    name: 'AI & Cloud',
    industryGroups: ['Software', 'Cloud Infrastructure', 'IT Services'],
    stocks: [
      { ticker: 'MSFT', industryGroups: ['Software', 'Cloud Infrastructure'] },
      { ticker: 'GOOGL', industryGroups: ['Cloud Infrastructure'] },
      { ticker: 'AMZN', industryGroups: ['Cloud Infrastructure'] },
      { ticker: 'NVDA', industryGroups: ['IT Services'] },
      { ticker: 'ORCL', industryGroups: ['Software', 'Cloud Infrastructure'] },
    ],
  },
  {
    slug: 'cybersecurity',
    name: 'Cybersecurity',
    industryGroups: ['Software', 'IT Services'],
    stocks: [
      { ticker: 'CRWD', industryGroups: ['Software'] },
      { ticker: 'PANW', industryGroups: ['Software'] },
      { ticker: 'ZS', industryGroups: ['Software'] },
      { ticker: 'FTNT', industryGroups: ['Software'] },
      { ticker: 'OKTA', industryGroups: ['Software', 'IT Services'] },
    ],
  },
  {
    slug: 'big-tech-platforms',
    name: 'Big Tech Platforms',
    industryGroups: ['Software', 'Hardware', 'Internet Services'],
    stocks: [
      { ticker: 'AAPL', industryGroups: ['Hardware'] },
      { ticker: 'MSFT', industryGroups: ['Software'] },
      { ticker: 'GOOGL', industryGroups: ['Internet Services'] },
      { ticker: 'AMZN', industryGroups: ['Internet Services'] },
      { ticker: 'META', industryGroups: ['Internet Services'] },
    ],
  },
];

const SEMICONDUCTOR_THEMES: CuratedTheme[] = [
  {
    slug: 'ai-chips',
    name: 'AI Chips',
    industryGroups: ['Semiconductors', 'Semiconductor Equipment'],
    stocks: [
      { ticker: 'NVDA', industryGroups: ['Semiconductors'] },
      { ticker: 'AMD', industryGroups: ['Semiconductors'] },
      { ticker: 'AVGO', industryGroups: ['Semiconductors'] },
      { ticker: 'MRVL', industryGroups: ['Semiconductors'] },
    ],
  },
  {
    slug: 'memory-storage',
    name: 'Memory & Storage',
    industryGroups: ['Semiconductors', 'Hardware'],
    stocks: [
      { ticker: 'MU', industryGroups: ['Semiconductors'] },
      { ticker: 'WDC', industryGroups: ['Hardware'] },
      { ticker: 'STX', industryGroups: ['Hardware'] },
    ],
  },
  {
    slug: 'chip-manufacturing',
    name: 'Chip Manufacturing',
    industryGroups: ['Semiconductors', 'Semiconductor Equipment'],
    stocks: [
      { ticker: 'TSM', industryGroups: ['Semiconductors'] },
      { ticker: 'ASML', industryGroups: ['Semiconductor Equipment'] },
      { ticker: 'AMAT', industryGroups: ['Semiconductor Equipment'] },
      { ticker: 'LRCX', industryGroups: ['Semiconductor Equipment'] },
      { ticker: 'KLAC', industryGroups: ['Semiconductor Equipment'] },
    ],
  },
];

const COMMUNICATION_SERVICES_THEMES: CuratedTheme[] = [
  {
    slug: 'social-media',
    name: 'Social Media',
    industryGroups: ['Interactive Media & Services', 'Internet Services'],
    stocks: [
      { ticker: 'META', industryGroups: ['Interactive Media & Services'] },
      { ticker: 'SNAP', industryGroups: ['Interactive Media & Services'] },
      { ticker: 'PINS', industryGroups: ['Interactive Media & Services'] },
    ],
  },
  {
    slug: 'streaming-entertainment',
    name: 'Streaming & Entertainment',
    industryGroups: ['Entertainment', 'Media'],
    stocks: [
      { ticker: 'NFLX', industryGroups: ['Entertainment'] },
      { ticker: 'DIS', industryGroups: ['Entertainment', 'Media'] },
      { ticker: 'WBD', industryGroups: ['Media'] },
    ],
  },
  {
    slug: 'digital-advertising',
    name: 'Digital Advertising',
    industryGroups: ['Interactive Media & Services', 'Media'],
    stocks: [
      { ticker: 'GOOGL', industryGroups: ['Interactive Media & Services'] },
      { ticker: 'META', industryGroups: ['Interactive Media & Services'] },
      { ticker: 'TTD', industryGroups: ['Media'] },
    ],
  },
];

const CONSUMER_DISCRETIONARY_THEMES: CuratedTheme[] = [
  {
    slug: 'e-commerce',
    name: 'E-commerce',
    industryGroups: ['Broadline Retail', 'Specialty Retail'],
    stocks: [
      { ticker: 'AMZN', industryGroups: ['Broadline Retail'] },
      { ticker: 'SHOP', industryGroups: ['Specialty Retail'] },
      { ticker: 'EBAY', industryGroups: ['Specialty Retail'] },
    ],
  },
  {
    slug: 'electric-vehicles',
    name: 'Electric Vehicles',
    industryGroups: ['Automobiles', 'Auto Components'],
    stocks: [
      { ticker: 'TSLA', industryGroups: ['Automobiles'] },
      { ticker: 'RIVN', industryGroups: ['Automobiles'] },
      { ticker: 'LCID', industryGroups: ['Automobiles'] },
    ],
  },
  {
    slug: 'travel-leisure',
    name: 'Travel & Leisure',
    industryGroups: ['Hotels, Restaurants & Leisure', 'Airlines'],
    stocks: [
      { ticker: 'ABNB', industryGroups: ['Hotels, Restaurants & Leisure'] },
      { ticker: 'BKNG', industryGroups: ['Hotels, Restaurants & Leisure'] },
      { ticker: 'EXPE', industryGroups: ['Hotels, Restaurants & Leisure'] },
      { ticker: 'CCL', industryGroups: ['Hotels, Restaurants & Leisure'] },
    ],
  },
];

const CONSUMER_STAPLES_THEMES: CuratedTheme[] = [
  {
    slug: 'food-beverage',
    name: 'Food & Beverage',
    industryGroups: ['Beverages', 'Food Products'],
    stocks: [
      { ticker: 'KO', industryGroups: ['Beverages'] },
      { ticker: 'PEP', industryGroups: ['Beverages', 'Food Products'] },
      { ticker: 'MDLZ', industryGroups: ['Food Products'] },
    ],
  },
  {
    slug: 'household-essentials',
    name: 'Household Essentials',
    industryGroups: ['Household Products', 'Personal Care Products'],
    stocks: [
      { ticker: 'PG', industryGroups: ['Household Products'] },
      { ticker: 'CL', industryGroups: ['Personal Care Products'] },
      { ticker: 'KMB', industryGroups: ['Household Products'] },
    ],
  },
  {
    slug: 'defensive-consumer-brands',
    name: 'Defensive Consumer Brands',
    industryGroups: ['Food Products', 'Household Products', 'Beverages'],
    stocks: [
      { ticker: 'WMT', industryGroups: ['Food Products'] },
      { ticker: 'COST', industryGroups: ['Food Products'] },
      { ticker: 'PG', industryGroups: ['Household Products'] },
    ],
  },
];

const HEALTHCARE_THEMES: CuratedTheme[] = [
  {
    slug: 'biotech-innovation',
    name: 'Biotech Innovation',
    industryGroups: ['Biotechnology', 'Life Sciences Tools & Services'],
    stocks: [
      { ticker: 'MRNA', industryGroups: ['Biotechnology'] },
      { ticker: 'VRTX', industryGroups: ['Biotechnology'] },
      { ticker: 'REGN', industryGroups: ['Biotechnology'] },
    ],
  },
  {
    slug: 'pharmaceuticals',
    name: 'Pharmaceuticals',
    industryGroups: ['Pharmaceuticals', 'Biotechnology'],
    stocks: [
      { ticker: 'LLY', industryGroups: ['Pharmaceuticals'] },
      { ticker: 'JNJ', industryGroups: ['Pharmaceuticals'] },
      { ticker: 'PFE', industryGroups: ['Pharmaceuticals'] },
      { ticker: 'MRK', industryGroups: ['Pharmaceuticals'] },
    ],
  },
  {
    slug: 'medical-devices',
    name: 'Medical Devices',
    industryGroups: ['Health Care Equipment', 'Medical Devices'],
    stocks: [
      { ticker: 'ISRG', industryGroups: ['Medical Devices'] },
      { ticker: 'MDT', industryGroups: ['Medical Devices'] },
      { ticker: 'SYK', industryGroups: ['Health Care Equipment', 'Medical Devices'] },
    ],
  },
];

const FINANCIALS_THEMES: CuratedTheme[] = [
  {
    slug: 'banks',
    name: 'Banks',
    industryGroups: ['Banks', 'Consumer Finance'],
    stocks: [
      { ticker: 'JPM', industryGroups: ['Banks'] },
      { ticker: 'BAC', industryGroups: ['Banks'] },
      { ticker: 'WFC', industryGroups: ['Banks'] },
    ],
  },
  {
    slug: 'fintech-payments',
    name: 'Fintech & Payments',
    industryGroups: ['Transaction & Payment Processing', 'Consumer Finance'],
    stocks: [
      { ticker: 'PYPL', industryGroups: ['Consumer Finance'] },
      { ticker: 'SQ', industryGroups: ['Consumer Finance'] },
      { ticker: 'V', industryGroups: ['Transaction & Payment Processing'] },
      { ticker: 'MA', industryGroups: ['Transaction & Payment Processing'] },
    ],
  },
  {
    slug: 'insurance-asset-management',
    name: 'Insurance & Asset Management',
    industryGroups: ['Insurance', 'Capital Markets'],
    stocks: [
      { ticker: 'BRK.B', industryGroups: ['Insurance'] },
      { ticker: 'BLK', industryGroups: ['Capital Markets'] },
      { ticker: 'AXP', industryGroups: ['Capital Markets'] },
    ],
  },
];

const INDUSTRIALS_THEMES: CuratedTheme[] = [
  {
    slug: 'defense-aerospace',
    name: 'Defense & Aerospace',
    industryGroups: ['Aerospace & Defense'],
    stocks: [
      { ticker: 'LMT', industryGroups: ['Aerospace & Defense'] },
      { ticker: 'RTX', industryGroups: ['Aerospace & Defense'] },
      { ticker: 'NOC', industryGroups: ['Aerospace & Defense'] },
      { ticker: 'BA', industryGroups: ['Aerospace & Defense'] },
    ],
  },
  {
    slug: 'robotics-automation',
    name: 'Robotics & Automation',
    industryGroups: ['Machinery', 'Electrical Equipment'],
    stocks: [
      { ticker: 'ROK', industryGroups: ['Machinery'] },
      { ticker: 'HON', industryGroups: ['Electrical Equipment'] },
      { ticker: 'ABB', industryGroups: ['Electrical Equipment'] },
    ],
  },
  {
    slug: 'infrastructure-transport',
    name: 'Infrastructure & Transport',
    industryGroups: ['Construction & Engineering', 'Transportation'],
    stocks: [
      { ticker: 'CAT', industryGroups: ['Construction & Engineering'] },
      { ticker: 'UNP', industryGroups: ['Transportation'] },
      { ticker: 'UPS', industryGroups: ['Transportation'] },
    ],
  },
];

const ENERGY_THEMES: CuratedTheme[] = [
  {
    slug: 'oil-gas',
    name: 'Oil & Gas',
    industryGroups: ['Oil, Gas & Consumable Fuels', 'Energy Equipment & Services'],
    stocks: [
      { ticker: 'XOM', industryGroups: ['Oil, Gas & Consumable Fuels'] },
      { ticker: 'CVX', industryGroups: ['Oil, Gas & Consumable Fuels'] },
      { ticker: 'COP', industryGroups: ['Oil, Gas & Consumable Fuels'] },
    ],
  },
  {
    slug: 'clean-energy',
    name: 'Clean Energy',
    industryGroups: ['Renewable Electricity', 'Electrical Equipment'],
    stocks: [
      { ticker: 'NEE', industryGroups: ['Renewable Electricity'] },
      { ticker: 'ENPH', industryGroups: ['Electrical Equipment'] },
      { ticker: 'FSLR', industryGroups: ['Electrical Equipment'] },
    ],
  },
  {
    slug: 'nuclear-power',
    name: 'Nuclear & Power',
    industryGroups: ['Utilities', 'Electrical Equipment'],
    stocks: [
      { ticker: 'CEG', industryGroups: ['Utilities'] },
      { ticker: 'DUK', industryGroups: ['Utilities'] },
      { ticker: 'SO', industryGroups: ['Utilities'] },
    ],
  },
];

const REAL_ESTATE_UTILITIES_THEMES: CuratedTheme[] = [
  {
    slug: 'reits',
    name: 'REITs',
    industryGroups: ['Commercial REITs', 'Residential REITs', 'Industrial REITs'],
    stocks: [
      { ticker: 'PLD', industryGroups: ['Industrial REITs'] },
      { ticker: 'O', industryGroups: ['Commercial REITs'] },
      { ticker: 'SPG', industryGroups: ['Commercial REITs'] },
    ],
  },
  {
    slug: 'data-center-infrastructure',
    name: 'Data Center Infrastructure',
    industryGroups: ['Specialized REITs', 'Data Center Infrastructure'],
    stocks: [
      { ticker: 'EQIX', industryGroups: ['Specialized REITs', 'Data Center Infrastructure'] },
      { ticker: 'DLR', industryGroups: ['Specialized REITs', 'Data Center Infrastructure'] },
      { ticker: 'AMT', industryGroups: ['Specialized REITs'] },
    ],
  },
  {
    slug: 'stable-utilities',
    name: 'Stable Utilities',
    industryGroups: ['Electric Utilities', 'Gas Utilities', 'Water Utilities'],
    stocks: [
      { ticker: 'NEE', industryGroups: ['Electric Utilities'] },
      { ticker: 'DUK', industryGroups: ['Gas Utilities'] },
      { ticker: 'SO', industryGroups: ['Electric Utilities'] },
    ],
  },
];

export const CURATED_SECTORS: CuratedSector[] = [
  {
    slug: 'information-technology',
    name: 'Information Technology',
    industryGroups: uniqueGroups(INFORMATION_TECHNOLOGY_THEMES),
    themes: INFORMATION_TECHNOLOGY_THEMES,
  },
  {
    slug: 'semiconductors',
    name: 'Semiconductors',
    industryGroups: uniqueGroups(SEMICONDUCTOR_THEMES),
    themes: SEMICONDUCTOR_THEMES,
  },
  {
    slug: 'communication-services',
    name: 'Communication Services',
    industryGroups: uniqueGroups(COMMUNICATION_SERVICES_THEMES),
    themes: COMMUNICATION_SERVICES_THEMES,
  },
  {
    slug: 'consumer-discretionary',
    name: 'Consumer Discretionary',
    industryGroups: uniqueGroups(CONSUMER_DISCRETIONARY_THEMES),
    themes: CONSUMER_DISCRETIONARY_THEMES,
  },
  {
    slug: 'consumer-staples',
    name: 'Consumer Staples',
    industryGroups: uniqueGroups(CONSUMER_STAPLES_THEMES),
    themes: CONSUMER_STAPLES_THEMES,
  },
  {
    slug: 'healthcare',
    name: 'Healthcare',
    industryGroups: uniqueGroups(HEALTHCARE_THEMES),
    themes: HEALTHCARE_THEMES,
  },
  {
    slug: 'financials',
    name: 'Financials',
    industryGroups: uniqueGroups(FINANCIALS_THEMES),
    themes: FINANCIALS_THEMES,
  },
  {
    slug: 'industrials',
    name: 'Industrials',
    industryGroups: uniqueGroups(INDUSTRIALS_THEMES),
    themes: INDUSTRIALS_THEMES,
  },
  {
    slug: 'energy',
    name: 'Energy',
    industryGroups: uniqueGroups(ENERGY_THEMES),
    themes: ENERGY_THEMES,
  },
  {
    slug: 'real-estate-utilities',
    name: 'Real Estate & Utilities',
    industryGroups: uniqueGroups(REAL_ESTATE_UTILITIES_THEMES),
    themes: REAL_ESTATE_UTILITIES_THEMES,
  },
];

export function getCuratedSectorBySlug(slug: string) {
  return CURATED_SECTORS.find((sector) => sector.slug === slug);
}

export function getCuratedThemeBySlug(sectorSlug: string, themeSlug: string) {
  return getCuratedSectorBySlug(sectorSlug)?.themes.find((theme) => theme.slug === themeSlug);
}
