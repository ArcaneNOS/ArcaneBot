import type { ButtonInteraction } from "discord.js";

import type { LoggerPort } from "../../application/ports/logger.port";

export interface ButtonHandlerExecutionContext {
  readonly interaction: ButtonInteraction;
  readonly logger: LoggerPort;
}

export interface ButtonHandler {
  readonly customId: string;
  execute(context: ButtonHandlerExecutionContext): Promise<void>;
}
