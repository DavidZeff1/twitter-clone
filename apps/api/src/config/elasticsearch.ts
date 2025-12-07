import { config } from "./index";

interface SearchOptions {
  from?: number;
  size?: number;
  sort?: Array<Record<string, "asc" | "desc">>;
  query?: object;
}

class ElasticsearchClient {
  private baseUrl: string;

  constructor(url: string) {
    this.baseUrl = url;
  }

  private async request<T>(
    method: string,
    path: string,
    body?: object
  ): Promise<T> {
    const url = `${this.baseUrl}${path}`;

    const options: RequestInit = {
      method,
      headers: {
        "Content-Type": "application/json",
      },
    };

    if (body) {
      options.body = JSON.stringify(body);
    }

    const response = await fetch(url, options);

    if (!response.ok && response.status !== 404) {
      const error = await response.text();
      throw new Error(`Elasticsearch error: ${response.status} - ${error}`);
    }

    if (response.status === 404) {
      return { found: false } as T;
    }

    return response.json();
  }

  async health(): Promise<{ status: string }> {
    return this.request<{ status: string }>("GET", "/_cluster/health");
  }

  async indexExists(index: string): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/${index}`, {
        method: "HEAD",
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  async createIndex(index: string, body: object): Promise<void> {
    await this.request("PUT", `/${index}`, body);
  }

  async deleteIndex(index: string): Promise<void> {
    await this.request("DELETE", `/${index}`);
  }

  async index(index: string, id: string, document: object): Promise<void> {
    await this.request("PUT", `/${index}/_doc/${id}`, document);
  }

  async update(index: string, id: string, updates: object): Promise<void> {
    await this.request("POST", `/${index}/_update/${id}`, {
      doc: updates,
      doc_as_upsert: true,
    });
  }

  async delete(index: string, id: string): Promise<void> {
    try {
      await this.request("DELETE", `/${index}/_doc/${id}`);
    } catch {
      // Ignore delete errors (document might not exist)
    }
  }

  async get<T>(index: string, id: string): Promise<T | null> {
    const response = await this.request<{ found: boolean; _source: T }>(
      "GET",
      `/${index}/_doc/${id}`
    );
    return response.found ? response._source : null;
  }

  async search<T>(
    index: string,
    query: object,
    options: SearchOptions = {}
  ): Promise<T> {
    const body: Record<string, unknown> = { query };

    if (options.from !== undefined) body.from = options.from;
    if (options.size !== undefined) body.size = options.size;
    if (options.sort) body.sort = options.sort;

    return this.request<T>("POST", `/${index}/_search`, body);
  }

  async searchWithAggs<T>(
    index: string,
    query: object,
    aggs: object,
    options: SearchOptions = {}
  ): Promise<T> {
    const body: Record<string, unknown> = {
      query: options.query || query,
      aggs,
    };

    if (options.size !== undefined) body.size = options.size;

    return this.request<T>("POST", `/${index}/_search`, body);
  }

  async bulk(operations: object[]): Promise<void> {
    const body = operations.map((op) => JSON.stringify(op)).join("\n") + "\n";

    await fetch(`${this.baseUrl}/_bulk`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-ndjson",
      },
      body,
    });
  }
}

export const esClient = new ElasticsearchClient(config.elasticsearch.url);
