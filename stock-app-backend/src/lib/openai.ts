import OpenAI from 'openai';

/*
 * OpenAI client configured with the API key from the environment.  The
 * Responses API is the recommended way to generate chat completions and
 * plain‑English explanations.  See https://developers.openai.com/api/docs
 * for details.
 */

const apiKey = process.env.OPENAI_API_KEY;

if (!apiKey) {
  throw new Error('OPENAI_API_KEY environment variable not set');
}

const openai = new OpenAI({ apiKey });

export default openai;
