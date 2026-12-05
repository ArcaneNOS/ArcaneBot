import {
  MessageFlags,
  type ButtonInteraction,
  type ChatInputCommandInteraction,
  type TextChannel
} from "discord.js";
import { isDiscordApiErrorCode } from "../discord/errors";
import type { ButtonContext, ButtonHandler } from "../discord/handlers";
import type { TicketService } from "./channels";
import {
  cancelCloseTicketButtonCustomId,
  confirmCloseTicketButtonCustomId,
  createCloseConfirmationActionRow,
  requestCloseTicketButtonCustomId
} from "./components";

type CloseInteraction = ChatInputCommandInteraction | ButtonInteraction;
type CloseAction = "command" | "button" | "confirm";

async function getClosableChannel(
  interaction: CloseInteraction,
  tickets: TicketService,
  action: CloseAction
): Promise<TextChannel | undefined> {
  const flags = MessageFlags.Ephemeral;
  if (!interaction.inCachedGuild()) {
    const content =
      action === "command"
        ? "This command only works inside the configured guild."
        : "This action only works inside the configured guild.";
    await interaction.reply({ content, flags });
    return;
  }
  if (!tickets.isTicketChannel(interaction.channel)) {
    const descriptions = {
      command: "This command can only be used inside a ticket channel.",
      button: "This button only works inside a ticket channel.",
      confirm: "This ticket no longer exists."
    };
    await interaction.reply({ content: descriptions[action], flags });
    return;
  }
  if (!tickets.memberCanCloseTicket(interaction.member, interaction.channel)) {
    await interaction.reply({
      content: "Only the ticket owner or support staff can close this ticket.",
      flags
    });
    return;
  }
  return interaction.channel;
}

export async function requestTicketClose(
  interaction: CloseInteraction,
  tickets: TicketService,
  action: "command" | "button"
): Promise<void> {
  if (await getClosableChannel(interaction, tickets, action)) {
    await interaction.reply({
      content: "Confirm ticket closure?",
      components: [createCloseConfirmationActionRow()],
      flags: MessageFlags.Ephemeral
    });
  }
}

export class ConfirmTicketCloseButtonHandler implements ButtonHandler {
  public readonly customId = confirmCloseTicketButtonCustomId;
  public constructor(private readonly tickets: TicketService) {}

  public async execute({ interaction, logger }: ButtonContext): Promise<void> {
    const channel = await getClosableChannel(
      interaction,
      this.tickets,
      "confirm"
    );
    if (!channel) return;
    const ownerId = this.tickets.getTicketOwnerId(channel);
    await interaction.reply({
      content: `Closing ${channel}...`,
      flags: MessageFlags.Ephemeral
    });
    try {
      await channel.delete(`Ticket closed by ${interaction.user.tag}`);
      logger.info("Ticket closed", {
        channelId: channel.id,
        closedByUserId: interaction.user.id,
        ownerId
      });
    } catch (error) {
      if (!isDiscordApiErrorCode(error, 10003)) throw error;
      logger.warn("Ticket channel was already deleted before close completed", {
        channelId: channel.id
      });
      await interaction.editReply({
        content: "This ticket was already closed."
      });
    }
  }
}

export function createCloseButtons(tickets: TicketService): ButtonHandler[] {
  return [
    {
      customId: requestCloseTicketButtonCustomId,
      execute: ({ interaction }) =>
        requestTicketClose(interaction, tickets, "button")
    },
    new ConfirmTicketCloseButtonHandler(tickets),
    {
      customId: cancelCloseTicketButtonCustomId,
      async execute({ interaction }) {
        await interaction.reply({
          content: "Ticket closure cancelled.",
          flags: MessageFlags.Ephemeral
        });
      }
    }
  ];
}
