import "dotenv/config";

export const config = {
  env: process.env.NODE_ENV || "development",

  kafka: {
    brokers: (process.env.KAFKA_BROKERS || "localhost:9092").split(","),
    clientId: process.env.KAFKA_CLIENT_ID || "notification-worker",
    groupId: process.env.KAFKA_GROUP_ID || "notification-workers",
  },

  database: {
    url:
      process.env.DATABASE_URL ||
      "postgresql://twitter:twitter_dev_password@localhost:5432/twitter_db",
  },
} as const;
