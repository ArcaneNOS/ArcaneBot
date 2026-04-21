export interface TicketPanelViewModel {
  readonly title: string;
  readonly description: string;
}

export class BuildTicketPanelViewUseCase {
  public execute(): TicketPanelViewModel {
    return {
      title: "Support Tickets",
      description:
        "Press the button below to open a private ticket.\nYou can only have one open ticket at a time."
    };
  }
}
