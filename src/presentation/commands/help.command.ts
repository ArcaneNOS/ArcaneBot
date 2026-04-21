import { MessageFlags, SlashCommandBuilder } from "discord.js";

import type { BuildHelpTextUseCase } from "../../application/use-cases/help/build-help-text.use-case";
import type {
  SlashCommand,
  SlashCommandExecutionContext
} from "../contracts/slash-command";

export class HelpCommand implements SlashCommand {
  public readonly data = new SlashCommandBuilder()
    .setName("help")
    .setDescription("List every available slash command.");

  public constructor(
    private readonly buildHelpTextUseCase: BuildHelpTextUseCase
  ) {}

  public toJSON() {
    return this.data.toJSON();
  }

  public async execute({
    interaction
  }: SlashCommandExecutionContext): Promise<void> {
    await interaction.reply({
      content: this.buildHelpTextUseCase.execute(),
      flags: MessageFlags.Ephemeral
    });
  }
}
