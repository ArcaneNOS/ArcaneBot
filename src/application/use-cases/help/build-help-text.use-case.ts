import type { CommandCatalogItem } from "../../../domain/commands/command-catalog-item";

export type CommandCatalogProvider = () => ReadonlyArray<CommandCatalogItem>;

export class BuildHelpTextUseCase {
  public constructor(
    private readonly getCommandCatalog: CommandCatalogProvider
  ) {}

  public execute(): string {
    const lines = [...this.getCommandCatalog()]
      .sort((left, right) => left.name.localeCompare(right.name))
      .map((command) => `/${command.name} - ${command.description}`);

    return ["Available commands:", ...lines].join("\n");
  }
}
