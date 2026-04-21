import { EmbedBuilder, MessageFlags, SlashCommandBuilder } from "discord.js";

import type { BuildTicketPanelViewUseCase } from "../../application/use-cases/tickets/build-ticket-panel-view.use-case";
import type { DiscordTicketService } from "../../infrastructure/discord/discord-ticket-service";
import type {
  SlashCommand,
  SlashCommandExecutionContext
} from "../contracts/slash-command";
import {
  createCloseConfirmationActionRow,
  createOpenTicketActionRow
} from "../tickets/ticket-buttons";

export class TicketCommand implements SlashCommand {
  public readonly data = new SlashCommandBuilder()
    .setName("ticket")
    .setDescription("Manage the support ticket system.")
    .addSubcommand((subcommand) =>
      subcommand
        .setName("panel")
        .setDescription(
          "Publish the ticket panel in the configured base channel."
        )
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName("close")
        .setDescription("Close the current ticket channel.")
    );

  public constructor(
    private readonly ticketService: DiscordTicketService,
    private readonly buildTicketPanelViewUseCase: BuildTicketPanelViewUseCase
  ) {}

  public toJSON() {
    return this.data.toJSON();
  }

  public async execute({
    interaction,
    logger
  }: SlashCommandExecutionContext): Promise<void> {
    const subcommand = interaction.options.getSubcommand();

    switch (subcommand) {
      case "panel":
        await this.publishPanel({
          interaction,
          logger
        });
        return;
      case "close":
        await this.requestClose(interaction);
        return;
      default:
        await interaction.reply({
          content: "Unknown ticket subcommand.",
          flags: MessageFlags.Ephemeral
        });
    }
  }

  private async publishPanel({
    interaction,
    logger
  }: SlashCommandExecutionContext): Promise<void> {
    if (!interaction.inCachedGuild()) {
      await interaction.reply({
        content: "This command only works inside the configured guild.",
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    if (!this.ticketService.memberCanManagePanels(interaction.member)) {
      await interaction.reply({
        content:
          "You need a support role or the Manage Channels permission to publish the ticket panel.",
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    const panelChannel = await this.ticketService.getPanelChannel(
      interaction.guild
    );
    const panelView = this.buildTicketPanelViewUseCase.execute();

    const embed = new EmbedBuilder()
      .setTitle(panelView.title)
      .setDescription(panelView.description)
      .setColor(0x5865f2)
      .setFooter({
        text: "Ticket channels are private to the opener and support roles."
      });

    await panelChannel.send({
      embeds: [embed],
      components: [createOpenTicketActionRow()]
    });

    logger.info("Ticket panel published", {
      channelId: panelChannel.id
    });

    await interaction.reply({
      content: `Ticket panel published in ${panelChannel}.`,
      flags: MessageFlags.Ephemeral
    });
  }

  private async requestClose(
    interaction: SlashCommandExecutionContext["interaction"]
  ): Promise<void> {
    if (!interaction.inCachedGuild()) {
      await interaction.reply({
        content: "This command only works inside the configured guild.",
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    if (!this.ticketService.isTicketChannel(interaction.channel)) {
      await interaction.reply({
        content: "This command can only be used inside a ticket channel.",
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
