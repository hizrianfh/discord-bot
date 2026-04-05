import Database from 'better-sqlite3';

export type StoredRole = 'user' | 'assistant';

export type ContextKey = {
  guildId: string;
  channelId: string;
  userId: string;
};

export type AppendMessageInput = ContextKey & {
  role: StoredRole;
  content: string;
};

export type MemoryContext = {
  summary: string;
  recent: Array<{ role: StoredRole; content: string }>;
};

export type MemoryStore = {
  appendMessage: (input: AppendMessageInput) => void;
  getContext: (key: ContextKey) => MemoryContext;
  close: () => void;
};

const MAX_RECENT_MESSAGES = 20;
const MAX_SUMMARY_CHARS = 4_000;

export function createMemoryStore(dbPath: string): MemoryStore {
  const db = new Database(dbPath);

  db.exec(`
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      channel_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS memory_summaries (
      guild_id TEXT NOT NULL,
      channel_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      summary TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (guild_id, channel_id, user_id)
    );

    CREATE INDEX IF NOT EXISTS idx_messages_context_created
      ON messages (guild_id, channel_id, user_id, created_at);
  `);

  const insertMessage = db.prepare(`
    INSERT INTO messages (guild_id, channel_id, user_id, role, content)
    VALUES (@guild_id, @channel_id, @user_id, @role, @content)
  `);

  const selectOverflowRows = db.prepare(`
    SELECT id, role, content
    FROM messages
    WHERE guild_id = ?
      AND channel_id = ?
      AND user_id = ?
      AND id NOT IN (
        SELECT id
        FROM messages
        WHERE guild_id = ?
          AND channel_id = ?
          AND user_id = ?
        ORDER BY id DESC
        LIMIT ${MAX_RECENT_MESSAGES}
      )
    ORDER BY id ASC
  `);

  const deleteOverflowRows = db.prepare(`
    DELETE FROM messages
    WHERE id IN (
      SELECT id
      FROM messages
      WHERE guild_id = ?
        AND channel_id = ?
        AND user_id = ?
        AND id NOT IN (
          SELECT id
          FROM messages
          WHERE guild_id = ?
            AND channel_id = ?
            AND user_id = ?
          ORDER BY id DESC
          LIMIT ${MAX_RECENT_MESSAGES}
        )
    )
  `);

  const selectSummary = db.prepare(`
    SELECT summary
    FROM memory_summaries
    WHERE guild_id = ? AND channel_id = ? AND user_id = ?
  `);

  const upsertSummary = db.prepare(`
    INSERT INTO memory_summaries (guild_id, channel_id, user_id, summary, updated_at)
    VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(guild_id, channel_id, user_id)
    DO UPDATE SET summary = excluded.summary, updated_at = CURRENT_TIMESTAMP
  `);

  const selectRecent = db.prepare(`
    SELECT role, content
    FROM messages
    WHERE guild_id = ? AND channel_id = ? AND user_id = ?
    ORDER BY id ASC
  `);

  const appendTransaction = db.transaction((input: AppendMessageInput) => {
    insertMessage.run({
      guild_id: input.guildId,
      channel_id: input.channelId,
      user_id: input.userId,
      role: input.role,
      content: input.content
    });

    const rows = selectOverflowRows.all(
      input.guildId,
      input.channelId,
      input.userId,
      input.guildId,
      input.channelId,
      input.userId
    ) as Array<{ id: number; role: StoredRole; content: string }>;

    if (rows.length === 0) {
      return;
    }

    const existingSummaryRow = selectSummary.get(
      input.guildId,
      input.channelId,
      input.userId
    ) as { summary?: string } | undefined;

    const newChunk = rows
      .map((row) => `${row.role}: ${row.content}`)
      .join('\n');

    const mergedSummary = clipSummary(
      [existingSummaryRow?.summary ?? '', newChunk].filter(Boolean).join('\n')
    );

    upsertSummary.run(input.guildId, input.channelId, input.userId, mergedSummary);

    deleteOverflowRows.run(
      input.guildId,
      input.channelId,
      input.userId,
      input.guildId,
      input.channelId,
      input.userId
    );
  });

  return {
    appendMessage(input: AppendMessageInput): void {
      appendTransaction(input);
    },

    getContext(key: ContextKey): MemoryContext {
      const summaryRow = selectSummary.get(
        key.guildId,
        key.channelId,
        key.userId
      ) as { summary?: string } | undefined;

      const recentRows = selectRecent.all(
        key.guildId,
        key.channelId,
        key.userId
      ) as Array<{ role: StoredRole; content: string }>;

      return {
        summary: summaryRow?.summary ?? '',
        recent: recentRows
      };
    },

    close(): void {
      db.close();
    }
  };
}

function clipSummary(summary: string): string {
  if (summary.length <= MAX_SUMMARY_CHARS) {
    return summary;
  }

  return summary.slice(summary.length - MAX_SUMMARY_CHARS);
}
