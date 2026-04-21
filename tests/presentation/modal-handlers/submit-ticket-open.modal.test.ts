import { describe, expect, it, vi } from "vitest";

import type { LoggerPort } from "../../../src/application/ports/logger.port";
import { SubmitTicketOpenModalHandler } from "../../../src/presentation/modal-handlers/submit-ticket-open.modal";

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
      guild: { id: "guild-id" },
      member: { id: "user-id" },
      user: { id: "user-id" },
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
    const ticketService = {
      openTicket: vi.fn().mockResolvedValue({
        alreadyExists: false,
        channel
      }),
      getSupportRoleIds: vi.fn().mockReturnValue(["support-role-id"])
    };
    const buildTicketWelcomeViewUseCase = {
      execute: vi.fn().mockReturnValue({
        content: "<@user-id>",
        title: "Ticket Opened",
        description: "Support request submitted.",
        fields: [
          {
            name: "Issue",
            value: "My account is stuck."
          }
        ],
        imageUrl: null
      })
    };
    const logger = new FakeLogger();
    const handler = new SubmitTicketOpenModalHandler(
      ticketService as never,
      buildTicketWelcomeViewUseCase as never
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
