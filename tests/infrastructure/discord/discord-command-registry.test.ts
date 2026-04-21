import { SlashCommandBuilder } from "discord.js";
import { describe, expect, it } from "vitest";

import { DiscordCommandRegistry } from "../../../src/infrastructure/discord/discord-command-registry";
import type {
  SlashCommand,
  SlashCommandExecutionContext
} from "../../../src/presentation/contracts/slash-command";

class FakeCommand implements SlashCommand {
  public readonly data: SlashCommandBuilder;

  public constructor(name: string, description: string) {
    this.data = new SlashCommandBuilder()
      .setName(name)
      .setDescription(description);
  }

  public toJSON() {
    return this.data.toJSON();
  }

  public async execute(context: SlashCommandExecutionContext): Promise<void> {
    void context;
    return Promise.resolve();
  }
}

describe("DiscordCommandRegistry", () => {
  it("exports command catalog entries", () => {
    const registry = new DiscordCommandRegistry([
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
        new DiscordCommandRegistry([
          new FakeCommand("ping", "Ping the bot"),
          new FakeCommand("ping", "Duplicate command")
        ])
    ).toThrowError("Duplicate slash command name detected: ping");
  });
});
