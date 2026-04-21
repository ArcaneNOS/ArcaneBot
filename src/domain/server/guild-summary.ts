export interface GuildSummary {
  readonly id: string;
  readonly name: string;
  readonly memberCount: number | null;
  readonly ownerId: string;
  readonly createdAt: Date;
}
