import pino, { type Logger, type LoggerOptions } from "pino";

import type {
  LogContext,
  LoggerPort
} from "../../application/ports/logger.port";
import type { AppConfig } from "../../core/config/app-config";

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
