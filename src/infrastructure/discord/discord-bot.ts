import { once } from "node:events";

import {
  Client,
  Events,
  GatewayIntentBits,
  MessageFlags,
  REST,
  Routes,
  type ChatInputCommandInteraction,
  type Interaction,
  type ModalSubmitInteraction
} from "discord.js";
import type { ButtonInteraction } from "discord.js";

import type { LoggerPort } from "../../application/ports/logger.port";
import type { AppConfig } from "../../core/config/app-config";
import type { DiscordButtonHandlerRegistry } from "./discord-button-handler-registry";
import type { DiscordCommandRegistry } from "./discord-command-registry";
import type { DiscordModalHandlerRegistry } from "./discord-modal-handler-registry";

export class DiscordBot {
  private readonly client = new Client({
    intents: [GatewayIntentBits.Guilds]
  });

  private readonly rest: REST;

  public constructor(
    private readonly config: AppConfig,
    private readonly logger: LoggerPort,
    private readonly commandRegistry: DiscordCommandRegistry,
    private readonly buttonHandlerRegistry: DiscordButtonHandlerRegistry,
    private readonly modalHandlerRegistry: DiscordModalHandlerRegistry
  ) {
    this.rest = new REST({ version: "10" }).setToken(this.config.discord.token);
    this.registerEventHandlers();
  }

  public async start(): Promise<void> {
    await this.client.login(this.config.discord.token);

    const readyClient = this.client.isReady()
      ? this.client
      : (await once(this.client, Events.ClientReady))[0];

    await this.syncGuildCommands(readyClient.application.id);
  }

  public async stop(): Promise<void> {
    this.client.destroy();
  }

  private registerEventHandlers(): void {
    this.client.once(Events.ClientReady, async (client) => {
      this.logger.info("Discord bot connected", {
        userTag: client.user.tag,
        configuredGuildId: this.config.discord.guildId
      });

      const connectedGuildIds = client.guilds.cache.map((guild) => guild.id);
      const unexpectedGuildIds = connectedGuildIds.filter(
        (guildId) => guildId !== this.config.discord.guildId
      );

      if (unexpectedGuildIds.length > 0) {
        this.logger.warn("Bot is connected to unexpected guilds", {
          unexpectedGuildIds
        });
      }
    });

    this.client.on(Events.InteractionCreate, async (interaction) => {
      await this.handleInteraction(interaction);
    });
  }

  private async syncGuildCommands(applicationId: string): Promise<void> {
    await this.rest.put(
      Routes.applicationGuildCommands(
        applicationId,
        this.config.discord.guildId
      ),
      {
        body: this.commandRegistry.toJSON()
      }
    );

    this.logger.info("Guild slash commands synced", {
      guildId: this.config.discord.guildId,
      commandCount: this.commandRegistry.size()
    });
  }

  private async handleInteraction(interaction: Interaction): Promise<void> {
    if (interaction.guildId !== this.config.discord.guildId) {
      if (interaction.isRepliable()) {
        await interaction.reply({
          content: "This bot is locked to a different guild.",
          flags: MessageFlags.Ephemeral
        });
      }

      this.logger.warn("Rejected interaction from unexpected guild", {
        guildId: interaction.guildId,
        interactionName: interaction.isChatInputCommand()
          ? interaction.commandName
          : interaction.isButton() || interaction.isModalSubmit()
            ? interaction.customId
            : String(interaction.type)
      });
      return;
    }

    if (interaction.isChatInputCommand()) {
      await this.handleChatInputCommand(interaction);
      return;
    }

    if (interaction.isButton()) {
      await this.handleButtonInteraction(interaction);
      return;
    }

    if (interaction.isModalSubmit()) {
      await this.handleModalSubmitInteraction(interaction);
    }
  }

  private async handleChatInputCommand(
    interaction: ChatInputCommandInteraction
  ): Promise<void> {
    const command = this.commandRegistry.get(interaction.commandName);
    if (!command) {
      this.logger.warn("Received an unknown command interaction", {
        commandName: interaction.commandName
      });

      await interaction.reply({
        content: "This command is not registered in the running bot instance.",
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    const commandLogger = this.logger.child({
      commandName: interaction.commandName,
      guildId: interaction.guildId,
      userId: interaction.user.id
    });

    try {
      await command.execute({
        interaction,
        logger: commandLogger
      });
    } catch (error) {
      commandLogger.error("Command execution failed", {
        error: error instanceof Error ? error.message : String(error)
      });

      if (interaction.deferred || interaction.replied) {
        await interaction.editReply({
          content: "An unexpected error occurred while handling this command."
        });
        return;
      }

      await interaction.reply({
        content: "An unexpected error occurred while handling this command.",
        flags: MessageFlags.Ephemeral
      });
    }
  }

  private async handleButtonInteraction(
    interaction: ButtonInteraction
  ): Promise<void> {
    const handler = this.buttonHandlerRegistry.get(interaction.customId);
    if (!handler) {
      this.logger.warn("Received an unknown button interaction", {
        customId: interaction.customId
      });

      await interaction.reply({
        content: "This action is no longer available.",
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    const buttonLogger = this.logger.child({
      customId: interaction.customId,
      guildId: interaction.guildId,
      userId: interaction.user.id
    });

    try {
      await handler.execute({
        interaction,
        logger: buttonLogger
      });
    } catch (error) {
      buttonLogger.error("Button execution failed", {
        error: error instanceof Error ? error.message : String(error)
      });

      if (interaction.deferred || interaction.replied) {
        await interaction.followUp({
          content: "An unexpected error occurred while handling this action.",
          flags: MessageFlags.Ephemeral
        });
        return;
      }

      await interaction.reply({
        content: "An unexpected error occurred while handling this action.",
        flags: MessageFlags.Ephemeral
      });
    }
  }

  private async handleModalSubmitInteraction(
    interaction: ModalSubmitInteraction
  ): Promise<void> {
    const handler = this.modalHandlerRegistry.get(interaction.customId);
    if (!handler) {
      this.logger.warn("Received an unknown modal interaction", {
        customId: interaction.customId
      });

      await interaction.reply({
        content: "This form is no longer available.",
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    const modalLogger = this.logger.child({
      customId: interaction.customId,
      guildId: interaction.guildId,
      userId: interaction.user.id
    });

    try {
      await handler.execute({
        interaction,
        logger: modalLogger
      });
    } catch (error) {
      modalLogger.error("Modal execution failed", {
        error: error instanceof Error ? error.message : String(error)
      });

      if (interaction.deferred || interaction.replied) {
        await interaction.followUp({
          content: "An unexpected error occurred while handling this form.",
          flags: MessageFlags.Ephemeral
        });
        return;
      }

      await interaction.reply({
        content: "An unexpected error occurred while handling this form.",
        flags: MessageFlags.Ephemeral
      });
    }
  }
}
