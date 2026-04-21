import { describe, expect, it, vi } from "vitest";

import type { LoggerPort } from "../../../src/application/ports/logger.port";
import type { AppConfig } from "../../../src/core/config/app-config";
import { DiscordBot } from "../../../src/infrastructure/discord/discord-bot";
import { DiscordButtonHandlerRegistry } from "../../../src/infrastructure/discord/discord-button-handler-registry";
import { DiscordCommandRegistry } from "../../../src/infrastructure/discord/discord-command-registry";
import { DiscordModalHandlerRegistry } from "../../../src/infrastructure/discord/discord-modal-handler-registry";
import type { ButtonHandler } from "../../../src/presentation/contracts/button-handler";

class FakeLogger implements LoggerPort {
  public readonly warn = vi.fn<
    LoggerPort["warn"]
  >();

  public readonly error = vi.fn<
    LoggerPort["error"]
  >();

  public readonly info = vi.fn<
    LoggerPort["info"]
  >();

  public readonly debug = vi.fn<
    LoggerPort["debug"]
  >();

  public child(): LoggerPort {
    return this;
  }
}

function createConfig(): AppConfig {
  return {
    discord: {
      token: "token",
      guildId: "guild-id"
    },
    tickets: {
      baseChannelId: "base-channel-id",
      supportRoleIds: []
    },
    environment: "test",
    logLevel: "silent"
  };
}

describe("DiscordBot", () => {
  it("does not reject when a button error response hits an expired interaction", async () => {
    const logger = new FakeLogger();
    const handler: ButtonHandler = {
      customId: "ticket.confirm-close",
      execute: vi.fn().mockRejectedValue(new Error("Unknown Channel"))
    };
    const bot = new DiscordBot(
      createConfig(),
      logger,
      new DiscordCommandRegistry([]),
      new DiscordButtonHandlerRegistry([handler]),
      new DiscordModalHandlerRegistry([])
    );
    const interaction = {
      customId: "ticket.confirm-close",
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
      (
        bot as unknown as {
          handleButtonInteraction(
            value: unknown
          ): Promise<void>;
        }
      ).handleButtonInteraction(interaction)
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
    const bot = new DiscordBot(
      createConfig(),
      logger,
      new DiscordCommandRegistry([]),
      new DiscordButtonHandlerRegistry([]),
      new DiscordModalHandlerRegistry([])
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
      (
        bot as unknown as {
          handleInteractionSafely(
            value: unknown
          ): Promise<void>;
        }
      ).handleInteractionSafely(interaction)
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
