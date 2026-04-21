import { BuildHelpTextUseCase } from "../application/use-cases/help/build-help-text.use-case";
import { BuildPingResponseUseCase } from "../application/use-cases/ping/build-ping-response.use-case";
import { BuildGuildOverviewUseCase } from "../application/use-cases/server/build-guild-overview.use-case";
import { BuildTicketChannelNameUseCase } from "../application/use-cases/tickets/build-ticket-channel-name.use-case";
import { BuildTicketPanelViewUseCase } from "../application/use-cases/tickets/build-ticket-panel-view.use-case";
import { BuildTicketWelcomeViewUseCase } from "../application/use-cases/tickets/build-ticket-welcome-view.use-case";
import type { CommandCatalogItem } from "../domain/commands/command-catalog-item";
import type { AppConfig } from "../core/config/app-config";
import { DiscordBot } from "../infrastructure/discord/discord-bot";
import { DiscordButtonHandlerRegistry } from "../infrastructure/discord/discord-button-handler-registry";
import { DiscordCommandRegistry } from "../infrastructure/discord/discord-command-registry";
import { DiscordModalHandlerRegistry } from "../infrastructure/discord/discord-modal-handler-registry";
import { DiscordTicketService } from "../infrastructure/discord/discord-ticket-service";
import { PinoLogger } from "../infrastructure/logging/pino-logger";
import { CancelTicketCloseButtonHandler } from "../presentation/button-handlers/cancel-ticket-close.button";
import { ConfirmTicketCloseButtonHandler } from "../presentation/button-handlers/confirm-ticket-close.button";
import { OpenTicketButtonHandler } from "../presentation/button-handlers/open-ticket.button";
import { RequestTicketCloseButtonHandler } from "../presentation/button-handlers/request-ticket-close.button";
import { SubmitTicketOpenModalHandler } from "../presentation/modal-handlers/submit-ticket-open.modal";
import { HelpCommand } from "../presentation/commands/help.command";
import { PingCommand } from "../presentation/commands/ping.command";
import { ServerCommand } from "../presentation/commands/server.command";
import { TicketCommand } from "../presentation/commands/ticket.command";

export function createBot(config: AppConfig): DiscordBot {
  const logger = PinoLogger.create(config);
  const pingCommand = new PingCommand(new BuildPingResponseUseCase());
  const serverCommand = new ServerCommand(new BuildGuildOverviewUseCase());
  const ticketService = new DiscordTicketService(
    config,
    new BuildTicketChannelNameUseCase()
  );
  const ticketCommand = new TicketCommand(
    ticketService,
    new BuildTicketPanelViewUseCase()
  );
  const commandCatalogState: { entries: ReadonlyArray<CommandCatalogItem> } = {
    entries: []
  };

  const helpCommand = new HelpCommand(
    new BuildHelpTextUseCase(() => commandCatalogState.entries)
  );

  const commandRegistry = new DiscordCommandRegistry([
    pingCommand,
    serverCommand,
    helpCommand,
    ticketCommand
  ]);
  const buttonHandlerRegistry = new DiscordButtonHandlerRegistry([
    new OpenTicketButtonHandler(ticketService),
    new RequestTicketCloseButtonHandler(ticketService),
    new ConfirmTicketCloseButtonHandler(ticketService),
    new CancelTicketCloseButtonHandler()
  ]);
  const modalHandlerRegistry = new DiscordModalHandlerRegistry([
    new SubmitTicketOpenModalHandler(
      ticketService,
      new BuildTicketWelcomeViewUseCase()
    )
  ]);
  commandCatalogState.entries = commandRegistry.toCatalog();

  return new DiscordBot(
    config,
    logger,
    commandRegistry,
    buttonHandlerRegistry,
    modalHandlerRegistry
  );
}
