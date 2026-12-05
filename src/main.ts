import { config as loadEnvironmentVariables } from "dotenv";
import { createBot } from "./app";
import { loadAppConfig } from "./config";

async function bootstrap(): Promise<void> {
  loadEnvironmentVariables({ quiet: true });
  const config = loadAppConfig();
  const bot = createBot(config);

  let stopping = false;
  const shutdown = async (signal: NodeJS.Signals): Promise<void> => {
    if (stopping) return;
    stopping = true;
    try {
      await bot.stop();
    } finally {
      process.exit(signal === "SIGINT" ? 130 : 143);
    }
  };

  process.once("SIGINT", () => {
    void shutdown("SIGINT");
  });

  process.once("SIGTERM", () => {
    void shutdown("SIGTERM");
  });

  await bot.start();
}

bootstrap().catch((error: unknown) => {
  console.error("Fatal startup error", error);
  process.exit(1);
});
