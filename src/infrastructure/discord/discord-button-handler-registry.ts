import type { ButtonHandler } from "../../presentation/contracts/button-handler";

export class DiscordButtonHandlerRegistry {
  private readonly handlers = new Map<string, ButtonHandler>();

  public constructor(handlers: ReadonlyArray<ButtonHandler>) {
    for (const handler of handlers) {
      const existingHandler = this.handlers.get(handler.customId);
      if (existingHandler) {
        throw new Error(
          `Duplicate button custom id detected: ${handler.customId}`
        );
      }

      this.handlers.set(handler.customId, handler);
    }
  }

  public get(customId: string): ButtonHandler | undefined {
    return this.handlers.get(customId);
  }
}
