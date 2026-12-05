import { SlashCommandBuilder } from "discord.js";
import { describe, expect, it } from "vitest";

import { InteractionRegistry } from "../../src/discord/registry";
import type { SlashCommand, CommandContext } from "../../src/discord/handlers";

class FakeCommand implements SlashCommand {
  public readonly data: SlashCommandBuilder;

  public constructor(name: string, description: string) {
    this.data = new SlashCommandBuilder()
      .setName(name)
      .setDescription(description);
  }

  public async execute(context: CommandContext): Promise<void> {
    void context;
    return Promise.resolve();
  }
}

describe("InteractionRegistry", () => {
  it("exports command catalog entries", () => {
    const registry = new InteractionRegistry([
      new FakeCommand("ping", "Ping the bot"),
      new FakeCommand("help", "Show command help")
    ]);

    expect(registry.toCatalog()).toEqual([
      {
        name: "ping",
        description: "Ping the bot"
      },
      {
        name: "help",
        description: "Show command help"
      }
    ]);
  });

  it("rejects duplicate command names", () => {
    expect(
      () =>
        new InteractionRegistry([
          new FakeCommand("ping", "Ping the bot"),
          new FakeCommand("ping", "Duplicate command")
        ])
    ).toThrowError("Duplicate slash command name detected: ping");
  });
});
