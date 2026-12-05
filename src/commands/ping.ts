import { MessageFlags, SlashCommandBuilder } from "discord.js";
import type { SlashCommand } from "../discord/handlers";

export const pingCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName("ping")
    .setDescription("Check whether the bot is alive and responsive."),
  async execute({ interaction }) {
    const start = Date.now();
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    await interaction.editReply(
      [
        "Pong.",
        `Gateway latency: ${interaction.client.ws.ping}ms`,
        `Round-trip latency: ${Date.now() - start}ms`
      ].join("\n")
    );
  }
};
