# ArcaneBot

ArcaneBot runs in one Discord server. On startup it registers the server’s slash commands. It assigns a role to new members and manages private support tickets.

## Run locally

Use Node.js 20.11 or later. Run `npm ci`, copy `.env.example` to `.env`, and set `DISCORD_TOKEN` and `DISCORD_GUILD_ID`. You can override the existing guild defaults with `NEW_MEMBER_ROLE_ID`, `TICKET_BASE_CHANNEL_ID`, and a comma-separated `TICKET_SUPPORT_ROLE_IDS`.

Enable the Server Members Intent for the bot. Give it Manage Roles and place its role above the role it assigns. It also needs permission to manage ticket channels and post messages and embeds in the panel and ticket channels.

Run `npm run dev` for development. For production, run `npm run build` followed by `npm start`.

## How it works

- `/help` lists the registered commands. `/ping` shows latency and `/server` shows guild information.
- Staff with a support role or Manage Channels can use `/ticket panel` to publish the intake button. Members submit their in-game name, issue, and an optional screenshot. Each member can have one open ticket.
- The opener or staff can close a ticket with its button or `/ticket close`. The bot asks for confirmation before deleting the channel.

The startup wiring lives in [app.ts](src/app.ts). [discord](src/discord) handles the connection and routes interactions. [commands](src/commands), [members](src/members), and [tickets](src/tickets) contain the corresponding features.
