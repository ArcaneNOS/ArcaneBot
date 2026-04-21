import { EmbedBuilder, MessageFlags, type Attachment } from "discord.js";

import type { BuildTicketWelcomeViewUseCase } from "../../application/use-cases/tickets/build-ticket-welcome-view.use-case";
import { buildDiscordErrorContext } from "../../infrastructure/discord/discord-api-error";
import type { DiscordTicketService } from "../../infrastructure/discord/discord-ticket-service";
import type {
  ModalHandler,
  ModalHandlerExecutionContext
} from "../contracts/modal-handler";
import { createRequestCloseTicketActionRow } from "../tickets/ticket-buttons";
import {
  openTicketModalCustomId,
  ticketImageFieldCustomId,
  ticketInGameUsernameFieldCustomId,
  ticketIssueFieldCustomId
} from "../tickets/ticket-open-modal";

export class SubmitTicketOpenModalHandler implements ModalHandler {
  public readonly customId = openTicketModalCustomId;

  public constructor(
    private readonly ticketService: DiscordTicketService,
    private readonly buildTicketWelcomeViewUseCase: BuildTicketWelcomeViewUseCase
  ) {}

  public async execute({
    interaction,
    logger
  }: ModalHandlerExecutionContext): Promise<void> {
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
      botUserId
    );

    if (result.alreadyExists) {
      await interaction.editReply(
        `You already have an open ticket: ${result.channel}.`
      );
      return;
    }

    const welcomeView = this.buildTicketWelcomeViewUseCase.execute({
      ownerId: interaction.user.id,
      supportRoleIds: this.ticketService.getSupportRoleIds(),
      inGameUsername,
      issue,
      ...(uploadedImage ? { imageUrl: uploadedImage.url } : {})
    });

    const embed = new EmbedBuilder()
      .setTitle(welcomeView.title)
      .setDescription(welcomeView.description)
      .setColor(0xf1c40f)
      .addFields(welcomeView.fields.map((field) => ({ ...field })))
      .setTimestamp(new Date());

    if (welcomeView.imageUrl) {
      embed.setImage(welcomeView.imageUrl);
    }

    try {
      await result.channel.send({
        content: welcomeView.content,
        embeds: [embed],
        components: [createRequestCloseTicketActionRow()]
      });
    } catch (error) {
      await this.deleteChannelAfterFailedSetup(result.channel, logger);
      throw error;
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

  private async deleteChannelAfterFailedSetup(
    channel: Awaited<ReturnType<DiscordTicketService["openTicket"]>>["channel"],
    logger: ModalHandlerExecutionContext["logger"]
  ): Promise<void> {
    try {
      await channel.delete(
        "Ticket setup failed before the welcome message was sent."
      );
    } catch (error) {
      logger.warn("Failed to clean up ticket channel after setup error", {
        channelId: channel.id,
        ...buildDiscordErrorContext(error)
      });
    }
  }
}

function isImageAttachment(attachment: Attachment): boolean {
  if (attachment.contentType?.startsWith("image/")) {
    return true;
  }

  return /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(attachment.name);
}
