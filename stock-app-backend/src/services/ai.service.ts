import openai from '../lib/openai';
import {
  aiTakeawayPrompt,
  beginnerViewPrompt,
  whyMovedPrompt,
  compareStocksPrompt,
  discoverPrompt,
} from '../prompts';

/*
 * Functions that wrap calls to the OpenAI Responses API.  Each method
 * constructs the appropriate message array using the relevant prompt and
 * user input.  These functions return only the assistant's reply text.
 */


export async function generateSingleDiscoverExplanation({
  ticker,
  name,
  reason,
  risk,
  theme,
  industryGroups,
}: {
  ticker: string;
  name: string;
  reason: string;
  risk: string;
  theme: string;
  industryGroups: string[];
}) {
  const response = await openai.chat.completions.create({
    model: 'gpt-4-turbo',
    messages: [
      {
        role: 'system',
        content: `
You are a beginner-friendly stock educator inside an investing app.

Write a SHORT explanation (2–3 sentences max).

Rules:
- Focus only on the given stock
- Keep it simple and clear
- Mention what the company does and why it fits the theme
- Do NOT mention other stocks
- Do NOT give investment advice
- Do NOT use jargon
- Keep it under 40 words if possible
`,
      },
      {
        role: 'user',
        content: `
Ticker: ${ticker}
Name: ${name}
Theme: ${theme}
Industry groups: ${industryGroups.join(', ')}

Explain briefly why this stock is relevant.
`,
      },
    ],
    max_tokens: 80,
  });

  return response.choices[0]?.message?.content?.trim() || reason;
}
export async function explainStock(name: string, industry: string) {
  const response = await openai.chat.completions.create({
    model: 'gpt-4-turbo',
    messages: [
      { role: 'system', content: explainStockPrompt },
      {
        role: 'user',
        content: `Company: ${name}\nIndustry: ${industry}`,
      },
    ],
    max_tokens: 120,
  });
  return response.choices[0]?.message?.content?.trim() || '';
}

export async function explainWhyMoved(symbol: string, headlines: string[]) {
  const response = await openai.chat.completions.create({
    model: 'gpt-4-turbo',
    messages: [
      { role: 'system', content: whyMovedPrompt },
      {
        role: 'user',
        content: `Symbol: ${symbol}\nRecent news: ${headlines.join('; ')}`,
      },
    ],
    max_tokens: 60,
  });
  return response.choices[0]?.message?.content?.trim() || '';
}

export async function compareStocks(a: string, b: string, context: string) {
  const response = await openai.chat.completions.create({
    model: 'gpt-4-turbo',
    messages: [
      { role: 'system', content: compareStocksPrompt },
      { role: 'user', content: `Compare ${a} vs ${b}.  Context: ${context}` },
    ],
    max_tokens: 120,
  });
  return response.choices[0]?.message?.content?.trim() || '';
}

export async function discoverStockExplanations(stocks: string[], profile: string) {
  const response = await openai.chat.completions.create({
    model: 'gpt-4-turbo',
    messages: [
      { role: 'system', content: discoverPrompt },
      {
        role: 'user',
        content: `Stocks: ${stocks.join(', ')}\nProfile: ${profile}`,
      },
    ],
    max_tokens: 150,
  });
  return response.choices[0]?.message?.content?.trim() || '';
}

// General chat interface.  The context and previous conversation can be
// provided to support multi‑turn conversations.  For an MVP this simply
// forwards the user question to the model with a short system prompt.
export async function chatWithAI(question: string, context: string = '') {
  const systemPrompt =
    'You are a helpful stock assistant.  Answer in simple language and avoid financial advice.';
  const response = await openai.chat.completions.create({
    model: 'gpt-4-turbo',
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: context + question },
    ],
    max_tokens: 150,
  });
  return response.choices[0]?.message?.content?.trim() || '';
}
export async function generateAiTakeaway(name: string, industry: string) {
  const response = await openai.chat.completions.create({
    model: 'gpt-4-turbo',
    messages: [
      { role: 'system', content: aiTakeawayPrompt },
      {
        role: 'user',
        content: `Company: ${name}\nIndustry: ${industry}`,
      },
    ],
    max_tokens: 120,
  });

  return response.choices[0]?.message?.content?.trim() || '';
}

export async function generateBeginnerView(name: string, industry: string) {
  const response = await openai.chat.completions.create({
    model: 'gpt-4-turbo',
    messages: [
      { role: 'system', content: beginnerViewPrompt },
      {
        role: 'user',
        content: `Company: ${name}\nIndustry: ${industry}`,
      },
    ],
    max_tokens: 120,
  });

  return response.choices[0]?.message?.content?.trim() || '';
}