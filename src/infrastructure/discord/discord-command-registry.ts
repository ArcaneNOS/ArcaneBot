import type { RESTPostAPIChatInputApplicationCommandsJSONBody } from "discord.js";

import type { CommandCatalogItem } from "../../domain/commands/command-catalog-item";
import type { SlashCommand } from "../../presentation/contracts/slash-command";

export class DiscordCommandRegistry {
  private readonly commands = new Map<string, SlashCommand>();

  public constructor(commands: ReadonlyArray<SlashCommand>) {
    for (const command of commands) {
      const commandDefinition = command.toJSON();
      const existingCommand = this.commands.get(commandDefinition.name);
      if (existingCommand) {
        throw new Error(
          `Duplicate slash command name detected: ${commandDefinition.name}`
        );
      }

      this.commands.set(commandDefinition.name, command);
    }
  }

  public get(commandName: string): SlashCommand | undefined {
    return this.commands.get(commandName);
  }

  public toJSON(): ReadonlyArray<RESTPostAPIChatInputApplicationCommandsJSONBody> {
    return Array.from(this.commands.values(), (command) => command.toJSON());
  }

  public toCatalog(): ReadonlyArray<CommandCatalogItem> {
    return Array.from(this.commands.values(), (command) => {
      const definition = command.toJSON();

      return {
        name: definition.name,
        description: definition.description
      };
    });
  }

  public size(): number {
    return this.commands.size;
  }
}
