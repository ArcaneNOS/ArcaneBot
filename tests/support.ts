import { vi } from "vitest";
import type { LoggerPort } from "../src/logger";

export class FakeLogger implements LoggerPort {
  public readonly warn = vi.fn<LoggerPort["warn"]>();
  public readonly error = vi.fn<LoggerPort["error"]>();
  public readonly info = vi.fn<LoggerPort["info"]>();
  public readonly debug = vi.fn<LoggerPort["debug"]>();
  public child(): LoggerPort {
    return this;
  }
}
