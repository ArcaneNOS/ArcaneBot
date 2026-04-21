import { BuildHelpTextUseCase } from "../application/use-cases/help/build-help-text.use-case";
import { BuildPingResponseUseCase } from "../application/use-cases/ping/build-ping-response.use-case";
import { BuildGuildOverviewUseCase } from "../application/use-cases/server/build-guild-overview.use-case";
import type { CommandCatalogItem } from "../domain/commands/command-catalog-item";
import type { AppConfig } from "../core/config/app-config";
import { DiscordBot } from "../infrastructure/discord/discord-bot";
import { DiscordCommandRegistry } from "../infrastructure/discord/discord-command-registry";
import { PinoLogger } from "../infrastructure/logging/pino-logger";
import { HelpCommand } from "../presentation/commands/help.command";
import { PingCommand } from "../presentation/commands/ping.command";
import { ServerCommand } from "../presentation/commands/server.command";

export function createBot(config: AppConfig): DiscordBot {
  const logger = PinoLogger.create(config);
  const pingCommand = new PingCommand(new BuildPingResponseUseCase());
  const serverCommand = new ServerCommand(new BuildGuildOverviewUseCase());
  const commandCatalogState: { entries: ReadonlyArray<CommandCatalogItem> } = {
    entries: []
  };

  const helpCommand = new HelpCommand(
    new BuildHelpTextUseCase(() => commandCatalogState.entries)
  );

  const commandRegistry = new DiscordCommandRegistry([
    pingCommand,
    serverCommand,
    helpCommand
  ]);
  commandCatalogState.entries = commandRegistry.toCatalog();

  return new DiscordBot(config, logger, commandRegistry);
}
