import { MessageFlags, SlashCommandBuilder } from "discord.js";
import type { SlashCommand } from "../discord/handlers";

export function createHelpCommand(
  catalog: () => readonly { name: string; description: string }[]
): SlashCommand {
  return {
    data: new SlashCommandBuilder()
      .setName("help")
      .setDescription("List every available slash command."),
    async execute({ interaction }) {
      const lines = [...catalog()]
        .sort((a, b) => a.name.localeCompare(b.name))
        .map(({ name, description }) => `/${name} - ${description}`);
      await interaction.reply({
        content: ["Available commands:", ...lines].join("\n"),
        flags: MessageFlags.Ephemeral
      });
    }
  };
}
