export class BuildTicketChannelNameUseCase {
  public execute(displayName: string, userId: string): string {
    const normalizedDisplayName = displayName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .replace(/-{2,}/g, "-");

    const baseSegment =
      normalizedDisplayName.length > 0
        ? normalizedDisplayName.slice(0, 70)
        : "user";
    const channelName = `ticket-${baseSegment}-${userId.slice(-4)}`;

    return channelName.slice(0, 100);
  }
}
