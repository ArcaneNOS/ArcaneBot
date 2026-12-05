import {
  MessageFlags,
  type Interaction,
  type RepliableInteraction
} from "discord.js";
import type { LoggerPort } from "../logger";
import { buildDiscordErrorContext, isDiscordApiErrorCode } from "./errors";
import type { Handler } from "./handlers";
import type { InteractionRegistry } from "./registry";

const messages = {
  command: {
    unavailable: "This command is not registered in the running bot instance.",
    failed: "An unexpected error occurred while handling this command.",
    replyFailed: "Failed to send command error response"
  },
  button: {
    unavailable: "This action is no longer available.",
    failed: "An unexpected error occurred while handling this action.",
    replyFailed: "Failed to send button error response"
  },
  modal: {
    unavailable: "This form is no longer available.",
    failed: "An unexpected error occurred while handling this form.",
    replyFailed: "Failed to send button error response"
  },
  interaction: {
    failed: "An unexpected error occurred while handling this interaction.",
    replyFailed: "Failed to send fallback interaction error response"
  }
};

type Kind = keyof typeof messages;

async function reportFailure(
  interaction: RepliableInteraction,
  kind: Kind,
  logger: LoggerPort
): Promise<void> {
  const { failed: content, replyFailed } = messages[kind];
  try {
    if (!interaction.deferred && !interaction.replied) {
      await interaction.reply({ content, flags: MessageFlags.Ephemeral });
    } else if (
      kind === "command" ||
      (interaction.deferred &&
        !interaction.replied &&
        interaction.ephemeral === true)
    ) {
      await interaction.editReply({ content });
    } else {
      await interaction.followUp({ content, flags: MessageFlags.Ephemeral });
    }
  } catch (error) {
    if (isDiscordApiErrorCode(error, 10003, 10015, 10062, 40060)) {
      logger.warn(replyFailed, buildDiscordErrorContext(error));
    } else {
      logger.error(replyFailed, buildDiscordErrorContext(error));
    }
  }
}

export class InteractionRouter {
  public constructor(
    private readonly guildId: string,
    private readonly registry: InteractionRegistry,
    private readonly logger: LoggerPort
  ) {}

  public async handle(interaction: Interaction): Promise<void> {
    const logger = this.logger.child({
      interactionId: interaction.id,
      guildId: interaction.guildId,
      userId: interaction.user.id
    });
    try {
      if (interaction.guildId !== this.guildId) {
        logger.warn("Rejected interaction from unexpected guild");
        if (interaction.isRepliable()) {
          await interaction.reply({
            content: "This bot is locked to a different guild.",
            flags: MessageFlags.Ephemeral
          });
        }
        return;
      }
      if (interaction.isChatInputCommand()) {
        await this.dispatch(
          interaction,
          this.registry.commands.get(interaction.commandName),
          "command",
          logger.child({ commandName: interaction.commandName })
        );
      } else if (interaction.isButton()) {
        await this.dispatch(
          interaction,
          this.registry.buttons.get(interaction.customId),
          "button",
          logger.child({ customId: interaction.customId })
        );
      } else if (interaction.isModalSubmit()) {
        await this.dispatch(
          interaction,
          this.registry.modals.get(interaction.customId),
          "modal",
          logger.child({ customId: interaction.customId })
        );
      }
    } catch (error) {
      logger.error(
        "Unhandled interaction failure",
        buildDiscordErrorContext(error)
      );
      if (interaction.isRepliable()) {
        const kind = interaction.isChatInputCommand()
          ? "command"
          : interaction.isButton()
            ? "button"
            : interaction.isModalSubmit()
              ? "modal"
              : "interaction";
        await reportFailure(interaction, kind, logger);
      }
    }
  }

  private async dispatch<T extends RepliableInteraction>(
    interaction: T,
    handler: Handler<T> | undefined,
    kind: Exclude<Kind, "interaction">,
    logger: LoggerPort
  ): Promise<void> {
    if (!handler) {
      logger.warn(`Received an unknown ${kind} interaction`);
      await interaction.reply({
        content: messages[kind].unavailable,
        flags: MessageFlags.Ephemeral
      });
      return;
    }
    try {
      await handler.execute({ interaction, logger });
    } catch (error) {
      logger.error(`Failed to handle ${kind}`, buildDiscordErrorContext(error));
      await reportFailure(interaction, kind, logger);
    }
  }
}
