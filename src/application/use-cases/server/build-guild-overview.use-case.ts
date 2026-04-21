import type { GuildSummary } from "../../../domain/server/guild-summary";

export interface GuildOverviewViewModel {
  readonly title: string;
  readonly description: string;
  readonly fields: ReadonlyArray<{
    readonly name: string;
    readonly value: string;
    readonly inline?: boolean;
  }>;
}

export class BuildGuildOverviewUseCase {
  public execute(summary: GuildSummary): GuildOverviewViewModel {
    return {
      title: summary.name,
      description: "Configured single-server Discord workspace",
      fields: [
        {
          name: "Guild ID",
          value: summary.id,
          inline: false
        },
        {
          name: "Owner",
          value: `<@${summary.ownerId}>`,
          inline: true
        },
        {
          name: "Members",
          value: summary.memberCount?.toString() ?? "Unknown",
          inline: true
        },
        {
          name: "Created",
          value: `<t:${Math.floor(summary.createdAt.getTime() / 1000)}:F>`,
          inline: false
        }
      ]
    };
  }
}
