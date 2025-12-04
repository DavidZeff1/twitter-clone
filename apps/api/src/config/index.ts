import "dotenv/config";

export const config = {
  env: process.env.NODE_ENV || "development",
  isDev: process.env.NODE_ENV !== "production",

  server: {
    port: parseInt(process.env.API_PORT || "3001", 10),
    host: process.env.API_HOST || "0.0.0.0",
  },

  database: {
    url:
      process.env.DATABASE_URL ||
      "postgresql://twitter:twitter_dev_password@localhost:5432/twitter_db",
    poolSize: parseInt(process.env.DB_POOL_SIZE || "20", 10),
  },

  redis: {
    url: process.env.REDIS_URL || "redis://localhost:6379",
  },

  kafka: {
    brokers: (process.env.KAFKA_BROKERS || "localhost:9092").split(","),
    clientId: process.env.KAFKA_CLIENT_ID || "twitter-api",
  },

  elasticsearch: {
    url: process.env.ELASTICSEARCH_URL || "http://localhost:9200",
  },

  s3: {
    endpoint: process.env.S3_ENDPOINT || "http://localhost:9000",
    accessKey: process.env.S3_ACCESS_KEY || "minioadmin",
    secretKey: process.env.S3_SECRET_KEY || "minioadmin123",
    bucket: process.env.S3_BUCKET || "twitter-media",
    region: process.env.S3_REGION || "us-east-1",
  },

  jwt: {
    secret:
      process.env.JWT_SECRET ||
      "your-super-secret-jwt-key-change-in-production",
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "15m",
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d",
  },

  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || "60000", 10),
    maxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || "100", 10),
  },

  urls: {
    web: process.env.WEB_URL || "http://localhost:3000",
    api: process.env.API_URL || "http://localhost:3001",
  },

  fanout: {
    celebrityThreshold: 100000,
    influencerThreshold: 10000,
    timelineMaxLength: 800,
    celebrityTweetsMaxLength: 200,
  },
} as const;

export type Config = typeof config;
