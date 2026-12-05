import { ChannelType } from "discord.js";
import { describe, expect, it, vi } from "vitest";
import { TicketService } from "../../src/tickets/channels";
import { buildTicketChannelTopic } from "../../src/tickets/metadata";
import { FakeLogger } from "../support";
describe("TicketService", () => {
  it("creates only one ticket when the same user opens concurrently", async () => {
    const createdChannels: Array<{
      id: string;
      type: ChannelType;
      topic: string;
    }> = [];
    let finishWelcome!: () => void;
    const welcome = new Promise<void>((resolve) => {
      finishWelcome = resolve;
    });
    const panelChannel = {
      id: "base-channel-id",
      type: ChannelType.GuildText,
      parentId: null
    };
    const guild = {
      id: "guild-id",
      roles: {
        everyone: {
          id: "everyone-role-id"
        }
      },
      channels: {
        fetch: vi.fn(async (channelId?: string) =>
          channelId === "base-channel-id" ? panelChannel : undefined
        ),
        cache: {
          find: (
            predicate: (channel: {
              id: string;
              type: ChannelType;
              topic: string;
            }) => boolean
          ) => createdChannels.find(predicate)
        },
        create: vi.fn(async () => {
          const channel = {
            id: "ticket-channel-id",
            type: ChannelType.GuildText,
            topic: buildTicketChannelTopic("123456789")
          };

          createdChannels.push(channel);
          return channel;
        })
      }
    };
    const opener = {
      id: "123456789",
      displayName: "Arcane Player",
      user: {
        id: "123456789"
      }
    };
    const service = new TicketService(
      { baseChannelId: "base-channel-id", supportRoleIds: [] },
      new FakeLogger()
    );

    const initialize = vi.fn(() => welcome);
    const firstOpen = service.openTicket(
      guild as never,
      opener as never,
      "bot-id",
      initialize
    );
    const secondOpen = service.openTicket(
      guild as never,
      opener as never,
      "bot-id",
      initialize
    );

    await vi.waitFor(() => {
      expect(initialize).toHaveBeenCalledTimes(1);
    });
    expect(service.findReadyTicket(guild as never, opener.id)).toBeUndefined();
    finishWelcome();

    const [firstResult, secondResult] = await Promise.all([
      firstOpen,
      secondOpen
    ]);

    expect(firstResult).toEqual({
      alreadyExists: false,
      channel: createdChannels[0]
    });
    expect(secondResult).toEqual({
      alreadyExists: true,
      channel: createdChannels[0]
    });
    expect(guild.channels.create).toHaveBeenCalledTimes(1);
    expect(initialize).toHaveBeenCalledTimes(1);
    expect(service.findReadyTicket(guild as never, opener.id)).toBe(
      createdChannels[0]
    );
  });
});
