import "dotenv/config";

export const config = {
  env: process.env.NODE_ENV || "development",

  kafka: {
    brokers: (process.env.KAFKA_BROKERS || "localhost:9092").split(","),
    clientId: process.env.KAFKA_CLIENT_ID || "fanout-worker",
    groupId: process.env.KAFKA_GROUP_ID || "fanout-workers",
  },

  redis: {
    url: process.env.REDIS_URL || "redis://localhost:6379",
  },

  database: {
    url:
      process.env.DATABASE_URL ||
      "postgresql://twitter:twitter_dev_password@localhost:5432/twitter_db",
  },

  fanout: {
    // Thresholds for fan-out strategy
    celebrityThreshold: parseInt(
      process.env.CELEBRITY_THRESHOLD || "100000",
      10
    ),
    influencerThreshold: parseInt(
      process.env.INFLUENCER_THRESHOLD || "10000",
      10
    ),

    // Batch sizes
    batchSize: parseInt(process.env.FANOUT_BATCH_SIZE || "1000", 10),
    concurrency: parseInt(process.env.FANOUT_CONCURRENCY || "10", 10),

    // Timeline limits
    timelineMaxLength: parseInt(process.env.TIMELINE_MAX_LENGTH || "800", 10),
    celebrityTweetsMaxLength: parseInt(
      process.env.CELEBRITY_TWEETS_MAX_LENGTH || "200",
      10
    ),

    // Backfill settings
    backfillTweetCount: parseInt(process.env.BACKFILL_TWEET_COUNT || "20", 10),
  },
} as const;
