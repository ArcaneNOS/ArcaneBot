import { z } from "zod";

const snowflake = (key: string) =>
  z.string().regex(/^\d+$/, `${key} must be a Discord snowflake`);

const appConfigSchema = z.object({
  DISCORD_TOKEN: z.string().trim().min(1, "DISCORD_TOKEN is required"),
  DISCORD_GUILD_ID: snowflake("DISCORD_GUILD_ID"),
  NEW_MEMBER_ROLE_ID: snowflake("NEW_MEMBER_ROLE_ID").default(
    "1495916764201095340"
  ),
  TICKET_BASE_CHANNEL_ID: snowflake("TICKET_BASE_CHANNEL_ID").default(
    "1495937356274860252"
  ),
  TICKET_SUPPORT_ROLE_IDS: z
    .string()
    .default("1495921335678009455,1495917489404510378"),
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info")
});

export type AppConfig = ReturnType<typeof loadAppConfig>;

export function loadAppConfig(environment: NodeJS.ProcessEnv = process.env) {
  const parsed = appConfigSchema.parse(environment);
  const supportRoleIds = parsed.TICKET_SUPPORT_ROLE_IDS.split(",")
    .map((roleId) => roleId.trim())
    .filter((roleId) => roleId.length > 0);

  for (const roleId of supportRoleIds) {
    if (!/^\d+$/.test(roleId)) {
      throw new Error(
        "TICKET_SUPPORT_ROLE_IDS must only contain Discord snowflakes"
      );
    }
  }
  if (supportRoleIds.includes(parsed.DISCORD_GUILD_ID)) {
    throw new Error(
      "TICKET_SUPPORT_ROLE_IDS cannot include the guild's @everyone role"
    );
  }

  return {
    discord: {
      token: parsed.DISCORD_TOKEN,
      guildId: parsed.DISCORD_GUILD_ID
    },
    members: {
      newMemberRoleId: parsed.NEW_MEMBER_ROLE_ID
    },
    tickets: {
      baseChannelId: parsed.TICKET_BASE_CHANNEL_ID,
      supportRoleIds: [...new Set(supportRoleIds)]
    },
    environment: parsed.NODE_ENV,
    logLevel: parsed.LOG_LEVEL
  } as const;
}
