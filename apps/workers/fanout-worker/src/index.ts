import { config } from "./config";
import { startConsumer, stopConsumer } from "./consumer";
import { closeRedis } from "./services/redis.service";
import { closeDatabase } from "./services/database.service";

async function main(): Promise<void> {
  console.log(`
🐦 Twitter Clone - Fan-out Worker
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📊 Kafka Brokers:     ${config.kafka.brokers.join(", ")}
📊 Consumer Group:    ${config.kafka.groupId}
📊 Batch Size:        ${config.fanout.batchSize}
📊 Concurrency:       ${config.fanout.concurrency}
📊 Celebrity Thresh:  ${config.fanout.celebrityThreshold}
📊 Environment:       ${config.env}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  `);

  await startConsumer();
}

// Graceful shutdown
async function shutdown(signal: string): Promise<void> {
  console.log(`\n[Worker] Received ${signal}, shutting down gracefully...`);

  try {
    await stopConsumer();
    await closeRedis();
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

// Handle uncaught errors
process.on("uncaughtException", (error) => {
  console.error("[Worker] Uncaught exception:", error);
  shutdown("uncaughtException");
});

process.on("unhandledRejection", (reason, promise) => {
  console.error("[Worker] Unhandled rejection at:", promise, "reason:", reason);
  shutdown("unhandledRejection");
});

main().catch((error) => {
  console.error("[Worker] Failed to start:", error);
  process.exit(1);
});
