import type { ModalSubmitInteraction } from "discord.js";

import type { LoggerPort } from "../../application/ports/logger.port";

export interface ModalHandlerExecutionContext {
  readonly interaction: ModalSubmitInteraction;
  readonly logger: LoggerPort;
}

export interface ModalHandler {
  readonly customId: string;
  execute(context: ModalHandlerExecutionContext): Promise<void>;
}
