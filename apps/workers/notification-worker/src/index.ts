import { config } from "./config";
import { startConsumer, stopConsumer } from "./consumer";
import { closeDatabase } from "./services/database.service";

async function main(): Promise<void> {
  console.log(`
🔔 Twitter Clone - Notification Worker
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📊 Kafka Brokers:     ${config.kafka.brokers.join(", ")}
📊 Consumer Group:    ${config.kafka.groupId}
📊 Environment:       ${config.env}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  `);

  await startConsumer();
}

// Graceful shutdown
async function shutdown(signal: string): Promise<void> {
  console.log(`\n[Worker] Received ${signal}, shutting down...`);

  try {
    await stopConsumer();
    await closeDatabase();
    console.log("[Worker] Shutdown complete");
    process.exit(0);
  } catch (error) {
    console.error("[Worker] Error during shutdown:", error);
    process.exit(1);
  }
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

process.on("uncaughtException", (error) => {
  console.error("[Worker] Uncaught exception:", error);
  shutdown("uncaughtException");
});

process.on("unhandledRejection", (reason, promise) => {
  console.error("[Worker] Unhandled rejection:", reason);
  shutdown("unhandledRejection");
});

main().catch((error) => {
  console.error("[Worker] Failed to start:", error);
  process.exit(1);
});
