import { EmbedBuilder, MessageFlags, SlashCommandBuilder } from "discord.js";
import type { SlashCommand } from "../discord/handlers";

export const serverCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName("server")
    .setDescription("Show information about the configured guild."),
  async execute({ interaction }) {
    if (!interaction.inCachedGuild()) {
      await interaction.reply({
        content: "This command only works inside the configured guild.",
        flags: MessageFlags.Ephemeral
      });
      return;
    }
    const guild = interaction.guild;
    const embed = new EmbedBuilder()
      .setTitle(guild.name)
      .setDescription("Configured single-server Discord workspace")
      .setColor(0x1f8b4c)
      .addFields(
        { name: "Guild ID", value: guild.id, inline: false },
        { name: "Owner", value: `<@${guild.ownerId}>`, inline: true },
        {
          name: "Members",
          value: guild.memberCount?.toString() ?? "Unknown",
          inline: true
        },
        {
          name: "Created",
          value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:F>`,
          inline: false
        }
      )
      .setTimestamp();
    await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
  }
};
