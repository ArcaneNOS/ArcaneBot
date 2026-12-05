import type { Interaction } from "discord.js";
import { describe, expect, it, vi } from "vitest";
import type { ButtonHandler } from "../../src/discord/handlers";
import { InteractionRegistry } from "../../src/discord/registry";
import { InteractionRouter } from "../../src/discord/router";
import { FakeLogger } from "../support";
describe("InteractionRouter", () => {
  it("does not reject when a button error response hits an expired interaction", async () => {
    const logger = new FakeLogger();
    const handler: ButtonHandler = {
      customId: "ticket.confirm-close",
      execute: vi.fn().mockRejectedValue(new Error("Unknown Channel"))
    };
    const router = new InteractionRouter(
      "guild-id",
      new InteractionRegistry([], [handler]),
      logger
    );
    const interaction = {
      customId: "ticket.confirm-close",
      isButton: () => true,
      isChatInputCommand: () => false,
      isModalSubmit: () => false,
      isRepliable: () => true,
      guildId: "guild-id",
      user: { id: "user-id" },
      deferred: false,
      replied: false,
      reply: vi.fn().mockRejectedValue({
        code: 10062,
        message: "Unknown interaction",
        status: 404
      })
    };

    await expect(
      router.handle(interaction as unknown as Interaction)
    ).resolves.toBeUndefined();

    expect(interaction.reply).toHaveBeenCalledOnce();
    expect(logger.warn).toHaveBeenCalledWith(
      "Failed to send button error response",
      expect.objectContaining({
        error: "Unknown interaction",
        errorCode: 10062,
        errorStatus: 404
      })
    );
  });

  it("swallows unexpected interaction failures instead of bubbling them to the client", async () => {
    const logger = new FakeLogger();
    const router = new InteractionRouter(
      "guild-id",
      new InteractionRegistry([], []),
      logger
    );
    const interaction = {
      id: "interaction-id",
      type: 3,
      guildId: "other-guild-id",
      user: { id: "user-id" },
      isRepliable: () => true,
      isChatInputCommand: () => false,
      isButton: () => false,
      isModalSubmit: () => false,
      reply: vi.fn().mockRejectedValue({
        code: 10062,
        message: "Unknown interaction",
        status: 404
      })
    };

    await expect(
      router.handle(interaction as unknown as Interaction)
    ).resolves.toBeUndefined();

    expect(logger.error).toHaveBeenCalledWith(
      "Unhandled interaction failure",
      expect.objectContaining({
        error: "Unknown interaction",
        errorCode: 10062,
        errorStatus: 404
      })
    );
    expect(logger.warn).toHaveBeenCalledWith(
      "Failed to send fallback interaction error response",
      expect.objectContaining({
        error: "Unknown interaction",
        errorCode: 10062,
        errorStatus: 404
      })
    );
  });
});
