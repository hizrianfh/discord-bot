import { Client, Events, GatewayIntentBits, type Message } from 'discord.js';
import type { AskProcessor } from '../app/processAsk';
import { logEvent } from '../logger';

const DISCORD_SAFE_MESSAGE_LIMIT = 1900;

export async function startDiscordBot(input: {
  token: string;
  processor: AskProcessor;
  channelContextMessages: number;
}): Promise<void> {
  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent
    ]
  });

  client.once(Events.ClientReady, (readyClient) => {
    logEvent('discord_ready', {
      userTag: readyClient.user.tag,
      mode: 'mention-only'
    });
  });

  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot) {
      return;
    }

    const botUserId = client.user?.id;
    if (!botUserId) {
      return;
    }

    if (!message.mentions.users.has(botUserId)) {
      return;
    }

    await handleMentionMessage({
      message,
      botUserId,
      processor: input.processor,
      channelContextMessages: input.channelContextMessages
    });
  });

  await client.login(input.token);
}

export function extractMentionPrompt(content: string, botUserId: string): string | null {
  const mentionPattern = new RegExp(`<@!?${botUserId}>`, 'g');
  const cleaned = content.replace(mentionPattern, '').replace(/\s+/g, ' ').trim();
  return cleaned.length > 0 ? cleaned : null;
}

export function buildChannelContextLines(
  entries: Array<{ authorTag: string; content: string }>
): string[] {
  return entries
    .map((entry) => ({
      authorTag: entry.authorTag.trim(),
      content: entry.content.trim()
    }))
    .filter((entry) => entry.authorTag.length > 0 && entry.content.length > 0)
    .map((entry) => `${entry.authorTag}: ${entry.content}`);
}

export function buildNoPromptReply(): string {
  return 'Mention gua sekalian pertanyaan lu. Contoh: `@bot jelasin closure di JavaScript`';
}

export function splitDiscordReply(text: string, maxLength = DISCORD_SAFE_MESSAGE_LIMIT): string[] {
  const normalized = text.trim();
  if (normalized.length === 0) {
    return ['...'];
  }

  const chunks: string[] = [];
  let cursor = 0;

  while (cursor < normalized.length) {
    let end = Math.min(cursor + maxLength, normalized.length);

    if (end < normalized.length) {
      const breakByNewline = normalized.lastIndexOf('\n', end);
      const breakBySpace = normalized.lastIndexOf(' ', end);
      const breakPoint = Math.max(breakByNewline, breakBySpace);

      if (breakPoint > cursor + Math.floor(maxLength / 2)) {
        end = breakPoint;
      }
    }

    let chunk = normalized.slice(cursor, end).trim();
    if (chunk.length === 0) {
      end = Math.min(cursor + maxLength, normalized.length);
      chunk = normalized.slice(cursor, end).trim();
    }

    if (chunk.length > 0) {
      chunks.push(chunk);
    }

    cursor = end;
    while (cursor < normalized.length && [' ', '\n', '\t'].includes(normalized[cursor] ?? '')) {
      cursor += 1;
    }
  }

  return chunks.length > 0 ? chunks : ['...'];
}

async function handleMentionMessage(input: {
  message: Message;
  botUserId: string;
  processor: AskProcessor;
  channelContextMessages: number;
}): Promise<void> {
  const started = Date.now();
  const prompt = extractMentionPrompt(input.message.content, input.botUserId);

  if (!prompt) {
    await input.message.reply(buildNoPromptReply());
    return;
  }

  try {
    const channelContextLines = await fetchChannelContextLines(
      input.message,
      input.channelContextMessages,
      prompt,
      input.botUserId
    );

    const response = await input.processor.handle({
      guildId: input.message.guildId ?? 'dm',
      channelId: input.message.channelId,
      userId: input.message.author.id,
      prompt,
      channelContextLines
    });

    await sendReplyInChunks(input.message, response.reply);

    logEvent('mention_ask_success', {
      guildId: input.message.guildId,
      channelId: input.message.channelId,
      userId: input.message.author.id,
      latencyMs: Date.now() - started,
      contextMessages: channelContextLines.length
    });
  } catch (error) {
    await input.message.reply('Server lagi choke. Ulang dikit lagi, jangan AFK.');

    logEvent('mention_ask_error', {
      guildId: input.message.guildId,
      channelId: input.message.channelId,
      userId: input.message.author.id,
      latencyMs: Date.now() - started,
      error: error instanceof Error ? error.message : 'unknown'
    });
  }
}

async function fetchChannelContextLines(
  message: Message,
  limit: number,
  normalizedPrompt: string,
  botUserId: string
): Promise<string[]> {
  const safeLimit = Math.min(100, Math.max(0, limit));
  if (safeLimit === 0) {
    return [];
  }

  const fetched = await message.channel.messages.fetch({ limit: safeLimit });
  const ordered = Array.from(fetched.values()).sort(
    (a, b) => a.createdTimestamp - b.createdTimestamp
  );

  return buildChannelContextLines(
    ordered.map((item) => {
      const rawContent =
        item.id === message.id
          ? extractMentionPrompt(item.content, botUserId) ?? normalizedPrompt
          : item.content;

      return {
        authorTag: item.author.username,
        content: rawContent
      };
    })
  );
}

async function sendReplyInChunks(message: Message, text: string): Promise<void> {
  const chunks = splitDiscordReply(text);
  await message.reply(chunks[0] ?? '...');

  for (const chunk of chunks.slice(1)) {
    await message.reply(chunk);
  }
}
