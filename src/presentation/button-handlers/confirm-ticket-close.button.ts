import { MessageFlags } from "discord.js";

import { isDiscordApiErrorCode } from "../../infrastructure/discord/discord-api-error";
import type { DiscordTicketService } from "../../infrastructure/discord/discord-ticket-service";
import type {
  ButtonHandler,
  ButtonHandlerExecutionContext
} from "../contracts/button-handler";
import { confirmCloseTicketButtonCustomId } from "../tickets/ticket-buttons";

export class ConfirmTicketCloseButtonHandler implements ButtonHandler {
  public readonly customId = confirmCloseTicketButtonCustomId;

  public constructor(private readonly ticketService: DiscordTicketService) {}

  public async execute({
    interaction,
    logger
  }: ButtonHandlerExecutionContext): Promise<void> {
    if (!interaction.inCachedGuild()) {
      await interaction.reply({
        content: "This action only works inside the configured guild.",
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    if (!this.ticketService.isTicketChannel(interaction.channel)) {
      await interaction.reply({
        content: "This ticket no longer exists.",
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    if (
      !this.ticketService.memberCanCloseTicket(
        interaction.member,
        interaction.channel
      )
    ) {
      await interaction.reply({
        content:
          "Only the ticket owner or support staff can close this ticket.",
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    const channel = interaction.channel;
    await interaction.reply({
      content: `Closing ${channel}...`,
      flags: MessageFlags.Ephemeral
    });

    logger.info("Ticket closed", {
      channelId: channel.id,
      closedByUserId: interaction.user.id,
      ownerId: this.ticketService.getTicketOwnerId(channel)
    });

    try {
      await channel.delete(`Ticket closed by ${interaction.user.tag}`);
    } catch (error) {
      if (isDiscordApiErrorCode(error, 10003)) {
        logger.warn("Ticket channel was already deleted before close completed", {
          channelId: channel.id
        });

        await interaction.editReply({
          content: "This ticket was already closed."
        });
        return;
      }

      throw error;
    }
  }
}
