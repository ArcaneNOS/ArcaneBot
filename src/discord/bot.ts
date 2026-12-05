import { once } from "node:events";
import { Client, Events, GatewayIntentBits, Routes } from "discord.js";
import type { AppConfig } from "../config";
import type { LoggerPort } from "../logger";
import { MemberRoles } from "../members/auto-role";
import { buildDiscordErrorContext } from "./errors";
import type { InteractionRegistry } from "./registry";
import { InteractionRouter } from "./router";

export class DiscordBot {
  private readonly client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers]
  });
  private readonly memberRoles: MemberRoles;

  public constructor(
    private readonly config: AppConfig,
    private readonly logger: LoggerPort,
    private readonly registry: InteractionRegistry
  ) {
    const guildId = config.discord.guildId;
    const router = new InteractionRouter(guildId, registry, logger);
    this.memberRoles = new MemberRoles(
      guildId,
      config.members.newMemberRoleId,
      logger
    );

    this.client.on(
      Events.InteractionCreate,
      (interaction) => void router.handle(interaction)
    );
    this.client.on(Events.GuildMemberAdd, (member) =>
      this.memberRoles.enqueue(member)
    );
    this.client.on(Events.Error, (error) =>
      logger.error(
        "Discord client emitted an error",
        buildDiscordErrorContext(error)
      )
    );
    this.client.once(Events.ClientReady, (client) => {
      logger.info("Discord bot connected", {
        userTag: client.user.tag,
        configuredGuildId: guildId
      });
      const unexpectedGuildIds = [...client.guilds.cache.keys()].filter(
        (id) => id !== guildId
      );
      if (unexpectedGuildIds.length)
        logger.warn("Bot is connected to unexpected guilds", {
          unexpectedGuildIds
        });
    });
  }

  public async start(): Promise<void> {
    await this.client.login(this.config.discord.token);
    if (!this.client.isReady()) await once(this.client, Events.ClientReady);
    const application = this.client.application;
    if (!application)
      throw new Error("Discord application is unavailable after login.");
    const guildId = this.config.discord.guildId;
    await this.client.rest.put(
      Routes.applicationGuildCommands(application.id, guildId),
      { body: this.registry.toJSON() }
    );
    this.logger.info("Guild slash commands synced", {
      guildId,
      commandCount: this.registry.commands.size
    });
  }

  public async stop(): Promise<void> {
    this.memberRoles.stop();
    await this.client.destroy();
  }
}
