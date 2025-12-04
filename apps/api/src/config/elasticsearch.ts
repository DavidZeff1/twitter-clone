import { config } from "./index";

// Simple Elasticsearch client using fetch
// For production, consider using @elastic/elasticsearch package

const baseUrl = config.elasticsearch.url;

interface SearchHit<T> {
  _index: string;
  _id: string;
  _score: number;
  _source: T;
}

interface SearchResponse<T> {
  hits: {
    total: { value: number };
    hits: SearchHit<T>[];
  };
}

export const elasticsearch = {
  async index(
    indexName: string,
    id: string,
    document: Record<string, unknown>
  ): Promise<void> {
    const response = await fetch(`${baseUrl}/${indexName}/_doc/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(document),
    });

    if (!response.ok) {
      throw new Error(`Failed to index document: ${response.statusText}`);
    }
  },

  async search<T>(
    indexName: string,
    query: Record<string, unknown>
  ): Promise<SearchHit<T>[]> {
    const response = await fetch(`${baseUrl}/${indexName}/_search`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(query),
    });

    if (!response.ok) {
      throw new Error(`Search failed: ${response.statusText}`);
    }

    const data = (await response.json()) as SearchResponse<T>;
    return data.hits.hits;
  },

  async delete(indexName: string, id: string): Promise<void> {
    const response = await fetch(`${baseUrl}/${indexName}/_doc/${id}`, {
      method: "DELETE",
    });

    // 404 is ok - document might already be deleted
    if (!response.ok && response.status !== 404) {
      throw new Error(`Failed to delete document: ${response.statusText}`);
    }
  },

  async createIndex(
    indexName: string,
    mappings: Record<string, unknown>
  ): Promise<void> {
    const response = await fetch(`${baseUrl}/${indexName}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mappings }),
    });

    // 400 might mean index already exists, which is fine
    if (!response.ok && response.status !== 400) {
      throw new Error(`Failed to create index: ${response.statusText}`);
    }
  },
};

// Health check
export async function checkElasticsearchHealth(): Promise<boolean> {
  try {
    const response = await fetch(`${baseUrl}/_cluster/health`);
    return response.ok;
  } catch {
    return false;
  }
}
