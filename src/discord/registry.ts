import type { ButtonHandler, ModalHandler, SlashCommand } from "./handlers";

function indexBy<T>(
  entries: readonly T[],
  keyOf: (entry: T) => string,
  label: string
): ReadonlyMap<string, T> {
  const index = new Map<string, T>();
  for (const entry of entries) {
    const key = keyOf(entry);
    if (index.has(key)) throw new Error(`Duplicate ${label} detected: ${key}`);
    index.set(key, entry);
  }
  return index;
}

export class InteractionRegistry {
  public readonly commands: ReadonlyMap<string, SlashCommand>;
  public readonly buttons: ReadonlyMap<string, ButtonHandler>;
  public readonly modals: ReadonlyMap<string, ModalHandler>;

  public constructor(
    commands: readonly SlashCommand[],
    buttons: readonly ButtonHandler[] = [],
    modals: readonly ModalHandler[] = []
  ) {
    this.commands = indexBy(
      commands,
      (command) => command.data.name,
      "slash command name"
    );
    this.buttons = indexBy(
      buttons,
      (button) => button.customId,
      "button custom id"
    );
    this.modals = indexBy(modals, (modal) => modal.customId, "modal custom id");
  }

  public toJSON() {
    return Array.from(this.commands.values(), (command) =>
      command.data.toJSON()
    );
  }

  public toCatalog() {
    return Array.from(this.commands.values(), ({ data }) => ({
      name: data.name,
      description: data.description
    }));
  }
}
