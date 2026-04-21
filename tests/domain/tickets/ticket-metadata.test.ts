import { describe, expect, it } from "vitest";

import {
  buildTicketChannelTopic,
  parseTicketChannelTopic
} from "../../../src/domain/tickets/ticket-metadata";

describe("ticket metadata", () => {
  it("encodes and decodes the ticket owner id in the channel topic", () => {
    const topic = buildTicketChannelTopic("1234567890");

    expect(parseTicketChannelTopic(topic)).toEqual({
      ownerId: "1234567890"
    });
  });

  it("returns null when the topic does not contain ticket metadata", () => {
    expect(parseTicketChannelTopic("hello world")).toBeNull();
  });
});
