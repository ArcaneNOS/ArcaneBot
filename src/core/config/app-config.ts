import { config as loadEnvironmentVariables } from "dotenv";
import { z } from "zod";

loadEnvironmentVariables({ quiet: true });

const appConfigSchema = z.object({
  DISCORD_TOKEN: z.string().min(1, "DISCORD_TOKEN is required"),
  DISCORD_GUILD_ID: z
    .string()
    .regex(/^\d+$/, "DISCORD_GUILD_ID must be a Discord snowflake"),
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

  return {
    discord: {
      token: parsed.DISCORD_TOKEN,
      guildId: parsed.DISCORD_GUILD_ID
    },
    environment: parsed.NODE_ENV,
    logLevel: parsed.LOG_LEVEL
  };
}
