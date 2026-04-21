import { describe, expect, it } from "vitest";

import { BuildTicketWelcomeViewUseCase } from "../../../../src/application/use-cases/tickets/build-ticket-welcome-view.use-case";

describe("BuildTicketWelcomeViewUseCase", () => {
  it("builds the ticket opening payload with player details", () => {
    const useCase = new BuildTicketWelcomeViewUseCase();

    const view = useCase.execute({
      ownerId: "123",
      supportRoleIds: ["111", "222"],
      inGameUsername: "ArcaneMage",
      issue: "My quest reward did not arrive.",
      imageUrl: "https://cdn.example.com/screenshot.png"
    });

    expect(view.content).toBe("<@&111> <@&222> <@123>");
    expect(view.fields).toEqual([
      {
        name: "In-Game Username",
        value: "ArcaneMage",
        inline: true
      },
      {
        name: "Issue",
        value: "My quest reward did not arrive.",
        inline: false
      }
    ]);
    expect(view.imageUrl).toBe("https://cdn.example.com/screenshot.png");
  });

  it("omits the image url when no image is provided", () => {
    const useCase = new BuildTicketWelcomeViewUseCase();

    const view = useCase.execute({
      ownerId: "123",
      supportRoleIds: [],
      inGameUsername: "ArcaneMage",
      issue: "I need help with a bug."
    });

    expect(view.imageUrl).toBeNull();
  });
});
