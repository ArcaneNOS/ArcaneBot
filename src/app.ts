import { createHelpCommand } from "./commands/help";
import { pingCommand } from "./commands/ping";
import { serverCommand } from "./commands/server";
import type { AppConfig } from "./config";
import { DiscordBot } from "./discord/bot";
import { InteractionRegistry } from "./discord/registry";
import { PinoLogger } from "./logger";
import { TicketService } from "./tickets/channels";
import { createCloseButtons } from "./tickets/close";
import { TicketCommand } from "./tickets/command";
import {
  OpenTicketButtonHandler,
  SubmitTicketOpenModalHandler
} from "./tickets/open";

export function createBot(config: AppConfig): DiscordBot {
  const logger = PinoLogger.create(config);
  const tickets = new TicketService(config.tickets, logger);
  const help = createHelpCommand(() => registry.toCatalog());
  const registry: InteractionRegistry = new InteractionRegistry(
    [pingCommand, serverCommand, help, new TicketCommand(tickets)],
    [new OpenTicketButtonHandler(tickets), ...createCloseButtons(tickets)],
    [new SubmitTicketOpenModalHandler(tickets)]
  );
  return new DiscordBot(config, logger, registry);
}
