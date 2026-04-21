import { MessageFlags, SlashCommandBuilder } from "discord.js";

import type { BuildPingResponseUseCase } from "../../application/use-cases/ping/build-ping-response.use-case";
import type {
  SlashCommand,
  SlashCommandExecutionContext
} from "../contracts/slash-command";

export class PingCommand implements SlashCommand {
  public readonly data = new SlashCommandBuilder()
    .setName("ping")
    .setDescription("Check whether the bot is alive and responsive.");

  public constructor(
    private readonly buildPingResponseUseCase: BuildPingResponseUseCase
  ) {}

  public toJSON() {
    return this.data.toJSON();
  }

  public async execute({
    interaction
  }: SlashCommandExecutionContext): Promise<void> {
    const startedAt = Date.now();
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    await interaction.editReply(
      this.buildPingResponseUseCase.execute({
        gatewayLatencyMs: interaction.client.ws.ping,
        roundTripLatencyMs: Date.now() - startedAt
      })
    );
  }
}
