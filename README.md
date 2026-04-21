# ArcaneBot

Single-guild Discord bot scaffold built with TypeScript and `discord.js`.

Slash commands are synced to one configured guild on every startup through the guild command route, so updates are effectively immediate instead of waiting for global propagation.

## Stack

- Node.js 20+
- TypeScript with strict compiler settings
- `discord.js` for gateway and slash commands
- `zod` for environment validation
- `pino` for structured logging
- `vitest` for unit tests

## Architecture

```text
src/
  application/     # Use-cases and ports
  bootstrap/       # Composition root / dependency wiring
  core/            # Config and cross-cutting primitives
  domain/          # Domain models
  infrastructure/  # Discord client and logger implementations
  presentation/    # Slash commands
```

Clean architecture rules used here:

- `domain` has no framework dependencies.
- `application` contains use-cases and depends only on domain and ports.
- `presentation` adapts Discord slash commands to use-cases.
- `infrastructure` contains Discord and logging implementations.
- `bootstrap` wires everything together in one place.

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env` and fill in:
   - `DISCORD_TOKEN`
   - `DISCORD_GUILD_ID`

3. Run the bot in development:

   ```bash
   npm run dev
   ```

## Scripts

- `npm run dev` starts the bot with file watching
- `npm run build` compiles TypeScript to `dist/`
- `npm run start` runs the compiled bot
- `npm run lint` runs ESLint
- `npm run test` runs unit tests
- `npm run typecheck` runs the TypeScript checker
- `npm run format` checks Prettier formatting

## Adding A Command

1. Create a new command class in `src/presentation/commands/`.
2. Put command-specific business logic in `src/application/use-cases/`.
3. Register the command in `src/bootstrap/create-bot.ts`.
4. Restart the bot. Startup sync will replace the guild command set immediately.

The sample scaffold already includes:

- `/help`
- `/ping`
- `/server`
