import { MessageFlags } from "discord.js";

import type { DiscordTicketService } from "../../infrastructure/discord/discord-ticket-service";
import type {
  ButtonHandler,
  ButtonHandlerExecutionContext
} from "../contracts/button-handler";
import { openTicketButtonCustomId } from "../tickets/ticket-buttons";
import { createOpenTicketModal } from "../tickets/ticket-open-modal";

export class OpenTicketButtonHandler implements ButtonHandler {
  public readonly customId = openTicketButtonCustomId;

  public constructor(private readonly ticketService: DiscordTicketService) {}

  public async execute({
    interaction,
    logger
  }: ButtonHandlerExecutionContext): Promise<void> {
    if (!interaction.inCachedGuild()) {
      await interaction.reply({
        content: "Tickets can only be opened inside the configured guild.",
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    const existingTicket = await this.ticketService.findOpenTicketForUser(
      interaction.guild,
      interaction.user.id
    );

    if (existingTicket) {
      await interaction.reply({
        content: `You already have an open ticket: ${existingTicket}.`,
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    logger.info("Ticket intake modal opened", {
      ownerId: interaction.user.id
    });

    await interaction.showModal(createOpenTicketModal());
  }
}
