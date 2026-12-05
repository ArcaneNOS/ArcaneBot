import { describe, expect, it, vi } from "vitest";

import { FakeLogger } from "../support";
import { ConfirmTicketCloseButtonHandler } from "../../src/tickets/close";

describe("ConfirmTicketCloseButtonHandler", () => {
  it("treats an already deleted ticket as a completed close flow", async () => {
    const channel = {
      id: "channel-id",
      delete: vi.fn().mockRejectedValue({
        code: 10003,
        message: "Unknown Channel"
      }),
      toString: () => "#ticket"
    };
    const interaction = {
      inCachedGuild: () => true,
      channel,
      member: { id: "owner-id" },
      user: { id: "owner-id", tag: "Arcane#0001" },
      reply: vi.fn().mockResolvedValue(undefined),
      editReply: vi.fn().mockResolvedValue(undefined)
    };
    const ticketService = {
      isTicketChannel: vi.fn().mockReturnValue(true),
      memberCanCloseTicket: vi.fn().mockReturnValue(true),
      getTicketOwnerId: vi.fn().mockReturnValue("owner-id")
    };
    const logger = new FakeLogger();
    const handler = new ConfirmTicketCloseButtonHandler(ticketService as never);

    await expect(
      handler.execute({
        interaction: interaction as never,
        logger
      })
    ).resolves.toBeUndefined();

    expect(interaction.reply).toHaveBeenCalledWith(
      expect.objectContaining({
        content: "Closing #ticket...",
        flags: 64
      })
    );
    expect(interaction.editReply).toHaveBeenCalledWith({
      content: "This ticket was already closed."
    });
    expect(logger.warn).toHaveBeenCalledWith(
      "Ticket channel was already deleted before close completed",
      { channelId: "channel-id" }
    );
  });
});
