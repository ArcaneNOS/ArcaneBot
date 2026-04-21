import { once } from "node:events";

import {
  Client,
  Events,
  GatewayIntentBits,
  type GuildMember,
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
import {
  buildDiscordErrorContext,
  isDiscordApiErrorCode
} from "./discord-api-error";
import type { DiscordButtonHandlerRegistry } from "./discord-button-handler-registry";
import type { DiscordCommandRegistry } from "./discord-command-registry";
import type { DiscordModalHandlerRegistry } from "./discord-modal-handler-registry";

type ReplyOnlyInteraction = {
  reply(options: unknown): Promise<unknown>;
};

type ErrorRecoverableInteraction = ReplyOnlyInteraction & {
  readonly deferred: boolean;
  readonly replied: boolean;
  followUp(options: unknown): Promise<unknown>;
  editReply(options: unknown): Promise<unknown>;
};

interface GuildMemberRoleAssignmentJob {
  readonly key: string;
  readonly member: GuildMember;
  readonly logger: LoggerPort;
  readonly attempt: number;
}

export class DiscordBot {
  private static readonly guildMemberRoleAssignmentConcurrency = 5;

  private static readonly guildMemberRoleAssignmentMaxAttempts = 3;

  private static readonly guildMemberRoleAssignmentRetryBaseDelayMs = 250;

  private readonly client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers]
  });

  private readonly rest: REST;

  private readonly pendingGuildMemberRoleAssignments = new Set<string>();

  private readonly guildMemberRoleAssignmentQueue: GuildMemberRoleAssignmentJob[] =
    [];

  private readonly guildMemberRoleAssignmentRetryTimers = new Set<
    ReturnType<typeof setTimeout>
  >();

  private activeGuildMemberRoleAssignments = 0;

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
    for (const timer of this.guildMemberRoleAssignmentRetryTimers) {
      clearTimeout(timer);
    }

    this.guildMemberRoleAssignmentRetryTimers.clear();
    this.pendingGuildMemberRoleAssignments.clear();
    this.guildMemberRoleAssignmentQueue.length = 0;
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

    this.client.on(Events.Error, (error) => {
      this.logger.error(
        "Discord client emitted an error",
        buildDiscordErrorContext(error)
      );
    });

    this.client.on(Events.InteractionCreate, (interaction) => {
      void this.handleInteractionSafely(interaction);
    });

    this.client.on(Events.GuildMemberAdd, (member) => {
      void this.handleGuildMemberAddSafely(member);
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

  private async handleInteractionSafely(
    interaction: Interaction
  ): Promise<void> {
    try {
      await this.handleInteraction(interaction);
    } catch (error) {
      const interactionLogger = this.logger.child({
        interactionId: interaction.id,
        guildId: interaction.guildId,
        interactionName: interaction.isChatInputCommand()
          ? interaction.commandName
          : interaction.isButton() || interaction.isModalSubmit()
            ? interaction.customId
            : String(interaction.type),
        userId: interaction.user.id
      });

      interactionLogger.error(
        "Unhandled interaction failure",
        buildDiscordErrorContext(error)
      );

      if (interaction.isChatInputCommand()) {
        await this.trySendCommandErrorResponse(
          interaction,
          "An unexpected error occurred while handling this command.",
          interactionLogger
        );
        return;
      }

      if (interaction.isButton()) {
        await this.trySendButtonOrModalErrorResponse(
          interaction,
          "An unexpected error occurred while handling this action.",
          interactionLogger
        );
        return;
      }

      if (interaction.isModalSubmit()) {
        await this.trySendButtonOrModalErrorResponse(
          interaction,
          "An unexpected error occurred while handling this form.",
          interactionLogger
        );
        return;
      }

      if (interaction.isRepliable()) {
        await this.trySendInitialEphemeralReply(
          interaction,
          "An unexpected error occurred while handling this interaction.",
          interactionLogger,
          "Failed to send fallback interaction error response"
        );
      }
    }
  }

  private async handleGuildMemberAddSafely(member: GuildMember): Promise<void> {
    const memberLogger = this.logger.child({
      guildId: member.guild.id,
      userId: member.id,
      roleId: this.config.members.newMemberRoleId
    });

    this.enqueueGuildMemberRoleAssignment(member, memberLogger);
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

      await this.trySendCommandErrorResponse(
        interaction,
        "An unexpected error occurred while handling this command.",
        commandLogger
      );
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

      await this.trySendButtonOrModalErrorResponse(
        interaction,
        "An unexpected error occurred while handling this action.",
        buttonLogger
      );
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

      await this.trySendButtonOrModalErrorResponse(
        interaction,
        "An unexpected error occurred while handling this form.",
        modalLogger
      );
    }
  }

  private async handleGuildMemberAdd(
    member: GuildMember,
    logger: LoggerPort
  ): Promise<void> {
    if (member.guild.id !== this.config.discord.guildId) {
      logger.warn("Rejected new member event from unexpected guild", {
        guildId: member.guild.id
      });
      return;
    }

    if (member.roles.cache.has(this.config.members.newMemberRoleId)) {
      logger.info("New guild member already has the configured default role");
      return;
    }

    await member.roles.add(
      this.config.members.newMemberRoleId,
      "Assigned default role to new guild member automatically."
    );

    logger.info("Assigned default role to new guild member");
  }

  private enqueueGuildMemberRoleAssignment(
    member: GuildMember,
    logger: LoggerPort
  ): void {
    const key = this.buildGuildMemberRoleAssignmentKey(member);
    if (this.pendingGuildMemberRoleAssignments.has(key)) {
      logger.debug("Skipped duplicate default role assignment request");
      return;
    }

    this.pendingGuildMemberRoleAssignments.add(key);
    this.guildMemberRoleAssignmentQueue.push({
      key,
      member,
      logger,
      attempt: 1
    });
    this.drainGuildMemberRoleAssignmentQueue();
  }

  private drainGuildMemberRoleAssignmentQueue(): void {
    while (
      this.activeGuildMemberRoleAssignments <
      DiscordBot.guildMemberRoleAssignmentConcurrency
    ) {
      const job = this.guildMemberRoleAssignmentQueue.shift();
      if (!job) {
        return;
      }

      this.activeGuildMemberRoleAssignments += 1;
      void this.processGuildMemberRoleAssignment(job);
    }
  }

  private async processGuildMemberRoleAssignment(
    job: GuildMemberRoleAssignmentJob
  ): Promise<void> {
    let completed = false;

    try {
      await this.handleGuildMemberAdd(job.member, job.logger);
      completed = true;
    } catch (error) {
      if (this.shouldRetryGuildMemberRoleAssignment(error, job.attempt)) {
        const nextAttempt = job.attempt + 1;
        const retryDelayMs =
          this.getGuildMemberRoleAssignmentRetryDelayMs(job.attempt);

        job.logger.warn("Retrying default role assignment for new guild member", {
          attempt: nextAttempt,
          retryDelayMs,
          ...buildDiscordErrorContext(error)
        });

        this.scheduleGuildMemberRoleAssignmentRetry({
          ...job,
          attempt: nextAttempt
        }, retryDelayMs);
      } else {
        completed = true;
        job.logger.error(
          "Failed to assign default role to new guild member",
          buildDiscordErrorContext(error)
        );
      }
    } finally {
      this.activeGuildMemberRoleAssignments -= 1;

      if (completed) {
        this.pendingGuildMemberRoleAssignments.delete(job.key);
      }

      this.drainGuildMemberRoleAssignmentQueue();
    }
  }

  private scheduleGuildMemberRoleAssignmentRetry(
    job: GuildMemberRoleAssignmentJob,
    retryDelayMs: number
  ): void {
    const timer = setTimeout(() => {
      this.guildMemberRoleAssignmentRetryTimers.delete(timer);
      this.guildMemberRoleAssignmentQueue.push(job);
      this.drainGuildMemberRoleAssignmentQueue();
    }, retryDelayMs);

    this.guildMemberRoleAssignmentRetryTimers.add(timer);
  }

  private shouldRetryGuildMemberRoleAssignment(
    error: unknown,
    attempt: number
  ): boolean {
    if (attempt >= DiscordBot.guildMemberRoleAssignmentMaxAttempts) {
      return false;
    }

    return (
      this.getDiscordErrorStatus(error) === 429 ||
      (this.getDiscordErrorStatus(error) ?? 0) >= 500
    );
  }

  private getGuildMemberRoleAssignmentRetryDelayMs(attempt: number): number {
    return attempt * DiscordBot.guildMemberRoleAssignmentRetryBaseDelayMs;
  }

  private buildGuildMemberRoleAssignmentKey(member: GuildMember): string {
    return `${member.guild.id}:${member.id}`;
  }

  private getDiscordErrorStatus(error: unknown): number | undefined {
    if (
      typeof error !== "object" ||
      error === null ||
      !("status" in error) ||
      typeof error.status !== "number"
    ) {
      return undefined;
    }

    return error.status;
  }

  private async trySendCommandErrorResponse(
    interaction: ErrorRecoverableInteraction,
    content: string,
    logger: LoggerPort
  ): Promise<void> {
    if (interaction.deferred || interaction.replied) {
      await this.tryPerformInteractionResponse(
        () => interaction.editReply({ content }),
        logger,
        "Failed to send command error response"
      );
      return;
    }

    await this.trySendInitialEphemeralReply(
      interaction,
      content,
      logger,
      "Failed to send command error response"
    );
  }

  private async trySendButtonOrModalErrorResponse(
    interaction: ErrorRecoverableInteraction,
    content: string,
    logger: LoggerPort
  ): Promise<void> {
    if (interaction.deferred || interaction.replied) {
      await this.tryPerformInteractionResponse(
        () =>
          interaction.followUp({
            content,
            flags: MessageFlags.Ephemeral
          }),
        logger,
        "Failed to send button error response"
      );
      return;
    }

    await this.trySendInitialEphemeralReply(
      interaction,
      content,
      logger,
      "Failed to send button error response"
    );
  }

  private async trySendInitialEphemeralReply(
    interaction: ReplyOnlyInteraction,
    content: string,
    logger: LoggerPort,
    failureMessage: string
  ): Promise<void> {
    await this.tryPerformInteractionResponse(
      () =>
        interaction.reply({
          content,
          flags: MessageFlags.Ephemeral
        }),
      logger,
      failureMessage
    );
  }

  private async tryPerformInteractionResponse(
    response: () => Promise<unknown>,
    logger: LoggerPort,
    failureMessage: string
  ): Promise<void> {
    try {
      await response();
    } catch (error) {
      if (isDiscordApiErrorCode(error, 10003, 10015, 10062, 40060)) {
        logger.warn(failureMessage, buildDiscordErrorContext(error));
        return;
      }

      logger.error(failureMessage, buildDiscordErrorContext(error));
    }
  }
}
