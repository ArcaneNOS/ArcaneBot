import type { GuildMember } from "discord.js";
import { describe, expect, it, vi } from "vitest";
import { MemberRoles } from "../../src/members/auto-role";
import { FakeLogger } from "../support";
describe("MemberRoles", () => {
  it("does not schedule a retry when a pending assignment fails after shutdown", async () => {
    vi.useFakeTimers();
    try {
      const roles = new MemberRoles(
        "guild-id",
        "member-role",
        new FakeLogger()
      );
      let reject!: (error: unknown) => void;
      const add = vi.fn(
        () =>
          new Promise<void>((_, fail) => {
            reject = fail;
          })
      );
      const member = {
        id: "member",
        guild: { id: "guild-id" },
        roles: { cache: { has: () => false }, add }
      };
      roles.enqueue(member as unknown as GuildMember);
      roles.stop();
      reject({ status: 503 });
      await vi.advanceTimersByTimeAsync(1000);
      expect(add).toHaveBeenCalledTimes(1);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
  it("assigns the configured default role when a member joins the configured guild", async () => {
    const logger = new FakeLogger();
    const roles = new MemberRoles("guild-id", "new-member-role-id", logger);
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

    roles.enqueue(member as unknown as GuildMember);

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
    const roles = new MemberRoles("guild-id", "new-member-role-id", logger);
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

    roles.enqueue(member as unknown as GuildMember);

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
    const roles = new MemberRoles("guild-id", "new-member-role-id", logger);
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

    for (const member of members)
      roles.enqueue(member as unknown as GuildMember);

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
    const roles = new MemberRoles("guild-id", "new-member-role-id", logger);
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

    roles.enqueue(member as unknown as GuildMember);
    roles.enqueue(member as unknown as GuildMember);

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
      const roles = new MemberRoles("guild-id", "new-member-role-id", logger);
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

      roles.enqueue(member as unknown as GuildMember);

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
