import { NextResponse } from 'next/server';
import { buildStockWhyItMatters } from '../../../../../lib/explanations/why-it-matters';
import { getBasicStockSummary } from '../../../../../services/stocks.service';
import {
  isTraditionalChinese,
  normalizeAppLanguage,
} from '../../../../../lib/i18n/app-language';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ ticker: string }> }
) {
  const { ticker } = await params;
  const symbol = ticker.toUpperCase();
  const { searchParams } = new URL(request.url);
  const language = normalizeAppLanguage(searchParams.get('language'));

  try {
    const summary = await getBasicStockSummary(ticker, language);
    return NextResponse.json(summary);
  } catch (e: any) {
    console.warn(`Basic stock detail route fell back to a partial response for ${symbol}:`, e);

    return NextResponse.json({
      ticker: symbol,
      name: symbol,
      logoUrl: undefined,
      price: 0,
      changePercent: 0,
      dailyChangePercent: 0,
      monthlyChangePercent: null,
      yearlyChangePercent: null,
      sector: isTraditionalChinese(language) ? '未知' : 'Unknown',
      industry: isTraditionalChinese(language) ? '未知' : 'Unknown',
      companyDescription: isTraditionalChinese(language)
        ? '主要從事特定商業或服務業務。'
        : 'Operates a specific commercial or service business.',
      quickTakeaway: isTraditionalChinese(language)
        ? '目前走勢較平衡，仍要看後續是否有更清楚方向。'
        : 'The setup looks balanced for now, and it still needs a clearer next move.',
      trend: 'mixed',
      strength: 1,
      risk: 2,
      momentum: 'mixed',
      whyItMattersBlock: buildStockWhyItMatters(
        {
          name: symbol,
          sector: isTraditionalChinese(language) ? '未知板塊' : 'Unknown sector',
          industry: isTraditionalChinese(language) ? '未知行業' : 'Unknown industry',
          trend: 'mixed',
          momentum: 'mixed',
          risk: 2,
        },
        language
      ),
      isCurated: false,
      limitedData: true,
      partial: true,
    });
  }
}
