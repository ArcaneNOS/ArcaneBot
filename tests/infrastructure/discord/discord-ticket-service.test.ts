import { ChannelType } from "discord.js";
import { describe, expect, it, vi } from "vitest";

import type { AppConfig } from "../../../src/core/config/app-config";
import { buildTicketChannelTopic } from "../../../src/domain/tickets/ticket-metadata";
import { DiscordTicketService } from "../../../src/infrastructure/discord/discord-ticket-service";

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
      supportRoleIds: ["support-role-id"]
    },
    environment: "test",
    logLevel: "silent"
  };
}

describe("DiscordTicketService", () => {
  it("creates only one ticket when the same user opens concurrently", async () => {
    const createdChannels: Array<{
      id: string;
      type: ChannelType;
      topic: string;
    }> = [];
    let releaseCreate!: () => void;
    const createBarrier = new Promise<void>((resolve) => {
      releaseCreate = resolve;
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
          await createBarrier;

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
    const service = new DiscordTicketService(createConfig(), {
      execute: vi.fn().mockReturnValue("ticket-arcane-player")
    } as never);

    const firstOpen = service.openTicket(guild as never, opener as never, "bot-id");
    const secondOpen = service.openTicket(
      guild as never,
      opener as never,
      "bot-id"
    );

    await vi.waitFor(() => {
      expect(guild.channels.create).toHaveBeenCalledTimes(1);
    });

    releaseCreate();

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
  });
});
