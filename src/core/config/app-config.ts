import { config as loadEnvironmentVariables } from "dotenv";
import { z } from "zod";

loadEnvironmentVariables({ quiet: true });

const appConfigSchema = z.object({
  DISCORD_TOKEN: z.string().min(1, "DISCORD_TOKEN is required"),
  DISCORD_GUILD_ID: z
    .string()
    .regex(/^\d+$/, "DISCORD_GUILD_ID must be a Discord snowflake"),
  NEW_MEMBER_ROLE_ID: z
    .string()
    .regex(/^\d+$/, "NEW_MEMBER_ROLE_ID must be a Discord snowflake")
    .default("1495916764201095340"),
  TICKET_BASE_CHANNEL_ID: z
    .string()
    .regex(/^\d+$/, "TICKET_BASE_CHANNEL_ID must be a Discord snowflake")
    .default("1495937356274860252"),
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

export interface AppConfig {
  readonly discord: {
    readonly token: string;
    readonly guildId: string;
  };
  readonly members: {
    readonly newMemberRoleId: string;
  };
  readonly tickets: {
    readonly baseChannelId: string;
    readonly supportRoleIds: ReadonlyArray<string>;
  };
  readonly environment: "development" | "test" | "production";
  readonly logLevel:
    | "fatal"
    | "error"
    | "warn"
    | "info"
    | "debug"
    | "trace"
    | "silent";
}

export function loadAppConfig(
  environment: NodeJS.ProcessEnv = process.env
): AppConfig {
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
      supportRoleIds
    },
    environment: parsed.NODE_ENV,
    logLevel: parsed.LOG_LEVEL
  };
}
