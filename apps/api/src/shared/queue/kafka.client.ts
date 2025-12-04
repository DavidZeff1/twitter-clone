// Re-export Kafka utilities for cleaner imports
export {
  getProducer,
  sendMessage,
  sendMessages,
  checkKafkaHealth,
  closeKafka,
  KAFKA_TOPICS,
} from "../../config/kafka";
