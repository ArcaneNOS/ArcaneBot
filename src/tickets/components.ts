import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  FileUploadBuilder,
  LabelBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle
} from "discord.js";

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

export const openTicketModalCustomId = "ticket.open-modal";
export const ticketInGameUsernameFieldCustomId = "ticket.in-game-username";
export const ticketIssueFieldCustomId = "ticket.issue";
export const ticketImageFieldCustomId = "ticket.image";

export function createOpenTicketModal(): ModalBuilder {
  return new ModalBuilder()
    .setCustomId(openTicketModalCustomId)
    .setTitle("Open Ticket")
    .addLabelComponents(
      new LabelBuilder()
        .setLabel("In-game username")
        .setDescription("Enter the exact username you use in game.")
        .setTextInputComponent(
          new TextInputBuilder()
            .setCustomId(ticketInGameUsernameFieldCustomId)
            .setStyle(TextInputStyle.Short)
            .setMinLength(2)
            .setMaxLength(32)
            .setPlaceholder("ArcaneBotPlayer")
            .setRequired(true)
        ),
      new LabelBuilder()
        .setLabel("Issue")
        .setDescription("Explain the problem clearly so staff has the context.")
        .setTextInputComponent(
          new TextInputBuilder()
            .setCustomId(ticketIssueFieldCustomId)
            .setStyle(TextInputStyle.Paragraph)
            .setMinLength(10)
            .setMaxLength(1000)
            .setPlaceholder("Describe what happened, where, and what you need.")
            .setRequired(true)
        ),
      new LabelBuilder()
        .setLabel("Optional image")
        .setDescription("Upload one screenshot if it helps explain the issue.")
        .setFileUploadComponent(
          new FileUploadBuilder()
            .setCustomId(ticketImageFieldCustomId)
            .setMaxValues(1)
            .setRequired(false)
        )
    );
}
