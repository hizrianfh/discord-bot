import { buildSystemPrompt } from '../persona/prompt';
import { createRateLimiter } from '../rateLimit/rateLimiter';
import { analyzePrompt } from '../safety/check';
import type { AskModel, ChatMessage } from '../types/chat';
import type { ContextKey, MemoryStore } from '../memory/store';

export type AskRequest = ContextKey & {
  prompt: string;
  channelContextLines?: string[];
};

export type AskProcessor = {
  handle: (input: AskRequest) => Promise<{ reply: string }>;
};

export function createAskProcessor(input: {
  store: MemoryStore;
  askModel: AskModel;
  limitPerMinute: number;
  nowMs?: () => number;
}): AskProcessor {
  const limiter = createRateLimiter({
    limitPerMinute: input.limitPerMinute,
    nowMs: input.nowMs
  });

  return {
    async handle(request: AskRequest): Promise<{ reply: string }> {
      const key = `${request.guildId}:${request.userId}`;
      const rateResult = limiter.allow(key);
      if (!rateResult.allowed) {
        const waitSeconds = Math.ceil((rateResult.retryAfterMs ?? 0) / 1000);
        return {
          reply: `Woi spammer, cooldown dulu ${waitSeconds}s. Habis itu baru nanya lagi.`
        };
      }

      const safety = analyzePrompt(request.prompt);
      if (!safety.allowed) {
        return {
          reply: `Gua tolak. ${safety.reason} Main bersih lah, bro. Tanya hal coding yang aman aja.`
        };
      }

      const context = input.store.getContext(request);
      const messages: ChatMessage[] = [
        {
          role: 'system',
          content: buildSystemPrompt()
        }
      ];

      if (context.summary.trim().length > 0) {
        messages.push({
          role: 'system',
          content: `Ringkasan memori percakapan:\n${context.summary}`
        });
      }

      if ((request.channelContextLines ?? []).length > 0) {
        messages.push({
          role: 'system',
          content: `Konteks channel terbaru:\n${request.channelContextLines?.join('\n')}`
        });
      }

      messages.push(
        ...context.recent.map((message) => ({
          role: message.role,
          content: message.content
        }))
      );

      messages.push({ role: 'user', content: request.prompt });

      try {
        const answer = await input.askModel({ messages });

        input.store.appendMessage({
          guildId: request.guildId,
          channelId: request.channelId,
          userId: request.userId,
          role: 'user',
          content: request.prompt
        });

        input.store.appendMessage({
          guildId: request.guildId,
          channelId: request.channelId,
          userId: request.userId,
          role: 'assistant',
          content: answer
        });

        return { reply: answer };
      } catch {
        return {
          reply: 'API lagi ngelag parah. Coba retry bentar lagi, jangan tilt dulu.'
        };
      }
    }
  };
}
