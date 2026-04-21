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
