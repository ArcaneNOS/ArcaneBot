export interface TicketMetadata {
  readonly ownerId: string;
}

const ticketOwnerPrefix = "arcane-ticket-owner:";

export function buildTicketChannelTopic(ownerId: string): string {
  return `${ticketOwnerPrefix}${ownerId}`;
}

export function parseTicketChannelTopic(
  topic: string | null | undefined
): TicketMetadata | null {
  if (!topic) {
    return null;
  }

  const ownerLine = topic
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line.startsWith(ticketOwnerPrefix));

  if (!ownerLine) {
    return null;
  }

  const ownerId = ownerLine.slice(ticketOwnerPrefix.length).trim();
  if (!/^\d+$/.test(ownerId)) {
    return null;
  }

  return {
    ownerId
  };
}

export function buildTicketChannelName(
  displayName: string,
  userId: string
): string {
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
