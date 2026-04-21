import type {
  ChatInputCommandInteraction,
  RESTPostAPIChatInputApplicationCommandsJSONBody,
  SlashCommandBuilder
} from "discord.js";

import type { LoggerPort } from "../../application/ports/logger.port";

export interface SlashCommandExecutionContext {
  readonly interaction: ChatInputCommandInteraction;
  readonly logger: LoggerPort;
}

export interface SlashCommand {
  readonly data: SlashCommandBuilder;
  execute(context: SlashCommandExecutionContext): Promise<void>;
  toJSON(): RESTPostAPIChatInputApplicationCommandsJSONBody;
}
