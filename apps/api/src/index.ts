import { buildApp } from "./app";
import { config } from "./config";
import { closeDatabasePool } from "./config/database";
import { closeRedis } from "./config/redis";
import { closeKafka } from "./config/kafka";

async function main() {
  const app = await buildApp();

  // Graceful shutdown handler
  const shutdown = async (signal: string) => {
    console.log(`\nReceived ${signal}, shutting down gracefully...`);

    try {
      await app.close();
      await Promise.all([closeDatabasePool(), closeRedis(), closeKafka()]);
      console.log("Server shut down successfully");
      process.exit(0);
    } catch (error) {
      console.error("Error during shutdown:", error);
      process.exit(1);
    }
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));

  try {
    await app.listen({
      port: config.server.port,
      host: config.server.host,
    });

    console.log(`
🐦 Twitter Clone API
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🚀 Server:        http://${config.server.host}:${config.server.port}
📊 Health:        http://localhost:${config.server.port}/health
🔧 Environment:   ${config.env}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    `);
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
}

main();
