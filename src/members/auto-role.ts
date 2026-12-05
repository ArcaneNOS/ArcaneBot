import type { GuildMember } from "discord.js";
import {
  buildDiscordErrorContext,
  getDiscordApiErrorStatus
} from "../discord/errors";
import type { LoggerPort } from "../logger";

interface Assignment {
  readonly member: GuildMember;
  readonly logger: LoggerPort;
  readonly attempt: number;
}

const maxConcurrent = 5;
const maxAttempts = 3;
const retryIntervalMs = 250;

export class MemberRoles {
  private readonly pending = new Set<string>();
  private readonly queue: Assignment[] = [];
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();
  private active = 0;
  private stopped = false;

  public constructor(
    private readonly guildId: string,
    private readonly roleId: string,
    private readonly logger: LoggerPort
  ) {}

  public enqueue(member: GuildMember): void {
    if (this.stopped) return;
    const logger = this.logger.child({
      guildId: member.guild.id,
      userId: member.id,
      roleId: this.roleId
    });
    if (member.guild.id !== this.guildId) {
      logger.warn("Rejected new member event from unexpected guild", {
        guildId: member.guild.id
      });
      return;
    }
    if (this.pending.has(member.id)) {
      logger.debug("Skipped duplicate default role assignment request");
      return;
    }
    this.pending.add(member.id);
    this.queue.push({ member, logger, attempt: 1 });
    this.drain();
  }

  public stop(): void {
    this.stopped = true;
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
    this.queue.length = 0;
    this.pending.clear();
  }

  private drain(): void {
    while (!this.stopped && this.active < maxConcurrent) {
      const job = this.queue.shift();
      if (!job) return;
      this.active++;
      void this.assign(job);
    }
  }

  private async assign(job: Assignment): Promise<void> {
    const { member, logger, attempt } = job;
    let retrying = false;
    try {
      if (member.roles.cache.has(this.roleId)) {
        logger.info("New guild member already has the configured default role");
        return;
      }
      await member.roles.add(
        this.roleId,
        "Assigned default role to new guild member automatically."
      );
      logger.info("Assigned default role to new guild member");
    } catch (error) {
      const status = getDiscordApiErrorStatus(error) ?? 0;
      if (
        !this.stopped &&
        attempt < maxAttempts &&
        (status === 429 || status >= 500)
      ) {
        const retryDelayMs = attempt * retryIntervalMs;
        logger.warn("Retrying default role assignment for new guild member", {
          attempt: attempt + 1,
          retryDelayMs,
          ...buildDiscordErrorContext(error)
        });
        const timer = setTimeout(() => {
          this.timers.delete(timer);
          this.queue.push({ ...job, attempt: attempt + 1 });
          this.drain();
        }, retryDelayMs);
        this.timers.add(timer);
        retrying = true;
      } else {
        logger.error(
          "Failed to assign default role to new guild member",
          buildDiscordErrorContext(error)
        );
      }
    } finally {
      if (!retrying) this.pending.delete(member.id);
      this.active--;
      this.drain();
    }
  }
}
