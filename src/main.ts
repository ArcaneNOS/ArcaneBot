import { createBot } from "./bootstrap/create-bot";
import { loadAppConfig } from "./core/config/app-config";

async function bootstrap(): Promise<void> {
  const config = loadAppConfig();
  const bot = createBot(config);

  const shutdown = async (signal: NodeJS.Signals): Promise<void> => {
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
