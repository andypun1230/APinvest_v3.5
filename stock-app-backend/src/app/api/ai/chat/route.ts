import { NextResponse } from 'next/server';
import openai from '../../../../lib/openai';
import { appChatPrompt } from '../../../../prompts';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { question, stockTicker, theme, history } = body;

    const contextLines: string[] = [];

    if (stockTicker) {
      contextLines.push(`Current stock context: ${stockTicker}`);
    }

    if (theme) {
      contextLines.push(`Current theme context: ${theme}`);
    }

    const contextText = contextLines.length
      ? `\n\nApp context:\n${contextLines.join('\n')}`
      : '';

    // Build messages
    const messages: { role: string; content: string }[] = [
      {
        role: 'system',
        content: appChatPrompt,
      },
    ];

    // Add history safely
    if (Array.isArray(history)) {
      for (const msg of history.slice(-6)) {
        if (msg?.role && msg?.text) {
          messages.push({
            role: msg.role,
            content: msg.text,
          });
        }
      }
    }

    // Add user question
    messages.push({
      role: 'user',
      content: `${question}${contextText}`,
    });

    // ✅ NEW: Use Responses API (stable)
    const response = await openai.responses.create({
      model: 'gpt-4o-mini',
      input: messages.map((m) => ({
        role: m.role,
        content: m.content,
      })),
      max_output_tokens: 420,
    });

    // ✅ SAFE parsing
    const text = response.output_text || "No response generated.";

    return NextResponse.json({ text });

  } catch (e: any) {
    // ✅ IMPORTANT: show full error in Render logs
    console.error("CHAT ERROR FULL:", e);

    return NextResponse.json(
      { error: e?.message || "Unknown error" },
      { status: 500 }
    );
  }
}