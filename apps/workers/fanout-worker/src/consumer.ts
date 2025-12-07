import { Kafka, Consumer, EachMessagePayload, logLevel } from "kafkajs";
import { config } from "./config";
import { KAFKA_TOPICS } from "@twitter/shared-types";
import { handleTweetCreated } from "./handlers/tweet-created.handler";
import { handleTweetDeleted } from "./handlers/tweet-deleted.handler";
import {
  handleFollowCreated,
  handleFollowDeleted,
} from "./handlers/follow.handler";

const kafka = new Kafka({
  clientId: config.kafka.clientId,
  brokers: config.kafka.brokers,
  logLevel: logLevel.WARN,
  retry: {
    initialRetryTime: 100,
    retries: 8,
  },
});

let consumer: Consumer | null = null;

export async function startConsumer(): Promise<void> {
  consumer = kafka.consumer({
    groupId: config.kafka.groupId,
    sessionTimeout: 30000,
    heartbeatInterval: 3000,
  });

  await consumer.connect();
  console.log("[Kafka] Consumer connected");

  // Subscribe to topics
  await consumer.subscribe({
    topics: [
      KAFKA_TOPICS.TWEETS_CREATED,
      KAFKA_TOPICS.TWEETS_DELETED,
      KAFKA_TOPICS.FOLLOWS_CREATED,
      KAFKA_TOPICS.FOLLOWS_DELETED,
    ],
    fromBeginning: false,
  });

  console.log("[Kafka] Subscribed to topics:", [
    KAFKA_TOPICS.TWEETS_CREATED,
    KAFKA_TOPICS.TWEETS_DELETED,
    KAFKA_TOPICS.FOLLOWS_CREATED,
    KAFKA_TOPICS.FOLLOWS_DELETED,
  ]);

  // Start consuming
  await consumer.run({
    eachMessage: async (payload: EachMessagePayload) => {
      await processMessage(payload);
    },
  });

  console.log("[Kafka] Consumer running");
}

async function processMessage(payload: EachMessagePayload): Promise<void> {
  const { topic, partition, message } = payload;
  const messageId = `${topic}-${partition}-${message.offset}`;

  if (!message.value) {
    console.warn(`[Kafka] Empty message received: ${messageId}`);
    return;
  }

  try {
    const value = JSON.parse(message.value.toString());

    console.log(`[Kafka] Processing message: ${messageId}`);

    switch (topic) {
      case KAFKA_TOPICS.TWEETS_CREATED:
        await handleTweetCreated(value);
        break;

      case KAFKA_TOPICS.TWEETS_DELETED:
        await handleTweetDeleted(value);
        break;

      case KAFKA_TOPICS.FOLLOWS_CREATED:
        await handleFollowCreated(value);
        break;

      case KAFKA_TOPICS.FOLLOWS_DELETED:
        await handleFollowDeleted(value);
        break;

      default:
        console.warn(`[Kafka] Unknown topic: ${topic}`);
    }

    console.log(`[Kafka] Processed message: ${messageId}`);
  } catch (error) {
    console.error(`[Kafka] Error processing message ${messageId}:`, error);
    // In production, you might want to send to a dead letter queue
    // For now, we log and continue
  }
}

export async function stopConsumer(): Promise<void> {
  if (consumer) {
    await consumer.disconnect();
    consumer = null;
    console.log("[Kafka] Consumer disconnected");
  }
}
