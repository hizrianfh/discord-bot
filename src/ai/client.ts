import OpenAI from 'openai';
import type { AskModel } from '../types/chat';

export function createOpenAIAskModel(input: {
  baseURL: string;
  apiKey: string;
  model: string;
  timeoutMs?: number;
}): AskModel {
  const client = new OpenAI({
    apiKey: input.apiKey,
    baseURL: input.baseURL,
    timeout: input.timeoutMs ?? 120_000
  });

  return async ({ messages }) => {
    const completion = await client.chat.completions.create({
      model: input.model,
      messages: messages as Array<{ role: 'system' | 'user' | 'assistant'; content: string }>
    });

    const content = completion.choices[0]?.message?.content?.trim();
    if (!content) {
      throw new Error('Empty model response');
    }

    return content;
  };
}
