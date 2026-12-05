import { MessageFlags, type Attachment } from "discord.js";
import type {
  ButtonContext,
  ButtonHandler,
  ModalContext,
  ModalHandler
} from "../discord/handlers";
import type { TicketService } from "./channels";
import {
  createOpenTicketModal,
  openTicketButtonCustomId,
  openTicketModalCustomId,
  ticketImageFieldCustomId,
  ticketInGameUsernameFieldCustomId,
  ticketIssueFieldCustomId
} from "./components";
import { createTicketWelcomeMessage } from "./welcome";

export class OpenTicketButtonHandler implements ButtonHandler {
  public readonly customId = openTicketButtonCustomId;

  public constructor(private readonly ticketService: TicketService) {}

  public async execute({ interaction, logger }: ButtonContext): Promise<void> {
    if (!interaction.inCachedGuild()) {
      await interaction.reply({
        content: "Tickets can only be opened inside the configured guild.",
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    const existingTicket = this.ticketService.findReadyTicket(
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

export class SubmitTicketOpenModalHandler implements ModalHandler {
  public readonly customId = openTicketModalCustomId;

  public constructor(private readonly ticketService: TicketService) {}

  public async execute({ interaction, logger }: ModalContext): Promise<void> {
    if (!interaction.inCachedGuild()) {
      await interaction.reply({
        content: "Tickets can only be opened inside the configured guild.",
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    const botUserId = interaction.client.user?.id;
    if (!botUserId) {
      throw new Error("Client user id is unavailable.");
    }

    const inGameUsername = interaction.fields
      .getTextInputValue(ticketInGameUsernameFieldCustomId)
      .trim();
    const issue = interaction.fields
      .getTextInputValue(ticketIssueFieldCustomId)
      .trim();
    const uploadedImage = interaction.fields
      .getUploadedFiles(ticketImageFieldCustomId)
      ?.first();

    if (uploadedImage && !isImageAttachment(uploadedImage)) {
      await interaction.reply({
        content: "The optional upload must be an image file.",
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const result = await this.ticketService.openTicket(
      interaction.guild,
      interaction.member,
      botUserId,
      async (channel) => {
        await channel.send(
          createTicketWelcomeMessage({
            ownerId: interaction.user.id,
            supportRoleIds: this.ticketService.getSupportRoleIds(),
            inGameUsername,
            issue,
            ...(uploadedImage ? { imageUrl: uploadedImage.url } : {})
          })
        );
      }
    );

    if (result.alreadyExists) {
      await interaction.editReply(
        `You already have an open ticket: ${result.channel}.`
      );
      return;
    }

    logger.info("Ticket opened", {
      channelId: result.channel.id,
      ownerId: interaction.user.id,
      inGameUsername,
      hasImage: Boolean(uploadedImage)
    });

    await interaction.editReply(
      `Your ticket has been created: ${result.channel}.`
    );
  }
}

function isImageAttachment(attachment: Attachment): boolean {
  if (attachment.contentType?.startsWith("image/")) {
    return true;
  }

  return /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(attachment.name);
}
