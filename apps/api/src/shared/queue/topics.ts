// Index definitions for Elasticsearch

export const ELASTICSEARCH_INDICES = {
  TWEETS: "tweets",
  USERS: "users",
} as const;

export const TWEET_INDEX_MAPPING = {
  properties: {
    id: { type: "keyword" },
    userId: { type: "keyword" },
    content: {
      type: "text",
      analyzer: "standard",
      fields: {
        keyword: { type: "keyword" },
      },
    },
    authorUsername: { type: "keyword" },
    authorDisplayName: { type: "text" },
    hashtags: { type: "keyword" },
    mentions: { type: "keyword" },
    likeCount: { type: "integer" },
    retweetCount: { type: "integer" },
    createdAt: { type: "date" },
  },
};

export const USER_INDEX_MAPPING = {
  properties: {
    id: { type: "keyword" },
    username: {
      type: "text",
      fields: {
        keyword: { type: "keyword" },
      },
    },
    displayName: {
      type: "text",
      fields: {
        keyword: { type: "keyword" },
      },
    },
    bio: { type: "text" },
    followerCount: { type: "integer" },
    isVerified: { type: "boolean" },
    createdAt: { type: "date" },
  },
};
