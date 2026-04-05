import 'dotenv/config';
import { REST, Routes } from 'discord.js';
import { loadRegisterConfig } from '../config';
import { logEvent } from '../logger';

async function main(): Promise<void> {
  const config = loadRegisterConfig();
  const rest = new REST({ version: '10' }).setToken(config.DISCORD_TOKEN);

  await rest.put(
    Routes.applicationGuildCommands(config.DISCORD_CLIENT_ID, config.DISCORD_GUILD_ID),
    {
      body: []
    }
  );

  logEvent('register_commands_done', {
    guildId: config.DISCORD_GUILD_ID,
    commands: [],
    mode: 'mention-only'
  });
}

main().catch((error) => {
  logEvent('register_commands_failed', {
    error: error instanceof Error ? error.message : 'unknown'
  });
  process.exit(1);
});
