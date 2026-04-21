import { MessageFlags } from "discord.js";

import type { DiscordTicketService } from "../../infrastructure/discord/discord-ticket-service";
import type {
  ButtonHandler,
  ButtonHandlerExecutionContext
} from "../contracts/button-handler";
import {
  createCloseConfirmationActionRow,
  requestCloseTicketButtonCustomId
} from "../tickets/ticket-buttons";

export class RequestTicketCloseButtonHandler implements ButtonHandler {
  public readonly customId = requestCloseTicketButtonCustomId;

  public constructor(private readonly ticketService: DiscordTicketService) {}

  public async execute({
    interaction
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
        content: "This button only works inside a ticket channel.",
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

    await interaction.reply({
      content: "Confirm ticket closure?",
      components: [createCloseConfirmationActionRow()],
      flags: MessageFlags.Ephemeral
    });
  }
}
