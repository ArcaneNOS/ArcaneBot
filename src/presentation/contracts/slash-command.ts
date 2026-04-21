import type {
  ChatInputCommandInteraction,
  RESTPostAPIChatInputApplicationCommandsJSONBody,
  SlashCommandBuilder,
  SlashCommandSubcommandsOnlyBuilder
} from "discord.js";

import type { LoggerPort } from "../../application/ports/logger.port";

export interface SlashCommandExecutionContext {
  readonly interaction: ChatInputCommandInteraction;
  readonly logger: LoggerPort;
}

export interface SlashCommand {
  readonly data: SlashCommandBuilder | SlashCommandSubcommandsOnlyBuilder;
  execute(context: SlashCommandExecutionContext): Promise<void>;
  toJSON(): RESTPostAPIChatInputApplicationCommandsJSONBody;
}
