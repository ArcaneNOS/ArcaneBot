import { EmbedBuilder, MessageFlags, SlashCommandBuilder } from "discord.js";
import type { CommandContext, SlashCommand } from "../discord/handlers";
import type { TicketService } from "./channels";
import { requestTicketClose } from "./close";
import { createOpenTicketActionRow } from "./components";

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

  public constructor(private readonly ticketService: TicketService) {}

  public async execute({ interaction, logger }: CommandContext): Promise<void> {
    const subcommand = interaction.options.getSubcommand();

    switch (subcommand) {
      case "panel":
        await this.publishPanel({
          interaction,
          logger
        });
        return;
      case "close":
        await requestTicketClose(interaction, this.ticketService, "command");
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
  }: CommandContext): Promise<void> {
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

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const panelChannel = await this.ticketService.getPanelChannel(
      interaction.guild
    );

    const embed = new EmbedBuilder()
      .setTitle("Support Tickets")
      .setDescription(
        "Press the button below to open a private ticket.\nYou can only have one open ticket at a time."
      )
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

    await interaction.editReply(`Ticket panel published in ${panelChannel}.`);
  }
}
