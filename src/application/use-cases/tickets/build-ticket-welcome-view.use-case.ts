export interface BuildTicketWelcomeViewInput {
  readonly ownerId: string;
  readonly supportRoleIds: ReadonlyArray<string>;
  readonly inGameUsername: string;
  readonly issue: string;
  readonly imageUrl?: string;
}

export interface TicketWelcomeViewModel {
  readonly content: string;
  readonly title: string;
  readonly description: string;
  readonly fields: ReadonlyArray<{
    readonly name: string;
    readonly value: string;
    readonly inline?: boolean;
  }>;
  readonly imageUrl: string | null;
}

export class BuildTicketWelcomeViewUseCase {
  public execute(input: BuildTicketWelcomeViewInput): TicketWelcomeViewModel {
    const supportMentions = input.supportRoleIds
      .map((roleId) => `<@&${roleId}>`)
      .join(" ");
    const mentionLine = [supportMentions, `<@${input.ownerId}>`]
      .filter((segment) => segment.length > 0)
      .join(" ");

    return {
      content: mentionLine,
      title: "Ticket Opened",
      description:
        "Support request submitted from the ticket form. A team member will answer here when available.",
      fields: [
        {
          name: "In-Game Username",
          value: input.inGameUsername,
          inline: true
        },
        {
          name: "Issue",
          value: input.issue,
          inline: false
        }
      ],
      imageUrl: input.imageUrl ?? null
    };
  }
}
