import { MessageFlags } from "discord.js";

import type {
  ButtonHandler,
  ButtonHandlerExecutionContext
} from "../contracts/button-handler";
import { cancelCloseTicketButtonCustomId } from "../tickets/ticket-buttons";

export class CancelTicketCloseButtonHandler implements ButtonHandler {
  public readonly customId = cancelCloseTicketButtonCustomId;

  public async execute({
    interaction
  }: ButtonHandlerExecutionContext): Promise<void> {
    await interaction.reply({
      content: "Ticket closure cancelled.",
      flags: MessageFlags.Ephemeral
    });
  }
}
