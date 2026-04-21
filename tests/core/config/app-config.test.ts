import { describe, expect, it } from "vitest";

import { loadAppConfig } from "../../../src/core/config/app-config";

describe("loadAppConfig", () => {
  it("maps required environment variables into the runtime config", () => {
    const config = loadAppConfig({
      DISCORD_TOKEN: "token",
      DISCORD_GUILD_ID: "9876543210"
    });

    expect(config).toEqual({
      discord: {
        token: "token",
        guildId: "9876543210"
      },
      environment: "development",
      logLevel: "info"
    });
  });

  it("throws when a Discord snowflake is invalid", () => {
    expect(() =>
      loadAppConfig({
        DISCORD_TOKEN: "token",
        DISCORD_GUILD_ID: "guild-id"
      })
    ).toThrowError();
  });
});
