import { esClient } from "../../config/elasticsearch";

export const INDICES = {
  TWEETS: "tweets",
  USERS: "users",
};

const tweetMapping = {
  properties: {
    id: { type: "keyword" },
    userId: { type: "keyword" },
    content: {
      type: "text",
      analyzer: "standard",
      fields: {
        keyword: { type: "keyword", ignore_above: 280 },
      },
    },
    authorUsername: {
      type: "text",
      analyzer: "standard",
      fields: {
        keyword: { type: "keyword" },
      },
    },
    authorDisplayName: {
      type: "text",
      analyzer: "standard",
    },
    hashtags: { type: "keyword" },
    mentions: { type: "keyword" },
    createdAt: { type: "date" },
  },
};

const userMapping = {
  properties: {
    id: { type: "keyword" },
    username: {
      type: "text",
      analyzer: "standard",
      fields: {
        keyword: { type: "keyword" },
        autocomplete: {
          type: "text",
          analyzer: "autocomplete",
          search_analyzer: "standard",
        },
      },
    },
    displayName: {
      type: "text",
      analyzer: "standard",
      fields: {
        autocomplete: {
          type: "text",
          analyzer: "autocomplete",
          search_analyzer: "standard",
        },
      },
    },
    bio: { type: "text", analyzer: "standard" },
    avatarUrl: { type: "keyword", index: false },
    isVerified: { type: "boolean" },
    followerCount: { type: "integer" },
    createdAt: { type: "date" },
  },
};

const autocompleteSettings = {
  analysis: {
    analyzer: {
      autocomplete: {
        type: "custom",
        tokenizer: "autocomplete",
        filter: ["lowercase"],
      },
    },
    tokenizer: {
      autocomplete: {
        type: "edge_ngram",
        min_gram: 1,
        max_gram: 20,
        token_chars: ["letter", "digit"],
      },
    },
  },
};

export async function initializeIndices(): Promise<void> {
  try {
    // Create tweets index
    const tweetsExists = await esClient.indexExists(INDICES.TWEETS);
    if (!tweetsExists) {
      await esClient.createIndex(INDICES.TWEETS, {
        mappings: tweetMapping,
      });
      console.log("[Search] Created tweets index");
    }

    // Create users index with autocomplete
    const usersExists = await esClient.indexExists(INDICES.USERS);
    if (!usersExists) {
      await esClient.createIndex(INDICES.USERS, {
        settings: autocompleteSettings,
        mappings: userMapping,
      });
      console.log("[Search] Created users index");
    }

    console.log("[Search] Indices initialized");
  } catch (error) {
    console.error("[Search] Failed to initialize indices:", error);
  }
}
