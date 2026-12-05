import { describe, expect, it } from "vitest";

import { createTicketWelcomeMessage } from "../../src/tickets/welcome";

describe("createTicketWelcomeMessage", () => {
  it("builds the ticket opening payload with player details", () => {
    const view = createTicketWelcomeMessage({
      ownerId: "123",
      supportRoleIds: ["111", "222"],
      inGameUsername: "ArcaneMage",
      issue: "My quest reward did not arrive.",
      imageUrl: "https://cdn.example.com/screenshot.png"
    });

    expect(view.content).toBe("<@&111> <@&222> <@123>");
    expect(view.embeds[0]?.toJSON().fields).toEqual([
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
    expect(view.embeds[0]?.toJSON().image?.url).toBe(
      "https://cdn.example.com/screenshot.png"
    );
  });

  it("omits the image url when no image is provided", () => {
    const view = createTicketWelcomeMessage({
      ownerId: "123",
      supportRoleIds: [],
      inGameUsername: "ArcaneMage",
      issue: "I need help with a bug."
    });

    expect(view.embeds[0]?.toJSON().image?.url).toBeUndefined();
  });
});
