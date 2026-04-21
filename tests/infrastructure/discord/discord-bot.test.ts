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
    members: {
      newMemberRoleId: "new-member-role-id"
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

  it("assigns the configured default role when a member joins the configured guild", async () => {
    const logger = new FakeLogger();
    const bot = new DiscordBot(
      createConfig(),
      logger,
      new DiscordCommandRegistry([]),
      new DiscordButtonHandlerRegistry([]),
      new DiscordModalHandlerRegistry([])
    );
    const member = {
      id: "user-id",
      guild: {
        id: "guild-id"
      },
      roles: {
        cache: {
          has: vi.fn().mockReturnValue(false)
        },
        add: vi.fn().mockResolvedValue(undefined)
      }
    };

    await expect(
      (
        bot as unknown as {
          handleGuildMemberAddSafely(value: unknown): Promise<void>;
        }
      ).handleGuildMemberAddSafely(member)
    ).resolves.toBeUndefined();

    await vi.waitFor(() => {
      expect(member.roles.add).toHaveBeenCalledWith(
        "new-member-role-id",
        "Assigned default role to new guild member automatically."
      );
      expect(logger.info).toHaveBeenCalledWith(
        "Assigned default role to new guild member"
      );
    });
  });

  it("swallows member role assignment failures instead of rejecting the join event", async () => {
    const logger = new FakeLogger();
    const bot = new DiscordBot(
      createConfig(),
      logger,
      new DiscordCommandRegistry([]),
      new DiscordButtonHandlerRegistry([]),
      new DiscordModalHandlerRegistry([])
    );
    const member = {
      id: "user-id",
      guild: {
        id: "guild-id"
      },
      roles: {
        cache: {
          has: vi.fn().mockReturnValue(false)
        },
        add: vi.fn().mockRejectedValue({
          code: 50013,
          message: "Missing Permissions",
          status: 403
        })
      }
    };

    await expect(
      (
        bot as unknown as {
          handleGuildMemberAddSafely(value: unknown): Promise<void>;
        }
      ).handleGuildMemberAddSafely(member)
    ).resolves.toBeUndefined();

    await vi.waitFor(() => {
      expect(logger.error).toHaveBeenCalledWith(
        "Failed to assign default role to new guild member",
        expect.objectContaining({
          error: "Missing Permissions",
          errorCode: 50013,
          errorStatus: 403
        })
      );
    });
  });

  it("limits concurrent default role assignments during a join burst", async () => {
    const logger = new FakeLogger();
    const bot = new DiscordBot(
      createConfig(),
      logger,
      new DiscordCommandRegistry([]),
      new DiscordButtonHandlerRegistry([]),
      new DiscordModalHandlerRegistry([])
    );
    const addResolvers: Array<() => void> = [];
    let activeAssignments = 0;
    let maxActiveAssignments = 0;

    const createMember = (id: string) => ({
      id,
      guild: {
        id: "guild-id"
      },
      roles: {
        cache: {
          has: vi.fn().mockReturnValue(false)
        },
        add: vi.fn().mockImplementation(
          () =>
            new Promise<void>((resolve) => {
              activeAssignments += 1;
              maxActiveAssignments = Math.max(
                maxActiveAssignments,
                activeAssignments
              );
              addResolvers.push(() => {
                activeAssignments -= 1;
                resolve();
              });
            })
        )
      }
    });

    const members = Array.from({ length: 7 }, (_, index) =>
      createMember(`user-${index}`)
    );

    await Promise.all(
      members.map((member) =>
        (
          bot as unknown as {
            handleGuildMemberAddSafely(value: unknown): Promise<void>;
          }
        ).handleGuildMemberAddSafely(member)
      )
    );

    await vi.waitFor(() => {
      expect(
        members.reduce(
          (sum, member) => sum + member.roles.add.mock.calls.length,
          0
        )
      ).toBe(5);
      expect(maxActiveAssignments).toBe(5);
    });

    for (const resolve of addResolvers.splice(0, 5)) {
      resolve();
    }

    await vi.waitFor(() => {
      expect(
        members.reduce(
          (sum, member) => sum + member.roles.add.mock.calls.length,
          0
        )
      ).toBe(7);
    });

    for (const resolve of addResolvers.splice(0)) {
      resolve();
    }

    await vi.waitFor(() => {
      expect(maxActiveAssignments).toBe(5);
      expect(
        logger.info.mock.calls.filter(
          ([message]) => message === "Assigned default role to new guild member"
        )
      ).toHaveLength(7);
    });
  });

  it("dedupes repeated default role assignment requests for the same member", async () => {
    const logger = new FakeLogger();
    const bot = new DiscordBot(
      createConfig(),
      logger,
      new DiscordCommandRegistry([]),
      new DiscordButtonHandlerRegistry([]),
      new DiscordModalHandlerRegistry([])
    );
    let resolveAssignment!: () => void;
    const member = {
      id: "user-id",
      guild: {
        id: "guild-id"
      },
      roles: {
        cache: {
          has: vi.fn().mockReturnValue(false)
        },
        add: vi.fn().mockImplementation(
          () =>
            new Promise<void>((resolve) => {
              resolveAssignment = resolve;
            })
        )
      }
    };

    await Promise.all([
      (
        bot as unknown as {
          handleGuildMemberAddSafely(value: unknown): Promise<void>;
        }
      ).handleGuildMemberAddSafely(member),
      (
        bot as unknown as {
          handleGuildMemberAddSafely(value: unknown): Promise<void>;
        }
      ).handleGuildMemberAddSafely(member)
    ]);

    await vi.waitFor(() => {
      expect(member.roles.add).toHaveBeenCalledTimes(1);
    });

    resolveAssignment();

    await vi.waitFor(() => {
      expect(logger.debug).toHaveBeenCalledWith(
        "Skipped duplicate default role assignment request"
      );
    });
  });

  it("retries transient default role assignment failures with backoff", async () => {
    vi.useFakeTimers();

    try {
      const logger = new FakeLogger();
      const bot = new DiscordBot(
        createConfig(),
        logger,
        new DiscordCommandRegistry([]),
        new DiscordButtonHandlerRegistry([]),
        new DiscordModalHandlerRegistry([])
      );
      const member = {
        id: "user-id",
        guild: {
          id: "guild-id"
        },
        roles: {
          cache: {
            has: vi.fn().mockReturnValue(false)
          },
          add: vi
            .fn()
            .mockRejectedValueOnce({
              code: 0,
              message: "Service Unavailable",
              status: 503
            })
            .mockResolvedValueOnce(undefined)
        }
      };

      await (
        bot as unknown as {
          handleGuildMemberAddSafely(value: unknown): Promise<void>;
        }
      ).handleGuildMemberAddSafely(member);

      await vi.waitFor(() => {
        expect(member.roles.add).toHaveBeenCalledTimes(1);
        expect(logger.warn).toHaveBeenCalledWith(
          "Retrying default role assignment for new guild member",
          expect.objectContaining({
            attempt: 2,
            retryDelayMs: 250,
            error: "Service Unavailable",
            errorCode: 0,
            errorStatus: 503
          })
        );
      });

      await vi.advanceTimersByTimeAsync(250);

      await vi.waitFor(() => {
        expect(member.roles.add).toHaveBeenCalledTimes(2);
        expect(logger.info).toHaveBeenCalledWith(
          "Assigned default role to new guild member"
        );
      });
    } finally {
      vi.useRealTimers();
    }
  });
});
