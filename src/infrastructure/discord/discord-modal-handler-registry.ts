import type { ModalHandler } from "../../presentation/contracts/modal-handler";

export class DiscordModalHandlerRegistry {
  private readonly handlers = new Map<string, ModalHandler>();

  public constructor(handlers: ReadonlyArray<ModalHandler>) {
    for (const handler of handlers) {
      const existingHandler = this.handlers.get(handler.customId);
      if (existingHandler) {
        throw new Error(
          `Duplicate modal custom id detected: ${handler.customId}`
        );
      }

      this.handlers.set(handler.customId, handler);
    }
  }

  public get(customId: string): ModalHandler | undefined {
    return this.handlers.get(customId);
  }
}
