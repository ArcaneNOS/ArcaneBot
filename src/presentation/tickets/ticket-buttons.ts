import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from "discord.js";

export const openTicketButtonCustomId = "ticket.open";
export const requestCloseTicketButtonCustomId = "ticket.request-close";
export const confirmCloseTicketButtonCustomId = "ticket.confirm-close";
export const cancelCloseTicketButtonCustomId = "ticket.cancel-close";

export function createOpenTicketActionRow() {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(openTicketButtonCustomId)
      .setLabel("Open Ticket")
      .setStyle(ButtonStyle.Success)
  );
}

export function createRequestCloseTicketActionRow() {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(requestCloseTicketButtonCustomId)
      .setLabel("Close Ticket")
      .setStyle(ButtonStyle.Danger)
  );
}

export function createCloseConfirmationActionRow() {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(confirmCloseTicketButtonCustomId)
      .setLabel("Confirm Close")
      .setStyle(ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId(cancelCloseTicketButtonCustomId)
      .setLabel("Cancel")
      .setStyle(ButtonStyle.Secondary)
  );
}
