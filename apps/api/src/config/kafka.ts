import { Kafka, Producer, logLevel } from "kafkajs";
import { config } from "./index";
import { KAFKA_TOPICS, KafkaTopic } from "@twitter/shared-types";

// Create Kafka client
const kafka = new Kafka({
  clientId: config.kafka.clientId,
  brokers: config.kafka.brokers,
  logLevel: config.isDev ? logLevel.WARN : logLevel.ERROR,
  retry: {
    initialRetryTime: 100,
    retries: 8,
  },
});

// Producer instance (singleton)
let producer: Producer | null = null;

export async function getProducer(): Promise<Producer> {
  if (!producer) {
    producer = kafka.producer({
      allowAutoTopicCreation: true,
      transactionTimeout: 30000,
    });
    await producer.connect();
    console.log("Kafka producer connected");
  }
  return producer;
}

// Send a single message to a topic
export async function sendMessage<T>(
  topic: KafkaTopic,
  key: string,
  value: T
): Promise<void> {
  const prod = await getProducer();

  await prod.send({
    topic,
    messages: [
      {
        key,
        value: JSON.stringify(value),
        timestamp: Date.now().toString(),
      },
    ],
  });
}

// Send multiple messages to a topic (batch)
export async function sendMessages<T>(
  topic: KafkaTopic,
  messages: Array<{ key: string; value: T }>
): Promise<void> {
  const prod = await getProducer();

  await prod.send({
    topic,
    messages: messages.map((msg) => ({
      key: msg.key,
      value: JSON.stringify(msg.value),
      timestamp: Date.now().toString(),
    })),
  });
}

// Health check
export async function checkKafkaHealth(): Promise<boolean> {
  try {
    const admin = kafka.admin();
    await admin.connect();
    await admin.listTopics();
    await admin.disconnect();
    return true;
  } catch {
    return false;
  }
}

// Graceful shutdown
export async function closeKafka(): Promise<void> {
  if (producer) {
    await producer.disconnect();
    producer = null;
    console.log("Kafka producer disconnected");
  }
}

// Re-export topics for convenience
export { KAFKA_TOPICS };
