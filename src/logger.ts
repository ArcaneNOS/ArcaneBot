import pino, { type Logger, type LoggerOptions } from "pino";

import type { AppConfig } from "./config";

export interface LogContext {
  readonly [key: string]: unknown;
}

export interface LoggerPort {
  debug(message: string, context?: LogContext): void;
  info(message: string, context?: LogContext): void;
  warn(message: string, context?: LogContext): void;
  error(message: string, context?: LogContext): void;
  child(bindings: LogContext): LoggerPort;
}

export class PinoLogger implements LoggerPort {
  private constructor(private readonly logger: Logger) {}

  public static create(config: AppConfig): PinoLogger {
    const options: LoggerOptions = {
      level: config.logLevel
    };

    if (config.environment !== "production") {
      options.transport = {
        target: "pino-pretty",
        options: {
          colorize: true,
          translateTime: "SYS:standard"
        }
      };
    }

    return new PinoLogger(pino(options));
  }

  public debug(message: string, context?: LogContext): void {
    this.logger.debug(context ?? {}, message);
  }

  public info(message: string, context?: LogContext): void {
    this.logger.info(context ?? {}, message);
  }

  public warn(message: string, context?: LogContext): void {
    this.logger.warn(context ?? {}, message);
  }

  public error(message: string, context?: LogContext): void {
    this.logger.error(context ?? {}, message);
  }

  public child(bindings: LogContext): LoggerPort {
    return new PinoLogger(this.logger.child(bindings));
  }
}
