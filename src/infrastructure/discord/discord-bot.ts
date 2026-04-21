import { once } from "node:events";

import {
  Client,
  Events,
  GatewayIntentBits,
  REST,
  Routes,
  type Interaction
} from "discord.js";

import type { LoggerPort } from "../../application/ports/logger.port";
import type { AppConfig } from "../../core/config/app-config";
import type { DiscordCommandRegistry } from "./discord-command-registry";

export class DiscordBot {
  private readonly client = new Client({
    intents: [GatewayIntentBits.Guilds]
  });

  private readonly rest: REST;

  public constructor(
    private readonly config: AppConfig,
    private readonly logger: LoggerPort,
    private readonly commandRegistry: DiscordCommandRegistry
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
    if (!interaction.isChatInputCommand()) {
      return;
    }

    if (interaction.guildId !== this.config.discord.guildId) {
      if (interaction.isRepliable()) {
        await interaction.reply({
          content: "This bot is locked to a different guild.",
          ephemeral: true
        });
      }

      this.logger.warn("Rejected interaction from unexpected guild", {
        guildId: interaction.guildId,
        commandName: interaction.commandName
      });
      return;
    }

    const command = this.commandRegistry.get(interaction.commandName);
    if (!command) {
      this.logger.warn("Received an unknown command interaction", {
        commandName: interaction.commandName
      });

      await interaction.reply({
        content: "This command is not registered in the running bot instance.",
        ephemeral: true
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
        ephemeral: true
      });
    }
  }
}
