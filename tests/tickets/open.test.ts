import { ChannelType } from "discord.js";
import { describe, expect, it, vi } from "vitest";
import { FakeLogger } from "../support";
import { TicketService } from "../../src/tickets/channels";
import { SubmitTicketOpenModalHandler } from "../../src/tickets/open";
describe("SubmitTicketOpenModalHandler", () => {
  it("deletes a newly created ticket channel when the welcome message fails", async () => {
    const sendError = new Error("Cannot send messages");
    const channel = {
      id: "ticket-channel-id",
      send: vi.fn().mockRejectedValue(sendError),
      delete: vi.fn().mockResolvedValue(undefined),
      toString: () => "#ticket-channel"
    };
    const interaction = {
      inCachedGuild: () => true,
      client: {
        user: {
          id: "bot-id"
        }
      },
      guild: {
        id: "guild-id",
        roles: { everyone: { id: "everyone" } },
        channels: {
          fetch: vi.fn(async (id?: string) =>
            id ? { id, type: ChannelType.GuildText } : undefined
          ),
          cache: { find: () => undefined },
          create: vi.fn().mockResolvedValue(channel)
        }
      },
      member: { id: "123", displayName: "Arcane Player", user: { id: "123" } },
      user: { id: "123" },
      fields: {
        getTextInputValue: vi
          .fn()
          .mockReturnValueOnce("ArcanePlayer")
          .mockReturnValueOnce("My account is stuck."),
        getUploadedFiles: vi.fn().mockReturnValue(undefined)
      },
      deferReply: vi.fn().mockResolvedValue(undefined),
      editReply: vi.fn().mockResolvedValue(undefined)
    };
    const logger = new FakeLogger();
    const handler = new SubmitTicketOpenModalHandler(
      new TicketService(
        { baseChannelId: "panel", supportRoleIds: ["support-role-id"] },
        logger
      )
    );

    await expect(
      handler.execute({
        interaction: interaction as never,
        logger
      })
    ).rejects.toThrow("Cannot send messages");

    expect(channel.send).toHaveBeenCalledOnce();
    expect(channel.delete).toHaveBeenCalledWith(
      "Ticket setup failed before the welcome message was sent."
    );
    expect(interaction.editReply).not.toHaveBeenCalled();
  });
});
