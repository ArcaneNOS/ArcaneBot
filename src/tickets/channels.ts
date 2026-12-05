import { ChannelType, PermissionFlagsBits } from "discord.js";
import type {
  Guild,
  GuildBasedChannel,
  GuildMember,
  GuildChannelCreateOptions,
  TextChannel
} from "discord.js";

import type { LoggerPort } from "../logger";
import { buildDiscordErrorContext } from "../discord/errors";
import type { AppConfig } from "../config";
import {
  buildTicketChannelName,
  buildTicketChannelTopic,
  parseTicketChannelTopic
} from "./metadata";

const participantPermissions = [
  PermissionFlagsBits.ViewChannel,
  PermissionFlagsBits.SendMessages,
  PermissionFlagsBits.ReadMessageHistory,
  PermissionFlagsBits.AttachFiles,
  PermissionFlagsBits.EmbedLinks,
  PermissionFlagsBits.UseApplicationCommands
];

export interface TicketOpenResult {
  readonly alreadyExists: boolean;
  readonly channel: TextChannel;
}

export class TicketService {
  private readonly openTicketLocks = new Map<string, Promise<void>>();

  public constructor(
    private readonly settings: AppConfig["tickets"],
    private readonly logger: LoggerPort
  ) {}

  public getSupportRoleIds(): ReadonlyArray<string> {
    return this.settings.supportRoleIds;
  }

  public memberCanManagePanels(member: GuildMember): boolean {
    return (
      member.permissions.has(PermissionFlagsBits.ManageChannels) ||
      this.memberHasSupportRole(member)
    );
  }

  public memberCanCloseTicket(
    member: GuildMember,
    channel: GuildBasedChannel | null
  ): boolean {
    const ownerId = this.getTicketOwnerId(channel);
    if (!ownerId) {
      return false;
    }

    return member.id === ownerId || this.memberCanManagePanels(member);
  }

  public async getPanelChannel(guild: Guild): Promise<TextChannel> {
    const channel = await guild.channels.fetch(this.settings.baseChannelId);
    if (!channel || channel.type !== ChannelType.GuildText) {
      throw new Error(
        "Configured TICKET_BASE_CHANNEL_ID must point to a guild text channel."
      );
    }

    return channel;
  }

  public isTicketChannel(
    channel: GuildBasedChannel | null
  ): channel is TextChannel {
    return this.getTicketOwnerId(channel) !== null;
  }

  public getTicketOwnerId(channel: GuildBasedChannel | null): string | null {
    if (!channel || channel.type !== ChannelType.GuildText) {
      return null;
    }

    return parseTicketChannelTopic(channel.topic)?.ownerId ?? null;
  }

  public findReadyTicket(
    guild: Guild,
    userId: string
  ): TextChannel | undefined {
    if (this.openTicketLocks.has(ticketKey(guild.id, userId))) return;
    return this.findCachedTicket(guild, userId);
  }

  private findCachedTicket(
    guild: Guild,
    userId: string
  ): TextChannel | undefined {
    return guild.channels.cache.find(
      (channel): channel is TextChannel =>
        channel.type === ChannelType.GuildText &&
        this.getTicketOwnerId(channel) === userId
    );
  }

  public async openTicket(
    guild: Guild,
    opener: GuildMember,
    botUserId: string,
    initialize: (channel: TextChannel) => Promise<void>
  ): Promise<TicketOpenResult> {
    return this.withTicketOpenLock(guild.id, opener.id, async () => {
      await guild.channels.fetch();
      const existingTicket = this.findCachedTicket(guild, opener.id);
      if (existingTicket) {
        return {
          alreadyExists: true,
          channel: existingTicket
        };
      }

      const panelChannel = await this.getPanelChannel(guild);
      const channelOptions: GuildChannelCreateOptions & {
        type: ChannelType.GuildText;
      } = {
        name: buildTicketChannelName(opener.displayName, opener.user.id),
        type: ChannelType.GuildText,
        topic: buildTicketChannelTopic(opener.user.id),
        permissionOverwrites: [
          {
            id: guild.roles.everyone.id,
            deny: [PermissionFlagsBits.ViewChannel]
          },
          {
            id: opener.id,
            allow: participantPermissions
          },
          ...this.settings.supportRoleIds.map((roleId) => ({
            id: roleId,
            allow: [
              ...participantPermissions,
              PermissionFlagsBits.ManageMessages
            ]
          })),
          {
            id: botUserId,
            allow: [
              ...participantPermissions,
              PermissionFlagsBits.ManageChannels,
              PermissionFlagsBits.ManageMessages
            ]
          }
        ]
      };

      if (panelChannel.parentId) {
        channelOptions.parent = panelChannel.parentId;
      }

      const channel = await guild.channels.create(channelOptions);
      try {
        await initialize(channel);
      } catch (error) {
        try {
          await channel.delete(
            "Ticket setup failed before the welcome message was sent."
          );
        } catch (cleanupError) {
          this.logger.warn(
            "Failed to clean up ticket channel after setup error",
            {
              channelId: channel.id,
              ...buildDiscordErrorContext(cleanupError)
            }
          );
        }
        throw error;
      }

      return {
        alreadyExists: false,
        channel
      };
    });
  }

  private memberHasSupportRole(member: GuildMember): boolean {
    return this.settings.supportRoleIds.some((roleId) =>
      member.roles.cache.has(roleId)
    );
  }

  private async withTicketOpenLock<T>(
    guildId: string,
    userId: string,
    action: () => Promise<T>
  ): Promise<T> {
    const lockKey = ticketKey(guildId, userId);
    const previousLock = this.openTicketLocks.get(lockKey);
    let releaseLock!: () => void;
    const currentLock = new Promise<void>((resolve) => {
      releaseLock = resolve;
    });

    this.openTicketLocks.set(lockKey, currentLock);

    try {
      await previousLock;
      return await action();
    } finally {
      releaseLock();

      if (this.openTicketLocks.get(lockKey) === currentLock) {
        this.openTicketLocks.delete(lockKey);
      }
    }
  }
}

function ticketKey(guildId: string, userId: string): string {
  return `${guildId}:${userId}`;
}
