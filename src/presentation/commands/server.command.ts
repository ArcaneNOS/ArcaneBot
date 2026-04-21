import { EmbedBuilder, MessageFlags, SlashCommandBuilder } from "discord.js";

import type { BuildGuildOverviewUseCase } from "../../application/use-cases/server/build-guild-overview.use-case";
import type {
  SlashCommand,
  SlashCommandExecutionContext
} from "../contracts/slash-command";

export class ServerCommand implements SlashCommand {
  public readonly data = new SlashCommandBuilder()
    .setName("server")
    .setDescription("Show information about the configured guild.");

  public constructor(
    private readonly buildGuildOverviewUseCase: BuildGuildOverviewUseCase
  ) {}

  public toJSON() {
    return this.data.toJSON();
  }

  public async execute({
    interaction
  }: SlashCommandExecutionContext): Promise<void> {
    if (!interaction.inCachedGuild()) {
      await interaction.reply({
        content: "This command only works inside the configured guild.",
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    const viewModel = this.buildGuildOverviewUseCase.execute({
      id: interaction.guild.id,
      name: interaction.guild.name,
      memberCount: interaction.guild.memberCount,
      ownerId: interaction.guild.ownerId,
      createdAt: interaction.guild.createdAt
    });

    const embed = new EmbedBuilder()
      .setTitle(viewModel.title)
      .setDescription(viewModel.description)
      .setColor(0x1f8b4c)
      .addFields(viewModel.fields.map((field) => ({ ...field })))
      .setTimestamp(new Date());

    await interaction.reply({
      embeds: [embed],
      flags: MessageFlags.Ephemeral
    });
  }
}
