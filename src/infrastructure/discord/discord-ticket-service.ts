import { ChannelType, PermissionFlagsBits } from "discord.js";
import type {
  Guild,
  GuildBasedChannel,
  GuildMember,
  GuildChannelCreateOptions,
  TextChannel
} from "discord.js";

import type { BuildTicketChannelNameUseCase } from "../../application/use-cases/tickets/build-ticket-channel-name.use-case";
import type { AppConfig } from "../../core/config/app-config";
import {
  buildTicketChannelTopic,
  parseTicketChannelTopic
} from "../../domain/tickets/ticket-metadata";

export interface TicketOpenResult {
  readonly alreadyExists: boolean;
  readonly channel: TextChannel;
}

export class DiscordTicketService {
  private readonly openTicketLocks = new Map<string, Promise<void>>();

  public constructor(
    private readonly config: AppConfig,
    private readonly buildTicketChannelNameUseCase: BuildTicketChannelNameUseCase
  ) {}

  public getSupportRoleIds(): ReadonlyArray<string> {
    return this.config.tickets.supportRoleIds;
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
    const channel = await guild.channels.fetch(
      this.config.tickets.baseChannelId
    );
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

  public async findOpenTicketForUser(
    guild: Guild,
    userId: string
  ): Promise<TextChannel | undefined> {
    await guild.channels.fetch();

    return guild.channels.cache.find(
      (channel): channel is TextChannel =>
        channel.type === ChannelType.GuildText &&
        this.getTicketOwnerId(channel) === userId
    );
  }

  public async openTicket(
    guild: Guild,
    opener: GuildMember,
    botUserId: string
  ): Promise<TicketOpenResult> {
    return this.withTicketOpenLock(guild.id, opener.id, async () => {
      const existingTicket = await this.findOpenTicketForUser(guild, opener.id);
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
        name: this.buildTicketChannelNameUseCase.execute(
          opener.displayName,
          opener.user.id
        ),
        type: ChannelType.GuildText,
        topic: buildTicketChannelTopic(opener.user.id),
        permissionOverwrites: [
          {
            id: guild.roles.everyone.id,
            deny: [PermissionFlagsBits.ViewChannel]
          },
          {
            id: opener.id,
            allow: [
              PermissionFlagsBits.ViewChannel,
              PermissionFlagsBits.SendMessages,
              PermissionFlagsBits.ReadMessageHistory,
              PermissionFlagsBits.AttachFiles,
              PermissionFlagsBits.EmbedLinks,
              PermissionFlagsBits.UseApplicationCommands
            ]
          },
          ...this.config.tickets.supportRoleIds.map((roleId) => ({
            id: roleId,
            allow: [
              PermissionFlagsBits.ViewChannel,
              PermissionFlagsBits.SendMessages,
              PermissionFlagsBits.ReadMessageHistory,
              PermissionFlagsBits.AttachFiles,
              PermissionFlagsBits.EmbedLinks,
              PermissionFlagsBits.ManageMessages,
              PermissionFlagsBits.UseApplicationCommands
            ]
          })),
          {
            id: botUserId,
            allow: [
              PermissionFlagsBits.ViewChannel,
              PermissionFlagsBits.SendMessages,
              PermissionFlagsBits.ReadMessageHistory,
              PermissionFlagsBits.AttachFiles,
              PermissionFlagsBits.EmbedLinks,
              PermissionFlagsBits.ManageChannels,
              PermissionFlagsBits.ManageMessages,
              PermissionFlagsBits.UseApplicationCommands
            ]
          }
        ]
      };

      if (panelChannel.parentId) {
        channelOptions.parent = panelChannel.parentId;
      }

      const channel = await guild.channels.create(channelOptions);

      return {
        alreadyExists: false,
        channel
      };
    });
  }

  private memberHasSupportRole(member: GuildMember): boolean {
    return this.config.tickets.supportRoleIds.some((roleId) =>
      member.roles.cache.has(roleId)
    );
  }

  private async withTicketOpenLock<T>(
    guildId: string,
    userId: string,
    action: () => Promise<T>
  ): Promise<T> {
    const lockKey = `${guildId}:${userId}`;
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
