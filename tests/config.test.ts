import { describe, expect, it } from "vitest";

import { loadAppConfig } from "../src/config";

describe("loadAppConfig", () => {
  it("rejects the everyone role for private ticket access", () => {
    expect(() =>
      loadAppConfig({
        DISCORD_TOKEN: "token",
        DISCORD_GUILD_ID: "123",
        TICKET_SUPPORT_ROLE_IDS: "123"
      })
    ).toThrow("@everyone");
  });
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
      members: {
        newMemberRoleId: "1495916764201095340"
      },
      tickets: {
        baseChannelId: "1495937356274860252",
        supportRoleIds: ["1495921335678009455", "1495917489404510378"]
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

  it("parses ticket support role ids from the environment", () => {
    const config = loadAppConfig({
      DISCORD_TOKEN: "token",
      DISCORD_GUILD_ID: "9876543210",
      NEW_MEMBER_ROLE_ID: "5555555555",
      TICKET_BASE_CHANNEL_ID: "1234567890",
      TICKET_SUPPORT_ROLE_IDS: "111, 222"
    });

    expect(config.members).toEqual({
      newMemberRoleId: "5555555555"
    });
    expect(config.tickets).toEqual({
      baseChannelId: "1234567890",
      supportRoleIds: ["111", "222"]
    });
  });
});
