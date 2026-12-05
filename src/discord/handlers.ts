import type {
  ButtonInteraction,
  ChatInputCommandInteraction,
  ModalSubmitInteraction,
  SlashCommandBuilder,
  SlashCommandSubcommandsOnlyBuilder
} from "discord.js";
import type { LoggerPort } from "../logger";

interface InteractionContext<T> {
  readonly interaction: T;
  readonly logger: LoggerPort;
}

export interface Handler<T> {
  execute(context: InteractionContext<T>): Promise<void>;
}

interface ComponentHandler<T> extends Handler<T> {
  readonly customId: string;
}

export interface SlashCommand extends Handler<ChatInputCommandInteraction> {
  readonly data: SlashCommandBuilder | SlashCommandSubcommandsOnlyBuilder;
}

export type CommandContext = InteractionContext<ChatInputCommandInteraction>;
export type ButtonContext = InteractionContext<ButtonInteraction>;
export type ModalContext = InteractionContext<ModalSubmitInteraction>;
export type ButtonHandler = ComponentHandler<ButtonInteraction>;
export type ModalHandler = ComponentHandler<ModalSubmitInteraction>;
